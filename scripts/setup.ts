import {seedDemo} from "../lib/seed";
import { initialize, query, close } from "../lib/db";
import { passwordHash } from "../lib/auth";
import { randomUUID } from "node:crypto";
async function main() {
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
  console.log("Schema and explicitly marked demo catalogue ready.");
  await close();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
