// A production-mode local preview avoids depending on development HMR transport.
import { spawn } from "node:child_process";
const raw = process.argv.slice(2),
  args = [];
for (let i = 0; i < raw.length; i++) {
  if (raw[i] === "--strictPort") continue;
  args.push(raw[i] === "--host" ? "--hostname" : raw[i]);
}
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "frontend", ...args],
  { stdio: "inherit", env: { ...process.env, ALLOW_LOCAL_DB: "true" } },
);
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => child.kill(s));
child.on("exit", (c) => process.exit(c || 0));
