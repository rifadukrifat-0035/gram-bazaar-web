import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { initialize, query, close } from "../lib/db";
import { hash } from "../lib/auth";
import { GET } from "../app/api/[...path]/route";

let dir: string;
const token = "synthetic-finalization-session";
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "gram-final-privacy-"));
  process.env.DATA_DIR = dir;
  delete process.env.DATABASE_URL;
  await initialize();
  await query(
    "INSERT INTO users(id,email,name,password,addresses) VALUES('imported-customer','imported@example.test','Demo Customer','unusable',$1)",
    [
      JSON.stringify([
        "পুরোনো নমুনা ঠিকানা",
        {
          address: "Imported",
          internal_memo: "PRIVATE-ADDRESS-CANARY",
          cost: 100,
        },
        null,
        123,
        "Legacy demo address",
      ]),
    ],
  );
  await query(
    "INSERT INTO sessions(token,user_id,expires_at) VALUES($1,'imported-customer',now()+interval '1 day')",
    [hash(token)],
  );
});
after(async () => {
  await close();
  await rm(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});
test("R6D imported address metadata never crosses me, account or portable export boundaries; legacy strings remain stored", async () => {
  for (const route of ["auth/me", "account", "account/privacy/export"]) {
    const response = await GET(
      new Request("http://localhost/api/" + route, {
        headers: { Cookie: "gram_session=" + token },
      }),
      { params: Promise.resolve({ path: route.split("/") }) },
    );
    assert.equal(response.status, 200);
    const data = await response.json();
    const addresses =
      route === "account/privacy/export"
        ? data.account.addresses
        : data.user.addresses;
    assert.deepEqual(addresses, ["পুরোনো নমুনা ঠিকানা", "Legacy demo address"]);
    assert(!JSON.stringify(data).includes("PRIVATE-ADDRESS-CANARY"));
  }
  const stored = (
    await query("SELECT addresses FROM users WHERE id='imported-customer'")
  ).rows[0].addresses;
  assert.equal(
    stored[1].internal_memo,
    "PRIVATE-ADDRESS-CANARY",
    "projection must not erase stored data",
  );
});
