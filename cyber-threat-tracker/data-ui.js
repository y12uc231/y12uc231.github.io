export const families = {
  A:'Human trust', B:'Applications & devices', C:'Identity & access', D:'Supply chain',
  E:'Agent authority', F:'Impact & recovery'
};
export const statuses = {
  Observed:'An investigation documents the named activity in a real system. How much the agent contributed can still be uncertain.',
  Attempted:'The record describes an attempt. The intended result failed or could not be independently confirmed.',
  Demonstrated:'A study or exercise reproduced the behavior under controlled conditions. Outcomes in deployed systems may differ.',
  Identified:'The earliest dated evidence in this collection flags a risk. When the tracker itself raises the possibility, the entry identifies it as a proposal.'
};
export const defenses = {
  'Field use':'Investigators documented a relevant control in use. Its effect on other incidents remains uncertain.',
  'Lab tested':'Researchers evaluated a relevant defense under controlled conditions. Each entry explains the behavior they measured.',
  Guidance:'A published source recommends the safeguard. We found no direct test in the cited evidence.',
  Proposed:'A candidate control or check for this scenario. Its effectiveness remains unverified here.'
};
export const domains={atlas:'ATLAS', enterprise:'ATT&CK Enterprise', mobile:'ATT&CK Mobile', ics:'ATT&CK ICS', owasp:'OWASP API'};
export const themes={'T1.1':'Instructions in text','T1.2':'Visual and interface manipulation','T1.3':'Memory and retrieval','T1.4':'Tools and software supply chains','T1.5':'Model tampering','T2.2':'Offensive cyber capability','T6.1':'Execution isolation','T6.2':'Identity and permissions'};
export const tests={adaptive_strong:'Tailored with feedback or search',adaptive_weak:'Tailored, feedback unclear',static:'Fixed attacks',co_trained:'Joint training',none:'No direct attack test',error:'Accidental errors'};
export const palette={Observed:'field',Attempted:'attempt',Demonstrated:'lab',Identified:'identified','Field use':'field','Lab tested':'lab',Guidance:'blue',Proposed:'neutral',Realized:'field',Feasible:'identified',Exercise:'lab',Incident:'field',Campaign:'blue',Research:'neutral'};
export const kinds={tracker:'Threat vectors',outcomes:'Outcomes',frameworks:'Framework index',library:'Research library',glossary:'Glossary',method:'Methodology',about:'About'};
export const desc={
  tracker:'Track cyber threat vectors involving AI agents, the harm reported and the safeguards tested so far.',
  outcomes:'One incident can have several consequences, from data exposure to service interruptions.',
  about:'The Cyber Threat Tracker connects cybersecurity investigations with research on AI agents. Each entry follows a threat vector from the first public evidence to any reported harm and tests of safeguards.'
};
export function escape(value) {
  return String(value??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
}
export function norm(str){
  return String(str||'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
export const format=n=>n.toLocaleString('en-US');
export function toCSV(matrix) {
  const cell=val=>{
    let text=String(val??'');
    if(/^\s*[=+\-@]/.test(text))text="'"+text;
    return '"'+text.replace(/"/g,'""')+'"';
  };
  return '\uFEFF'+matrix.map(row=>row.map(cell).join(',')).join('\r\n');
}
