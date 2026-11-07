import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { initialize, query, close } from "../lib/db";
import { passwordHashAsync } from "../lib/auth";
import { seedDemo } from "../lib/seed";

try {
  const dir = process.env.DATA_DIR ?? "",
    root = fs.realpathSync(os.tmpdir()),
    resolved = fs.realpathSync(dir),
    ownedRoot = path.dirname(resolved);
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.OWNER_PREVIEW !== "true" ||
    process.env.DATABASE_URL ||
    process.env.MIGRATION_DATABASE_URL ||
    process.env.E2E_ISOLATED === "true" ||
    path.dirname(ownedRoot) !== root ||
    dir !== resolved ||
    path.basename(dir) !== "database" ||
    !path.basename(ownedRoot).startsWith("gram-bazaar-owner-preview-") ||
    fs.readFileSync(path.join(ownedRoot, ".owned-by-owner-preview"), "utf8") !==
      "gram-bazaar-owner-preview\n"
  )
    throw new Error("Unsafe preview setup");
  const owner = process.env.PREVIEW_OWNER_PASSWORD,
    customer = process.env.PREVIEW_CUSTOMER_PASSWORD;
  if (!owner || !customer || owner.length < 24 || customer.length < 24)
    throw new Error("Missing disposable credentials");
  await initialize();
  await seedDemo({ query });
  for (const [role, email, name, password] of [
    ["owner", "owner@preview.example.test", "Demo Owner", owner],
    ["customer", "customer@preview.example.test", "Demo Customer", customer],
  ])
    await query(
      "INSERT INTO users(id,email,name,password,role) VALUES($1,$2,$3,$4,$5)",
      [randomUUID(), email, name, await passwordHashAsync(password), role],
    );
  // Remove real source business contact values from this ephemeral review DB.
  await query(
    "UPDATE settings SET value=value || $1::jsonb WHERE key='content'",
    [
      JSON.stringify({
        phone: "+880 0000 000000",
        email: "preview@example.test",
        announcement_en:
          "PRIVATE DEMO — synthetic data; no real orders or payments",
        announcement_bn:
          "ব্যক্তিগত ডেমো — নমুনা তথ্য; বাস্তব অর্ডার বা পেমেন্ট নয়",
      }),
    ],
  );
  console.log("Synthetic owner preview catalogue/accounts ready.");
  await close();
} catch {
  console.error(
    "Owner preview setup refused or failed; only an owned disposable development database is permitted",
  );
  process.exitCode = 1;
}
