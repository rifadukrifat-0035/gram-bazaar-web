type EventRow={session:string;kind:string;path:string;source:string;created_at:string};
export function trafficSummary(rows:EventRow[],now=new Date()){
  const dhakaDay=(d:Date)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
  const midnight=new Date(dhakaDay(now)+"T00:00:00+06:00").getTime();
  const sessions=(events:EventRow[])=>new Set(events.filter(e=>e.kind==="pageview").map(e=>e.session));
  const recent=(days:number)=>rows.filter(e=>new Date(e.created_at).getTime()>=midnight-(days-1)*86400000);
  const current=recent(30),visitors=sessions(current),converted=new Set(current.filter(e=>e.kind==="completed"&&visitors.has(e.session)).map(e=>e.session));
  const sources:Record<string,number>={};for(const e of current)if(e.kind==="pageview")sources[e.source]=(sources[e.source]||0)+1;
  return {today:sessions(recent(1)).size,week:sessions(recent(7)).size,month:visitors.size,todayViews:recent(1).filter(e=>e.kind==="pageview").length,completed:current.filter(e=>e.kind==="completed").length,conversion:visitors.size?100*converted.size/visitors.size:0,sources:Object.entries(sources).sort((a,b)=>b[1]-a[1]).slice(0,8)};
}
