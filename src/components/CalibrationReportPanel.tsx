import {AnalysisWorkspace} from './AnalysisWorkspace';
import React,{useState} from 'react';
import {BarChart,Bar,XAxis,YAxis,Tooltip,Legend,CartesianGrid,ResponsiveContainer,ReferenceLine} from 'recharts';
type Level={lot:string;level:string;n:number;bias_pct:number;cv_pct:number;lipid_target_met?:boolean|null;within_glucose_target?:number|null};
type Report={status:string;raw_sha256:string;split_sha256:string;results:Record<string,{intercept:number;slope:number;fit_lot:string;levels:Level[];glucose_by_lot?:{lot:string;fraction:number;gap:number}[]|null}>};
export function parseCalibrationReport(value:unknown):Report{
 const r=value as Report;
 const finite=(n:unknown)=>typeof n==='number'&&Number.isFinite(n);
 if(!r||typeof r.status!=='string'||!/^ANALYSIS ONLY/.test(r.status)||!(/^[a-f0-9]{64}$/.test(r.raw_sha256))||!(/^[a-f0-9]{64}$/.test(r.split_sha256))||!r.results)throw Error('Invalid analysis report');
 for(const a of ['glucose','cholesterol','triglycerides']){
  const x=r.results[a];
  if(!x||!finite(x.intercept)||!finite(x.slope)||x.slope===0||typeof x.fit_lot!=='string'||!Array.isArray(x.levels)||!x.levels.length||x.levels.length>2000)throw Error('Invalid analyte analysis');
  for(const l of x.levels){if(typeof l.lot!=='string'||typeof l.level!=='string'||!Number.isInteger(l.n)||l.n<2||!finite(l.bias_pct)||!finite(l.cv_pct)||l.cv_pct<0)throw Error('Invalid level metrics');}
  if(a==='glucose'&&(!Array.isArray(x.glucose_by_lot)||!x.glucose_by_lot.length||x.glucose_by_lot.some(l=>typeof l.lot!=='string'||!finite(l.fraction)||l.fraction<0||l.fraction>1)))throw Error('Invalid glucose metrics');
 }
 return r;
}
export function CalibrationReportPanel(){
 const [report,setReport]=useState<Report|null>(null),[error,setError]=useState(''),[analyte,setAnalyte]=useState('glucose');
 async function load(file:File|undefined){setReport(null);setError('');try{if(!file)return;if(file.size>1000000)throw Error('Report exceeds 1 MB');setReport(parseCalibrationReport(JSON.parse(await file.text())));}catch(e){setError(String(e));}}
 const x=report?.results[analyte],lim=analyte==='cholesterol'?3:5;
 return <section className="bg-white rounded p-4 space-y-3"><h2 className="font-bold">Calibration analysis dashboard</h2><AnalysisWorkspace show={setReport}/><p>Import JSON produced by engineering/tools/calibration.py. Imported analysis is unreviewed and is not proof of clinical performance. No patient data.</p><label className="block">Calibration analysis JSON<input type="file" accept=".json" onChange={e=>void load(e.target.files?.[0])}/></label>{error&&<p role="alert">{error}</p>}{report&&x&&<><label>Analyte <select value={analyte} onChange={e=>setAnalyte(e.target.value)}>{['glucose','cholesterol','triglycerides'].map(a=><option key={a}>{a}</option>)}</select></label><p>Provisional curve: intercept {x.intercept.toFixed(4)}, slope {x.slope.toFixed(4)}; fit lot {x.fit_lot}</p><p className="break-all">Raw SHA-256: {report.raw_sha256}</p><p className="break-all">Split SHA-256: {report.split_sha256}</p><div style={{height:280,width:'100%'}}><ResponsiveContainer><BarChart data={x.levels.map(l=>({...l,label:l.lot+' / '+l.level}))}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="label"/><YAxis unit="%"/><Tooltip/><Legend/><Bar isAnimationActive={false} dataKey="bias_pct" name="Bias %" fill="#2563eb"/><Bar isAnimationActive={false} dataKey="cv_pct" name="CV %" fill="#d97706"/>{analyte!=='glucose'&&<><ReferenceLine ifOverflow="extendDomain" y={lim} stroke="#b91c1c"/><ReferenceLine ifOverflow="extendDomain" y={-lim} stroke="#b91c1c"/></>}</BarChart></ResponsiveContainer></div>{analyte==='glucose'&&x.glucose_by_lot?.map(l=><p key={l.lot}>Lot {l.lot}: {(l.fraction*100).toFixed(1)}% within bench target (target ≥95%)</p>)}<div className="overflow-auto"><table className="w-full text-sm"><thead><tr>{['Lot','Level','n','Bias %','CV %','Bench target'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{x.levels.map((l,i)=><tr key={i}><td>{l.lot}</td><td>{l.level}</td><td>{l.n}</td><td>{l.bias_pct.toFixed(2)}</td><td>{l.cv_pct.toFixed(2)}</td><td>{analyte==='glucose'?'See lot fraction':Math.abs(l.bias_pct)<=lim&&l.cv_pct<=lim?'Within target':'Outside target'}</td></tr>)}</tbody></table></div></>}</section>;
}
