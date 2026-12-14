import {download} from './AnalysisWorkspace';
import {riskControls} from '../hardware/riskControls';
import React,{useState} from 'react';
export function ValidationReviewPanel({data,refresh,revision}:{data:any;refresh:()=>Promise<void>;revision:{commit:string;firmware:string;calibration:string}}){
 const [testId,setTestId]=useState('T3-01'),[description,setDescription]=useState(''),[problemId,setProblemId]=useState(''),[evidenceId,setEvidenceId]=useState(''),[rootCause,setRootCause]=useState(''),[fix,setFix]=useState(''),[consent,setConsent]=useState(false),[message,setMessage]=useState(''),[trace,setTrace]=useState<any>(null),[selected,setSelected]=useState<any>(null);
 const next:Record<string,string>={Open:'Investigating',Investigating:'Planned',Planned:'Implemented',Implemented:'Regression',Regression:'Awaiting review',Closed:'Reopened',Reopened:'Investigating'};
 async function post(endpoint:string,body:any){try{const r=await fetch('/api/validation/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error((await r.json()).error||'Rejected');await r.json();setMessage('Saved');setTrace(null);await refresh();}catch(e){setMessage(String(e));}}
 async function inspect(id:string){setSelected(null);try{const r=await fetch('/api/validation/evidence/'+id);if(!r.ok)throw Error('Evidence unavailable');setSelected(await r.json());}catch(e){setMessage(String(e));}}
 async function assess(){try{const r=await fetch('/api/validation/traceability?'+new URLSearchParams(revision));if(!r.ok)throw Error('Enter valid revision metadata above');setTrace(await r.json());}catch(e){setTrace(null);setMessage(String(e));}}
 return <div className="space-y-3 border-t pt-4"><h3 className="font-bold">Independent review and corrective actions</h3><p role="status">{message}</p>{data.records.map((r:any)=><button key={r.id} className="border p-2" onClick={()=>void inspect(r.id)}>Inspect {r.testId} {r.id.slice(0,8)}</button>)}{selected&&<div><p>{selected.id} — {selected.environment} — {selected.result}</p><button onClick={()=>download('evidence-'+selected.id,selected)}>Download selected record</button>
 <p>{selected.description} · expected {selected.expected} · observed {selected.observed}</p>
 <pre className="whitespace-pre-wrap break-all max-h-60 overflow-auto">{selected.content}</pre>{['ACCEPT','REJECT'].map(decision=><button key={decision} className="border p-2" onClick={()=>void post('reviews',{evidenceId:selected.id,decision})}>{decision}</button>)}</div>}
 <label className="block"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> No patient or personal data in problem records</label><form onSubmit={e=>{e.preventDefault();void post('problems',{...Object.fromEntries(new FormData(e.currentTarget)),...revision,testId,description,noPatientData:consent})}}><label>Problem test <select value={testId} onChange={e=>setTestId(e.target.value)}>{data.tests.map((t:string)=><option key={t}>{t}</option>)}</select></label><label className="block">Enter the target revision above. Problem description<textarea required maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)}/></label><div className="grid gap-2">
 {Object.entries({owner:'Responsible owner',requirement:'Requirement ID',expected:'Expected behavior',observed:'Observed behavior',target:'Target date'}).map(([key,label])=><label key={key}>{label} <input required type={key==='target'?'date':'text'} name={key}/></label>)}
 <label>Severity <select name="severity">{['Low','Moderate','High','Critical'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Hazard <select name="hazard">{riskControls.map(x=><option key={x.id} value={x.id}>{x.id} {x.hazard}</option>)}</select></label></div>
 <button disabled={!consent} className="border p-2">Create problem</button></form>
 {data.problems.map((p:any)=><article key={p.id} className="border rounded p-3 break-words">
  <strong>{p.testId} · {p.state}</strong> {p.description}
  <p>{p.owner} · {p.severity} · {p.hazard} · {p.requirement} · due {p.target}</p>
  <p>Expected {p.expected} · observed {p.observed}</p>
  <details><summary>Audit history</summary><pre className="whitespace-pre-wrap break-all">{JSON.stringify(p,null,2)}</pre></details>
  <p>{p.commit} / {p.firmware} / {p.calibration}</p>
  <ol>{p.history.map((h:any)=><li key={h.id}>{h.date} · {h.actor} · {h.state} — {h.note||[h.rootCause,h.fix,h.evidenceId].join(' / ')}</li>)}</ol>
  {next[p.state]&&<form key={p.state} onSubmit={e=>{e.preventDefault();void post('transitions',{...Object.fromEntries(new FormData(e.currentTarget)),problemId:p.id,state:next[p.state],note:new FormData(e.currentTarget).get('note'),noPatientData:consent})}}>
   {next[p.state]==='Implemented'&&<label>Implementation evidence<input name="implementationEvidence" required/></label>}
   <label>{next[p.state]==='Reopened'?'Reopening reason':'Action or evidence reference'}<textarea name="note" required maxLength={2000}/></label>
   <button disabled={!consent} className="border p-2">Move to {next[p.state]}</button>
  </form>}
 </article>)}
 <form className="space-y-2" onSubmit={e=>{e.preventDefault();void post('closures',{...Object.fromEntries(new FormData(e.currentTarget)),problemId,evidenceId,rootCause,fix,noPatientData:consent})}}><label className="block">Problem <select required value={problemId} onChange={e=>setProblemId(e.target.value)}><option value="">Choose</option>{data.problems.map((p:any)=><option key={p.id} value={p.id}>{p.testId} {p.id}</option>)}</select></label><label className="block">Regression evidence <select required value={evidenceId} onChange={e=>setEvidenceId(e.target.value)}><option value="">Choose</option>{data.records.map((r:any)=><option key={r.id} value={r.id}>{r.testId} {r.result} {r.id}</option>)}</select></label><label className="block">Root cause<textarea required maxLength={2000} value={rootCause} onChange={e=>setRootCause(e.target.value)}/></label><label className="block">Corrective action<textarea required maxLength={2000} value={fix} onChange={e=>setFix(e.target.value)}/></label><label>Preventive action<textarea required name="preventiveAction"/></label>
 <label>Closure reason<textarea required name="closureReason"/></label>
 <button disabled={!consent} className="border p-2">Submit independent closure</button></form>
 <h3 className="font-bold">Revision traceability</h3><button className="border p-2" onClick={()=>void assess()}>Assess selected revision</button>{trace&&<div><button onClick={()=>download('traceability',trace)}>Download traceability</button>
 <p>Software {trace.software} · Physical {trace.physical}</p><p>Release: {trace.release}</p>{trace.requirements.map((r:any)=><p key={r.id}>{r.id}: {r.complete?'Evidence complete':'Evidence incomplete'}</p>)}{trace.tests.filter((t:any)=>t.missing.length||t.unresolvedFailure).map((t:any)=><p key={t.testId}>{t.testId}: missing {t.missing.join(', ')||'none'}; unresolved failure {String(t.unresolvedFailure)}</p>)}<p>Open problems: {trace.openProblems.length}</p></div>}</div>;
}
