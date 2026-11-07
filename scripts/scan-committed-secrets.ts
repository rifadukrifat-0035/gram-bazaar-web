import { execFileSync } from "node:child_process";
import { readFileSync, lstatSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Offline high-confidence signatures. Never print matched material.
const signatures = [
  { label:"private key PEM", rx:/-----BEGIN (?:OPENSSH |RSA |EC |DSA |ENCRYPTED )?PRIVATE KEY-----/ },
  { label:"AWS access identifier", rx:/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/ },
  { label:"GitHub token", rx:/\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { label:"GitHub fine-grained token", rx:/\bgithub_pat_[A-Za-z0-9_]{60,}\b/ },
  { label:"Supabase secret key", rx:/\bsb_secret_[A-Za-z0-9_-]{20,}\b/ },
  { label:"payment live secret", rx:/\bsk_live_[A-Za-z0-9]{20,}\b/ },
];
const textExtensions = new Set([
  ".md",".mdx",".ts",".tsx",".js",".jsx",".mjs",".cjs",".json",".yml",
  ".yaml",".toml",".sql",".css",".html",".svg",".txt",".sh",".py",".xml",
]);
export function isTrackedSecretEnvFile(file:string):boolean {
  const name=path.posix.basename(file.replaceAll("\\","/"));
  return /^\.env(?:\.[\w-]+)*$/.test(name) &&
    !/\.(example|sample|template|dist)$/.test(name);
}
export function isTrackedPrivateCredentialFile(file:string):boolean {
  return isTrackedSecretEnvFile(file) || path.posix.basename(file.replaceAll("\\","/"))==="owner-access.json";
}
export function detectSecretCategories(contents:string):string[] {
  return signatures.filter(x=>x.rx.test(contents)).map(x=>x.label);
}
export function scanCommittedFiles(root:string):{file:string;kind:string}[] {
  const tracked=execFileSync("git",["ls-files","--cached","-z"],{
    cwd:root,encoding:"utf8",maxBuffer:16*1024*1024,
  }).split("\u0000").filter(Boolean);
  const findings:{file:string;kind:string}[]=[];
  for(const relative of tracked) {
    if(isTrackedPrivateCredentialFile(relative))
      findings.push({file:relative,kind:"tracked private credential file"});
    const ext=path.extname(relative).toLowerCase();
    if(!textExtensions.has(ext) && !path.basename(relative).startsWith(".env")) continue;
    let raw:Buffer;
    try {
      const full=path.join(root,relative);
      const stat=lstatSync(full);
      if(!stat.isFile() || stat.isSymbolicLink()) continue;
      raw=readFileSync(full);
    } catch {
      findings.push({file:relative,kind:"unreadable tracked text file"});
      continue;
    }
    if(raw.includes(0)) continue; // binary files are not text
    for(const kind of detectSecretCategories(raw.toString("utf8")))
      findings.push({file:relative,kind});
  }
  return findings;
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
  try {
    const findings=scanCommittedFiles(root);
    for(const {file,kind} of findings)
      console.error("[R6 offline scan] "+file+": "+kind);
    if(findings.length) process.exitCode=1;
    else console.log("PASS offline high-confidence tracked-file secret scan");
  } catch {
    console.error("[R6 offline scan] repository scan failed");
    process.exitCode=1;
  }
}
