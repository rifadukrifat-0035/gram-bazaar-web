// R6: migration/backup/restore rehearsal uses a newly created, network-disabled,
// tmpfs-backed PostgreSQL container. It never reads .env or a remote DATABASE_URL.
// Only this script's named disposable container is stopped and removed.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";

const dockerEnv = { ...process.env };
for (const key of ["DOCKER_HOST", "DOCKER_CONTEXT", "DOCKER_TLS",
  "DOCKER_TLS_VERIFY", "DOCKER_CERT_PATH"]) delete dockerEnv[key];
const docker = (args, options = {}) => execFileSync("docker",
  ["--host=unix:///var/run/docker.sock", ...args],
  { encoding: "utf8", env: dockerEnv, ...options });
const name = "gram-r6-owned-pg-" + randomUUID();
let created = false;
const psql = (sql, db = "postgres") => docker([
  "exec", "-i", name, "psql", "-X", "-qAt",
  "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", db
], { input: sql, stdio: ["pipe", "pipe", "pipe"], timeout: 30000 });
function verify(mode) {
  const url = "postgresql://postgres@localhost/" +
    (mode === "upgrade" ? "postgres" : "r6_restore") +
    "?host=/var/run/postgresql";
  docker(["exec", "--workdir", "/app",
    "-e", "NODE_ENV=test",
    "-e", "R6_PG_MODE=" + mode,
    "-e", "R6_PG_DISPOSABLE=owned-network-none",
    "-e", "DATABASE_URL=" + url,
    name, "/runtime/node", "--import", "tsx",
    "scripts/verify-r6-postgres.ts"
  ], { timeout: 90000, stdio: "inherit" });
}
try {
  const mounts = ["lib", "migrations", "node_modules",
    "package.json", "tsconfig.json", "scripts/verify-r6-postgres.ts", "scripts/migrate.ts"];
  const mountArgs = mounts.flatMap((f) => ["--mount",
    "type=bind,src=" + path.resolve(f) + ",dst=/app/" + f + ",readonly"]);
  docker(["run", "--detach", "--name", name, "--network", "none",
    "--tmpfs", "/var/lib/postgresql/data",
    "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
    ...mountArgs, "--mount",
    "type=bind,src=" + process.execPath + ",dst=/runtime/node,readonly",
    "postgres:17-bookworm"
  ]);
  created = true;
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      // postgres:17's entrypoint temporarily starts a bootstrap server,
      // then shuts it down. Check the *final* PID 1 PostgreSQL process and
      // an actual SQL query to avoid accepting that transient readiness.
      docker(["exec", name, "sh", "-c",
        'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres >/dev/null'
      ], { stdio: "ignore" });
      psql("SELECT 1");
      ready = true; break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  if (!ready) throw new Error("Owned disposable PostgreSQL failed to start");
  const migrations = readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort();
  for (const file of migrations) psql(readFileSync("migrations/" + file, "utf8"));
  psql([
    "INSERT INTO categories VALUES('r6','R6','আর৬');",
    "INSERT INTO users(id,email,name,password) VALUES('r6_legacy_user','r6-legacy@example.test','Legacy Fixture','unused');",
    "INSERT INTO sessions(token,user_id,expires_at) VALUES('r6-legacy-session','r6_legacy_user',now()+interval '1 day');",
    "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock,reserved,image,gallery) VALUES('r6_legacy_product','R6-LEGACY','Legacy','লিগেসি','Test','টেস্ট','r6',30000,15000,2000,500,'/liquid.svg','[{\"url\":\"/mango.svg\"}]'::jsonb);",
    "INSERT INTO orders(id,token_hash,request_key,request_hash,user_id,customer,items,subtotal,shipping,total,method) VALUES('GB-R6-LEGACY','test','r6-key','r6-hash','r6_legacy_user','{}','[]',15000,0,15000,'home');",
    "INSERT INTO staff_mfa(user_id,secret_ciphertext,enabled,last_step) VALUES('r6_legacy_user','synthetic-fixture-only',true,40);",
    "INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES('r6_legacy_user','" + "f".repeat(64) + "');"
  ].join("\n"));
  verify("upgrade");
  // Use the actual PostgreSQL binary backup and restore on the *same*
  // network-disabled container; no files or business records leave it.
  docker(["exec", name, "pg_dump", "-U", "postgres",
    "-d", "postgres", "-Fc", "-f", "/tmp/r6_backup.dump"]);
  docker(["exec", "--workdir", "/app", name, "/runtime/node", "--import", "tsx", "--input-type=module", "-e", "import {randomBytes,createHash} from \"node:crypto\";\nimport {readFile,writeFile,stat} from \"node:fs/promises\";\nimport assert from \"node:assert/strict\";\nimport {encryptBackupFile,decryptBackupFile} from \"./lib/backup-file.ts\";\nconst key=randomBytes(32),source=\"/tmp/r6_backup.dump\",sealed=\"/tmp/r6_backup.encrypted\",verified=\"/tmp/r6_verified.dump\";\nawait encryptBackupFile(source,sealed,key);\nawait decryptBackupFile(sealed,verified,key);\nconst digest=async f=>createHash(\"sha256\").update(await readFile(f)).digest(\"hex\");\nassert.equal(await digest(source),await digest(verified));\nconst bad=await readFile(sealed);bad[21]^=1;await writeFile(\"/tmp/r6_tampered.encrypted\",bad,{mode:0o600});\nawait assert.rejects(decryptBackupFile(\"/tmp/r6_tampered.encrypted\",\"/tmp/r6_unverified.dump\",key));\nawait assert.rejects(stat(\"/tmp/r6_unverified.dump\"),{code:\"ENOENT\"});\nconsole.log(\"PASS real archive AES-GCM round-trip/hash and tamper refusal before restore mutation\");"], {timeout:30000,stdio:"inherit"});
  docker(["exec", name, "createdb", "-U", "postgres", "r6_restore"]);
  docker(["exec", name, "pg_restore", "--exit-on-error",
    "-U", "postgres", "-d", "r6_restore", "/tmp/r6_verified.dump"]);
  verify("restore");
  console.log("PASS R6C ephemeral PostgreSQL upgrade + actual pg_dump/pg_restore");
} finally {
  if (created) docker(["rm", "--force", name], { stdio: "ignore" });
}
