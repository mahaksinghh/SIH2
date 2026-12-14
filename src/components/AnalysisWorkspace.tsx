import React,{useState} from 'react';
import {ScatterChart,Scatter,LineChart,Line,XAxis,YAxis,Tooltip,ResponsiveContainer,ReferenceLine,BarChart,Bar,Legend} from 'recharts';
export function download(name:string,value:any){
 const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Plots({report}:{report:any}){
 const [key,set]=useState('glucose');
 const x=report.results[key],points=x.points.filter((p:any)=>p.subset!=='unused');
 const min=Math.min(...points.map((p:any)=>p.raw)),max=Math.max(...points.map((p:any)=>p.raw));
 const curve=[min,max].map(raw=>({raw,predicted:x.slope*raw+x.intercept}));
 const limit=key==='cholesterol'?3:5;
 const lots=Array.from(new Set<string>(points.map((p:any)=>p.lot)));
 const grouped=Array.from(new Set<string>(x.levels.map((p:any)=>p.level))).map(level=>({level,...Object.fromEntries(x.levels.filter((p:any)=>p.level===level).map((p:any)=>['Lot '+p.lot,p.bias_pct]))}));
 return <div data-testid="analysis-plots"><label>Plot analyte <select value={key} onChange={e=>set(e.target.value)}>{Object.keys(report.results).map(a=><option key={a}>{a}</option>)}</select></label>
 <details><summary>Raw and held-out point preview</summary><pre className="whitespace-pre-wrap">{JSON.stringify(x.points.slice(0,20),null,2)}</pre></details>
 <p>Provisional fit · {x.fit_lot} · {x.fit_count} fit and {x.validation_count} held out</p>
 {([['raw','reference','Raw response and fitted concentration'],['reference','predicted','Reference versus predicted'],['reference','residual','Residuals by reference']] as const).map(([a,b,title])=>
 <figure key={b}><figcaption>{title} · {a} vs {b} (concentrations in mg/dL)</figcaption>
 <ResponsiveContainer width="100%" height={250}><ScatterChart>
 <XAxis dataKey={a} type="number" name={a}/><YAxis dataKey={b} type="number" name={b}/><Tooltip/><Legend/>
 {['fit','validate'].map((s,i)=><Scatter isAnimationActive={false} key={s} name={s} data={points.filter((p:any)=>p.subset===s)} fill={i?'#be123c':'#0369a1'}/>)}
 {a==='raw'&&<Scatter isAnimationActive={false} name="Linear fit" data={curve.map(p=>({...p,reference:p.predicted}))} line fill="#166534"/>}
 {b==='residual'&&<ReferenceLine y={0}/>}</ScatterChart></ResponsiveContainer></figure>)}
 <h4>Bias by strip lot (%)</h4><ResponsiveContainer width="100%" height={240}><BarChart data={grouped}><XAxis dataKey="level"/><YAxis/><Tooltip/><Legend/>{lots.map((lot,i)=><Bar isAnimationActive={false} key={lot} dataKey={'Lot '+lot} fill={i?'#be123c':'#0369a1'}/>)}</BarChart></ResponsiveContainer>
 {key==='glucose'?<><h4>Glucose within tolerance · target 95%</h4>
 <ResponsiveContainer width="100%" height={200}><BarChart data={x.glucose_by_lot}><XAxis dataKey="lot"/><YAxis domain={[0,1]}/><Bar isAnimationActive={false} dataKey="fraction" fill="#0369a1"/><ReferenceLine y={0.95} stroke="red"/><Tooltip/></BarChart></ResponsiveContainer></>:<><p>Target · absolute bias and CV ≤ {limit}%</p>
 <ResponsiveContainer width="100%" height={240}><BarChart data={x.levels.map((l:any)=>({...l,label:l.lot+' / '+l.level}))}>
 <XAxis dataKey="label"/><YAxis unit="%"/><Legend/><Tooltip/>
 <Bar dataKey="bias_pct" name="Bias" fill="#0369a1" isAnimationActive={false}/>
 <Bar dataKey="cv_pct" name="CV" fill="#be123c" isAnimationActive={false}/>
 <ReferenceLine y={limit} ifOverflow="extendDomain" stroke="#991b1b"/>
 <ReferenceLine y={-limit} ifOverflow="extendDomain" stroke="#991b1b"/>
 </BarChart></ResponsiveContainer></>}
 <button onClick={()=>{const a=document.createElement('a');a.href='data:application/octet-stream;base64,'+btoa(String.fromCharCode(...x.artifact_hex.match(/../g).map((s:string)=>parseInt(s,16))));a.download=key+'-'+report.version+'.bin';a.click()}}>Download provisional coefficients</button>
 </div>
}
export function AnalysisWorkspace({show}:{show:(x:any)=>void}){
 const [result,set]=useState<any>(),[message,msg]=useState('');
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const data=new FormData(e.currentTarget),action=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
  msg('Processing');set(undefined);show(null);
  try{
   const text=async(k:string)=>(data.get(k) as File).text();
   const r=await fetch('/api/validation/analysis',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    action,version:Number(data.get('version')),fitLot:data.get('fitLot'),rationale:data.get('rationale'),
    readings:await text('readings'),split:await text('split'),report:action==='verify'?JSON.parse(await text('profile')):undefined})});
   const record=await r.json();if(!r.ok)throw Error(record.error);
   set(record);if(record.analysis.results?.glucose)show(record.analysis);
   msg(({lock:'Day one locked',repeat:'Three-day analysis complete',verify:'Version verified',calibration:'Calibration generated'} as any)[action!]);
  }catch(err){msg(String(err))}
 }
 return <section className="space-y-3 break-words"><h3>Versioned engineering analysis</h3>
 <p>Use de-identified CSV files. Lock the 30 day-one readings per card before collecting days two and three. The lock applies to this study version only.</p>
 <details><summary>CSV templates and synthetic demonstration</summary>
 <p>Use fit lot A for the synthetic example. All demonstration values are artificial.</p>
 {['calibration_readings','calibration_split','repeatability','synthetic-readings','synthetic-split'].map(n=><a key={n} download className="block underline" href={'/engineering/'+n+'.csv'}>{n}.csv</a>)}</details>
 <form onSubmit={submit} className="grid gap-3">
 {['version','fitLot','rationale','readings','split','profile'].map((n,i)=><label key={n}>{['Study version','Fit lot','Approval rationale','Readings CSV','Split CSV','Saved profile JSON'][i]} <input name={n} required={!i} type={i>2?'file':i?'text':'number'} className="max-w-full border"/></label>)}
 {Object.entries({calibration:'Generate calibration',verify:'Verify saved profile',lock:'Approve and lock day one',repeat:'Analyze three days'}).map(([k,v])=><button className="border p-2" key={k} value={k}>{v}</button>)}</form>
 <p role="status">{message}</p>
 {result&&<><p className="break-all">SHA-256 · {result.sha256}</p><button onClick={()=>download('analysis',result)}>Download analysis report</button>
 {result.analysis.results?.glucose?<Plots report={result.analysis}/>:<pre className="whitespace-pre-wrap break-all">{JSON.stringify(result.analysis,null,2)}</pre>}</>}</section>
}
