import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const root = process.argv[2];
if (!root) throw new Error("Usage: node scripts/report-r7g-js-size.mjs <chunk-directory>");

async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const output = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) output.push(...(await files(path)));
    else if (entry.isFile() && entry.name.endsWith(".js")) output.push(path);
  }
  return output;
}

const paths = (await files(root)).sort();
let rawBytes = 0;
let gzipBytes = 0;
for (const path of paths) {
  const bytes = await readFile(path);
  rawBytes += bytes.byteLength;
  gzipBytes += gzipSync(bytes, { level: 9 }).byteLength;
}
process.stdout.write(
  JSON.stringify(
    {
      chunkDirectory: root,
      files: paths.length,
      rawBytes,
      gzipBytes,
    },
    null,
    2,
  ) + "\n",
);
