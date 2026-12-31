// A status describes the strongest public evidence in the selected interval.
// Independent stages can appear out of order or be missing entirely.
export const stages=['Identified','Demonstrated','Attempted','Observed'];
export const monthOf=date=>date.length===4?date+'-12':date.slice(0,7);
export function formatDate(date,short=false){
  if(!date)return '—';
  if(date.length===4)return date;
  const d=new Date(date.slice(0,7)+'-'+(date.slice(8)||'01')+'T12:00:00Z');
  return d.toLocaleDateString('en-GB',{timeZone:'UTC',month:'short',year:'numeric',...(!short&&date.length===10?{day:'numeric'}:{})});
}
export function stageDates(t){
  const dates={Identified:t.history[0].date};
  for(const e of t.history)dates[e.stage]??=e.date;
  return dates;
}
export function strongest(events){
  return stages.filter(stage=>events.some(e=>e.stage===stage)).at(-1);
}
export function months(data){
  const start=data.topics.flatMap(t=>t.history.map(e=>monthOf(e.date))).sort()[0];
  const out=[];
  const d=new Date(monthOf(data.date)+'-01T00:00:00Z');
  while(d.toISOString().slice(0,7)>=start){
    out.push(d.toISOString().slice(0,7));d.setUTCMonth(d.getUTCMonth()-1);
  }
  return out;
}
export function snapshot(data,through){
  if(!through||through===monthOf(data.date))return data.topics;
  // Earlier views use the dated event texts, never the later synthesis or references.
  return data.topics.flatMap(t=>{
    const history=t.history.filter(e=>monthOf(e.date)<=through);
    if(!history.length)return [];
    const status=strongest(history);
    const record=history.filter(e=>e.stage===status).at(-1);
    const safeguard=monthOf(t.safeguard.date)<=through?{...t.safeguard}:null;
    if(safeguard?.resultDate&&monthOf(safeguard.resultDate)>through)delete safeguard.result;
    const defenseRefs=safeguard?.ref?[safeguard.ref]:[];
    return [{...t,history,status,safeguard,
      insight:record.text,insightRef:record.ref,finding:record.text,keywords:t.title+' '+t.summary,
      evidence:[],reading:[],gap:'',testNext:'',measure:'',scope:'',
      control:safeguard?t.control:'No record',controlLabel:safeguard?t.controlLabel:'No safeguard reported',
      defense:safeguard?.text||'No dated safeguard in this collection by the selected month.',
      defenseNote:'',defenseRefs,
      refs:[...new Set([...history.map(e=>e.ref).filter(Boolean),...defenseRefs])]
    }];
  });
}

export const groups=[
  ['gaps','Observed threat vectors without a tested safeguard','Investigators saw these actions in real systems. Our sources describe precautions or guidance but give no direct test of the listed safeguard.'],
  ['unresolved','Safeguards with uncertain effects','A defense was tried, but the studies leave open whether it stopped the action that matters here.'],
  ['emerging','Risks to investigate','These entries cover attempts, controlled demonstrations and identified risks without a confirmed field outcome in our sources.'],
  ['results','Safeguards that worked in a specific setting','A source reports a blocked action or a measured reduction in unwanted outcomes. Each result applies to the test or incident described.']
];
export function priority(t){
  if(t.safeguard?.result)return 3;
  if(t.control==='Field use'||t.control==='Lab tested')return 1;
  return t.status==='Observed'?0:2;
}
export function byPriority(a,b){
  return priority(a)-priority(b)||stages.indexOf(b.status)-stages.indexOf(a.status)||
    b.history.at(-1).date.localeCompare(a.history.at(-1).date)||a.id.localeCompare(b.id);
}
