// Accept standard dev-server host/port options, including the managed preview CLI.
import { spawn } from "node:child_process";
const raw = process.argv.slice(2);
if (raw.includes("--strictPort")) {
  await import("./preview.mjs");
} else {
  const args = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === "--strictPort") continue;
    args.push(raw[i] === "--host" ? "--hostname" : raw[i]);
  }
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "dev", "frontend", "--webpack", ...args],
    { stdio: "inherit" },
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => child.kill(signal));
  child.on("exit", (code) => process.exit(code || 0));
}
