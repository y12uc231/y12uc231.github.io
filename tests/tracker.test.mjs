import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defenses, domains, families, statuses, tests, themes} from '../cyber-threat-tracker/data-ui.js';

const read = name => JSON.parse(readFileSync(new URL(`../cyber-threat-tracker/${name}.json`, import.meta.url), 'utf8'));
const {topics, date, edition} = read('tracker');
const sources = read('sources');
const framework = read('frameworks');
const techniques = new Map(framework.rows.map(row => [row.id, row]));
const papers = Object.values(sources).filter(source => source.arxiv);

function unique(values, label) {
  assert.ok(Array.isArray(values), `${label} must be a list`);
  assert.equal(new Set(values).size, values.length, `Duplicate in ${label}`);
}

function required(record, fields, label) {
  for (const field of fields) {
    assert.equal(typeof record[field], 'string', `${label} missing ${field}`);
    assert.match(record[field], /\S/, `${label} has an empty ${field}`);
  }
}

function counts(values) {
  const result = {};
  for (const value of values) result[value] = (result[value] ?? 0) + 1;
  return result;
}

test('the December snapshot distinguishes 25 threat vectors from five outcomes', () => {
  assert.equal(date, '2026-12-30');
  assert.equal(edition, '2026.12');
  const ids = topics.map(t => t.id);
  unique(ids, 'topic IDs');
  assert.deepEqual(counts(ids.map(id => id[0])), {A:4, B:6, C:6, D:4, E:5, F:5});
  assert.deepEqual(counts(topics.map(t => t.status)), {Observed:23, Attempted:2, Demonstrated:3, Identified:2});
  assert.deepEqual(counts(topics.map(t => t.control)), {Proposed:12, Guidance:11, 'Lab tested':4, 'Field use':3});
  for (const t of topics) {
    required(t, ['title', 'summary', 'finding', 'defense', 'defenseNote', 'measure', 'gap', 'scope', 'keywords', 'icon'], t.id);
    for (const [index, value] of [[families, t.id[0]], [statuses, t.status], [defenses, t.control], [domains, t.domain]]) {
      assert.ok(Object.hasOwn(index, value), `${t.id} has unknown label ${value}`);
    }
  }
});

test('the library merges seven overlapping works and retains source locators and publication URLs', () => {
  const entries = Object.entries(sources);
  const cited = entries.filter(([, s]) => s.where);
  const overlap = Object.fromEntries(cited.filter(([, s]) => s.arxiv).map(([id, s]) => [id, s.arxiv]));
  assert.deepEqual(overlap, {
    dojo:'2406.13352', armor:'2602.07918', folk:'2603.11214', safiron:'2510.09781',
    kim:'2603.11088', android:'2410.17520', turan:'2606.08919'
  });
  assert.equal(cited.length, 107);
  assert.equal(papers.length, 436);
  assert.equal(entries.length, 536);
  unique(papers.map(s => s.arxiv), 'research identifiers');
  unique(entries.map(([, s]) => s.url), 'source URLs');
  for (const [id, s] of entries) {
    required(s, ['title', 'author', 'publication', 'type', 'year', 'url'], id);
    assert.match(s.year, /^(?:\d{4}|n\.d\.)$/, id);
    assert.doesNotMatch(s.url, /\s/, id);
    const url = new URL(s.url);
    assert.equal(url.protocol, 'https:', id);
    assert.equal(url.username + url.password, '', id);
    assert.ok(url.hostname.includes('.'), `${id} must link to a public host`);
    if (s.where) required(s, ['where'], id);
    else {
      assert.equal(id, s.arxiv, `Unlinked research entry ${id}`);
      assert.equal(url.hostname, 'arxiv.org', id);
    }
    if (s.arxiv && url.hostname === 'arxiv.org') {
      const match = url.pathname.match(/^\/(?:abs|pdf)\/(\d{4}\.\d{5})(?:v\d+)?(?:\.pdf)?$/);
      assert.equal(match?.[1], s.arxiv, `${id} links to the wrong preprint`);
    }
  }
  for (const id of ['bodeau', 'spalax', 'prior', 'stix', 'atlasv', 'bola']) {
    assert.ok(sources[id]?.where || t.history.some(e=>e.ref===id && e.basis && sources[id]?.arxiv), `Missing methodology reference ${id}`);
  }
  assert.match(sources.stix.publication, /\b20\.2\b/);
  assert.ok(sources.atlasv.url.endsWith(`/ATLAS-${edition}.yaml`));
});

test('research coverage uses overlapping themes and separates error tests from adversarial tests', () => {
  const months = papers.map(s => s.arxiv.slice(0, 4)).sort();
  assert.deepEqual([months[0], months.at(-1)], ['2211', '2611']);
  for (const s of papers) {
    assert.match(s.arxiv, /^\d{4}\.\d{5}$/);
    assert.equal(s.type, 'Study', s.arxiv);
    required(s, ['kind'], s.arxiv);
    unique(s.themes, `${s.arxiv} themes`);
    unique(s.stages, `${s.arxiv} stages`);
    assert.ok(s.themes.length && s.themes.every(k => Object.hasOwn(themes, k)), s.arxiv);
    assert.ok(s.stages.length && s.stages.every(k => ['identify','evaluate','mitigate'].includes(k)), s.arxiv);
    if (s.test) assert.ok(s.stages.includes('mitigate') && Object.hasOwn(tests, s.test), s.arxiv);
  }
  assert.deepEqual(counts(papers.flatMap(s => s.themes)), {
    'T1.1':265, 'T1.2':43, 'T1.3':65, 'T1.4':97, 'T1.5':21, 'T2.2':57, 'T6.1':37, 'T6.2':86
  });
  const safeguards = papers.filter(s => s.test);
  assert.equal(safeguards.length, 128);
  const adversarial = safeguards.filter(s => s.test !== 'error');
  assert.equal(adversarial.length, 125);
  assert.deepEqual(counts(adversarial.map(s => s.test)), {
    adaptive_strong:25, adaptive_weak:15, static:72, co_trained:4, none:9
  });
});

test('each finding cites a source and related reading stays separate from the evidence', () => {
  const expected = {'Lab tested':'Study', 'Field use':'Field report', Guidance:'Policy & guidance'};
  for (const t of topics) {
    unique(t.refs, `${t.id} sources`);
    unique(t.reading, `${t.id} reading`);
    unique(t.defenseRefs, `${t.id} safeguard citations`);
    assert.ok(t.evidence.length >= 2, t.id);
    const cited = new Set(t.defenseRefs);
    for (const e of t.history) cited.add(e.ref);
    for (const item of t.evidence) {
      required(item, ['text'], t.id);
      unique(item.refs, `${t.id} evidence citations`);
      assert.ok(item.refs.length, `Uncited evidence in ${t.id}`);
      for (const id of item.refs) cited.add(id);
    }
    assert.deepEqual(new Set(t.refs), cited, `${t.id} source list differs from inline citations`);
    for (const id of cited) assert.ok(sources[id]?.where || t.history.some(e=>e.ref===id && e.basis && sources[id]?.arxiv), `${t.id} lacks a locator for ${id}`);
    if (t.control !== 'Proposed') {
      assert.ok(t.defenseRefs.some(id => sources[id].type === expected[t.control] || (sources[id].type==='Field report' && sources[id].alsoSupports?.includes(t.control))), `${t.id} lacks support for ${t.control}`);
    }
    for (const id of t.reading) {
      assert.ok(sources[id]?.arxiv, `${t.id} missing related work ${id}`);
      assert.ok(!cited.has(id), `${t.id} repeats citation ${id} as further reading`);
    }
  }
});

test('the framework index contains the pinned active records and deduplicated direct relationships', () => {
  // Totals from ATT&CK 20.2 and ATLAS 2026.12, also checked by scripts/build_frameworks.py.
  const expected = {
    // techniques, sub-techniques, tactic links, mitigation links, case links
    enterprise: [706, 479, 881, 1477, 1264],
    mobile:     [125, 47, 145, 167, 44],
    ics:        [104, 26, 123, 424, 102],
    atlas:      [240, 99, 268, 540, 757]
  };
  assert.equal(framework.rows.length, 1175);
  assert.equal(techniques.size, 1175);
  const keys = ['tactics', 'controls', 'cases'];
  assert.deepEqual(keys.map(k => Object.keys(framework[k]).length), [56, 152, 148]);
  unique([...techniques.keys(), ...keys.flatMap(k => Object.keys(framework[k]))], 'framework IDs');
  assert.deepEqual(counts(framework.rows.map(r => r.maturity)), {'':935, Realized:126, Demonstrated:84, Feasible:30});
  assert.deepEqual(counts(Object.values(framework.cases).map(c => c.type)), {Campaign:63, Exercise:50, Incident:29, Research:6});
  for (const [domain, totals] of Object.entries(expected)) {
    const rows = framework.rows.filter(r => r.domain === domain);
    assert.deepEqual([rows.length, rows.filter(r => /\.\d{3}$/.test(r.id)).length,
      ...keys.map(key => rows.reduce((sum, row) => sum + row[key].length, 0))], totals, domain);
  }
});

test('framework IDs resolve to the correct MITRE routes and have no dangling or cross-framework links', () => {
  const lookup = {
    tactics: ['tactics', 'tactics', /^TA\d{4}$/, /^AML\.TA\d{4}$/],
    controls: ['mitigations', 'mitigations', /^M\d{4}$/, /^AML\.M\d{4}$/],
    cases: ['campaigns', 'studies', /^C\d{4}$/, /^AML\.CS\d{4}$/]
  };
  const atlas = path => `https://atlas.mitre.org/v/${edition}/${path}`;
  const attack = path => `https://attack.mitre.org/${path}/`;
  const tacticDomains = new Map();
  for (const r of framework.rows) {
    const ai = r.domain === 'atlas';
    required(r, ['name'], r.id);
    assert.match(r.id, ai ? /^AML\.T\d{4}(?:\.\d{3})?$/ : /^T\d{4}(?:\.\d{3})?$/);
    assert.equal(r.url, ai ? atlas('techniques/' + r.id) : attack('techniques/' + r.id.replace('.', '/')), r.id);
    assert.equal(Boolean(r.maturity), ai, r.id);
    assert.ok(r.tactics.length, `${r.id} missing tactic`);
    for (const tactic of r.tactics) {
      if (!tacticDomains.has(tactic)) tacticDomains.set(tactic, r.domain);
      assert.equal(tacticDomains.get(tactic), r.domain, `${r.id} has wrong domain for ${tactic}`);
    }
    for (const key of Object.keys(lookup)) {
      unique(r[key], `${r.id} ${key}`);
      for (const id of r[key]) {
        assert.ok(Object.hasOwn(framework[key], id), `${r.id} missing ${key} entry ${id}`);
        assert.equal(id.startsWith('AML.'), ai, `${r.id} links to ${id} from a different framework`);
      }
    }
  }
  for (const [key, [attackPath, atlasPath, attackID, atlasID]] of Object.entries(lookup)) {
    assert.deepEqual(new Set(framework.rows.flatMap(r => r[key])), new Set(Object.keys(framework[key])), `Unused ${key}`);
    for (const [id, obj] of Object.entries(framework[key])) {
      const ai = id.startsWith('AML.');
      required(obj, ['name'], id);
      assert.match(id, ai ? atlasID : attackID);
      assert.equal(obj.url, ai ? atlas(atlasPath + '/' + id) : attack(attackPath + '/' + id), id);
      if (key === 'cases') assert.equal(obj.type === 'Campaign', !ai, id);
    }
  }
});

test('topic mappings resolve to 27 distinct techniques, one tactic and one OWASP risk', () => {
  const codes = {
    A1:'T1591', A2:'T1566.002', A3:'T1684.001', A4:'T1528',
    B1:'T1190', B2:'API1:2023', B3:'TA0002', B4:'AML.T0051.001', B5:'T1176.001', B6:'T1565.001',
    C1:'T1528', C2:'T1210', C3:'T1098', C4:'T1518.001', C5:'T1136', C6:'T1078.004',
    D1:'T1199', D2:'T1195.002', D3:'AML.T0081', D4:'T1195.001',
    E1:'T1698', E2:'AML.T0080.000', E3:'T1611', E4:'AML.T0118', E5:'AML.T0053',
    F1:'T1567.002', F2:'T1496.004', F3:'T1490', F4:'T0826', F5:'T1685.007'
  };
  assert.deepEqual(Object.fromEntries(topics.map(t => [t.id, t.code])), codes);
  for (const t of topics) {
    if (t.id === 'B2') {
      assert.equal(t.domain, 'owasp');
      assert.equal(sources.bola.title, `${t.code} ${t.mapping}`);
      assert.ok(t.refs.includes('bola'));
    } else if (t.id === 'B3') {
      assert.equal(t.domain, 'enterprise');
      assert.equal(framework.tactics[t.code].name, t.mapping);
      assert.ok(framework.rows.some(r => r.domain === t.domain && r.tactics.includes(t.code)));
    } else {
      const row = techniques.get(t.code);
      assert.equal(row?.domain, t.domain, t.id);
      assert.equal(row.name, t.mapping, t.id);
    }
  }
  for (const [source, campaign, ids] of [['spalax', 'C0005', ['A2']], ['hfcampaign', 'C0068', ['B1','C2','E3','F1']]]) {
    assert.equal(framework.cases[campaign].url, sources[source].url);
    for (const id of ids) assert.ok(techniques.get(codes[id]).cases.includes(campaign), `${id} missing ${campaign}`);
  }
  const mobileAssistant = techniques.get(codes.B4);
  assert.ok(mobileAssistant.cases.includes('AML.CS0020'));
  assert.ok(mobileAssistant.controls.includes('AML.M0024'));
});

test('the tracker announcement and first Working project link to the tool', () => {
  const html = file => readFileSync(new URL('../'+file,import.meta.url), 'utf8');
  const home=html('index.html');
  const link='href="/cyber-threat-tracker/"';
  const header=home.split('<header')[1].split('</header>')[0];
  assert.ok(header.includes(link));
  assert.match(header, /class="new-badge">New<\/span> Cybersecurity Threat Tracker/);
  const projects = home.split('id="working-papers"')[1].split('</section>')[0];
  assert.ok(projects.includes('Working projects</h2>'));
  const [tracker,survey] = projects.split('<article').slice(1);
  assert.ok(tracker.includes(link+'>Cyber Threat Tracker</a>'));
  assert.match(tracker, /<a href="\/cyber-threat-tracker\/">\s*<img src="images\/cyber-threat-tracker\.png"/);
  assert.ok(readFileSync(new URL('../images/cyber-threat-tracker.png',import.meta.url)).length>0);
  assert.ok(survey.includes('From Threat to Safeguard'));
  assert.match(html('cyber-threat-tracker/index.html'),/href="\.\.\/css\/portfolio\.css/);
  for(const s of Object.values(sources).filter(v=>v.alternate)){
    assert.equal(new URL(s.alternate).protocol,'https:');
    assert.ok(s.alternateLabel);
  }
});

test('chart values and denominators agree with the cited comparisons', () => {
  const values = id => topics.find(t=>t.id===id).evidence.find(e=>e.chart).chart.series.map(row=>row.slice(1));
  assert.deepEqual(values('A2'), [[+(100*330/3177).toFixed(2)],[+(100*18/264).toFixed(2)]]);
  assert.deepEqual(values('B4'), [[3,50],[8,50],[15,50]]);
  assert.deepEqual(values('E1'), [[8.01],[50.90]]);
});

import {stageDates,stages,strongest,months,snapshot,priority,byPriority,monthOf} from '../cyber-threat-tracker/milestones.js';
import {basics} from '../cyber-threat-tracker/glossary.js';

test('each dated event and takeaway has support and all reported stages match the timeline',()=>{
  for(const t of topics){
    required(t,['term','meaning','insight','insightRef','testNext','controlLabel'],t.id);
    assert.ok(t.refs.includes(t.insightRef),t.id);
    const dates=t.history.map(e=>e.date);
    assert.deepEqual(dates,dates.toSorted());
    for(const e of [...t.history,t.safeguard]){
      assert.match(e.date,/^\d{4}(-(?:0[1-9]|1[0-2])(-(?:0[1-9]|[12]\d|3[01]))?)?$/);
      assert.ok(e.date<=date,t.id);
      assert.ok(e.text.trim(),t.id);
      if(e!==t.safeguard){
        assert.ok(stages.includes(e.stage)&&e.ref&&e.basis,t.id);
      }
      if(e.ref)assert.ok(sources[e.ref]&&t.refs.includes(e.ref),e.ref);
      if(e.url)assert.equal(new URL(e.url).protocol,'https:');
    }
    assert.equal(t.status,strongest(t.history),t.id);
    assert.equal(stageDates(t).Identified,dates[0]);
    if(t.control==='Proposed'){
      assert.equal(t.safeguard.date,date);
      assert.ok(!t.safeguard.result&&!t.safeguard.ref);
    }else assert.ok(t.defenseRefs.includes(t.safeguard.ref));
  }
});

test('monthly views exclude future incidents, proposals, results and later synthesis',()=>{
  const data={topics,date},calendar=months(data);
  assert.equal(calendar.length,48);
  for(const m of calendar.slice(1)){
    const past=snapshot(data,m);
    for(const t of past){
      assert.ok(t.history.every(e=>monthOf(e.date)<=m),t.id);
      assert.ok(!t.safeguard||monthOf(t.safeguard.date)<=m);
      assert.ok(!t.safeguard?.result||monthOf(t.safeguard.resultDate||t.safeguard.date)<=m);
      assert.ok(!t.evidence.length&&!t.reading.length&&!t.testNext);
      assert.equal(t.status,strongest(t.history));
      assert.ok(t.refs.includes(t.insightRef));
    }
  }
  const at=(id,m)=>snapshot(data,m).find(t=>t.id===id);
  assert.equal(at('A2','2024-02').status,'Identified');
  assert.equal(at('A2','2024-11').status,'Demonstrated');
  assert.equal(at('E1','2025-12').control,'No record');
  assert.equal(at('E1','2026-02').control,'Lab tested');
  assert.equal(priority(at('F5','2026-07')),1);
  assert.equal(priority(at('F5','2026-08')),3);
});

test('research ordering puts field gaps first and limits positive claims to dated results',()=>{
  const ordered=topics.filter(t=>t.id[0]!=='F').sort(byPriority);
  assert.deepEqual(ordered.map(priority),[...Array(16).fill(0),1,1,1,...Array(3).fill(2),3,3,3]);
  assert.ok(ordered.slice(0,16).every(t=>t.status==='Observed'&&['Proposed','Guidance'].includes(t.control)));
  assert.deepEqual(topics.filter(t=>priority(t)===3).map(t=>t.id),['D2','E1','E5','F5']);
  assert.ok(ordered.every(t=>!t.safeguard.result||t.safeguard.ref));
});
test('glossary terms point to real entries',()=>{
  unique([...basics.map(r=>r[0]),...topics.map(t=>t.term)],'glossary');
  for(const [term,meaning,ids] of basics){
    assert.ok(term&&meaning);
    for(const id of ids.split(' '))assert.ok(topics.some(t=>t.id===id),id);
  }
});

test('a threat vector has a route and a potential consequence independent of stage and outcome', () => {
  const vectors = topics.filter(t => t.id[0] !== 'F');
  assert.equal(vectors.length, 25);
  for (const t of vectors) {
    required(t.vector, ['route', 'risk'], t.id);
    assert.notEqual(t.vector.route, t.title);
    assert.notEqual(t.vector.route, t.status);
    assert.notEqual(t.vector.risk, t.finding);
  }
  assert.ok(topics.filter(t=>t.id[0]==='F').every(t=>!t.vector));
  for (const date of months({topics, date:'2026-12-30'})) {
    for (const t of snapshot({topics, date:'2026-12-30'},date)) {
      assert.deepEqual(t.vector,topics.find(x=>x.id===t.id).vector);
    }
  }
});

import {impact,byImpact,impactDirection,impactScale} from '../cyber-threat-tracker/milestones.js';

test('impact is specific to a dated report and is separate from the threat stage',()=>{
  for(const t of topics)for(const e of t.history){
    if(!e.impact)continue;
    assert.equal(e.stage,'Observed');
    assert.ok(sources[e.ref]);
    assert.ok(Number.isInteger(e.impact.level)&&e.impact.level>=1&&e.impact.level<=impactScale.length);
    assert.ok(e.impact.reason.length>20);
  }
  const example=month=>snapshot({topics,date},month).find(t=>t.id==='F2');
  assert.equal(impact(example('2026-07')).level,null);
  assert.equal(impact(example('2026-08')).level,2);
  assert.equal(impact(example('2026-08')).event.ref,'openai');
  assert.equal(impact(example('2026-11')).level,3);
  assert.equal(impact(example('2026-11')).event.ref,'gtig');
  assert.equal(impact(topics.find(t=>t.id==='A1')).label,'Unknown');
  assert.equal(impact(topics.find(t=>t.id==='E1')).label,'No field outcome');
});
test('the tracker opens highest impact first unless another order is requested',()=>{
  assert.equal(impactDirection({}),'high');
  assert.equal(impactDirection({sort:'impact'}),'high');
  assert.equal(impactDirection({sort:'impact',desc:'yes'}),'high');
  assert.equal(impactDirection({sort:'impact',desc:'no'}),'low');
  assert.equal(impactDirection({sort:'priority'}),'');
  assert.equal(impactDirection({sort:'name'}),'');
});
test('both impact sort directions put unrated entries last',()=>{
  for(const low of [false,true]){
    const levels=topics.filter(t=>t.vector).sort((a,b)=>byImpact(a,b,low)).map(t=>impact(t).level);
    const scored=levels.filter(Boolean);
    assert.deepEqual(scored,[1,1,...Array(6).fill(2),...Array(10).fill(3)].sort((a,b)=>low?a-b:b-a));
    assert.ok(levels.slice(scored.length).every(l=>l===null));
  }
});

test('About keeps stage and impact explanations visible without expanding a menu',()=>{
  const about=readFileSync(new URL('../cyber-threat-tracker/index.html',import.meta.url),'utf8').split('<template id="about-page">')[1].split('</template>')[0];
  assert.ok(about.includes('class="stage-key"') && about.includes('class="impact-guide"'));
  assert.doesNotMatch(about,/<details|<summary/);
  assert.match(about, /Unknown/);
  assert.match(about, /No field outcome/);
});

import {monthlyCoverage} from '../cyber-threat-tracker/milestones.js';
test('the About chart covers the dated threat vectors and counts each field source once',()=>{
  const series=monthlyCoverage({topics,date});
  assert.equal(series.length,48);
  assert.equal(series[0].month,'2023-01');
  assert.equal(series.at(-1).month,'2026-12');
  assert.equal(series.at(-13).total,8);
  assert.equal(series.at(-13).counts.Observed,4);
  assert.deepEqual(series.at(-1).counts,{Identified:2,Demonstrated:1,Attempted:2,Observed:20});
  assert.equal(series.at(-1).gaps,16);
  const ids=series.flatMap(row=>row.reports);
  assert.equal(ids.length,24);
  unique(ids,'observed source IDs across months');
  assert.deepEqual(series.at(-1).reports.sort(),['cloudflare','crowd','msupdate']);
  for(const row of series){
    assert.equal(Object.values(row.counts).reduce((n,i)=>n+i,0),row.total);
    const current=snapshot({topics,date},row.month).filter(t=>t.id[0]!=='F');
    assert.equal(row.total,current.length);
    assert.equal(row.cumulative,new Set(current.flatMap(t=>t.history.filter(e=>e.stage==='Observed').map(e=>e.ref))).size);
  }
});


test('new field reports change only the stages they document, at publication',()=>{
  const at=(id,m)=>snapshot({topics,date},m).find(t=>t.id===id);
  assert.equal(at('B3','2025-07').status,'Attempted');
  assert.equal(at('B3','2025-11').status,'Observed');
  assert.equal(at('D1','2026-09').status,'Attempted');
  assert.equal(at('D1','2026-10').status,'Observed');
  assert.equal(at('A2','2026-03').status,'Demonstrated');
  assert.equal(at('A2','2026-04').status,'Observed');
  assert.equal(at('E1','2026-04').status,'Attempted');
  assert.equal(impact(at('E1','2026-04')).level,null);
  assert.equal(at('C6','2026-10'),undefined);
  assert.equal(at('C6','2026-11').status,'Observed');
  const shared=topics.filter(t=>t.history.some(e=>e.ref==='msphish'&&e.stage==='Observed'));
  assert.deepEqual(shared.map(t=>t.id),['A2','A4']);
  assert.equal(monthlyCoverage({topics,date}).flatMap(m=>m.reports).filter(id=>id==='msphish').length,1);
  const vectors=topics.filter(t=>t.vector);
  assert.equal(new Set(vectors.flatMap(t=>t.refs)).size,49);
  assert.equal(vectors.filter(t=>impact(t).level).length,18);
});
