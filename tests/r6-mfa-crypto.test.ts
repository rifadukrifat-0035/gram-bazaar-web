import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newTotpSecret, totpCode, verifiedTotpStep, encryptMfaSecret,
  decryptMfaSecret, generateRecoveryCodes, recoveryCodeHash, mfaKey,
  staffNeedsMfa, provisioningUri, mfaKeyring, decryptMfaSecretWithKeyring,
  recoveryCodeCandidates, recoveryCodeHashV2, mfaKeyRetirementStatus
} from "../lib/mfa";

const KEY = Buffer.alloc(32, 0x37);
test("R6B AES-GCM TOTP secret is user-bound, randomized and tamper-proof", () => {
  const secret = newTotpSecret();
  const one = encryptMfaSecret("owner", secret, KEY);
  const two = encryptMfaSecret("owner", secret, KEY);
  assert.notEqual(one, two);
  assert.equal(decryptMfaSecret("owner", one, KEY), secret);
  assert.throws(() => decryptMfaSecret("other-user", one, KEY));
  assert.throws(() => decryptMfaSecret("owner", one, Buffer.alloc(32, 0x38)));
  const parts = one.split(":"); parts[3] = "00" + parts[3].slice(2);
  assert.throws(() => decryptMfaSecret("owner", parts.join(":"), KEY));
  assert.match(provisioningUri("user@example.test", secret), /otpauth:\/\/totp\/Gram%20Bazaar/);
});
test("R6B TOTP verifies nearby step but refuses replayed or malformed values", () => {
  const secret = newTotpSecret(), step = 1000000, now = step * 30000;
  const value = totpCode(secret, step);
  assert.equal(value.length, 6);
  assert.equal(verifiedTotpStep(secret, value, -1, now), step);
  assert.equal(verifiedTotpStep(secret, value, step, now), null);
  assert.equal(verifiedTotpStep(secret, value + "0", -1, now), null);
  assert.equal(verifiedTotpStep(secret, "000000\n", -1, now), null);
  assert.equal(verifiedTotpStep(secret, totpCode(secret, step - 1), step - 2, now), step - 1);
});
test("R6B one-time recovery codes are random and identity/key bound", () => {
  const list = generateRecoveryCodes();
  assert.equal(list.length, 10);
  assert.equal(new Set(list).size, 10);
  const code = list[0];
  assert.notEqual(recoveryCodeHash("owner", code, KEY), recoveryCodeHash("other", code, KEY));
  assert.equal(recoveryCodeHash("owner", code, KEY), recoveryCodeHash("owner", code.replace(/-/g, "").toLowerCase(), KEY));
  assert.notEqual(recoveryCodeHash("owner", code, KEY), recoveryCodeHash("owner", code, Buffer.alloc(32, 1)));
});
test("R6B missing keys fail closed; real production staff MFA cannot be disabled by flag", () => {
  assert.throws(() => mfaKey({} as NodeJS.ProcessEnv), /unavailable/);
  assert.throws(() => mfaKey({ ...process.env, MFA_ENCRYPTION_KEY:"not-a-real-key" }), /unavailable/);
  assert.equal(staffNeedsMfa({NODE_ENV:"production"} as NodeJS.ProcessEnv), true);
  assert.equal(staffNeedsMfa({NODE_ENV:"production",R6_FORCE_STAFF_MFA:"false"} as NodeJS.ProcessEnv), true);
  assert.equal(staffNeedsMfa({NODE_ENV:"test",R6_FORCE_STAFF_MFA:"true"} as NodeJS.ProcessEnv), true);
  assert.equal(staffNeedsMfa({NODE_ENV:"test"} as NodeJS.ProcessEnv), false);
});

test("R6B TOTP agrees with RFC 6238 SHA-1/30s reference vector (6-digit projection)", () => {
  // RFC 6238 uses 8 digits: 94287082 at t=59. 6-digit app mode: 287082.
  const rfcSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(totpCode(rfcSecret, 1), "287082");
});

test("R6B enrollment invite rejects non-ASCII and invalid length without throwing", async () => {
  const { validMfaEnrollmentInvite } = await import("../lib/mfa");
  const valid = "R6-local-owner-invitation-NEVER-PRODUCTION-2026";
  const env = { ...process.env, MFA_ENROLLMENT_CODE: valid };
  assert.equal(validMfaEnrollmentInvite(valid, env), true);
  assert.equal(validMfaEnrollmentInvite("€".repeat(valid.length), env), false);
  assert.equal(validMfaEnrollmentInvite("x".repeat(valid.length), env), false);
  assert.equal(validMfaEnrollmentInvite(valid.slice(1), env), false);
});

test("R6B staged MFA keys decrypt old factors without accepting malformed predecessor keys", () => {
  const old=Buffer.alloc(32,0x29), active=Buffer.alloc(32,0x2a);
  const secret=newTotpSecret();
  const legacy=encryptMfaSecret("staff-user",secret,old);
  const ring=mfaKeyring({
    ...process.env,
    MFA_ENCRYPTION_KEY:active.toString("hex"),
    MFA_PREVIOUS_ENCRYPTION_KEY:old.toString("hex"),
  });
  assert.deepEqual(decryptMfaSecretWithKeyring("staff-user",legacy,ring),{secret,previous:true});
  assert.throws(()=>decryptMfaSecret("staff-user",legacy,active));
  assert.throws(()=>decryptMfaSecretWithKeyring("different-user",legacy,ring));
  for(const previous of ["", "not-hex", active.toString("hex")]) {
    assert.throws(()=>mfaKeyring({
      ...process.env,
      MFA_ENCRYPTION_KEY:active.toString("hex"), MFA_PREVIOUS_ENCRYPTION_KEY:previous,
    }),/unavailable/);
  }
});
test("R6B key retirement gate refuses unrotated factors and legacy recovery hashes", () => {
  const old=Buffer.alloc(32,0x2b), active=Buffer.alloc(32,0x2c);
  const secret=newTotpSecret(), code=generateRecoveryCodes(1)[0];
  const oldFactor={user_id:"staff",secret_ciphertext:encryptMfaSecret("staff",secret,old)};
  const newFactor={user_id:"staff",secret_ciphertext:encryptMfaSecret("staff",secret,active)};
  const oldHash={code_hash:recoveryCodeHash("staff",code,old)};
  const freshHash={code_hash:recoveryCodeHashV2("staff",code,active)};
  assert.deepEqual(mfaKeyRetirementStatus(active,[oldFactor],[oldHash]),{
    safe:false,factorsNeedingRekey:1,codesNeedingReissue:1,
  });
  assert.deepEqual(mfaKeyRetirementStatus(active,[newFactor],[freshHash]),{
    safe:true,factorsNeedingRekey:0,codesNeedingReissue:0,
  });
  const ring={active,previous:old};
  assert(recoveryCodeCandidates("staff",code,ring).includes(oldHash.code_hash));
  assert(recoveryCodeCandidates("staff",code,ring).includes(freshHash.code_hash));
  assert(!recoveryCodeCandidates("other-user",code,ring).includes(oldHash.code_hash));
});
