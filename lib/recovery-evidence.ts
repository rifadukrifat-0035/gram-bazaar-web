// Offline comparison only. No connection, credential, migration or restore API.
import { isDeepStrictEqual } from "node:util";
export type SyntheticRecoveryEvidence = Readonly<{
  formatVersion: 1;
  scope: "public-application";
  migrationFiles: readonly { filename: string; sha256: string }[];
  catalog: unknown;
}>;
// The reference must be independently selected, never learned from an archive.
// This proves only equality of supplied evidence, not archive provenance/freshness.
export function acceptSyntheticRecovery(
  candidate: unknown,
  reference: SyntheticRecoveryEvidence,
) {
  if (!isDeepStrictEqual(candidate, reference))
    throw new Error(
      "Recovery evidence refused: scope, version or catalog mismatch",
    );
  return Object.freeze({
    syntheticEvidenceMatched: true,
    realRecoveryReady: false,
  });
}
