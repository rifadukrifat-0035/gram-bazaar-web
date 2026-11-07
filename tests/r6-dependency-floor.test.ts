import { test } from "node:test";
import assert from "node:assert/strict";
import { checkKnownSecurityFloors, type LockManifest } from "../scripts/verify-r6-security-versions";
function fixture():LockManifest {
  return {lockfileVersion:3,packages:{
    "node_modules/next":{version:"16.4.3"},
    "node_modules/react":{version:"19.3.1"},
    "node_modules/react-dom":{version:"19.3.1"},
    "node_modules/sharp":{version:"0.35.5"},
  }};
}
test("R6G locked known-security floors accept the currently reviewed stable versions",()=>{
  assert.deepEqual(checkKnownSecurityFloors(fixture()),[]);
});
test("R6G critical Next RCE regression rejects 16.4.0 and stable prereleases",()=>{
  const manifest=fixture();
  manifest.packages!["node_modules/next"].version="16.4.0";
  assert(checkKnownSecurityFloors(manifest).some(x=>x.includes("next")));
  manifest.packages!["node_modules/next"].version="16.4.4-canary.1";
  assert(checkKnownSecurityFloors(manifest).some(x=>x.includes("next")));
});
test("R6G React RSC RCE and Sharp image optimizer regressions reject vulnerable floors",()=>{
  const manifest=fixture();
  manifest.packages!["node_modules/react"].version="19.3.0";
  manifest.packages!["node_modules/sharp"].version="0.35.4";
  const findings=checkKnownSecurityFloors(manifest);
  assert(findings.some(x=>x.includes("react")));
  assert(findings.some(x=>x.includes("sharp")));
});
test("R6G lock manifest rejects missing dependencies and affected RSC transports",()=>{
  const manifest=fixture();
  delete manifest.packages!["node_modules/react-dom"];
  manifest.packages!["node_modules/react-server-dom-webpack"]={version:"19.3.0"};
  const findings=checkKnownSecurityFloors(manifest);
  assert(findings.some(x=>x.includes("react-dom")));
  assert(findings.some(x=>x.includes("react-server-dom-webpack")));
});
