import {seedDemo} from "../lib/seed";
import { initialize, query, close } from "../lib/db";
import { passwordHash } from "../lib/auth";
import { randomUUID } from "node:crypto";
async function main() {
  if (process.env.NODE_ENV === "production" ||
      (process.env.DATABASE_URL && process.env.DATABASE_URL !== "e2e-isolation-disabled"))
    throw new Error("Demo setup is restricted to local PGlite and owned E2E databases");
  await initialize();
  await seedDemo({query});
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    if (process.env.ADMIN_PASSWORD.length < 14)
      throw new Error("Admin password must have 14+ characters");
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name,password=EXCLUDED.password,role=EXCLUDED.role",
      [
        randomUUID(),
        process.env.ADMIN_EMAIL.toLowerCase(),
        "Owner",
        passwordHash(process.env.ADMIN_PASSWORD),
        "owner",
      ],
    );
    console.log("Owner configured.");
  }
  if (process.env.E2E_ISOLATED === "true" && process.env.E2E_STAFF_PASSWORD) {
    for (const [email, role] of [
      ["e2e-inventory@example.test", "inventory"],
      ["e2e-orders@example.test", "orders"],
      ["e2e-admin@example.test", "admin"],
      ...["a", "b", "c", "d", "e", "f"].map(part => ["r5" + part + "-admin@example.test", "admin"]),
    ]) {
      await query(
        "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO UPDATE SET password=EXCLUDED.password,role=EXCLUDED.role",
        [
          randomUUID(),
          email,
          role === "inventory" ? "Inventory Test Staff" : role === "admin" ? "Admin Test Staff" : "Orders Test Staff",
          passwordHash(process.env.E2E_STAFF_PASSWORD),
          role,
        ],
      );
    }
  }
  console.log("Schema and explicitly marked demo catalogue ready.");
  await close();
}
main().catch((e) => {
  void e;
  console.error("Local/demo setup refused or failed; review isolated configuration and migration status.");
  process.exit(1);
});
