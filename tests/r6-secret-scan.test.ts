import { test } from "node:test";
import assert from "node:assert/strict";
import {detectSecretCategories,isTrackedSecretEnvFile,isTrackedPrivateCredentialFile} from "../scripts/scan-committed-secrets";
test("R6G scanner rejects tracked credential env files, not example templates",()=>{
  assert.equal(isTrackedPrivateCredentialFile("owner-access.json"),true);
  assert.equal(isTrackedPrivateCredentialFile("private/owner-access.json"),true);
  for(const p of [".env",".env.local","config/.env.production.local"])
    assert.equal(isTrackedSecretEnvFile(p),true,p);
  for(const p of [".env.example","config/.env.local.sample","README.md"])
    assert.equal(isTrackedSecretEnvFile(p),false,p);
});
test("R6G scanner detects high-confidence token and PEM signatures without real secrets",()=>{
  const synthetic=[
    "-----BEGIN "+"OPENSSH PRIVATE KEY-----",
    "AKIA"+("A".repeat(16)),
    "ghp_"+("a".repeat(40)),
    "github_pat_"+("A".repeat(64)),
    "sb_secret_"+("a".repeat(25)),
    "sk_live_"+("b".repeat(24)),
  ];
  for(const value of synthetic) assert(detectSecretCategories(value).length>0);
  assert.deepEqual(detectSecretCategories("Never check in MFA_ENCRYPTION_KEY; use provider vault"),[]);
});
