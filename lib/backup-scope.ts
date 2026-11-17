// Explicitly narrow proposed scope; managed schemas need a separate recovery design.
export const BACKUP_SCOPE = Object.freeze({
  public: "included",
  auth: "requires-additional-investigation",
  storageMetadata: "requires-additional-investigation",
  customSchemasAndExtensions: "requires-additional-investigation",
  rolesAndPrivileges: "requires-separately-controlled-export",
  storageObjectBytes: "requires-separately-controlled-export",
  externalProviderConfiguration: "not-covered",
  applicationEnvironment: "not-covered",
} as const);
export function reportBackupScope() {
  return { scope: BACKUP_SCOPE, completeSupabaseRecovery: false } as const;
}
