// Optional integration check. Creates/removes only its own network-disabled container.
// Never reads DATABASE_URL, .env files, production credentials or existing databases.
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
const dockerEnv = { ...process.env };
for (const name of [
  "DOCKER_HOST",
  "DOCKER_CONTEXT",
  "DOCKER_TLS",
  "DOCKER_TLS_VERIFY",
  "DOCKER_CERT_PATH",
])
  delete dockerEnv[name];
const args = ["--host=unix:///var/run/docker.sock"];
const run = (argv, options = {}) =>
  execFileSync("docker", [...args, ...argv], {
    encoding: "utf8",
    env: dockerEnv,
    ...options,
  });
const name = "gram-r3-pg-" + randomUUID();
const psqlArgs = (db = "postgres") => [
  "exec",
  "-i",
  name,
  "psql",
  "-X",
  "-qAt",
  "-v",
  "ON_ERROR_STOP=1",
  "-U",
  "postgres",
  "-d",
  db,
];
const sql = (text, db = "postgres") =>
  run(psqlArgs(db), { input: text, stdio: ["pipe", "pipe", "pipe"] });
const files = readdirSync("backend/migrations")
  .filter((f) => f.endsWith(".sql"))
  .sort();
const migration = (f) => readFileSync("backend/migrations/" + f, "utf8");
let created = false;
try {
  run([
    "run",
    "--detach",
    "--name",
    name,
    "--network",
    "none",
    "--tmpfs",
    "/var/lib/postgresql/data",
    "-e",
    "POSTGRES_HOST_AUTH_METHOD=trust",
    "postgres:17-bookworm",
  ]);
  created = true;
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      run(
        [
          "exec",
          name,
          "sh",
          "-c",
          'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres',
        ],
        { stdio: "ignore" },
      );
      ready = true;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  if (!ready) throw new Error("Disposable PostgreSQL did not become ready");
  console.log(
    "Isolated PostgreSQL version:",
    sql("SHOW server_version").trim(),
  );
  sql(
    files
      .filter((f) => f < "004")
      .map(migration)
      .join("\n"),
  );
  sql(`INSERT INTO categories VALUES('test','Test','পরীক্ষা');
 INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,stock,reserved,image)
 VALUES('legacy','LEGACY','Legacy','পুরোনো','Test','পরীক্ষা','test',100,2000,500,'/liquid.svg');`);
  sql(
    files
      .filter((f) => f >= "004")
      .map(migration)
      .join("\n"),
  );
  sql(`DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM products WHERE id='legacy' AND gallery='[]'::jsonb AND image='/liquid.svg' AND stock=2000 AND reserved=500) THEN RAISE EXCEPTION 'Legacy preservation failed';END IF;END $$;
 UPDATE products SET gallery='[{"url":"/mango.svg","alt_bn":"আমের দৃশ্য","alt_en":"Mango view"}]'::jsonb WHERE id='legacy';`);
  sql(files.map(migration).join("\n"));
  sql(
    `DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM products WHERE id='legacy' AND jsonb_array_length(gallery)=1 AND image='/liquid.svg' AND stock=2000 AND reserved=500) THEN RAISE EXCEPTION 'Repeat migration lost data';END IF;END $$;`,
  );
  sql("CREATE DATABASE fresh_r3");
  sql(files.map(migration).join("\n"), "fresh_r3");
  sql(
    `DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='gallery' AND is_nullable='NO') THEN RAISE EXCEPTION 'Fresh migration failed';END IF;END $$;`,
    "fresh_r3",
  );
  console.log(
    "PASS: fresh/repeated migrations and legacy image/stock/reservation/gallery preservation",
  );
  sql(`INSERT INTO media(id,mime,data,created_at) VALUES
 ('z-old','image/png','aGVsbG8=','2026-01-01T00:00:00.000001Z'),
 ('a-new','image/png','aGVsbG8=','2026-01-01T00:00:00.000003Z'),
 ('b-tie','image/png','aGVsbG8=','2026-01-01T00:00:00.000002Z'),
 ('c-tie','image/png','aGVsbG8=','2026-01-01T00:00:00.000002Z'),
 ('z-null','image/png','aGVsbG8=',NULL),('a-null','image/png','aGVsbG8=',NULL);`);
  const order = sql(
    "SELECT id FROM media ORDER BY COALESCE(created_at,'-infinity'::timestamptz) DESC,id DESC",
  )
    .trim()
    .split("\n");
  if (
    JSON.stringify(order) !==
    JSON.stringify(["a-new", "c-tie", "b-tie", "z-old", "z-null", "a-null"])
  )
    throw new Error("PostgreSQL chronology differs");
  const micro = sql(
    `SELECT to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') FROM media WHERE id='a-new'`,
  ).trim();
  if (micro !== "2026-01-01T00:00:00.000003Z")
    throw new Error("Microsecond loss");
  const remaining = sql(
    `SELECT id FROM media WHERE (COALESCE(created_at,'-infinity'::timestamptz),id)<('2026-01-01T00:00:00.000002Z'::timestamptz,'c-tie') ORDER BY COALESCE(created_at,'-infinity'::timestamptz) DESC,id DESC`,
  )
    .trim()
    .split("\n");
  if (
    JSON.stringify(remaining) !==
    JSON.stringify(["b-tie", "z-old", "z-null", "a-null"])
  )
    throw new Error("Keyset boundary failure");
  if (
    sql(
      `SELECT length(regexp_replace(split_part(data,'=',1),'[^A-Za-z0-9+/_-]','','g'))*3/4 FROM media WHERE id='a-new'`,
    ).trim() !== "5"
  )
    throw new Error("Metadata byte count differs");
  const plan = sql(
    `SET enable_seqscan=off; EXPLAIN SELECT id FROM media WHERE (COALESCE(created_at,'-infinity'::timestamptz),id)<('2026-01-01T00:00:00.000002Z'::timestamptz,'c-tie') ORDER BY COALESCE(created_at,'-infinity'::timestamptz) DESC,id DESC LIMIT 12;`,
  );
  if (!plan.includes("media_created_id_idx"))
    throw new Error("Composite index path unavailable");
  console.log(
    "PASS: chronology, equal timestamps, nulls, microseconds, keyset boundaries, byte count and index capability",
  );
  sql(`INSERT INTO settings VALUES('content','{"message":"base"}'::jsonb);`);
  const a = spawn("docker", [...args, ...psqlArgs()], {
    env: dockerEnv,
    stdio: ["pipe", "pipe", "pipe"],
  });
  let output = "",
    errors = "";
  a.stderr.on("data", (b) => (errors += b));
  const complete = new Promise((resolve, reject) => {
    a.on("error", reject);
    a.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(errors)),
    );
  });
  const locked = new Promise((resolve, reject) => {
    a.stdout.on("data", (b) => {
      output += b;
      if (output.includes("LOCKED")) resolve();
    });
    a.on("exit", () => {
      if (!output.includes("LOCKED"))
        reject(new Error(errors || "No lock confirmation"));
    });
  });
  a.stdin.end(
    `BEGIN; SELECT value FROM settings WHERE key='content' FOR UPDATE; SELECT 'LOCKED'; SELECT pg_sleep(1); UPDATE settings SET value='{"message":"admin-a"}'::jsonb WHERE key='content'; COMMIT;`,
  );
  await locked;
  const b = sql(
    `BEGIN; SELECT CASE WHEN value='{"message":"base"}'::jsonb THEN 'STALE_ACCEPTED' ELSE 'STALE_REJECTED' END FROM settings WHERE key='content' FOR UPDATE; COMMIT;`,
  );
  await complete;
  if (!b.includes("STALE_REJECTED"))
    throw new Error(
      "PostgreSQL snapshot compare did not detect waiting writer",
    );
  if (
    sql("SELECT value->>'message' FROM settings WHERE key='content'").trim() !==
    "admin-a"
  )
    throw new Error("CMS update lost");
  console.log(
    "PASS: two independent PostgreSQL sessions detect stale content after row-lock wait; winning content preserved",
  );
  console.log(
    "PostgreSQL SQL compatibility checks complete; application pg.Pool/production deployment are separate gates.",
  );
} finally {
  if (created) run(["rm", "--force", name], { stdio: "ignore" });
}
