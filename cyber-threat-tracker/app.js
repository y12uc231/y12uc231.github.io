import {basics} from './glossary.js?v=11';
import {monthlyCoverage,impact,byImpact,impactDirection,impactScale,groups,byPriority,priority,stages,stageDates,formatDate,snapshot,months} from './milestones.js?v=12';
import {icon as I} from './icons.js';
import {families,statuses,defenses,domains,themes,tests,palette,kinds,desc,escape as H,norm,format,toCSV} from './data-ui.js?v=11';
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
  const count=entries.length+(entries.length===1?' term':' terms');
  $('#result-summary').textContent=count;
  results.innerHTML='<div class="termcount">'+count+(states.q?action('reset','Clear search','plain'):'')+'</div>'+
    '<dl class="definitions">'+entries.map(g=>'<div><dt>'+H(g.name)+(g.technique?'<small>'+H(g.technique)+'</small>':'')+'</dt><dd>'+H(g.meaning)+
      '<div>'+g.entries.map(shortLink).join('')+'</div></dd></div>').join('')+'</dl>'+
    (!entries.length?'<p>No matching term.</p>':'');
}
function statusSummary(){
  // Use the full dated snapshot so a search doesn't change the overall picture.
  const observed=rows.filter(t=>t.status==='Observed');
  const gaps=observed.filter(t=>priority(t)===0).length;
  const n=observed.length;
  const title=states.through?'Historical snapshot':'Current status';
  const example=(id,text)=>'<a href="'+link(tab,id)+dateQuery()+'">'+text+'</a>';
  const examples=keyset(observed,'C1')&&keyset(observed,'B2')
    ?', including '+example('C1','theft of access tokens')+' and '+example('B2','unauthorized access to private records'):'';
  let text='We found descriptions of '+rows.length+' potential threat vector'+(rows.length===1?'':'s')+' and no confirmed cases in real systems.';
  if(n){
    text='Investigators have observed <strong>'+n+' of '+rows.length+' threat vectors</strong> in real systems'+examples+'.';
    if(gaps===n)text+=' We found no reports of anyone testing or using the listed safeguards.';
    else if(gaps)text+=' For <strong>'+gaps+' of those '+n+'</strong>, the sources describe possible safeguards but report no tests of how well they work.';
  }
  return '<section class="status-summary"><h2>'+title+'</h2><p>'+text+'</p></section>';
}
function featuredComparison(set){
  const featured=keyset(set,'E1')?.safeguard?.result;
  return featured?'<a class="featured" href="'+link(tab,'E1')+dateQuery()+'">Researchers tested two safeguards against hidden instructions in an AgentDojo simulation. The agent completed <strong>8%</strong> of user tasks with PiGuard and <strong>51%</strong> with CausalArmor. Attacks succeeded in about 1% of trials with either safeguard. <span>Comparison '+I('arrow-right',14)+'</span></a>':'';
}
function glossaryNote(t){
  return '<details class="termnote"><summary>'+H(t.term)+'</summary><p>'+H(t.meaning)+'</p><a href="#glossary?q='+t.id+'">Related terms →</a></details>';
}
function resultNote(t){
  const g=t.safeguard;
  if(!g?.result)return '';
  const s=library[g.ref];
  return block('What worked','<p>'+H(g.result)+'</p>'+outside(g.resultURL||g.url||s.url,H(s.author)+' · '+formatDate(g.resultDate||g.date),'citation'));
}

const statusGuide={
  Identified:'A source or the tracker describes how the risk could arise.',
  Demonstrated:'Researchers reproduced the behavior in a controlled test.',
  Attempted:'An attempt in a real system failed or investigators could not confirm the outcome.',
  Observed:'Investigators documented the action in a real system.'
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
  return '<p>We rate the most serious consequence documented by the selected month. The score does not tell us how likely the event is or how much AI contributed to the harm.</p>'+
    '<ol class="impact-key">'+impactScale.map(([label,meaning])=>'<li><b>'+label+'</b> · '+meaning+'</li>').join('')+'</ol>'+
    '<p>Unknown means the action was observed but its consequences are unclear. No field outcome means we have no confirmed result in a real system. Both categories appear after rated entries and receive no score.</p>';
}
function impactDetail(t){
  const {event,reason}=impact(t);
  const source=event?outside(event.url||library[event.ref].url,H(library[event.ref].author)+' · '+formatDate(event.date),'citation'):'';
  return '<div class="impact-detail"><strong>Reported impact</strong> '+impactBadge(t,false)+'<p>'+H(reason)+'</p>'+source+
    '<details><summary>How severity is scored</summary>'+impactKey()+'</details></div>';
}
function impactOrder(){
  const selected=impactDirection(states)||(states.sort==='priority'?'priority':'');
  const options={high:'Highest impact first',low:'Lowest impact first',priority:'Research priority'};
  const placeholder=selected?'':'<option value="" disabled selected>Sort by impact</option>';
  return '<label class="impact-order" title="Sort by impact">'+I('arrow-down-up',15)+'<span>'+(options[selected]||'Sort by impact')+'</span>'+I('chevron-down',14)+
    '<select id="impact-order" aria-label="Sort by impact">'+placeholder+Object.entries(options).map(([v,k])=>'<option value="'+v+'"'+(selected===v?' selected':'')+'>'+k+'</option>').join('')+'</select></label>';
}
function stageChart(){
  const label=tab==='tracker'?'Threat vectors':'Outcomes';
  overview.style.setProperty('--columns',Math.max(14,...stages.map(k=>rows.filter(t=>t.status===k).length)));
  const dropdown='<label class="cutoff"><span>'+I('calendar',15)+formatDate(states.through||data.date,true)+I('chevron-down',14)+'</span>'+
     '<select id="through" aria-label="Show evidence published through">'+calendar.map((m,i)=>'<option value="'+(i?m:'')+'" '+(m===states.through?'selected':'')+'>'+formatDate(m)+(i?'':' · Latest')+'</option>').join('')+'</select></label>';
  return '<div class="charthead"><h2>'+label+' by stage</h2>'+dropdown+'</div>'+
    stages.map(k=>{
      const n=rows.filter(t=>t.status===k).length;
      return action('stage','<span>'+k+'</span><span class="dotplot" aria-hidden="true">'+'<i></i>'.repeat(n)+'</span><b>'+n+'</b>',
        'barrow '+palette[k],'data-stage="'+k+'" aria-pressed="'+(k===states.status)+'" title="'+statusGuide[k]+'"');
    }).join('');
}
function stageStrip(t){
  const dates=stageDates(t);
  return '<span class="steps">'+stages.map(k=>{
    const d=dates[k],current=k===t.status;
    const info=k===stages[0]?'Earliest report for this threat vector or outcome.':statusGuide[k];
    return '<span class="step '+palette[k]+(current?' current':'')+(d?' recorded':'')+'" title="'+H(info+' '+(d?formatDate(d):'We found no report for this stage.'))+'">'+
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
  return block('Evidence history',historyView(t));
}

function note(msg){const n=$('#toast');n.innerText=msg;n.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.classList.remove('show'),2800)}
function keyset(arr,id){return arr.find(x=>x.id===id)}
function parse(){
  const [name,query]=location.hash.slice(1).split('?');
  tab=Object.hasOwn(kinds,name)?name:'tracker';track=tab==='tracker'||tab==='outcomes';nav=track?'tracker':tab;
  states=Object.fromEntries(new URLSearchParams(query));
  if(track&&!states.sort&&groups.some(([id])=>id===states.section))states.sort='priority';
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
  const catalog=tab==='library'||tab==='frameworks';
  $('#hero').hidden=catalog;
  document.body.dataset.outcomes=String(tab==='outcomes');
  document.querySelectorAll('nav a').forEach(a=>{if(a.dataset.page===nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  document.title=(nav==='tracker'?'':kinds[nav]+' · ')+'Cyber Threat Tracker';
  hero.innerHTML=catalog?'':'<h1>'+(track?'Cyber Threat Tracker':kinds[nav])+'</h1>'+(desc[tab]?'<p>'+desc[tab]+'</p>':'');
  $('#collection-links').hidden=!track;
  $('#collection-links').innerHTML=anchor('library',I('book',15)+format(sources.length)+' sources')+
    anchor('frameworks',I('layers',15)+format(fw.rows.length)+' techniques');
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
      hero.querySelector('h1').textContent='About the tracker';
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
    if(tab==='tracker')hero.insertAdjacentHTML('beforeend',statusSummary());
  }
  topbar();
  const placeholder=window.innerWidth<390?(track?'Search threats or IDs':tab==='library'?'Search sources or authors':'Search techniques or IDs'):track?'Search names, keywords or technique IDs':tab==='library'?'Search titles, authors, or arXiv IDs':'Search techniques, IDs, controls, or cases';
  filters.innerHTML='<div class="search">'+I('search',19)+'<input type="search" maxlength="170" id="query" value="'+H(states.q)+'" placeholder="'+placeholder+'" aria-label="'+placeholder+'"><kbd>/</kbd></div>'+
    controls.map(([key,label,options])=>'<label class="select '+(states[key]?'applied':'')+'"><span>'+H(options[states[key]]||label)+'</span>'+I('chevron-down',16)+'<select aria-label="'+label+'" data-filter="'+key+'"><option value="">All '+({group:'categories',status:'stages',domain:'frameworks',control:'safeguards',coverage:'evidence',tactic:'tactics',type:'source types',year:'years',theme:'topics',test:'tests'}[key])+'</option>'+
      Object.entries(options).sort((a,b)=>key==='year'?parseInt(b[0])-parseInt(a[0]):0).map(([k,v])=>'<option value="'+H(k)+'" '+(states[key]===k?'selected':'')+'>'+H(v)+'</option>').join('')+'</select></label>').join('');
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
    '<h1>'+kinds[tab]+numbers(rows.length)+'</h1>';
  const view=cardView();
  const subject=tab==='library'?'<label class="select subject '+(states.topic?'applied':'')+'"><span>'+H(states.topic?keyset(topics,states.topic).title:'Tracker entry')+'</span>'+I('chevron-down',16)+'<select data-filter="topic" aria-label="Tracker entry"><option value="">All tracker entries</option>'+topics.map(t=>'<option value="'+t.id+'" '+(t.id===states.topic?'selected':'')+'>'+H(t.id+' · '+t.title)+'</option>').join('')+'</select></label>':'';
  toolbar.innerHTML='<div class="tabs">'+left+'</div><div class="tools">'+subject+
    (track?impactOrder()+action('picking',I('compare',16)+(pickMode?'Cancel':'Compare'),'plain', 'aria-label="'+(pickMode?'Cancel comparison':'Compare entries')+'" title="Compare entries" aria-pressed="'+pickMode+'"'):'')+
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
  const direction=track&&impactDirection(states);
  if(direction)matches.sort((a,b)=>byImpact(a,b,direction==='low'));
  else if(track&&!validSort.includes(states.sort))matches.sort(byPriority);
  if(validSort.includes(states.sort))matches.sort((a,b)=>String(sortBy(a,states.sort)).localeCompare(String(sortBy(b,states.sort)),'en',{numeric:true})*(states.desc?-1:1));
  const np=Math.ceil(matches.length/pageSize),page=Math.max(1,Math.min(Math.trunc(+states.p)||1,np)),slice=matches.slice((page-1)*pageSize,page*pageSize);
  const active=controls.some(([k])=>states[k])||states.q||states.sort||(tab==='library'&&states.topic);
  $('#result-summary').innerText=format(matches.length)+(matches.length===1?' result':' results');
  const matchLabel=tab==='tracker'&&states.status?format(matches.length)+' '+states.status.toLowerCase()+' threat vector'+(matches.length===1?'':'s'):format(matches.length)+' of '+format(rows.length)+(rows.length===1?' result':' results');
  let header=active&&matches.length?'<div class="active">'+matchLabel+' '+action('reset',I('close',14)+'Clear all','plain')+'</div>':'';
  if(!matches.length){
    if(track&&states.through&&!rows.length){
      results.innerHTML='<div class="empty"><h2>No reports available by '+formatDate(states.through)+'</h2>'+action('latest','Show latest','btn')+'</div>';return;
    }
    results.innerHTML=header+'<div class="empty">'+I('search',30)+'<h2>No matching records</h2>'+action('reset','Reset filters','btn')+(track&&states.through?action('latest','Show latest','btn'):'')+(states.q?['tracker','outcomes','frameworks','library'].filter(p=>p!==tab).map(p=>'<a href="#'+p+'?q='+encodeURIComponent(states.q)+'">Search '+kinds[p].toLowerCase()+' →</a>').join(''):'')+'</div>';return;
  }
  const cols=track?[['name',tab==='tracker'?'Threat vector':'Outcome'],['status',tab==='tracker'?'Threat stages':'Evidence timeline'],['control','Safeguard']]:
    tab==='frameworks'?[['name','Technique'],['domain','Framework'],['cases','Linked cases'],['controls','Mitigations']]:[['name','Source'],['type','Source type'],['year','Year']];
  const className=(cardView()?'cards':'table')+(track?' topic':tab==='frameworks'?' framework':' library');
  const th=cols.map(([k,title])=>action('sort',title+I(states.sort===k?(states.desc?'arrow-down':'arrow-up'):'arrow-down-up',13),'sort','data-key="'+k+'" aria-label="Sort by '+title+'" '+(states.sort===k?'aria-pressed="true"':''))).join('');
  const pages=np<2?'':'<div class="pages">'+action('prev',I('chevron-left',16)+'Previous','btn',page===1?'disabled':'')+'<span>Page '+page+' of '+np+'</span>'+action('next','Next'+I('chevron-right',16),'btn',page===np?'disabled':'')+'</div>';
  const earlier=track&&states.through?'<div class="rewind">'+action('latest','Show latest','plain')+'</div>':'';
  if(track&&!direction&&!validSort.includes(states.sort)){
    const grouped=groups.map(([key,label],index)=>{
      const set=slice.filter(t=>priority(t)===index);
      if(!set.length)return '';
      if(tab==='outcomes')label=label.replace('Observed threat vectors','Observed outcomes');
      return '<section class="group" id="section-'+key+'" tabindex="-1"><h2>'+label+numbers(set.length)+'</h2>'+featuredComparison(set)+
        '<div class="'+className+'"><div class="thead">'+th+'</div>'+set.map(topicRow).join('')+'</div></section>';
    }).join('');
    results.innerHTML=earlier+header+(pickMode?compareBar():'')+grouped;return;
  }
  results.innerHTML=earlier+header+(track&&pickMode?compareBar():'')+'<div class="'+className+'"><div class="thead">'+th+'</div>'+slice.map(r=>track?topicRow(r):tab==='frameworks'?frameworkRow(r):libraryRow(r)).join('')+'</div>'+pages;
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
  const status='<span class="statusline">'+impactBadge(t)+'<small>'+t.id+'<em></em>'+H(code)+'</small></span>';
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
    '</dl>':'<p class="summary">'+H(t.summary)+'</p>';
  const front=header(t.title,(vector?'Threat vector ':'Outcome ')+t.id+'   /   '+families[t.id[0]],svgBox(t))+
    intro+glossaryNote(t)+stageStrip(t)+
    '<div class="pair"><div>Safeguard'+badge(t.control,true)+'</div></div>'+impactDetail(t);
  if(states.through)return front+'<p class="fine">Reports through '+formatDate(states.through)+' · <a href="'+link(tab,t.id)+'">View latest assessment</a></p>'+
    resultNote(t)+chronology(t)+(!t.safeguard?'<p>'+H(t.defense)+'</p>':'')+references('Cited sources',t.refs);
  return front+
    resultNote(t)+
    chronology(t)+
    block('What the evidence shows',t.evidence.map(e=>'<div class="point"><p>'+H(e.text)+'</p>'+figure(e.chart)+citations(e.refs)+'</div>').join(''))+
    block('Safeguard', '<p><strong>'+H(t.defense)+'</strong></p><p>'+H(t.defenseNote)+'</p>'+citations(t.defenseRefs))+
    block('What to test next','<p>'+H(t.testNext)+'</p><div class="measure"><span>Measure</span>'+H(t.measure)+'</div>')+
    block('Framework mapping',mappingLink(t)+'<p>'+H(t.scope)+'</p>')+
    '<div id="sources">'+references('Cited sources',t.refs)+'</div>'+
    '<a class="maplink" href="#library?topic='+t.id+'">Research library '+I('arrow-right',16)+'</a>'+
    references('Further reading',t.reading);
}
function frameworkDetail(r){
  const assoc=(label,refs,src,empty)=>block(label+numbers(refs.length),refs.length?refs.map(k=>{
    const item=src[k];return outside(item.url,'<span><small>'+H(k)+(item.type?' · '+H(item.type):'')+'</small><strong>'+H(item.name)+'</strong></span>','srclink');
  }).join(''):'<p>'+empty+'</p>');
  const atlas=r.domain==='atlas';
  return header(r.name,domains[r.domain]+'   /   '+r.id)+
    (atlas?'<p>ATLAS maturity '+badge(r.maturity)+'</p>':'')+
    '<p class="summary">A linked case alone cannot establish AI involvement or a successful attack.</p>'+
    outside(r.url,'MITRE '+(atlas?'ATLAS':'ATT&CK'),'btn strong')+
    (atlas?'<p class="fine">'+outside('https://atlas.mitre.org/atlas-data/dist/v6/ATLAS-2026.12.yaml','ATLAS dataset')+'</p>':'')+
    block('Tracker coverage',r.assessed.length?r.assessed.map(shortLink).join(''):'<p>No tracker assessment yet.</p>')+
    assoc('Tactics',r.tactics,fw.tactics,'No tactic listed.')+
    assoc('Linked cases',r.cases,fw.cases,'No linked cases in this edition.')+
    assoc('Listed mitigations',r.controls,fw.controls,'This edition lists no mitigation for this technique.')+
    '<div class="fine">MITRE '+(atlas?'ATLAS 2026.12':'ATT&CK 20.2')+' · <a href="assets/NOTICES.txt" target="_blank" rel="noopener">Attribution and license</a></div>';
}
function sourceDetail(s){
  const primary=topics.filter(t=>t.refs.includes(s.id)),related=topics.filter(t=>t.reading.includes(s.id));
  return header(s.title,s.type+'   /   '+s.year)+'<p class="summary">'+H(s.author)+' · '+H(s.publication)+'</p>'+
    outside(s.url,'Original source','btn strong')+
    extraLink(s)+(s.arxiv&&!s.alternate&&s.arxiv!==s.id?outside('https://arxiv.org/abs/'+s.arxiv,'arXiv record','plain'):'')+
    (s.where?block('Relevant sections','<p>'+H(s.where)+'</p>'):'')+
    (primary.length?block('Cited in the tracker',primary.map(shortLink).join('')):'')+
    (related.length?block('Further reading for',related.map(shortLink).join('')):'')+
    (s.arxiv?block('Research classification','<p>'+H(s.themes.map(k=>themes[k]).join(' · '))+'</p><p>Research activities — '+H(s.stages.join(', '))+'.</p>'+
      (s.test?'<p>Safeguard test — '+H(tests[s.test])+'.</p>':'')+
      '<p class="fine"><a href="#method">About the review</a></p>'):'')+
    (!related.length&&!primary.length?'<p class="fine">Background source only.</p>':'');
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
    '<p class="fine endnote">Cyber Threat Tracker · Satyapriya Krishna · '+formatDate(states.through||data.date)+'</p></div>';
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
  const comparison=prior?'By '+formatDate(prior.month)+', public reports documented '+prior.counts.Observed+' of the '+prior.total+' tracked threat vectors in real systems. ':'';
  results.querySelector('#trend-intro').textContent=comparison+'By '+formatDate(latest.month)+', that number had reached '+latest.counts.Observed+' of '+latest.total+'. For '+latest.gaps+' of those '+latest.counts.Observed+', we found no direct evidence that anyone had tested the proposed safeguards.';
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
      '<span>'+d.reports.length+' new report'+(d.reports.length===1?'':'s')+' · '+d.cumulative+' to date</span>'+d.reports.map(k=>outside(library[k].url,H(library[k].label||library[k].author),'trend-source')).join(''):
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
      'We count each source once, in the month it first reports an action in a real system. Several sources may describe the same incident.':
      'The collection grows as evidence becomes public. These counts cannot tell us how often attacks occur.';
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
    'The accountant has permission to read both invoices. Blocking either one would keep the accountant from completing the task.':
    'Customer A should see only invoice A. Returning invoice B would disclose another customer’s record.';
  results.querySelector('.example-assessment').innerHTML='<div><small>Threat vector · B2</small><a href="#tracker?item=B2">'+H(example.vector.route)+'</a></div>'+
    '<div><small>Stage</small>'+badge(example.status)+'</div><div><small>Impact</small>'+impactBadge(example,false)+'</div><div><small>Safeguard</small>'+badge(example.control,true)+'</div>';
}
function method(){
  const bar=(label,count,total)=>'<div class="stat"><span>'+label+'</span><meter value="'+count+'" max="'+total+'"></meter><b>'+count+'</b></div>';
  const archive=sources.filter(s=>s.arxiv);
  return '<article class="method">'+
    block('What counts as a threat vector','<p>A threat vector is a route through which someone could harm a system or its users. For example, an attacker might use a deceptive email to persuade someone to approve a sign-in. The email is the threat vector. Unauthorized access to the account is a possible outcome. We track '+data.topics.filter(t=>t.vector).length+' threat vectors by behavior and keep '+data.topics.filter(t=>!t.vector).length+' outcomes separate. A single investigation can support several entries.</p>'+citations(['bodeau','spalax','prior']))+
    block('Evidence and impact','<p>We assign the strongest stage supported by a dated source. Each date marks when a source published or disclosed a finding. The event itself may have happened earlier. Historical views include only evidence available by the selected month. The field report chart counts each source once, even when it covers several behaviors.</p>'+
      '<p>An agent can affect a real system during an authorized evaluation. Observing the action tells us little about intent or how much AI contributed. We rate the most serious documented consequence in a linked incident. Adding the scores could count the same incident more than once.</p><p>'+anchor('about','Evidence stages and impact scale →')+'</p>')+
    block('Safeguards and priority','<p>The tracker lists the highest reported impact first. In the research priority view, we give precedence to observed threats with untested safeguards. Next come safeguards with uncertain results, risks without a confirmed field outcome and safeguards that worked in a specific test or incident. Within each group, stronger evidence comes first, then newer reports.</p><p>We date a safeguard by its source or, for our own proposals, by the assessment date. Researchers may have proposed a safeguard before anyone reported the behavior. A test result applies to the setting studied.</p>')+
    block('Public sources and limits','<p>Of '+sources.length+' library sources, '+new Set(data.topics.filter(t=>t.vector).flatMap(t=>t.refs)).size+' directly support threat vector entries. We combined '+sources.filter(s=>s.where).length+' selected sources with '+archive.length+' works from an earlier review and removed '+archive.filter(s=>s.where).length+' overlaps.</p><p>We screened 1,036 records from '+outside(library.prior.url,'<em>From Threat to Safeguard</em>')+' and selected 436 distinct papers and reports with arXiv identifiers across eight security topics. These span November 2022 through November 2026. We merged one duplicate and excluded one withdrawn work.</p><p>We reused the earlier AI-assisted reviews and checked 5,836 excerpts against archived texts. We did not reread all 436 works. For this study, AI reviewers read the available full texts of 21 papers in the main bibliography and four additional studies of human performance. Extracted text can omit figures, formulas and table cells.</p><p>We update the collection by hand. It favors English-language sources and organizations that publish their findings. We cannot estimate how many incidents go unreported.</p><p>'+anchor('library','Research library →')+'</p>')+
    block('Research coverage','<p>Each of the 436 papers and reports can cover more than one topic.</p>'+Object.entries(themes).map(([k,v])=>'<a href="#library?theme='+k+'">'+bar(v,archive.filter(r=>r.themes.includes(k)).length,archive.length)+'</a>').join('')+
    '<p>Of the 128 studies that proposed safeguards, three focused on accidental errors and 125 on deliberate misuse. In 40 of those 125 studies, researchers designed attacks specifically to test the proposed safeguard. In 25 of those 40 studies, researchers used feedback or search to refine their attacks. The categories below describe how researchers tested the safeguards.</p>'+Object.entries(tests).filter(([k])=>k!=='error').map(([k,v])=>'<a href="#library?test='+k+'">'+bar(v,archive.filter(r=>r.test===k).length,125)+'</a>').join(''))+
    block('Framework index','<p>MITRE ATT&CK® 20.2 contributes 706 Enterprise, 125 Mobile and 104 Industrial Control Systems techniques and sub-techniques. MITRE ATLAS™ 2026.12 adds 240. Linked cases include campaigns and, for ATLAS, exercises and incidents. We keep MITRE’s original maturity labels. Our own evidence stages describe the specific use of AI in each entry.</p><p>We also map one entry to an ATT&CK tactic and one to an OWASP risk. These links show which behaviors the frameworks describe. They cannot tell us whether AI made an attack more likely to succeed.</p>'+citations(['stix','atlasv','bola'])+'<p class="fine">© 2026 The MITRE Corporation. This work is reproduced and distributed with the permission of The MITRE Corporation. Independent analysis, with no endorsement implied. <a href="assets/NOTICES.txt">Licenses and notices</a>.</p>')+
    block('Use and cite the data','<p>Satyapriya Krishna. <em>Cyber Threat Tracker</em>. Evidence through 30 December 2026. Cite the entry URL and date accessed.</p><div class="downloads">'+['tracker','frameworks','sources'].map(k=>'<a href="'+k+'.json" download>'+I('download',16)+k+'.json</a>').join('')+'</div>')+'</article>';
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
    case 'sort':route({sort:key,desc:states.sort===key&&!states.desc?'yes':'',p:'',section:''},'replace',false);repaint();results.querySelector('[data-key="'+key+'"]')?.focus({preventScroll:true});break;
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
      const sort=choice==='priority'?'priority':choice==='low'?'impact':'';
      route({sort,desc:choice==='low'?'no':'',p:'',section:''},'replace');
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
  [data,library,fw]=await Promise.all(['tracker.json?v=11','sources.json?v=11','frameworks.json'].map(get));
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
