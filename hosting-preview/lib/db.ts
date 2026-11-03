import {env} from "cloudflare:workers";
import {seedDemo} from "./seed";

export type DB={query:(sql:string,args?:any[])=>Promise<{rows:any[]}>};
const jsonColumns=new Set(["value","weights","items","history","customer","shipment","addresses","detail"]);
const utcNow="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const binding=()=>{if(!env.DB)throw Error("Preview database unavailable");return env.DB;};

// Keep the application services and parameters shared with the PostgreSQL build.
// Only the small SQL dialect used by those services is translated here.
function prepare(sql:string,args:any[]=[]){
 const dialect=sql.replace(/FOR UPDATE/g,"")
 .replace(/\(created_at AT TIME ZONE 'Asia\/Dhaka'\)::date::text/g,"date(created_at,'+6 hours')")
 .replace(/::int\b/g,"")
 .replace(/now\(\)\+interval '7 days'/g,"strftime('%Y-%m-%dT%H:%M:%fZ','now','+7 days')")
 .replace(/now\(\)-interval '30 days'/g,"strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 days')")
 .replace(/now\(\)\+\(\$2 \* interval '1 second'\)/g,"strftime('%Y-%m-%dT%H:%M:%fZ','now','+'||?2||' seconds')")
 .replace(/now\(\)/g,utcNow)
 .replace(/\$(\d+)/g,"?$1");
 return binding().prepare(dialect).bind(...args.map(v=>typeof v==='boolean'?Number(v):v));
}
function decode(row:any){
 for(const key of Object.keys(row)){
   if(jsonColumns.has(key)&&typeof row[key]==='string')row[key]=JSON.parse(row[key]);
   if(key==='featured')row[key]=Boolean(row[key]);
 }
 return row;
}
export async function query(sql:string,args:any[]=[]){
 const result=await prepare(sql,args).all();
 return {rows:result.results.map(decode)};
}
export async function ensureDemo(){
 if(await binding().prepare("SELECT 1 FROM settings WHERE key='shipping'").first())return;
 const writes:D1PreparedStatement[]=[];
 await seedDemo({query:async(sql,args=[])=>{writes.push(prepare(sql,args));return {rows:[]}}});
 await binding().batch(writes);
}
export async function transaction<T>(fn:(db:DB)=>Promise<T>):Promise<T>{
 // Each batch claims its snapshot's successor. A unique-key conflict rolls
 // back every statement and restarts the entire business decision.
 for(let attempt=0;attempt<5;attempt++){
  const revision=Number(await binding().prepare("SELECT coalesce(max(version),0) FROM revisions").first("coalesce(max(version),0)"));
  const writes:D1PreparedStatement[]=[];
  const tx:DB={query:async(sql,args=[])=>{
    if(sql.includes("pg_advisory_xact_lock"))return {rows:[]};
    if(/^\s*SELECT/i.test(sql))return query(sql,args);
    writes.push(prepare(sql,args));return {rows:[]};
  }};
  const result=await fn(tx);
  if(!writes.length)return result;
  try{await binding().batch([binding().prepare("INSERT INTO revisions(version) VALUES(?)").bind(revision+1),...writes]);return result;}
  catch(e){if(!String(e).includes("revisions.version")||attempt===4)throw e;}
 }
 throw Error("Order busy, please retry");
}
