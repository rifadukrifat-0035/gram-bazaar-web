import fs from "node:fs/promises";

const envPath = ".env.local";
const source = await fs.readFile(envPath, "utf8");
const match = source.match(/^DATABASE_URL=(.*)$/m);

if (!match || match[1].includes("<enter-password>")) {
  throw new Error(
    "Set a Supabase DATABASE_URL with <enter-password> as its password placeholder in .env.local first.",
  );
}

const databaseUrl = new URL(match[1]);
process.stdout.write("Supabase database password: ");
process.stdin.setRawMode?.(true);
process.stdin.resume();

let password = "";
for await (const chunk of process.stdin) {
  for (const character of chunk.toString()) {
    if (character === "\u0003") process.exit(130);
    if (character === "\r" || character === "\n") break;
    if (character === "\u007f") password = password.slice(0, -1);
    else password += character;
  }
  if (chunk.toString().includes("\n") || chunk.toString().includes("\r")) break;
}
process.stdin.setRawMode?.(false);
process.stdout.write("\n");

if (!password) throw new Error("Database password cannot be empty.");
databaseUrl.password = password;
await fs.writeFile(
  envPath,
  source.replace(/^DATABASE_URL=.*$/m, `DATABASE_URL=${databaseUrl.toString()}`),
  { mode: 0o600 },
);
console.log("Supabase DATABASE_URL updated without printing the password.");
