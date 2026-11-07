import { transaction, type DB } from "./db";
import { mfaKeyring, mfaKeyRetirementStatus } from "./mfa";

export type RetirementSnapshot = {
  eligibleSnapshot: boolean;
  coverage: "complete" | "unverified";
  blockers: string[];
  counts?: {
    factors: number;
    enabled: number;
    disabled: number;
    recoveryCodes: number;
    activeChallenges: number;
    owners: number;
    enrolledOwners: number;
    factorsNeedingRekey: number;
    codesNeedingReissue: number;
  };
};
const unavailable = (): RetirementSnapshot => ({
  eligibleSnapshot: false,
  coverage: "unverified",
  blockers: ["complete_visibility_or_configuration_unverified"],
});

// Call only within its own transaction. row_security=off DOES NOT bypass RLS:
// PostgreSQL rejects a filtered read instead of quietly returning fewer rows.
// The repeatable-read, read-only snapshot includes every factor (even disabled
// or expired pending factors), every unused code and outstanding live challenge.
export async function readMfaRetirementSnapshot(
  tx: DB,
  active: Buffer,
): Promise<RetirementSnapshot> {
  await tx.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await tx.query("SET LOCAL row_security = off");
  const visible = (
    await tx.query(`SELECT
    row_security_active('public.users'::regclass) AS users,
    row_security_active('public.staff_mfa'::regclass) AS factors,
    row_security_active('public.mfa_recovery_codes'::regclass) AS codes,
    row_security_active('public.mfa_challenges'::regclass) AS challenges`)
  ).rows[0];
  if (!visible || Object.values(visible).some((value) => value !== false))
    return unavailable();
  const totals = (
    await tx.query(`SELECT
    (SELECT count(*) FROM public.staff_mfa)::text AS factors,
    (SELECT count(*) FROM public.staff_mfa WHERE enabled)::text AS enabled,
    (SELECT count(*) FROM public.mfa_recovery_codes)::text AS codes,
    (SELECT count(*) FROM public.mfa_challenges WHERE expires_at>now())::text AS challenges,
    (SELECT count(*) FROM public.users WHERE role='owner')::text AS owners,
    (SELECT count(*) FROM public.users u JOIN public.staff_mfa m ON m.user_id=u.id WHERE u.role='owner' AND m.enabled)::text AS enrolled_owners`)
  ).rows[0];
  const values = Object.fromEntries(
    Object.entries(totals ?? {}).map(([key, value]) => [key, Number(value)]),
  );
  if (
    Object.keys(values).length !== 6 ||
    Object.values(values).some(
      (value) => !Number.isSafeInteger(value) || value < 0,
    ) ||
    values.factors > 10000 ||
    values.codes > 100000
  )
    return unavailable();
  const factors = (
    await tx.query(
      "SELECT user_id,secret_ciphertext FROM public.staff_mfa ORDER BY user_id LIMIT 10001",
    )
  ).rows;
  const codes = (
    await tx.query(
      "SELECT code_hash FROM public.mfa_recovery_codes ORDER BY user_id,code_hash LIMIT 100001",
    )
  ).rows;
  if (factors.length !== values.factors || codes.length !== values.codes)
    return unavailable();
  const status = mfaKeyRetirementStatus(active, factors, codes);
  const blockers: string[] = [];
  if (status.factorsNeedingRekey)
    blockers.push("factors_require_rekey_or_repair");
  if (status.codesNeedingReissue)
    blockers.push("recovery_codes_require_reissue_or_repair");
  if (values.challenges) blockers.push("active_signin_challenges");
  if (!values.owners || values.enrolled_owners !== values.owners)
    blockers.push("owner_enrollment_incomplete");
  return {
    eligibleSnapshot: blockers.length === 0,
    coverage: "complete",
    blockers,
    counts: {
      factors: values.factors,
      enabled: values.enabled,
      disabled: values.factors - values.enabled,
      recoveryCodes: values.codes,
      activeChallenges: values.challenges,
      owners: values.owners,
      enrolledOwners: values.enrolled_owners,
      factorsNeedingRekey: status.factorsNeedingRekey,
      codesNeedingReissue: status.codesNeedingReissue,
    },
  };
}

// Never interprets a successful snapshot as authorization to remove a vault key.
// Coordinated worker drain, backup/escrow and owner approval remain external gates.
export async function inspectMfaRetirement(): Promise<RetirementSnapshot> {
  try {
    const { active } = mfaKeyring();
    return await transaction((tx) => readMfaRetirementSnapshot(tx, active));
  } catch {
    return unavailable();
  }
}
