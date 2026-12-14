import React,{useState} from 'react';
import {riskControls} from '../hardware/riskControls';
import {download} from './AnalysisWorkspace';
export function EngineeringOverview({data,commit}:{data:any;commit:string}){
 const [filter,set]=useState('');
 const rows=data.records.filter((r:any)=>!commit||r.commit===commit);
 const records=(result:string)=>rows.filter((r:any)=>r.result===result).length;
 const pending=rows.filter((r:any)=>!data.reviews.some((v:any)=>v.evidenceId===r.id)).length;
 return <section className="space-y-3">
 <h3>Engineering runs · {commit||'all revisions'}</h3>
 <p>Recorded {rows.length} · reported pass {records('PASS')} · failed {records('FAIL')} · blocked {records('BLOCKED')} · awaiting review {pending}</p>
 <p>Tests without runs {data.tests.filter((t:string)=>!rows.some((r:any)=>r.testId===t)).length} · open actions {data.problems.filter((p:any)=>p.state!=='Closed').length}</p>
 <p>Configuration {data.configuration.status} · release {data.release}. Test records are separate from independently accepted evidence.</p>
 <details><summary>Execution by protocol test</summary>
 {data.tests.map((t:string)=><p key={t}>{t} · {rows.filter((r:any)=>r.testId===t).map((r:any)=>r.environment+' '+r.result+(r.integrity?'':' INVALID')).join(', ')||'NOT RUN'} · {t.startsWith('T3')?'target execution required':t==='T4-07'?'human usability required':'physical evidence required'}</p>)}</details>
 <details><summary>Risk controls and configuration</summary>
 <label>Filter risk controls<input value={filter} onChange={e=>set(e.target.value)}/></label>
 {riskControls.filter(r=>JSON.stringify(r).toLowerCase().includes(filter.toLowerCase())).map(r=><p key={r.id}>{r.id} · {r.hazard} · {r.control} · {r.sr}</p>)}
 <pre className="whitespace-pre-wrap break-all">{JSON.stringify(data.configuration,null,2)}</pre>
 <button onClick={()=>download('engineering-configuration',data.configuration)}>Download configuration register</button></details>
 </section>
}
