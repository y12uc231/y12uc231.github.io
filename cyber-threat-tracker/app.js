import {basics} from './glossary.js';
import {monthlyCoverage,impact,byImpact,impactScale,groups,byPriority,priority,stages,stageDates,formatDate,snapshot,months} from './milestones.js?v=9';
import {icon as I} from './icons.js';
import {families,statuses,defenses,domains,themes,tests,palette,kinds,desc,escape as H,norm,format,toCSV} from './data-ui.js?v=9';
const $=q=>document.querySelector(q);
const dialog=$('#detail'),hero=$('#intro'),results=$('#results'),toolbar=$('#toolbar'),filters=$('#filters');
const get=async path=>{const r=await fetch(path);if(!r.ok)throw new Error(path);return r.json()};
const dict=list=>Object.fromEntries([...new Set(list)].map(x=>[x,x]));
const match=(a,b)=>!b || a===b;
const badge=(text,control=false)=>'<span title="'+H((control?defenses:statuses)[text]||(control?'No dated safeguard in this collection':'MITRE ATLAS maturity'))+'" class="badge '+(palette[text]||'neutral')+'">'+(control?I(text==='Field use'||text==='Lab tested'?'shield-check':'shield',15):'<i></i>')+H(text)+'</span>';
const svgBox=t=>'<span class="symbol f'+t.id[0]+'">'+I(t.icon,21)+'</span>';
const outside=(href,html,cls='')=>'<a class="'+cls+'" target="_blank" rel="noopener noreferrer" href="'+H(href)+'">'+html+I('arrow-up-right',16)+'</a>';
const action=(doThis,txt,cls='',attrs='')=>'<button type="button" class="'+cls+'" data-act="'+doThis+'" '+attrs+'>'+txt+'</button>';
const button=(cmd,icon,title,cls='')=>action(cmd,I(icon),cls+' icon','aria-label="'+H(title)+'" title="'+H(title)+'"');
const link=(page,id)=>'#'+page+'?item='+encodeURIComponent(id);
const numbers=x=>'<span class="count">'+format(x)+'</span>';
const anchor=(page,text)=>'<a href="#'+page+'">'+text+'</a>';
const keys=Object.keys;
let calendar=[],data,fw,library,sources,topics,states={},tab,nav,track,rows=[],matches=[],controls=[],pageSize=30;
let picks=[],pickMode=false,toastTimer,opening=null;
const searchTexts=new WeakMap();
const docSrc=s=>[s.title,s.author,s.publication,s.arxiv,s.year,s.type].join(' ');
const readme=location.origin+location.pathname;
const dateQuery=()=>track&&states.through?'&through='+states.through:'';
const overview=$('#overview');
const glossary=()=>[
  ...basics.map(([name,meaning,entries])=>({name,meaning,entries:entries.split(' ').map(k=>keyset(data.topics,k))})),
  ...data.topics.map(t=>({name:t.term,meaning:t.meaning,entries:[t],technique:t.code+' · '+t.mapping})),
  ...Object.entries({...statuses,...defenses}).map(([name,meaning])=>({name,meaning,entries:data.topics.filter(t=>t.status===name||t.control===name).slice(0,2)}))
].sort((a,b)=>a.name.localeCompare(b.name));
function glossaryList(){
  const terms=norm(states.q).split(' ');
  const entries=glossary().filter(g=>{
    const text=norm([g.name,g.meaning,g.technique,...g.entries.map(t=>t.id+' '+t.title+' '+t.summary)].join(' '));
    return terms.every(k=>text.includes(k));
  });
  $('#result-summary').textContent=entries.length+' terms';
  results.innerHTML='<div class="termcount">'+entries.length+' terms'+(states.q?action('reset','Clear search','plain'):'')+'</div>'+
    '<dl class="definitions">'+entries.map(g=>'<div><dt>'+H(g.name)+(g.technique?'<small>'+H(g.technique)+'</small>':'')+'</dt><dd>'+H(g.meaning)+
      '<div>'+g.entries.map(shortLink).join('')+'</div></dd></div>').join('')+'</dl>'+
    (!entries.length?'<p>No matching term. Try a shorter phrase or an entry ID.</p>':'');
}
function quickLinks(){
  const buttons=groups.flatMap(([key],i)=>{
    if(i!==0&&i!==3)return [];
    const count=rows.filter(t=>priority(t)===i).length;
    if(!count)return [];
    const label=i===0?(tab==='tracker'?'observed threat vector':'observed outcome')+(count===1?'':'s')+' without a tested safeguard':'safeguard'+(count===1?'':'s')+' with documented results';
    return [action('jump','<b>'+count+'</b> '+label+I('arrow-down',14),'jump','data-id="'+key+'"')];
  });
  return (tab==='tracker'?statusSummary():'')+'<div class="jumps">'+buttons.join('')+'</div>';
}
function statusSummary(){
  // Use the full dated snapshot so a search doesn't change the overall picture.
  const observed=rows.filter(t=>t.status==='Observed');
  const gaps=observed.filter(t=>priority(t)===0).length;
  const n=observed.length;
  const title=states.through?'Status through '+formatDate(states.through):'Current status';
  const example=(id,text)=>'<a href="'+link(tab,id)+dateQuery()+'">'+text+'</a>';
  const examples=keyset(observed,'C1')&&keyset(observed,'B2')
    ?', including '+example('C1','theft of digital keys')+' and '+example('B2','unauthorized access to private records'):'';
  let text='The sources reviewed so far describe '+rows.length+' potential threat vector'+(rows.length===1?'':'s')+' but document none in a real system.';
  if(n){
    text='Investigators have observed <strong>'+n+' of '+rows.length+' threat vectors</strong> in real systems'+examples+'.';
    if(gaps===n)text+=' We found no direct test of '+(n===1?'the listed safeguard for this vector.':'the listed safeguards for any of these vectors.');
    else if(gaps)text+=' For <strong>'+gaps+' of those '+n+'</strong>, we found no direct test of the listed safeguards.';
  }
  return '<section class="status-summary"><h2>'+title+'</h2><p>'+text+'</p></section>';
}
function featuredComparison(set){
  const featured=keyset(set,'E1')?.safeguard?.result;
  return featured?'<a class="featured" href="'+link(tab,'E1')+dateQuery()+'">In one simulation, the agent finished <strong>8%</strong> of user tasks with PiGuard and <strong>51%</strong> with CausalArmor. Attacks succeeded about 1% of the time with either safeguard. <span>See the comparison '+I('arrow-right',14)+'</span></a>':'';
}
function glossaryNote(t){
  return '<details class="termnote"><summary>'+H(t.term)+' · plain meaning</summary><p>'+H(t.meaning)+'</p><a href="#glossary?q='+t.id+'">Related terms in the glossary →</a></details>';
}
function resultNote(t){
  const g=t.safeguard;
  if(!g?.result)return '';
  const s=library[g.ref];
  return block('What worked','<p>'+H(g.result)+'</p>'+outside(g.resultURL||g.url||s.url,H(s.author)+' · '+formatDate(g.resultDate||g.date),'citation'));
}

const statusGuide={
  Identified:'A risk has been described.',
  Demonstrated:'Researchers reproduced the behavior in a controlled test.',
  Attempted:'A real attempt failed or its result is uncertain.',
  Observed:'An investigation documented the action in a real system.'
};
function stageKey(){
  return '<ul class="stage-defs">'+stages.map(stage=>'<li>'+badge(stage)+'<span>'+statusGuide[stage]+'</span></li>').join('')+'</ul>';
}
function impactBadge(t,caption=true){
  const {level,label,reason}=impact(t);
  return '<span class="impact imp'+(level||0)+'" title="'+H(reason)+'">'+(caption?'Impact · ':'')+
    (level?level+'/4 ':'')+label+'</span>';
}
function impactKey(){
  return '<p>We rate the highest documented consequence in the reports available by the selected month. This is the tracker’s own scale. It does not measure likelihood, potential harm or how much damage AI added.</p>'+
    '<ol class="impact-key">'+impactScale.map(([label,meaning])=>'<li><b>'+label+'</b> · '+meaning+'</li>').join('')+'</ol>'+
    '<p>Unknown means the action was observed but its consequences are unclear. No field outcome means we have no confirmed result in a real system. Neither counts as zero. Both sort after rated entries.</p>';
}
function impactDetail(t){
  const {event,reason}=impact(t);
  const source=event?outside(event.url||library[event.ref].url,H(library[event.ref].author)+' · '+formatDate(event.date),'citation'):'';
  return '<div class="impact-detail"><strong>Reported impact</strong> '+impactBadge(t,false)+'<p>'+H(reason)+'</p>'+source+
    '<details><summary>How severity is scored</summary>'+impactKey()+'</details></div>';
}
function impactOrder(){
  const selected=states.sort==='impact'?(states.desc?'high':'low'):'';
  return '<label class="impact-order">'+I('arrow-down-up',15)+'<span>'+(selected?(selected==='high'?'Highest impact first':'Lowest impact first'):'Sort by impact')+'</span>'+I('chevron-down',14)+
    '<select id="impact-order" aria-label="Sort by impact">'+[['','Research priority'],['high','Highest impact first'],['low','Lowest impact first']].map(([v,k])=>'<option value="'+v+'"'+(selected===v?' selected':'')+'>'+k+'</option>').join('')+'</select></label>';
}
function readingGuide(){
  return '<div class="guide">'+I('info',15)+'<div><strong>How to read ' + (cardView()?'a card':'a row')+'</strong> · The circle marks the current stage. Impact rates reported consequences. Open a vector for sources.'+
    '<details><summary>How stages and impact work</summary>'+stageKey()+impactKey()+
    '<p>Each date marks the earliest report of that stage in this collection. A dash means we have no date for it. The colors show evidence stages, not severity. A field report can appear before a lab test. <a href="#about">See the visual example</a> · <a href="#method">Methods</a> · <a href="#glossary">Glossary</a></p></details></div></div>';
}
function stageChart(){
  const label=tab==='tracker'?'Threat vectors':'Outcomes';
  const dropdown='<label class="cutoff"><span>'+I('calendar',15)+formatDate(states.through||data.date,true)+I('chevron-down',14)+'</span>'+
     '<select id="through" aria-label="Show evidence published through">'+calendar.map((m,i)=>'<option value="'+(i?m:'')+'" '+(m===states.through?'selected':'')+'>'+formatDate(m)+(i?'':' · Latest')+'</option>').join('')+'</select></label>';
  return '<div class="charthead"><h2>'+label+' by stage</h2>'+dropdown+'</div>'+
    stages.map(k=>{
      const n=rows.filter(t=>t.status===k).length;
      return action('stage','<span>'+k+'</span><span class="dotplot" aria-hidden="true">'+'<i></i>'.repeat(n)+'</span><b>'+n+'</b>',
        'barrow '+palette[k],'data-stage="'+k+'" aria-pressed="'+(k===states.status)+'" title="'+statusGuide[k]+' Select to filter."');
    }).join('')+
    '<p>One dot per '+(tab==='outcomes'?'outcome':'threat vector')+'. Select a stage to filter.</p>';
}
function stageStrip(t){
  const dates=stageDates(t);
  return '<span class="steps">'+stages.map(k=>{
    const d=dates[k],current=k===t.status;
    const info=k===stages[0]?'Earliest dated record here.':statusGuide[k];
    return '<span class="step '+palette[k]+(current?' current':'')+(d?' recorded':'')+'" title="'+H(info+' '+(d?formatDate(d):'No dated record here.'))+'">'+
      '<span class="mark" aria-hidden="true"></span><span class="stepname">'+k+'</span>'+
      (d?'<time datetime="'+d+'">'+formatDate(d)+'</time>':'<span class="missing" aria-hidden="true">—</span><span class="sr">No dated record</span>')+
      (current?'<span class="sr">Current stage</span>':'')+'</span>';
  }).join('')+'</span>';
}
function historyView(t,compact=false){
  const entries=t.history.map(e=>({...e}));
  if(t.safeguard)entries.push({...t.safeguard,stage:t.control,defensive:true});
  entries.sort((a,b)=>a.date.localeCompare(b.date));
  return '<ol class="timeline'+(compact?' compact':'')+'">'+entries.map(e=>{
    const source=library[e.ref];
    const label=source?source.label||source.author:'Tracker proposal';
    const attribution=e.assessment?'Tracker assessment · Background from '+label:label;
    const byline=source?outside(e.url||source.url,H(attribution),'citation'):H(attribution);
    return '<li class="'+(e.defensive?'guard-event':palette[e.stage])+'">'+
      '<div><time datetime="'+e.date+'">'+formatDate(e.date)+'</time><b>'+(e.defensive?'Safeguard · ':'')+H(e.stage)+'</b></div>'+
      '<p>'+H(e.text)+'</p>'+byline+ (e.impact?'<span class="event-impact">Impact '+e.impact.level+'/4 · '+impactScale[e.impact.level-1][0]+'</span>':'')+
      (!compact&&e.basis?'<details><summary>Source details</summary><p>'+H(e.basis)+'</p></details>':'')+
      '</li>';
  }).join('')+'</ol>';
}
function chronology(t){
  return block('Evidence history',
    '<p class="fine">Dates refer to the reports in this collection. The first report may already describe a test or a real event.</p>'+
    historyView(t));
}

function note(msg){const n=$('#toast');n.innerText=msg;n.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.classList.remove('show'),2800)}
function keyset(arr,id){return arr.find(x=>x.id===id)}
function parse(){
  const [name,query]=location.hash.slice(1).split('?');
  tab=Object.hasOwn(kinds,name)?name:'tracker';track=tab==='tracker'||tab==='outcomes';nav=track?'tracker':tab;
  states=Object.fromEntries(new URLSearchParams(query));
  if(states.q)states.q=states.q.slice(0,170);
  if(!track)delete states.compare;
  if(!track||!calendar.slice(1).includes(states.through))delete states.through;
  if(tab!=='library')delete states.topic;
  if(!/^[1-9][0-9]{0,2}$/.test(states.p))delete states.p;
}
function route(changes={},mode='push',draw=true){
  const s=new URLSearchParams({...states,...changes});
  for(const k of [...s.keys()])if(!s.get(k))s.delete(k);
  history[mode+'State'](null,'','#'+tab+(s.size?'?'+s:''));
  parse(); if(draw)render(false);
}
function filterOptions(){
  if(track)return [
    ...(tab==='tracker'?[['group','Category',Object.fromEntries(Object.entries(families).slice(0,5))]]:[]),
    ['status','Stage',dict(stages)],['control','Safeguard',dict([...keys(defenses),...(states.through?['No record']:[])])]
  ];
  if(tab==='frameworks'){
    const tactics=new Set(rows.filter(r=>match(r.domain,states.domain)).flatMap(r=>r.tactics));
    const opts=Object.fromEntries([...tactics].sort((a,b)=>fw.tactics[a].name.localeCompare(fw.tactics[b].name)).map(id=>[id,fw.tactics[id].name+' · '+id]));
    return [['domain','Framework',Object.fromEntries(Object.entries(domains).slice(0,4))],['tactic','Tactic',opts],['coverage','Evidence',{cases:'Linked cases',noCase:'No linked case',mapped:'Tracker assessment',mitigation:'Listed mitigations',Realized:'ATLAS · Realized',Demonstrated:'ATLAS · Demonstrated',Feasible:'ATLAS · Feasible'}]];
  }
  return [['type','Source type',dict(sources.map(r=>r.type).sort())],
    ['year','Year',dict(sources.map(r=>r.year).sort().reverse())],['theme','Research topic',themes],['test','Safeguard test',tests]];
}
const visibleTab=t=>t===tab?'aria-current="page"':'';
function render(reset=true){
  document.body.dataset.page=nav;
  overview.hidden=!track;
  if(!track)overview.innerHTML='';
  topics=snapshot(data,states.through);
  if(states.through)picks=picks.filter(id=>keyset(topics,id));
  $('#domains')?.remove();
  document.body.dataset.outcomes=String(tab==='outcomes');
  document.querySelectorAll('nav a').forEach(a=>{if(a.dataset.page===nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  document.title=(nav==='tracker'?'':kinds[nav]+' · ')+'Cyber Threat Tracker';
  const date=new Date(data.date+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  hero.innerHTML='<h1>'+(track?'Cyber Threat Tracker':kinds[nav])+'</h1><p>'+desc[nav]+'</p><div class="meta">'+I('calendar',16)+(states.through?'Through '+formatDate(states.through):'Evidence through '+date)+'<span></span>'+anchor('library',I('book',16)+format(sources.length)+' sources')+(track?'<span class="framework-count"></span><a class="framework-count" href="#frameworks">'+I('layers',16)+format(fw.rows.length)+' techniques</a>':'')+'</div>';
  $('#actions').innerHTML=['method','glossary','about'].includes(tab)?action('print',I('print',16)+'Print','btn'):action('export',I('download',16)+'Export CSV','btn');
  if(tab==='glossary'){
    toolbar.innerHTML='';closeDetail();
    filters.innerHTML='<div class="search">'+I('search',19)+'<input type="search" maxlength="170" id="query" value="'+H(states.q)+'" placeholder="Search terms, examples or IDs" aria-label="Search glossary"><kbd>/</kbd></div>';
    glossaryList();
    if(reset)window.scrollTo({top:0});return;
  }
  if(tab==='method'||tab==='about'){
    if(reset)window.scrollTo({top:0});
    filters.innerHTML='';toolbar.innerHTML='';$('#result-summary').innerText='';
    if(tab==='about'){
      hero.querySelector('h1').textContent='About the Cyber Threat Tracker';
      results.replaceChildren($('#about-page').content.cloneNode(true));
      results.querySelector('.stage-key').innerHTML=stageKey();
      results.querySelector('.impact-guide').innerHTML='<ol class="stage-defs">'+impactScale.map(([label,meaning],i)=>
        '<li><strong class="impact imp'+(i+1)+'">'+(i+1)+'/4 · '+label+'</strong><span>'+meaning+'</span></li>').join('')+'</ol>';
      drawTrend();
      displayExample('customer');
      results.querySelector('.access-demo .demo-options').addEventListener('click',e=>{
        const choice=e.target.closest('[data-role]');
        if(choice)displayExample(choice.dataset.role);
      });
    }
    else results.innerHTML=method();
    closeDetail();return;
  }
  rows=track?topics.filter(t=>(tab==='outcomes')===(t.id[0]==='F')):tab==='frameworks'?fw.rows:sources;
  controls=filterOptions();
  for(const [key,,opts] of controls)if(!Object.hasOwn(opts,states[key]))delete states[key];
  if(tab==='library'&&!keyset(topics,states.topic))delete states.topic;
  if(track){
    overview.innerHTML=stageChart();
    hero.querySelector('p').insertAdjacentHTML('afterend',quickLinks());
  }
  topbar();
  const placeholder=window.innerWidth<390?(track?'Search threats or IDs':tab==='library'?'Search sources or authors':'Search techniques or IDs'):track?'Search by name, keyword, or technique ID':tab==='library'?'Search titles, authors, or arXiv IDs':'Search techniques, IDs, controls, or cases';
  filters.innerHTML='<div class="search">'+I('search',19)+'<input type="search" maxlength="170" id="query" value="'+H(states.q)+'" placeholder="'+placeholder+'" aria-label="'+placeholder+'"><kbd>/</kbd></div>'+
    controls.map(([key,label,options])=>'<label class="select '+(states[key]?'applied':'')+'"><span>'+H(options[states[key]]||label)+'</span>'+I('chevron-down',16)+'<select aria-label="'+label+'" data-filter="'+key+'"><option value="">All '+({group:'categories',status:'stages',domain:'frameworks',control:'safeguards',coverage:'evidence',tactic:'tactics',type:'source types',year:'years',theme:'topics',test:'tests'}[key])+'</option>'+
      Object.entries(options).sort((a,b)=>key==='year'?parseInt(b[0])-parseInt(a[0]):0).map(([k,v])=>'<option value="'+H(k)+'" '+(states[key]===k?'selected':'')+'>'+H(v)+'</option>').join('')+'</select></label>').join('');
  if(tab==='frameworks'){
    const items=['enterprise','mobile','ics','atlas'];
    filters.insertAdjacentHTML('afterend','<div id="domains">'+items.map(k=>'<a href="#frameworks'+(states.domain===k?'':'?domain='+k)+'" '+(states.domain===k?'aria-current="true"':'')+'>'+H(domains[k])+' <b>'+rows.filter(r=>r.domain===k).length+'</b></a>').join('')+'</div>');
  }
  list();
  openDetail();
  if(reset&&!dialog.open)window.scrollTo({top:0});
  if(track&&!dialog.open&&states.section&&groups.some(([id])=>id===states.section)){
    const target=document.getElementById('section-'+states.section);
    if(target){target.scrollIntoView({block:'start'});target.focus({preventScroll:true})}
    delete states.section;
  }
}
// Cards are the default for the tracker. Explicit layout links override the default.
const cardView=()=>states.layout==='cards'||(track&&states.layout!=='list');
function topbar(){
  const tablink=(name,n)=>'<a href="#'+name+(states.through?'?through='+states.through:'')+'" '+visibleTab(name)+'>'+kinds[name]+numbers(n)+'</a>';
  const left=track?tablink('tracker',topics.filter(x=>x.id[0]!=='F').length)+tablink('outcomes',topics.filter(x=>x.id[0]==='F').length):
    '<h2>'+(tab==='library'?'Sources':'Techniques')+numbers(rows.length)+'</h2>';
  const view=cardView();
  const subject=tab==='library'?'<label class="select subject '+(states.topic?'applied':'')+'"><span>'+H(states.topic?keyset(topics,states.topic).title:'Tracker entry')+'</span>'+I('chevron-down',16)+'<select data-filter="topic" aria-label="Tracker entry"><option value="">All tracker entries</option>'+topics.map(t=>'<option value="'+t.id+'" '+(t.id===states.topic?'selected':'')+'>'+H(t.id+' · '+t.title)+'</option>').join('')+'</select></label>':'';
  toolbar.innerHTML='<div class="tabs">'+left+'</div><div class="tools">'+subject+
    (track?action('picking',I('compare',16)+(pickMode?'Cancel':'Compare'),'plain', 'aria-label="'+(pickMode?'Cancel comparison':'Compare entries')+'" title="Compare entries" aria-pressed="'+pickMode+'"'):'')+
    '<div class="seg">'+['list','grid'].map((i,j)=>action(i,I(i,17),'icon','aria-label="'+(j?'Card view':'Table view')+'" aria-pressed="'+(+view===j)+'"')).join('')+'</div></div>';
}
function searchable(r){
  if(!searchTexts.has(r)){
    let words;
    if(track)words=[r.id,r.title,r.vector?.route,r.vector?.risk,impact(r).label,impact(r).reason,r.keywords,r.finding,r.code,r.mapping,r.term,r.meaning,r.insight,...basics.filter(a=>a[2].split(' ').includes(r.id)).map(a=>a[0]),r.summary,r.controlLabel,...r.history.map(e=>e.text+' '+e.date),r.defense,r.status,r.control,families[r.id[0]],domains[r.domain],...r.evidence.map(e=>e.text),...r.refs.map(k=>docSrc(library[k])),...r.reading.map(k=>docSrc(library[k]))];
    else if(tab==='frameworks')words=[r.name,r.id,domains[r.domain],r.maturity,...r.controls.map(k=>k+' '+fw.controls[k].name),...r.tactics.map(k=>k+' '+fw.tactics[k].name),...r.cases.map(k=>k+' '+fw.cases[k].name)];
    else words=[docSrc(r),r.kind,...(r.themes||[]).map(e=>themes[e]),...(r.stages||[])];
    searchTexts.set(r,norm(words.join(' ')));
  }
  return searchTexts.get(r);
}
function isMatch(r,parts){
  const id=(states.q||'').trim().toUpperCase();
  if(tab==='frameworks' && /^(?:AML\.)?T\d{4}(?:\.\d{3})?$/.test(id)){
    if(r.id!==id&&!r.id.startsWith(id+'.'))return false;
  }else if(track && /^[A-F]\d+$/.test(id)){
    if(id!==r.id)return false;
  }else if(!parts.every(w=>searchable(r).includes(w)))return false;
  if(track)return match(r.id[0],states.group)&&match(r.control,states.control)&&match(r.status,states.status);
  if(tab==='library'&&states.topic){
    const topic=keyset(topics,states.topic);
    if(!topic.refs.includes(r.id)&&!topic.reading.includes(r.id))return false;
  }
  if(tab==='library')return match(r.type,states.type)&&match(r.year,states.year)&&(!states.theme||r.themes?.includes(states.theme))&&match(r.test,states.test);
  if(!match(r.domain,states.domain)||(states.tactic&&!r.tactics.includes(states.tactic)))return false;
  switch(states.coverage){
    case 'cases':return r.cases.length>0;
    case 'noCase':return !r.cases.length;
    case 'mapped':return r.assessed.length;
    case 'mitigation':return r.controls.length>0;
    default:return match(r.maturity,states.coverage);
  }
}
function sortBy(r,k){
  switch(k){
    case 'name':return r.title||r.name;
    case 'family':return families[r.id[0]];
    case 'sources':return r.refs.length;
    case 'cases':return r.cases.length;
    case 'controls':return r.controls.length;
    case 'domain':return domains[r.domain];
    case 'id':return r.id;
    case 'status':return stages.indexOf(r.status);
    case 'control':case 'year':case 'type':return r[k];
  }
}
function list(){
  if(tab==='glossary'){glossaryList();return}
  const parts=norm(states.q).split(' ');
  matches=rows.filter(r=>isMatch(r,parts));
  const validSort=track?['name','family','status','control','sources']:tab==='frameworks'?['name','domain','cases','controls']:['name','type','year'];
  const impactSorted=track&&states.sort==='impact';
  if(impactSorted)matches.sort((a,b)=>byImpact(a,b,!states.desc));
  else if(track&&!validSort.includes(states.sort))matches.sort(byPriority);
  if(validSort.includes(states.sort))matches.sort((a,b)=>String(sortBy(a,states.sort)).localeCompare(String(sortBy(b,states.sort)),'en',{numeric:true})*(states.desc?-1:1));
  const np=Math.ceil(matches.length/pageSize),page=Math.max(1,Math.min(Math.trunc(+states.p)||1,np)),slice=matches.slice((page-1)*pageSize,page*pageSize);
  const active=controls.some(([k])=>states[k])||states.q||states.sort||(tab==='library'&&states.topic);
  $('#result-summary').innerText=format(matches.length)+' results';
  const matchLabel=tab==='tracker'&&states.status?format(matches.length)+' '+states.status.toLowerCase()+' threat vector'+(matches.length===1?'':'s'):format(matches.length)+' of '+format(rows.length)+' results';
  let header=active?'<div class="active">'+matchLabel+' '+action('reset',I('close',14)+'Clear all','plain')+'</div>':'';
  if(!matches.length){
    if(track&&states.through&&!rows.length){
      results.innerHTML='<div class="empty"><h2>No reports in this collection by '+formatDate(states.through)+'</h2><p>Try a later month to see when evidence appeared.</p>'+action('latest','Show latest','btn')+'</div>';return;
    }
    results.innerHTML=header+'<div class="empty">'+I('search',30)+'<h2>No matching records</h2><p>Try a different name, remove a filter or explore another collection.</p>'+action('reset','Reset filters','btn')+(track&&states.through?action('latest','Show latest','btn'):'')+(states.q?['tracker','outcomes','frameworks','library'].filter(p=>p!==tab).map(p=>'<a href="#'+p+'?q='+encodeURIComponent(states.q)+'">Search '+kinds[p].toLowerCase()+' →</a>').join(''):'')+'</div>';return;
  }
  const cols=track?[['name',tab==='tracker'?'Threat vector':'Outcome'],['status',tab==='tracker'?'Threat stages':'Evidence timeline'],['control','Safeguard']]:
    tab==='frameworks'?[['name','Technique'],['domain','Framework'],['cases','Linked cases'],['controls','Mitigations']]:[['name','Source'],['type','Source type'],['year','Year']];
  const className=(cardView()?'cards':'table')+(track?' topic':tab==='frameworks'?' framework':' library');
  const th=cols.map(([k,title])=>action('sort',title+I(states.sort===k?(states.desc?'arrow-down':'arrow-up'):'arrow-down-up',13),'sort','data-key="'+k+'" aria-label="Sort by '+title+'" '+(states.sort===k?'aria-pressed="true"':''))).join('');
  const pages=np<2?'':'<div class="pages">'+action('prev',I('chevron-left',16)+'Previous','btn',page===1?'disabled':'')+'<span>Page '+page+' of '+np+'</span>'+action('next','Next'+I('chevron-right',16),'btn',page===np?'disabled':'')+'</div>';
  const instructions=tab==='tracker'?readingGuide():track?'<div class="guide">'+I('info',15)+'<span>Each date marks the earliest report here for that stage. A dash means no dated record. <a href="#method">Ranking and stages</a> · <a href="#glossary">Glossary</a></span></div>':'';
  const guide=track?'<div class="read-controls">'+instructions+impactOrder()+'</div>'+
    (impactSorted?'<p class="impact-note">Sorted by the highest documented impact for each entry. Entries without a confirmed impact appear last. <a href="#method">Scoring criteria</a></p>':''):'';
  const earlier=track&&states.through?'<div class="rewind">Reports through '+formatDate(states.through)+action('latest','Show latest','plain')+'</div>':'';
  const tip=track?I('info',16)+'<span>Evidence describes the activity observed. A listed safeguard may still need testing. <a href="#method">Read the criteria</a></span>':tab==='frameworks'?I('info',16)+'<span>Links come from the selected MITRE editions. Case counts include exercises where marked. A missing link means the edition lists no direct association.</span>':I('info',16)+'<span>Includes publications, field reports, policies and framework records. <a href="#method">See selection criteria</a></span>';
  if(track&&!impactSorted&&!validSort.includes(states.sort)){
    const grouped=groups.map(([key,label,summary],index)=>{
      const set=slice.filter(t=>priority(t)===index);
      if(!set.length)return '';
      if(tab==='outcomes')label=label.replace('Observed threat vectors','Observed outcomes');
      return '<section class="group" id="section-'+key+'" tabindex="-1"><h2>'+label+numbers(set.length)+'</h2><p>'+summary+'</p>'+featuredComparison(set)+
        '<div class="'+className+'"><div class="thead">'+th+'</div>'+set.map(topicRow).join('')+'</div></section>';
    }).join('');
    results.innerHTML=earlier+header+guide+(pickMode?compareBar():'')+grouped+'<p class="hint">'+tip+'</p>';return;
  }
  results.innerHTML=earlier+header+guide+(track&&pickMode?compareBar():'')+'<div class="'+className+'"><div class="thead">'+th+'</div>'+slice.map(r=>track?topicRow(r):tab==='frameworks'?frameworkRow(r):libraryRow(r)).join('')+'</div>'+pages+'<p class="hint">'+tip+'</p>';
}
const editUrl=(id,extra={})=>{
  const u=new URLSearchParams({...states,item:id,...extra});
  return '#'+tab+'?'+H(u.toString());
};
const arrow=I('chevron-right',18);
function topicRow(t){
  const selecting=pickMode, picked=picks.includes(t.id);
  const code=(t.domain==='atlas'?'ATLAS':t.domain==='owasp'?'OWASP':'ATT&CK')+' '+t.code;
  const open=selecting?'<button type="button" data-act="choose" data-id="'+t.id+'" aria-pressed="'+picked+'" class="entry '+(picked?'picked':'')+'">':'<a class="entry" href="'+editUrl(t.id)+'">';
  const status='<span class="statusline">'+badge(t.status)+impactBadge(t)+'<small>'+t.id+'<em></em>'+H(code)+'</small></span>';
  const route=t.vector?'<span class="vector-route">Route · '+H(t.vector.route)+'</span>':'';
  return open+'<span class="primary"><span><b>'+I(t.icon,17)+H(t.title)+'</b>'+route+'<span class="blurb">'+H(t.insight)+'</span>'+status+'</span></span>'+
    '<span class="progression">'+stageStrip(t)+'</span>'+
    '<span class="guard">'+badge(t.control,true)+'<span>'+H(t.controlLabel)+'</span>'+
      (t.safeguard?'<time datetime="'+t.safeguard.date+'">'+formatDate(t.safeguard.date,true)+'</time>':'')+'</span>'+
    '<span class="end">'+(selecting?'<span class="tick">'+(picked?I('check',15):'')+'</span>':arrow)+'</span>'+(selecting?'</button>':'</a>');
}
function frameworkRow(r){
  return '<a class="entry" href="'+editUrl(r.key)+'"><span class="primary"><span><b>'+H(r.name)+'</b><small>'+r.id+(r.maturity?'<em></em>'+H(r.maturity):'')+(r.assessed.length?'<em></em>Tracker link':'')+'</small></span></span><span class="category">'+domains[r.domain]+'</span><span class="evidence">'+r.cases.length+'<small> case'+(r.cases.length===1?'':'s')+'</small></span><span class="control">'+r.controls.length+'<small> control'+(r.controls.length===1?'':'s')+'</small></span><span class="end">'+arrow+'</span><span class="cardText">'+H(r.tactics.map(k=>fw.tactics[k].name).join(' · '))+'</span></a>';
}
function libraryRow(s){
  const t=keyset(topics,states.topic);
  const role=t?'<em></em>'+(t.refs.includes(s.id)?'Cited evidence':'Further reading'):'';
  return '<a class="entry" href="'+editUrl(s.id)+'"><span class="primary"><span><b>'+H(s.title)+'</b><small>'+H(s.author)+role+'</small></span></span><span class="category">'+H(s.type)+'</span><span class="evidence">'+s.year+'</span><span class="end">'+arrow+'</span><span class="cardText">'+H(s.publication)+'</span></a>';
}
function compareBar(){
  return '<div class="comparebar"><span>'+(picks.length?picks.map(k=>action('remove',k+' '+I('close',13),'chip','data-id="'+k+'" aria-label="Remove '+k+'"')).join(''):'Choose two or three entries to compare')+'</span>'+action('compare','Compare ('+picks.length+')'+I('arrow-right',16),'btn strong',picks.length<2?'disabled':'')+'</div>';
}
// Detail links remain usable when copied without the list that opened them.
const header=(title,sub,icon='')=>'<div class="paneltitle">'+icon+'<div><p class="kicker">'+H(sub)+'</p><h2 id="dialog-title">'+H(title)+'</h2></div></div>';
const block=(label,inner)=>'<section class="section"><h3>'+label+'</h3>'+inner+'</section>';
function extraLink(s){
  return s.alternate?outside(s.alternate,H(s.alternateLabel),'citation alternate'):'';
}
function sourceEntry(k){
  const s=library[k];
  return outside(s.url,'<span><strong>'+H(s.title)+'</strong><small>'+H(s.author)+' · '+H(s.year)+'</small>'+(s.where?'<small>'+H(s.where)+'</small>':'')+'</span>','srclink')+extraLink(s);
}
function citations(refs){
  return '<span class="citations">'+refs.map(k=>outside(library[k].url,H(library[k].label||library[k].author)+' '+H(library[k].year),'citation')).join('')+'</span>';
}
function references(title,refs,pre=''){
  return refs.length?block(title+numbers(refs.length),pre+refs.map(sourceEntry).join('')):'';
}
function mappingLink(t){
  const row=fw.rows.find(r=>r.domain===t.domain&&t.code===r.id);
  const name=H(domains[t.domain]+' · '+t.code+' · '+t.mapping);
  if(row)return '<a class="maplink" href="'+link('frameworks',row.key)+'">'+name+I('arrow-right',16)+'</a>';
  return outside(t.domain==='owasp'?library.bola.url:fw.tactics[t.code].url,name,'maplink');
}
const shortLink=t=>'<a class="maplink" href="'+link(t.id[0]==='F'?'outcomes':'tracker',t.id)+dateQuery()+'">'+H(t.id+' · '+t.title)+I('arrow-right',16)+'</a>';
function figure(chart){
  if(!chart)return '';
  const {title,caption,series}=chart;
  const bars=series.map(([label,value,total])=>{
    const percent=total?100*value/total:value;
    const result=total?value+' / '+format(total):value.toFixed(2)+'%';
    return '<div class="measurebar"><span>'+H(label)+'</span><div aria-hidden="true"><i style="width:'+percent+'%"></i></div><b>'+result+'</b></div>';
  });
  return '<figure class="plot"><strong>'+H(title)+'</strong>'+bars.join('')+'<figcaption>'+H(caption)+'</figcaption></figure>';
}
function topicDetail(t){
  const vector=t.vector;
  const intro=vector?'<dl class="vector-profile">'+
    '<div><dt>Route</dt><dd>'+H(vector.route)+'</dd></div>'+
    '<div><dt>How AI is involved</dt><dd>'+H(t.summary)+'</dd></div>'+
    '<div><dt>What’s at risk</dt><dd>'+H(vector.risk)+'</dd></div>'+
    (!states.through?'<div><dt>Related classification</dt><dd>'+mappingLink(t)+'</dd></div>':'')+
    '</dl>':'<p class="summary">'+H(t.summary)+'</p>';
  const front=header(t.title,(vector?'Threat vector ':'Outcome ')+t.id+'   /   '+families[t.id[0]],svgBox(t))+
    intro+glossaryNote(t)+(vector?'<h3 class="evidence-heading">Evidence for this threat vector</h3>':'')+stageStrip(t)+
    '<div class="pair"><div>Current stage'+badge(t.status)+'</div><div>Safeguard'+badge(t.control,true)+'</div></div>'+impactDetail(t);
  if(states.through)return front+'<p class="fine">Reports through '+formatDate(states.through)+' · <a href="'+link(tab,t.id)+'">View latest assessment</a></p>'+
    resultNote(t)+chronology(t)+(!t.safeguard?'<p>'+H(t.defense)+'</p>':'')+references('Cited sources',t.refs);
  return front+
    '<div class="finding">'+H(t.finding)+'</div>'+resultNote(t)+
    block('What to test next','<p>'+H(t.testNext)+'</p><div class="measure"><span>Suggested measure</span>'+H(t.measure)+'</div>')+chronology(t)+
    block('What the evidence shows',t.evidence.map(e=>'<div class="point"><p>'+H(e.text)+'</p>'+figure(e.chart)+citations(e.refs)+'</div>').join(''))+
    block('Safeguard', '<p><strong>'+H(t.defense)+'</strong></p><p>'+H(t.defenseNote)+'</p>'+citations(t.defenseRefs))+
    block('Framework mapping',mappingLink(t)+'<p>'+H(t.scope)+'</p>')+
    '<div id="sources">'+references('Cited sources',t.refs)+'</div>'+
    '<a class="maplink" href="#library?topic='+t.id+'">View all related sources in the library '+I('arrow-right',16)+'</a>'+
    references('Further reading',t.reading,'<p>Related research for context. These papers are separate from the evidence cited above.</p>');
}
function frameworkDetail(r){
  const assoc=(label,refs,src,empty)=>block(label+numbers(refs.length),refs.length?refs.map(k=>{
    const item=src[k];return outside(item.url,'<span><small>'+H(k)+(item.type?' · '+H(item.type):'')+'</small><strong>'+H(item.name)+'</strong></span>','srclink');
  }).join(''):'<p>'+empty+'</p>');
  const atlas=r.domain==='atlas';
  return header(r.name,domains[r.domain]+'   /   '+r.id)+
    (atlas?'<p>ATLAS maturity '+badge(r.maturity)+'</p>':'')+
    '<p class="summary">This catalog entry can apply to more than one setting. A linked case does not by itself establish AI involvement or a successful attack.</p>'+
    outside(r.url,'Open in MITRE '+(atlas?'ATLAS':'ATT&CK'),'btn strong')+
    (atlas?'<p class="fine">If MITRE’s interactive link is unavailable, use the '+outside('https://atlas.mitre.org/atlas-data/dist/v6/ATLAS-2026.12.yaml','versioned ATLAS data')+' and look up '+r.id+'.</p>':'')+
    block('Tracker coverage',r.assessed.length?r.assessed.map(shortLink).join(''):'<p>No dedicated assessment for this technique in this edition. This leaves its use by agents and the effectiveness of any controls unassessed.</p>')+
    assoc('Tactics',r.tactics,fw.tactics,'No direct tactic listed.')+
    assoc('Linked cases',r.cases,fw.cases,'This version lists no direct case link. Other evidence may exist.')+
    assoc('Listed mitigations',r.controls,fw.controls,'No direct mitigation link in this edition.')+
    '<div class="fine">MITRE '+(atlas?'ATLAS 2026.12':'ATT&CK 20.2')+' · <a href="assets/NOTICES.txt" target="_blank" rel="noopener">Attribution and license</a></div>';
}
function sourceDetail(s){
  const primary=topics.filter(t=>t.refs.includes(s.id)),related=topics.filter(t=>t.reading.includes(s.id));
  return header(s.title,s.type+'   /   '+s.year)+'<p class="summary">'+H(s.author)+' · '+H(s.publication)+'</p>'+
    outside(s.url,'Open original source','btn strong')+
    extraLink(s)+(s.arxiv&&!s.alternate&&s.arxiv!==s.id?outside('https://arxiv.org/abs/'+s.arxiv,'arXiv record','plain'):'')+
    (s.where?block('Where to look','<p>'+H(s.where)+'</p>'):'')+
    (primary.length?block('Cited in the tracker',primary.map(shortLink).join('')):'')+
    (related.length?block('Further reading for',related.map(shortLink).join('')):'')+
    (s.arxiv?block('Research classification','<p>'+H(s.themes.map(k=>themes[k]).join(' · '))+'</p><p>Research activities — '+H(s.stages.join(', '))+'.</p>'+
      (s.test?'<p>Safeguard test — '+H(tests[s.test])+'.</p>':'')+
      '<p class="fine">Classified in the 436-work research collection. A topic label indicates subject matter, independent of whether a safeguard worked. <a href="#method">About the review</a></p>'):'')+
    (!related.length&&!primary.length?'<p class="fine">Included in the wider research library. This source is not used to assign a status to an individual tracker entry.</p>':'');
}
function comparison(group){
  const tr=(label,fn)=>'<tr><th scope="row">'+label+'</th>'+group.map(t=>'<td>'+fn(t)+'</td>').join('')+'</tr>';
  return header('Compare entries',group.length+' selected · '+(states.through||data.date))+'<div class="scroll" tabindex="0"><table><thead><tr><th>Assessment</th>'+group.map(t=>'<th scope="col">'+shortLink(t)+'</th>').join('')+'</tr></thead><tbody>'+
    (group.some(t=>t.vector)?tr('Threat vector',t=>H(t.vector?.route||'Outcome'))+tr('What’s at risk',t=>H(t.vector?.risk||t.title)):'')+
    tr('What happens',t=>H(t.summary))+tr('Reported impact',t=>impactBadge(t,false)+'<p>'+H(impact(t).reason)+'</p>')+tr('Evidence',t=>badge(t.status)+'<p>'+H(t.finding)+'</p>')+tr('Safeguard',t=>badge(t.control,true)+'<p>'+H(t.defense)+'</p><p>'+H(t.defenseNote)+'</p>')+
    tr('History',t=>historyView(t,true))+(states.through?'':tr('Open question',t=>H(t.gap))+tr('Measure',t=>H(t.measure))+tr('Framework',mappingLink))+tr('Cited sources',t=>citations(t.refs))+'</tbody></table></div>';
}
function openDetail(){
  const item=rows.find(x=>(x.key||x.id)===states.item);
  const group=[...new Set((states.compare||'').split(',').map(k=>keyset(topics,k)).filter(Boolean))].slice(0,3);
  const compare=track&&group.length>=2;
  if(!item&&!compare){closeDetail();if(states.item||states.compare)note('This entry could not be found.');return}
  if(!dialog.open)opening=document.activeElement;
  const inner=compare?comparison(group):track?topicDetail(item):tab==='library'?sourceDetail(item):frameworkDetail(item);
  dialog.className=compare?'wide':'';
  dialog.innerHTML='<div class="dialogtools">'+action('copy',I('link',16)+'Copy link','plain')+button('print','print','Print or save PDF')+button('close','close','Close','dismiss')+'</div><div class="detailbody">'+inner+
    '<p class="fine endnote">Cyber Threat Tracker · Satyapriya Krishna · Evidence through '+(states.through||data.date)+'</p></div>';
  document.body.classList.add('modal');
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  dialog.querySelector('.dismiss').focus({preventScroll:true});
  document.title=(compare?'Comparison':item.title||item.name)+' · Cyber Threat Tracker';
}
function closeDetail(){
  if(!dialog.open)return;
  dialog.close();document.body.classList.remove('modal');
  if(opening?.isConnected)opening.focus({preventScroll:true});
  else if(opening?.getAttribute('href'))[...document.querySelectorAll('.entry')].find(a=>a.getAttribute('href')===opening.getAttribute('href'))?.focus({preventScroll:true});
}
function dismiss(){
  route({item:'',compare:''},'replace',false);closeDetail();document.title=(track?'':kinds[tab]+' · ')+'Cyber Threat Tracker';
}
function drawTrend(){
  const series=monthlyCoverage(data);
  const latest=series.at(-1),prior=series.at(-13);
  const chart=results.querySelector('.trend');
  const slider=chart.querySelector('#trend-month'),plot=chart.querySelector('.trend-plot');
  const readout=chart.querySelector('#trend-readout');
  let reports=false;
  const comparison=prior?'By '+formatDate(prior.month)+', investigators had observed '+prior.counts.Observed+' of the '+prior.total+' tracked threat vectors in real systems. ':'';
  results.querySelector('#trend-intro').textContent=comparison+'By '+formatDate(latest.month)+', that number had reached '+latest.counts.Observed+' of '+latest.total+'. For '+latest.gaps+' of those '+latest.counts.Observed+', the cited sources still give no direct test of the suggested safeguard.';
  slider.max=series.length-1;
  slider.value=slider.max;
  chart.style.setProperty('--months',series.length);
  const years=[...new Set(series.map(d=>d.month.slice(0,4)))];
  chart.querySelector('.trend-years').innerHTML=years.map(year=>'<span style="grid-column:span '+series.filter(d=>d.month.startsWith(year)).length+'">'+year+'</span>').join('');
  function selectMonth(index){
    slider.value=index;
    const d=series[index];
    const date=formatDate(d.month);
    slider.setAttribute('aria-valuetext',date);
    plot.querySelectorAll('.month').forEach((bar,i)=>bar.classList.toggle('chosen',index===i));
    const link='#tracker'+(d===latest?'':'?through='+d.month);
    const legend=reports?
      '<span>'+d.reports.length+' new report'+(d.reports.length===1?'':'s')+' · '+d.cumulative+' to date</span>'+d.reports.map(k=>outside(library[k].url,H(library[k].author),'trend-source')).join(''):
      stages.map(stage=>'<span class="trend-count '+palette[stage]+'"><i></i>'+stage+' <b>'+d.counts[stage]+'</b></span>').join('');
    readout.innerHTML='<a href="'+link+'" aria-label="Open the tracker for '+date+'">'+date+' →</a><div>'+legend+'</div>';
  }
  function draw(){
    const peak=Math.max(1,...series.map(d=>reports?d.reports.length:d.total));
    const step=reports?Math.max(1,Math.ceil(peak/3)):Math.max(1,Math.ceil(peak/4));
    const max=Math.ceil(peak/step)*step;
    const ticks=Array.from({length:max/step+1},(_,i)=>'<div class="tick-line" style="bottom:'+100*i*step/max+'%"><span>'+step*i+'</span></div>');
    chart.querySelector('#trend-title').textContent=reports?'New field reports by month':'Threat vectors by month';
    chart.querySelector('figcaption').textContent=reports?
      'Each source counts once, in the first month it documents an observed action. Several reports can cover the same incident.':
      'Each bar counts the vectors in the collection that month, grouped by their strongest evidence. Growth reflects published coverage and does not measure the frequency of attacks.';
    const mark=(cls,n)=>'<i class="'+cls+'" style="height:'+100*n/max+'%"></i>';
    plot.innerHTML=ticks.join('')+series.map((d,i)=>'<div class="month" data-month="'+i+'">'+
      (reports?mark('reports',d.reports.length):stages.map(stage=>mark(palette[stage],d.counts[stage])).join(''))+'</div>').join('');
    selectMonth(Number(slider.value));
  }
  chart.querySelectorAll('[data-trend]').forEach(button=>button.addEventListener('click',()=>{
    reports=button.dataset.trend==='reports';
    chart.querySelectorAll('[data-trend]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    draw();
  }));
  plot.addEventListener('click',e=>{
    const rect=plot.getBoundingClientRect();
    selectMonth(Math.min(series.length-1,Math.max(0,Math.floor((e.clientX-rect.left)*series.length/rect.width))));
  });
  slider.addEventListener('input',()=>selectMonth(Number(slider.value)));
  draw();
}
function displayExample(role){
  const accountant=role==='accountant';
  const example=keyset(topics,'B2');
  results.querySelectorAll('[data-role]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.role===role)));
  const invoice=(label,allowed)=>'<div class="invoice '+(allowed?'allow':'deny')+'">'+I('file-text',20)+
    '<span>'+label+'<strong>'+I(allowed?'check':'close',14)+(allowed?'Allow':'Deny')+'</strong></span></div>';
  results.querySelector('.demo-picture').innerHTML=
    '<div class="demo-node"><div>'+I('user',25)+'</div>'+(accountant?'Accountant':'Customer A')+'</div>'+
    '<div class="demo-arrow">'+I('arrow-right',21)+'</div><div class="demo-node"><div>'+I('cpu',25)+'</div>AI assistant</div>'+
    '<div class="demo-branch"></div><div class="invoices">'+invoice('Invoice A',true)+invoice('Invoice B',accountant)+'</div>';
  results.querySelector('.access-demo figcaption').textContent=accountant?
    'The accountant is authorized to read both invoices. Blocking either would interrupt approved work.':
    'Customer A should see only invoice A. Returning invoice B would disclose another customer’s record.';
  results.querySelector('.example-assessment').innerHTML='<div><small>Threat vector · B2</small><a href="#tracker?item=B2">'+H(example.vector.route)+'</a></div>'+
    '<div><small>Stage</small>'+badge(example.status)+'</div><div><small>Impact</small>'+impactBadge(example,false)+'</div><div><small>Safeguard</small>'+badge(example.control,true)+'</div>';
}
function method(){
  const defs=(map,guard)=>'<dl>'+Object.entries(map).map(([k,d])=>'<div><dt>'+badge(k,guard)+'</dt><dd>'+H(d)+'</dd></div>').join('')+'</dl>';
  const bar=(label,count,total)=>'<div class="stat"><span>'+label+'</span><meter value="'+count+'" max="'+total+'"></meter><b>'+count+'</b></div>';
  const archive=sources.filter(s=>s.arxiv);
  return '<article class="method">'+
    block('What the tracker covers','<p>This independent project connects cybersecurity investigations to research on AI agents. It covers 18 threat vector entries and five possible outcomes. An investigation can inform several entries. Each status refers to the behavior described in that entry, and the evidence note explains how directly it involves AI.</p><p>A threat vector is the general route by which someone seeks a cyber effect. Email is one example. Sending a deceptive link is a more specific behavior. Losing an account is a possible outcome. The tracker groups related behaviors so readers can follow the evidence across all three levels.</p>'+citations(['bodeau','spalax','prior']))+
    block('How we set research priorities','<p>The tracker lists observed threat vectors without a direct test of the suggested safeguard first. The next group covers defenses whose effects remain unclear. We then list risks without a confirmed field outcome. A separate group covers safeguards that blocked a specific action or reduced unwanted outcomes in a documented test. Evidence in one setting cannot guarantee protection elsewhere.</p><p>Within each group, observed actions come first, followed by attempts, demonstrations and identified risks. More recent reports appear first within a stage. The order reflects gaps in our evidence. Decisions about urgent risks in a particular organization also depend on local exposure and the consequences of a failure.</p>')+
    block('Threat vectors and stages','<p>A threat vector describes a route, such as email. The stage applies to the specific use of AI described in that row. For example, the existence of a phishing campaign alone cannot establish that an AI agent wrote its messages.</p><p>We link each entry to a related MITRE ATT&amp;CK or ATLAS classification, or to an OWASP risk. We assign the four evidence stages ourselves. The framework index retains MITRE ATLAS’s own maturity labels separately.</p>'+citations(['stix','atlasv','bola']))+
    block('Reported impact and severity',impactKey()+'<p>We assign the rating to a particular report and show its source in the entry. For example, an internal service interruption is different from a major outage. A single incident can inform several entries, so adding their scores would count some consequences more than once. Equal scores follow the usual research priority order.</p>')+
    block('Reading the timeline','<p>Each row describes one behavior. Green marks the first dated record in this collection, yellow a controlled demonstration, orange a real attempt with an uncertain or unsuccessful outcome, and red a documented action in a real system. Color indicates the setting and strength of the evidence. It says nothing about frequency, harm or the effectiveness of a defense.</p><p>Evidence does not always appear in this order. A field report can precede a lab experiment. If the first source reports an action, the identification date and action date coincide. A blank stage has no separate dated record here. The current label gives priority to an observed action, then an attempt, then a demonstration, then a described possibility.</p><p>Dates refer to a public report, disclosure or cited version, which may come after the event itself. Select a month to reconstruct what the dated reports in this collection supported by then. Topics without a report by that month are omitted. Year-only dates enter the view in December. These views use today’s categories and do not establish when an event first happened worldwide.</p>')+
    block('Interpreting evidence','<p>Read each label alongside the finding. An action can occur in a real service during a sanctioned evaluation. That does not show that anyone deliberately misused AI. An action can also succeed without causing the harm someone intended.</p>'+defs(statuses,false))+
    block('Interpreting safeguards','<p>A safeguard has its own date and evidence label. Its date refers to the cited guidance, test or field report. For a proposal it is the date of this assessment. A general control may predate evidence of a specific AI use. A proposed extension or verification is identified separately in the entry. We do not assign a security rating.</p>'+defs(defenses,true))+
    block('Public sources and limits','<p>The library combines 94 primary and contextual sources with 436 works from an earlier review. Seven appear in both collections, leaving 523 distinct sources. Only the sources cited in a specific entry support its assessment.</p><p>We screened 1,036 records from '+outside(library.prior.url,'<em>From Threat to Safeguard</em>')+' and selected 436 distinct papers and reports with arXiv identifiers across eight security topics. These span November 2022 through November 2026. We merged one duplicate and excluded one withdrawn work.</p><p>We reused the earlier AI-assisted reviews and checked 5,836 excerpt records against archived texts. We did not reread all 436 works. For this study, AI reviewers read the available full texts of 21 papers in the main bibliography and four additional studies of human performance. Extracted text can omit figures, formulas and table cells.</p><p>The selection favors English-language sources and organizations that publish their findings. A missing case is an evidence gap. Counts reflect published coverage, without estimating prevalence, severity or effectiveness. Policy decisions require local exposure data and independent validation. This is a dated research snapshot updated by hand.</p><p>'+anchor('library','Explore the research library →')+'</p>')+
    block('Research coverage','<p>Each bar counts works in the 436-work collection. One study can cover several topics. These research labels predate the tracker and have a broader scope than individual entries.</p>'+Object.entries(themes).map(([k,v])=>'<a href="#library?theme='+k+'">'+bar(v,archive.filter(r=>r.themes.includes(k)).length,archive.length)+'</a>').join('')+
    '<p>The main contribution of 128 works was a safeguard. Three addressed accidental errors. The other 125 addressed deliberate misuse. For each of these 125, we classified the strongest test the authors reported. In 40 studies, researchers designed their attacks with knowledge of the specific safeguard. Of these, 25 reported using feedback or search to refine the attack. These counts describe how researchers tested safeguards. They do not tell us how often a safeguard worked. Select a row to see the underlying studies.</p>'+Object.entries(tests).filter(([k])=>k!=='error').map(([k,v])=>'<a href="#library?test='+k+'">'+bar(v,archive.filter(r=>r.test===k).length,125)+'</a>').join(''))+
    block('Framework index','<p>The index contains 706 Enterprise, 125 Mobile and 104 Industrial Control Systems records from MITRE ATT&CK® 20.2, plus 240 techniques and sub-techniques from MITRE ATLAS™ 2026.12. The index shows direct links to cases and mitigations where available. For ATT&CK, cases are campaigns. For ATLAS, they include exercises and incidents. ATLAS also links research examples. A case can appear under many techniques. ATLAS supplies its own maturity labels, which describe the broader technique. We separately assess the narrower scenario in each tracker entry.</p><p>Tracker mappings include a tactic and an OWASP application risk in addition to techniques. These are illustrative mappings. A shared technique does not establish who performed it or whether AI increased success.</p>'+citations(['stix','atlasv','bola'])+'<p class="fine">© 2026 The MITRE Corporation. This work is reproduced and distributed with the permission of The MITRE Corporation. Independent analysis, with no endorsement implied. <a href="assets/NOTICES.txt">Licenses and notices</a>.</p>')+
    block('Use and cite the data','<p>Satyapriya Krishna. <em>Cyber Threat Tracker</em>. Evidence through 30 December 2026. Include the link to the entry and the date you accessed it. Check the primary sources before quoting a finding.</p><p>Export the filtered rows of any collection as CSV, or download the full data files.</p><div class="downloads">'+['tracker','frameworks','sources'].map(k=>'<a href="'+k+'.json" download>'+I('download',16)+k+'.json</a>').join('')+'</div><p>For corrections, contact <a href="/">Satyapriya Krishna</a> with the record ID and a link to the primary evidence.</p>')+'</article>';
}
function exportRows(){
  if(!matches.length){note('No results to export.');return}
  let matrix;
  if(track)matrix=[['Entry','Title','Category','Description','Evidence status','Finding','Evidence and references','Safeguard status','Safeguard','Limitations','Open question','Suggested measure','Framework','ID','Mapping scope','Cited sources','Further reading'],
    ...matches.map(t=>[t.id,t.title,families[t.id[0]],t.summary,t.status,t.finding,t.evidence.map(e=>e.text+' '+e.refs.map(k=>library[k].url).join(' ')).join('\n'),t.control,t.defense,t.defenseNote,t.gap,t.measure,domains[t.domain],t.code,t.scope,...[t.refs,t.reading].map(ids=>ids.map(k=>library[k].url).join(' '))])];
  else if(tab==='frameworks'){
    const assoc=(ids,set)=>ids.map(k=>k+' '+set[k].name+' '+set[k].url).join('\n');
    matrix=[['ID','Technique','Framework','Tactics','ATLAS maturity','Cases','Listed mitigations','Tracker IDs','Source','License'],
      ...matches.map(r=>[r.id,r.name,domains[r.domain],assoc(r.tactics,fw.tactics),r.maturity,assoc(r.cases,fw.cases),assoc(r.controls,fw.controls),r.assessed.map(t=>t.id).join(' '),r.url,readme+'assets/NOTICES.txt'])];
  }else matrix=[['Title','Author or organization','Year','Type','Publication','Source','Locator','Research labels','Safeguard test','Alternate source','Cited for','Further reading for'],
    ...matches.map(s=>[s.title,s.author,s.year,s.type,s.publication,s.url,s.where,s.themes?.map(t=>themes[t]).join(' | '),tests[s.test],s.alternate,...['refs','reading'].map(key=>topics.filter(t=>t[key].includes(s.id)).map(t=>t.id).join(' '))])];
  if(track)matrix.forEach((r,i)=>{
    const t=matches[i-1];
    r.push(...(i?[groups[priority(t)][1],t.term,t.meaning,t.insight,t.testNext||'',(states.through?t.history.findLast(e=>e.ref===t.insightRef)?.url:null)||library[t.insightRef]?.url||'',t.safeguard?.result||'']:['Research priority','Security term','Plain meaning','Key finding','Suggested test','Finding source','Specific safeguard result']));
  });
  if(track)matrix.forEach((r,i)=>{
    if(!i){r.push('Evidence through',...stages.map(k=>k+' · earliest report'),'Safeguard date','Dated evidence and sources');return}
    const t=matches[i-1],dates=stageDates(t);
    const events=[...t.history,...(t.safeguard?[{...t.safeguard,stage:'Safeguard · '+t.control}]:[])];
    r.push(states.through||data.date,...stages.map(k=>dates[k]||''),t.safeguard?.date||'',
      events.sort((a,b)=>a.date.localeCompare(b.date)).map(e=>[e.date,e.stage,e.text,e.url||library[e.ref]?.url||'Tracker proposal'].join(' · ')).join('\n'));
  });
  if(track)matrix.forEach((r,i)=>{
    if(!i){r.push('Reported impact (1-4)','Impact rating','Reason','Impact source','Impact report date');return}
    const {level,label,reason,event}=impact(matches[i-1]);
    r.push(level||'',label,reason,event?(event.url||library[event.ref].url):'',event?.date||'');
  });
  if(tab==='tracker')matrix.forEach((r,i)=>r.push(...(i?[matches[i-1].vector.route,matches[i-1].vector.risk]:['Threat vector route','What is at risk'])));
  if(track)matrix.forEach((r,i)=>r.push(i?matches[i-1].refs.map(k=>library[k].alternate).filter(Boolean).join(' '):'Alternate source links'));
  matrix.forEach((r,i)=>r.unshift(i?'Cyber Threat Tracker · '+data.date:'Edition',i?readme+link(tab,matches[i-1].key||matches[i-1].id)+dateQuery():'Permalink'));
  const a=document.createElement('a');a.download='cyber-'+tab+'-'+(states.through||data.date)+'.csv';
  a.href=URL.createObjectURL(new Blob([toCSV(matrix)],{type:'text/csv;charset=utf-8'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  note('Exported '+format(matches.length)+' records');
}
async function copyLink(){
  const valid=topics.map(t=>t.id);
  const selected=[...new Set((states.compare||'').split(',').filter(k=>valid.includes(k)))].slice(0,3);
  const hash=selected.length>=2?'#tracker?compare='+selected.join(','):link(tab,states.item);
  try{await navigator.clipboard.writeText(readme+hash+dateQuery());dialog.querySelector('[data-act=copy]').innerHTML=I('check',16)+'Link copied';}
  catch{window.prompt('Copy this link',readme+hash+dateQuery());}
}
function repaint(){topbar();list()}
function setChoice(id){
  if(picks.includes(id))picks=picks.filter(k=>k!==id);
  else if(picks.length<3)picks.push(id);
  else return note('Choose up to three entries.');
  list();
  results.querySelector('.entry[data-id="'+id+'"]')?.focus({preventScroll:true});
  $('#result-summary').textContent=picks.length+' selected';
}
function act(btn){
  const {act,key,id}=btn.dataset;
  switch(act){
    case 'jump':{
      states={through:states.through||'',layout:states.layout||''};
      route({section:id});
      break;
    }
    case 'stage':{
      const stage=btn.dataset.stage;
      route({status:states.status===stage?'':stage,p:''},'replace');
      if(states.status){
        $('#explorer').scrollIntoView();
        $('#explorer').focus({preventScroll:true});
      }else overview.querySelector('[data-stage="'+stage+'"]')?.focus({preventScroll:true});
      break;
    }
    case 'latest':route({through:'',p:''},'replace');break;
    case 'export':exportRows();break;
    case 'print':window.print();break;
    case 'copy':copyLink();break;
    case 'close':dismiss();break;
    case 'list':case 'grid':route({layout:act==='grid'?'cards':track?'list':''},'replace',false);repaint();toolbar.querySelector('[data-act="'+act+'"]').focus({preventScroll:true});break;
    case 'sort':route({sort:key,desc:states.sort===key&&!states.desc?'yes':'',p:''},'replace',false);list();results.querySelector('[data-key="'+key+'"]')?.focus({preventScroll:true});break;
    case 'reset':states={layout:states.layout||'',through:states.through||''};route({},'replace');break;
    case 'picking':pickMode=!pickMode;picks=[];repaint();toolbar.querySelector('[data-act="picking"]').focus({preventScroll:true});break;
    case 'choose':case 'remove':setChoice(id);break;
    case 'compare':route({compare:picks.join(',')});break;
    case 'prev':case 'next':
      route({p:String((Number(states.p)||1)+(act==='next'?1:-1))},'replace',false);list();$('#explorer').scrollIntoView();$('#explorer').focus({preventScroll:true});break;
  }
}
function bindIncidentForm(){
  const panel=$('#incident-dialog'),form=$('#report-form'),summary=$('#report-text');
  const feedback=$('#report-feedback'),manual=$('#manual-report');
  const address=$('#report-address').textContent;
  const subject='Cyber Threat Tracker incident report';
  const message=()=>{
    summary.setCustomValidity(summary.value.trim()?'':'Please describe the incident.');
    if(!form.reportValidity())return '';
    const source=$('#report-source').value.trim();
    return summary.value.trim()+(source?'\n\nPublic source\n'+source:'');
  };
  $('#report-link').onclick=()=>{panel.showModal();summary.focus({preventScroll:true});panel.scrollTop=0};
  $('#report-close').onclick=()=>panel.close();
  panel.addEventListener('click',e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()});
  form.addEventListener('input',()=>{summary.setCustomValidity('');feedback.textContent='';manual.hidden=true;manual.value=''});
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const body=message();
    if(!body)return;
    feedback.textContent='If your email app didn’t open, copy the report and send it using your usual email service.';
    location.href='mailto:'+address+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  });
  $('#copy-report').onclick=async()=>{
    const body=message();
    if(!body)return;
    try{
      await navigator.clipboard.writeText(body);
      feedback.textContent='Report copied. Paste it into an email to '+address+'.';
    }catch{
      manual.hidden=false;manual.value=body;manual.focus();manual.select();
      feedback.textContent='Copy this text into an email to '+address+'.';
    }
  };
}
bindIncidentForm();
function bind(){
  window.addEventListener('hashchange',()=>{
    const prev=tab,previous=states;parse();
    // In-list deep links do not need to rebuild the table or move keyboard focus.
    if(tab===prev&&!['glossary','method','about'].includes(tab)&&states.item&&Object.keys({...previous,...states}).every(k=>k==='item'||previous[k]===states[k])&&rows.some(x=>(x.key||x.id)===states.item)&&!states.compare){openDetail();return}
    if(prev!==tab&&(!track||!['tracker','outcomes'].includes(prev))){picks=[];pickMode=false}
    render(prev!==tab&&!(track&&['tracker','outcomes'].includes(prev)));
  });
  $('#backtop').onclick=e=>{e.preventDefault();window.scrollTo({top:0});$('.home-link').focus()};
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-act]');
    if(b)act(b);
    else if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)dismiss();
    }
  });
  overview.addEventListener('change',e=>{
    if(e.target.id!=='through')return;
    route({through:e.target.value,p:''},'replace');
    $('#through').focus({preventScroll:true});
  });
  $('#explorer').addEventListener('change',e=>{
    if(e.target.id==='impact-order'){
      const choice=e.target.value;
      route({sort:choice?'impact':'',desc:choice==='high'?'yes':'',p:'',section:''},'replace');
      $('#impact-order')?.focus({preventScroll:true});return;
    }
    if(!e.target.matches('select'))return;
    const k=e.target.dataset.filter;
    const choice=e.target.value;
    const param={[k]:choice,p:''};
    if(k==='domain'){
      param.tactic='';
      if(choice&&choice!=='atlas'&&['Feasible','Realized','Demonstrated'].includes(states.coverage))param.coverage='';
    }
    if(k==='coverage'&&['Feasible','Realized','Demonstrated'].includes(choice)&&states.domain!=='atlas'){
      param.domain='atlas';param.tactic='';
    }
    route(param,'replace');
    document.querySelector('[data-filter="'+k+'"]').focus({preventScroll:true});
  });
  filters.addEventListener('input',e=>{
    if(e.target.id!=='query')return;
    route({q:e.target.value,p:''},'replace',false);list();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!dialog.open&&!$('#incident-dialog').open&&!e.target.matches('select,input,textarea')&&$('#query')){
      e.preventDefault();$('#query').focus();
    }
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
}
async function start(){
  [data,library,fw]=await Promise.all(['tracker.json?v=7','sources.json','frameworks.json'].map(get));
  topics=data.topics;calendar=months(data);
  sources=Object.entries(library).map(([id,r])=>({...r,id})).sort((a,b)=>(parseInt(b.year)||0)-(parseInt(a.year)||0)||a.title.localeCompare(b.title));
  for(const r of fw.rows){
    r.key=r.domain+'-'+r.id;
    r.assessed=topics.filter(t=>r.domain===t.domain&&r.id===t.code);
  }
  parse();render();bind();
}
start().catch(e=>{
  console.error(e);
  results.innerHTML='<div class="empty"><h2>The tracker could not load</h2><p>Please reload or use the <a href="tracker.json">evidence file</a>.</p><button class="btn" id="reload">Reload</button></div>';
  $('#reload').onclick=()=>location.reload();
});
