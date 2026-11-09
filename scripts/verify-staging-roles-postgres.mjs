import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const env = { ...process.env };
for (const key of ["DOCKER_HOST","DOCKER_CONTEXT","DOCKER_TLS","DOCKER_TLS_VERIFY","DOCKER_CERT_PATH"])
  delete env[key];
const name = "gram-staging-role-pg-" + randomUUID();
const docker = (args, options = {}) => execFileSync(
  "docker",
  ["--host=unix:///var/run/docker.sock", ...args],
  { encoding: "utf8", env, ...options },
);
let created = false;
const psql = (sql, role = "postgres") => docker([
  "exec","-i",name,"psql","-X","-qAt","-v","ON_ERROR_STOP=1",
  "-U","postgres","-d","postgres",
  "-c", role === "postgres" ? sql : `SET ROLE ${role}; ${sql}`,
], { stdio: ["ignore","pipe","pipe"], timeout: 30000 });

try {
  docker(["run","--detach","--name",name,"--network","none",
    "--tmpfs","/var/lib/postgresql/data",
    "-e","POSTGRES_HOST_AUTH_METHOD=trust",
    "postgres:17-bookworm"]);
  created = true;
  let ready = false;
  for (let i=0;i<100;i++) {
    try {
      docker(["exec",name,"sh","-c",
        'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres >/dev/null'
      ], { stdio:"ignore" });
      psql("SELECT 1");
      ready = true;
      break;
    } catch {
      await new Promise(r=>setTimeout(r,200));
    }
  }
  if (!ready) throw new Error("Disposable PostgreSQL failed to start");
  psql(`
    CREATE ROLE gram_migrator NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
    CREATE ROLE gram_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
    CREATE SCHEMA gram_app AUTHORIZATION gram_migrator;
    SET ROLE gram_migrator;
    CREATE TABLE gram_app.role_probe(id integer primary key, owner_name text not null);
    ALTER TABLE gram_app.role_probe ENABLE ROW LEVEL SECURITY;
    RESET ROLE;
    GRANT USAGE ON SCHEMA gram_app TO gram_runtime;
    GRANT SELECT,INSERT,UPDATE,DELETE ON gram_app.role_probe TO gram_runtime;
    CREATE POLICY runtime_owned_rows ON gram_app.role_probe
      FOR ALL TO gram_runtime
      USING (owner_name = current_user)
      WITH CHECK (owner_name = current_user);
    INSERT INTO gram_app.role_probe VALUES (1,'postgres'),(2,'gram_runtime');
  `);
  const visible = psql("SELECT string_agg(id::text, ',' ORDER BY id) FROM gram_app.role_probe;", "gram_runtime").trim();
  if (visible !== "2") throw new Error("Runtime RLS policy did not restrict rows");
  let ddlDenied = false;
  try { psql("CREATE TABLE gram_app.runtime_must_not_ddl(id integer);", "gram_runtime"); }
  catch { ddlDenied = true; }
  if (!ddlDenied) throw new Error("Runtime role unexpectedly received DDL");
  psql("ALTER TABLE gram_app.role_probe ADD COLUMN migration_marker boolean default false;", "gram_migrator");
  const runtimeFlags = psql("SELECT rolsuper||':'||rolcreatedb||':'||rolcreaterole FROM pg_roles WHERE rolname='gram_runtime';").trim();
  if (runtimeFlags !== "false:false:false") throw new Error("Runtime role is privileged");
  console.log("PASS disposable least-privilege runtime + migrator ownership + RLS denial + DDL denial");
} finally {
  if (created) docker(["rm","--force",name], { stdio:"ignore" });
}
