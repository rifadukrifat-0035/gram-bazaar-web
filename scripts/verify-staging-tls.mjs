import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import tls from "node:tls";
import { runtimeDatabasePoolConfig } from "../lib/db-connection.ts";

const dir = mkdtempSync(path.join(tmpdir(), "gram-staging-tls-"));
const run = (args) => execFileSync("openssl", args, { cwd: dir, stdio: "ignore" });
try {
  run(["req","-x509","-newkey","rsa:2048","-nodes","-days","1",
    "-subj","/CN=Gram Bazaar Synthetic CA","-keyout","ca.key","-out","ca.crt"]);
  run(["req","-newkey","rsa:2048","-nodes","-subj","/CN=localhost",
    "-keyout","server.key","-out","server.csr"]);
  writeFileSync(path.join(dir, "server.ext"), "subjectAltName=DNS:localhost\n", { mode: 0o600 });
  run(["x509","-req","-in","server.csr","-CA","ca.crt","-CAkey","ca.key",
    "-CAcreateserial","-days","1","-out","server.crt","-extfile","server.ext"]);

  const ca = readFileSync(path.join(dir, "ca.crt"));
  const key = readFileSync(path.join(dir, "server.key"));
  const cert = readFileSync(path.join(dir, "server.crt"));
  const server = tls.createServer({ key, cert }, (socket) => socket.end("ok"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Synthetic TLS listener failed");

  const runtimeTls = (hostname) => runtimeDatabasePoolConfig({
    NODE_ENV: "production",
    DATABASE_URL: `postgresql://${hostname}:${address.port}/test?sslmode=verify-full`,
    DATABASE_RUNTIME_MODE: "serverless-transaction-pooler",
    DATABASE_CA_CERT: ca.toString("utf8").trim().replaceAll("\n", "\\n"),
  }).ssl;
  const connect = (options) => new Promise((resolve, reject) => {
    const socket = tls.connect({
      ...options,
      host: "127.0.0.1",
      port: address.port,
    });
    socket.once("secureConnect", () => {
      const authorized = socket.authorized;
      socket.destroy();
      resolve(authorized);
    });
    socket.once("error", reject);
  });

  try {
    const options = runtimeTls("localhost");
    assert.equal(await connect(options), true);
    await assert.rejects(connect(runtimeTls("wrong.synthetic-domain.org")), {
      code: "ERR_TLS_CERT_ALTNAME_INVALID",
    });
    await assert.rejects(connect({ ...options, ca: undefined }), {
      code: "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  console.log("PASS synthetic TLS CA trust + hostname mismatch + untrusted CA refusal");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
