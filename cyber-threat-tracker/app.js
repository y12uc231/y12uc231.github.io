import {icon as I} from './icons.js';
import {families,statuses,defenses,domains,themes,tests,palette,kinds,desc,escape as H,norm,format,toCSV} from './data-ui.js';
const $=q=>document.querySelector(q);
const dialog=$('#detail'),hero=$('#intro'),results=$('#results'),toolbar=$('#toolbar'),filters=$('#filters');
const get=async path=>{const r=await fetch(path);if(!r.ok)throw new Error(path);return r.json()};
const dict=list=>Object.fromEntries([...new Set(list)].map(x=>[x,x]));
const match=(a,b)=>!b || a===b;
const badge=(text,control=false)=>'<span title="'+H((control?defenses:statuses)[text]||'MITRE ATLAS maturity')+'" class="badge '+(palette[text]||'neutral')+'">'+(control?I(text==='Proposed'?'shield':'shield-check',15):'<i></i>')+H(text)+'</span>';
const svgBox=t=>'<span class="symbol f'+t.id[0]+'">'+I(t.icon,21)+'</span>';
const outside=(href,html,cls='')=>'<a class="'+cls+'" target="_blank" rel="noopener noreferrer" href="'+H(href)+'">'+html+I('arrow-up-right',16)+'</a>';
const action=(doThis,txt,cls='',attrs='')=>'<button type="button" class="'+cls+'" data-act="'+doThis+'" '+attrs+'>'+txt+'</button>';
const button=(cmd,icon,title,cls='')=>action(cmd,I(icon),cls+' icon','aria-label="'+H(title)+'" title="'+H(title)+'"');
const link=(page,id)=>'#'+page+'?item='+encodeURIComponent(id);
const numbers=x=>'<span class="count">'+format(x)+'</span>';
const anchor=(page,text)=>'<a href="#'+page+'">'+text+'</a>';
const keys=Object.keys;
let data,fw,library,sources,topics,states={},tab,nav,track,rows=[],matches=[],controls=[],pageSize=30;
let picks=[],pickMode=false,toastTimer,opening=null;
const searchTexts=new WeakMap();
const docSrc=s=>[s.title,s.author,s.publication,s.arxiv,s.year,s.type].join(' ');
const readme=location.origin+location.pathname;
function note(msg){const n=$('#toast');n.innerText=msg;n.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.classList.remove('show'),2800)}
function keyset(arr,id){return arr.find(x=>x.id===id)}
function parse(){
  const [name,query]=location.hash.slice(1).split('?');
  tab=Object.hasOwn(kinds,name)?name:'tracker';track=tab==='tracker'||tab==='outcomes';nav=track?'tracker':tab;
  states=Object.fromEntries(new URLSearchParams(query));
  if(states.q)states.q=states.q.slice(0,170);
  if(!track)delete states.compare;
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
    ['status','Evidence',dict(keys(statuses))],['control','Safeguard',dict(keys(defenses))]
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
  $('#domains')?.remove();
  document.body.dataset.outcomes=String(tab==='outcomes');
  document.querySelectorAll('nav a').forEach(a=>{if(a.dataset.page===nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  document.title=(nav==='tracker'?'':kinds[nav]+' · ')+'Cyber Threat Tracker · Satyapriya Krishna';
  const date=new Date(data.date+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  hero.innerHTML='<h1>'+(track?'Cyber Threat Tracker':kinds[nav])+'</h1><p>'+desc[nav]+'</p><div class="meta">'+I('calendar',16)+'Evidence through '+date+'<span></span>'+anchor('library',I('book',16)+format(sources.length)+' sources')+(track?'<span class="framework-count"></span><a class="framework-count" href="#frameworks">'+I('layers',16)+format(fw.rows.length)+' techniques</a>':'')+'</div>';
  $('#actions').innerHTML=tab==='method'?action('print',I('print',16)+'Print','btn'):action('export',I('download',16)+'Export CSV','btn');
  if(tab==='method'){
    if(reset)window.scrollTo({top:0});
    filters.innerHTML='';toolbar.innerHTML='';$('#result-summary').innerText='';
    results.innerHTML=method();closeDetail();return;
  }
  rows=track?topics.filter(t=>(tab==='outcomes')===(t.id[0]==='F')):tab==='frameworks'?fw.rows:sources;
  controls=filterOptions();
  for(const [key,,opts] of controls)if(!Object.hasOwn(opts,states[key]))delete states[key];
  if(tab==='library'&&!keyset(topics,states.topic))delete states.topic;
  topbar();
  const placeholder=window.innerWidth<390?(track?'Search threats or IDs':tab==='library'?'Search sources or authors':'Search techniques or IDs'):track?'Search by name, keyword, or technique ID':tab==='library'?'Search titles, authors, or arXiv IDs':'Search techniques, IDs, controls, or cases';
  filters.innerHTML='<div class="search">'+I('search',19)+'<input type="search" maxlength="170" id="query" value="'+H(states.q)+'" placeholder="'+placeholder+'" aria-label="'+placeholder+'"><kbd>/</kbd></div>'+
    controls.map(([key,label,options])=>'<label class="select '+(states[key]?'applied':'')+'"><span>'+H(options[states[key]]||label)+'</span>'+I('chevron-down',16)+'<select aria-label="'+label+'" data-filter="'+key+'"><option value="">All '+({group:'categories',status:'evidence',domain:'frameworks',control:'safeguards',coverage:'evidence',tactic:'tactics',type:'source types',year:'years',theme:'topics',test:'tests'}[key])+'</option>'+
      Object.entries(options).sort((a,b)=>key==='year'?parseInt(b[0])-parseInt(a[0]):0).map(([k,v])=>'<option value="'+H(k)+'" '+(states[key]===k?'selected':'')+'>'+H(v)+'</option>').join('')+'</select></label>').join('');
  if(tab==='frameworks'){
    const items=['enterprise','mobile','ics','atlas'];
    filters.insertAdjacentHTML('afterend','<div id="domains">'+items.map(k=>'<a href="#frameworks'+(states.domain===k?'':'?domain='+k)+'" '+(states.domain===k?'aria-current="true"':'')+'>'+H(domains[k])+' <b>'+rows.filter(r=>r.domain===k).length+'</b></a>').join('')+'</div>');
  }
  list();
  openDetail();
  if(reset&&!dialog.open)window.scrollTo({top:0});
}
function topbar(){
  const tablink=(name,n)=>'<a href="#'+name+'" '+visibleTab(name)+'>'+kinds[name]+numbers(n)+'</a>';
  const left=track?tablink('tracker',topics.filter(x=>x.id[0]!=='F').length)+tablink('outcomes',topics.filter(x=>x.id[0]==='F').length):
    '<h2>'+(tab==='library'?'Sources':'Techniques')+numbers(rows.length)+'</h2>';
  const view=states.layout==='cards';
  const subject=tab==='library'?'<label class="select subject '+(states.topic?'applied':'')+'"><span>'+H(states.topic?keyset(topics,states.topic).title:'Tracker entry')+'</span>'+I('chevron-down',16)+'<select data-filter="topic" aria-label="Tracker entry"><option value="">All tracker entries</option>'+topics.map(t=>'<option value="'+t.id+'" '+(t.id===states.topic?'selected':'')+'>'+H(t.id+' · '+t.title)+'</option>').join('')+'</select></label>':'';
  toolbar.innerHTML='<div class="tabs">'+left+'</div><div class="tools">'+subject+
    (track?action('picking',I('compare',16)+(pickMode?'Cancel':'Compare'),'plain', 'aria-label="'+(pickMode?'Cancel comparison':'Compare entries')+'" title="Compare entries" aria-pressed="'+pickMode+'"'):'')+
    '<div class="seg">'+['list','grid'].map((i,j)=>action(i,I(i,17),'icon','aria-label="'+(j?'Card view':'Table view')+'" aria-pressed="'+(+view===j)+'"')).join('')+'</div></div>';
}
function searchable(r){
  if(!searchTexts.has(r)){
    let words;
    if(track)words=[r.id,r.title,r.keywords,r.finding,r.code,r.mapping,r.summary,r.defense,r.status,r.control,families[r.id[0]],domains[r.domain],...r.evidence.map(e=>e.text),...r.refs.map(k=>docSrc(library[k])),...r.reading.map(k=>docSrc(library[k]))];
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
    case 'status':case 'control':case 'year':case 'type':return r[k];
  }
}
function list(){
  const parts=norm(states.q).split(' ');
  matches=rows.filter(r=>isMatch(r,parts));
  const validSort=track?['name','family','status','control','sources']:tab==='frameworks'?['name','domain','cases','controls']:['name','type','year'];
  if(validSort.includes(states.sort))matches.sort((a,b)=>String(sortBy(a,states.sort)).localeCompare(String(sortBy(b,states.sort)),'en',{numeric:true})*(states.desc?-1:1));
  const np=Math.ceil(matches.length/pageSize),page=Math.max(1,Math.min(Math.trunc(+states.p)||1,np)),slice=matches.slice((page-1)*pageSize,page*pageSize);
  const active=controls.some(([k])=>states[k])||states.q||states.sort||(tab==='library'&&states.topic);
  $('#result-summary').innerText=format(matches.length)+' results';
  let header=active?'<div class="active">'+format(matches.length)+' of '+format(rows.length)+' results '+action('reset',I('close',14)+'Clear all','plain')+'</div>':'';
  if(!matches.length){
    results.innerHTML=header+'<div class="empty">'+I('search',30)+'<h2>No matching records</h2><p>Try a different name, remove a filter or explore another collection.</p>'+action('reset','Reset filters','btn')+(states.q?['tracker','outcomes','frameworks','library'].filter(p=>p!==tab).map(p=>'<a href="#'+p+'?q='+encodeURIComponent(states.q)+'">Search '+kinds[p].toLowerCase()+' →</a>').join(''):'')+'</div>';return;
  }
  const cols=track?[['name',tab==='tracker'?'Threat vector':'Outcome'],['family','Category'],['status','Evidence'],['control','Safeguard'],['sources','Sources']]:
    tab==='frameworks'?[['name','Technique'],['domain','Framework'],['cases','Linked cases'],['controls','Mitigations']]:[['name','Source'],['type','Source type'],['year','Year']];
  const className=(states.layout==='cards'?'cards':'table')+(track?' topic':tab==='frameworks'?' framework':' library');
  const th=cols.map(([k,title])=>action('sort',title+I(states.sort===k?(states.desc?'arrow-down':'arrow-up'):'arrow-down-up',13),'sort','data-key="'+k+'" aria-label="Sort by '+title+'" '+(states.sort===k?'aria-pressed="true"':''))).join('');
  const pages=np<2?'':'<div class="pages">'+action('prev',I('chevron-left',16)+'Previous','btn',page===1?'disabled':'')+'<span>Page '+page+' of '+np+'</span>'+action('next','Next'+I('chevron-right',16),'btn',page===np?'disabled':'')+'</div>';
  const tip=track?I('info',16)+'<span>Evidence describes the activity observed. A listed safeguard may still need testing. <a href="#method">Read the criteria</a></span>':tab==='frameworks'?I('info',16)+'<span>Links come from the selected MITRE editions. Case counts include exercises where marked. A missing link means the edition lists no direct association.</span>':I('info',16)+'<span>Includes publications, field reports, policies and framework records. <a href="#method">See selection criteria</a></span>';
  results.innerHTML=header+(track&&pickMode?compareBar():'')+'<div class="'+className+'"><div class="thead">'+th+'</div>'+slice.map(r=>track?topicRow(r):tab==='frameworks'?frameworkRow(r):libraryRow(r)).join('')+'</div>'+pages+'<p class="hint">'+tip+'</p>';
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
  return open+'<span class="primary">'+svgBox(t)+'<span><b>'+H(t.title)+'</b><small>'+t.id+'<em></em>'+H(code)+'</small></span></span>'+
    '<span class="category">'+families[t.id[0]]+'</span><span class="evidence">'+badge(t.status)+'</span><span class="control">'+badge(t.control,true)+'</span><span class="refcount">'+I('file-text',16)+t.refs.length+'</span>'+
    '<span class="end">'+(selecting?'<span class="tick">'+(picked?I('check',15):'')+'</span>':arrow)+'</span><span class="cardText">'+H(t.summary)+'</span>'+(selecting?'</button>':'</a>');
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
const shortLink=t=>'<a class="maplink" href="'+link(t.id[0]==='F'?'outcomes':'tracker',t.id)+'">'+H(t.id+' · '+t.title)+I('arrow-right',16)+'</a>';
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
  return header(t.title,t.id+'   /   '+families[t.id[0]],svgBox(t))+
    '<p class="summary">'+H(t.summary)+'</p><div class="pair"><div>Evidence'+badge(t.status)+'</div><div>Safeguard'+badge(t.control,true)+'</div></div>'+
    '<div class="finding">'+H(t.finding)+'</div>'+
    block('What the evidence shows',t.evidence.map(e=>'<div class="point"><p>'+H(e.text)+'</p>'+figure(e.chart)+citations(e.refs)+'</div>').join(''))+
    block('Safeguard', '<p><strong>'+H(t.defense)+'</strong></p><p>'+H(t.defenseNote)+'</p>'+citations(t.defenseRefs))+
    block('Open question','<p>'+H(t.gap)+'</p><div class="measure"><span>Suggested measure</span>'+H(t.measure)+'</div>')+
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
  return header('Compare entries',group.length+' selected · '+data.date)+'<div class="scroll" tabindex="0"><table><thead><tr><th>Assessment</th>'+group.map(t=>'<th scope="col">'+shortLink(t)+'</th>').join('')+'</tr></thead><tbody>'+
    tr('Evidence',t=>badge(t.status)+'<p>'+H(t.finding)+'</p>')+tr('Safeguard',t=>badge(t.control,true)+'<p>'+H(t.defense)+'</p><p>'+H(t.defenseNote)+'</p>')+
    tr('Open question',t=>H(t.gap))+tr('Measure',t=>H(t.measure))+tr('Framework',mappingLink)+tr('Cited sources',t=>citations(t.refs))+'</tbody></table></div>';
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
    '<p class="fine endnote">Cyber Threat Tracker · Satyapriya Krishna · Evidence through '+data.date+'</p></div>';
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
  route({item:'',compare:''},'replace',false);closeDetail();document.title=(track?'':kinds[tab]+' · ')+'Cyber Threat Tracker · Satyapriya Krishna';
}
function method(){
  const defs=(map,guard)=>'<dl>'+Object.entries(map).map(([k,d])=>'<div><dt>'+badge(k,guard)+'</dt><dd>'+H(d)+'</dd></div>').join('')+'</dl>';
  const bar=(label,count,total)=>'<div class="stat"><span>'+label+'</span><meter value="'+count+'" max="'+total+'"></meter><b>'+count+'</b></div>';
  const archive=sources.filter(s=>s.arxiv);
  return '<article class="method">'+
    block('What the tracker covers','<p>This independent project connects cybersecurity investigations to research on AI agents. It covers 18 threat topics and five possible outcomes. An investigation can inform several entries. Each status refers to the behavior described in that entry, and the evidence note explains how directly it involves AI.</p><p>A threat vector is the general route by which someone seeks a cyber effect. Email is one example. Sending a deceptive link is a more specific behavior. Losing an account is a possible outcome. The tracker groups related behaviors so readers can follow the evidence across all three levels.</p>'+citations(['bodeau','spalax','prior']))+
    block('Interpreting evidence','<p>Read each label alongside the finding. An action can occur in a real service during a sanctioned evaluation. That does not show that anyone deliberately misused AI. An action can also succeed without causing the harm someone intended.</p>'+defs(statuses,false))+
    block('Interpreting safeguards','<p>The label describes the evidence available for a relevant control. A proposed extension or verification is identified separately in the entry. We do not assign a security rating.</p>'+defs(defenses,true))+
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
  if(track)matrix.forEach((r,i)=>r.push(i?matches[i-1].refs.map(k=>library[k].alternate).filter(Boolean).join(' '):'Alternate source links'));
  matrix.forEach((r,i)=>r.unshift(i?'Cyber Threat Tracker · '+data.date:'Edition',i?readme+link(tab,matches[i-1].key||matches[i-1].id):'Permalink'));
  const a=document.createElement('a');a.download='cyber-'+tab+'-'+data.date+'.csv';
  a.href=URL.createObjectURL(new Blob([toCSV(matrix)],{type:'text/csv;charset=utf-8'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  note('Exported '+format(matches.length)+' records');
}
async function copyLink(){
  const valid=topics.map(t=>t.id);
  const selected=[...new Set((states.compare||'').split(',').filter(k=>valid.includes(k)))].slice(0,3);
  const hash=selected.length>=2?'#tracker?compare='+selected.join(','):link(tab,states.item);
  try{await navigator.clipboard.writeText(readme+hash);dialog.querySelector('[data-act=copy]').innerHTML=I('check',16)+'Link copied';}
  catch{window.prompt('Copy this link',readme+hash);}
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
    case 'export':exportRows();break;
    case 'print':window.print();break;
    case 'copy':copyLink();break;
    case 'close':dismiss();break;
    case 'list':case 'grid':route({layout:act==='grid'?'cards':''},'replace',false);repaint();toolbar.querySelector('[data-act="'+act+'"]').focus({preventScroll:true});break;
    case 'sort':route({sort:key,desc:states.sort===key&&!states.desc?'yes':'',p:''},'replace',false);list();results.querySelector('[data-key="'+key+'"]')?.focus({preventScroll:true});break;
    case 'reset':states={layout:states.layout||''};route({},'replace');break;
    case 'picking':pickMode=!pickMode;picks=[];repaint();toolbar.querySelector('[data-act="picking"]').focus({preventScroll:true});break;
    case 'choose':case 'remove':setChoice(id);break;
    case 'compare':route({compare:picks.join(',')});break;
    case 'prev':case 'next':
      route({p:String((Number(states.p)||1)+(act==='next'?1:-1))},'replace',false);list();$('#explorer').scrollIntoView();$('#explorer').focus({preventScroll:true});break;
  }
}
function bind(){
  window.addEventListener('hashchange',()=>{
    const prev=tab,previous=states;parse();
    // In-list deep links do not need to rebuild the table or move keyboard focus.
    if(tab===prev&&states.item&&Object.keys({...previous,...states}).every(k=>k==='item'||previous[k]===states[k])&&rows.some(x=>(x.key||x.id)===states.item)&&!states.compare){openDetail();return}
    if(prev!==tab&&(!track||!['tracker','outcomes'].includes(prev))){picks=[];pickMode=false}
    render(prev!==tab&&!(track&&['tracker','outcomes'].includes(prev)));
  });
  $('#backtop').onclick=e=>{e.preventDefault();window.scrollTo({top:0});$('.brand').focus()};
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-act]');
    if(b)act(b);
    else if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)dismiss();
    }
  });
  $('#explorer').addEventListener('change',e=>{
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
    if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!dialog.open&&!e.target.matches('select,input')&&$('#query')){
      e.preventDefault();$('#query').focus();
    }
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
}
async function start(){
  [data,library,fw]=await Promise.all(['tracker.json','sources.json','frameworks.json'].map(get));
  topics=data.topics;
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
