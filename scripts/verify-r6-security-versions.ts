import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// This is a scoped guard against known Oct-2026 RSC/Image advisories, not
// a general substitute for a full dependency vulnerability database scan.
type Entry={version?:string};
export type LockManifest={lockfileVersion?:number;packages?:Record<string,Entry>};
const floors=[
  ["node_modules/next","16.4.1"],
  ["node_modules/react","19.3.1"],
  ["node_modules/react-dom","19.3.1"],
  ["node_modules/sharp","0.35.5"],
] as const;
function stableParts(version:string):number[]|null {
  const match=/^(\d+)\.(\d+)\.(\d+)(?:\+[A-Za-z0-9.-]+)?$/.exec(version);
  return match ? [Number(match[1]),Number(match[2]),Number(match[3])] : null;
}
function meetsFloor(version:string,floor:string):boolean {
  const a=stableParts(version), b=stableParts(floor);
  if(!a||!b) return false; // reject prereleases and unexpected syntax
  for(let i=0;i<3;i++){
    if(a[i]>b[i])return true;
    if(a[i]<b[i])return false;
  }
  return true;
}
export function checkKnownSecurityFloors(lock:LockManifest):string[]{
  const packages=lock.packages??{},issues:string[]=[];
  if(lock.lockfileVersion!==3)issues.push("unsupported or missing lockfileVersion");
  for(const [name,floor] of floors){
    const found=packages[name]?.version;
    if(!found || !meetsFloor(found,floor))
      issues.push(name+" below verified minimum "+floor+" or missing/unstable");
  }
  // If RSC transport packages are separately locked, prevent reintroducing
  // the Oct 2026 RCE-affected 19.3.0 or older builds. Next also vendors RSC;
  // its own pinned floor above is therefore essential.
  for(const [name,entry] of Object.entries(packages)){
    if(/(?:^|\/)react-server-dom-(?:webpack|turbopack|parcel)$/.test(name) &&
      (!entry.version || !meetsFloor(entry.version,"19.3.1")))
      issues.push(name+" below verified minimum 19.3.1 or missing/unstable");
  }
  return issues;
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
  try{
    const manifest=JSON.parse(readFileSync(path.join(root,"package-lock.json"),"utf8")) as LockManifest;
    const issues=checkKnownSecurityFloors(manifest);
    if(issues.length){
      for(const issue of issues)console.error("[R6 version gate] "+issue);
      process.exitCode=1;
    } else console.log("PASS pinned Oct-2026 Next.js/React/Sharp known-security floors (offline)");
  }catch{
    console.error("[R6 version gate] Could not inspect locked dependency manifest");
    process.exitCode=1;
  }
}
