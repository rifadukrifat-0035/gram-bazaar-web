import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import tls from "node:tls";

const dir = mkdtempSync(path.join(tmpdir(), "gram-staging-tls-"));
const run = (args) => execFileSync("openssl", args, { cwd: dir, stdio: "ignore" });
try {
  run(["req","-x509","-newkey","rsa:2048","-nodes","-days","1",
    "-subj","/CN=Gram Bazaar Synthetic CA","-keyout","ca.key","-out","ca.crt"]);
  run(["req","-newkey","rsa:2048","-nodes","-subj","/CN=localhost",
    "-keyout","server.key","-out","server.csr"]);
  run(["x509","-req","-in","server.csr","-CA","ca.crt","-CAkey","ca.key",
    "-CAcreateserial","-days","1","-out","server.crt",
    "-extfile","/dev/stdin"], { input: "subjectAltName=DNS:localhost\n" });
} catch (error) {
  // Some OpenSSL builds do not accept /dev/stdin through execFileSync args.
  const ext = path.join(dir, "server.ext");
  execFileSync("sh", ["-c", `printf 'subjectAltName=DNS:localhost\\n' > "${ext}"`]);
  run(["x509","-req","-in","server.csr","-CA","ca.crt","-CAkey","ca.key",
    "-CAcreateserial","-days","1","-out","server.crt","-extfile",ext]);
}
const ca = readFileSync(path.join(dir, "ca.crt"));
const key = readFileSync(path.join(dir, "server.key"));
const cert = readFileSync(path.join(dir, "server.crt"));

const server = tls.createServer({ key, cert }, (socket) => socket.end("ok"));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();

const connect = (servername, trust) => new Promise((resolve, reject) => {
  const socket = tls.connect({
    host: "127.0.0.1",
    port,
    servername,
    ca: trust ? ca : undefined,
    rejectUnauthorized: true,
  });
  socket.once("secureConnect", () => {
    socket.destroy();
    resolve();
  });
  socket.once("error", reject);
});

await connect("localhost", true);
await assert.rejects(connect("wrong.synthetic-domain.org", true));
await assert.rejects(connect("localhost", false));
server.close();
rmSync(dir, { recursive: true, force: true });
console.log("PASS synthetic TLS CA trust + hostname mismatch + untrusted CA refusal");
