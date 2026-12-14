import configuration from '../engineering/evidence/configuration.json';
import {execFile} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import { requireRole } from './auth';
import {decodeBenchPacket} from '../src/hardware/benchPacket';
import { classify } from '../src/hardware/metabolicProtocol';
import {riskControls} from '../src/hardware/riskControls';
import { assessTrace, requiredEnvironments,mapping } from './validationTrace';
const tests = [...Array.from({length:14},(_,i)=>'T3-'+String(i+1).padStart(2,'0')),...Array.from({length:7},(_,i)=>'T1-'+String(i+1).padStart(2,'0')),'L2',...Array.from({length:7},(_,i)=>'T4-'+String(i+1).padStart(2,'0'))];
const root=()=>path.resolve(process.env.STREESURE_VALIDATION_DIR || '.validation-private');
const hash=(s:string)=>crypto.createHash('sha256').update(s).digest('hex');
function intact(row:any){
 const {digest,...fields}=row;
 return hash(row.content)===row.sha256 && digest===hash(JSON.stringify(fields));
}
const revisionValid=(b:any)=>typeof b.commit==='string'&&/^[a-f0-9]{40}$/.test(b.commit)&&safeToken(b.firmware)&&safeToken(b.calibration);
const idPattern=/^[a-f0-9-]{36}$/;
const safeToken=(x:unknown)=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,80}$/.test(x);
async function save(dir:string,id:string,value:unknown){
 const folder=path.join(root(),dir);
 await fs.mkdir(folder,{recursive:true,mode:0o700});
 const body=JSON.stringify(value);
 const temp=path.join(folder,'.'+crypto.randomUUID());
 await fs.writeFile(temp,JSON.stringify({record:value,checksum:hash(body)}),{flag:'wx',mode:0o600});
 try{await fs.link(temp,path.join(folder,id+'.json'))}
 finally{await fs.unlink(temp)}
}
async function list(dir:string){
 const folder=path.join(root(),dir);
 let names:string[];
 try{names=await fs.readdir(folder)}catch(e:any){if(e.code==='ENOENT')return [];throw e}
 const rows=[];
 for(const name of names.filter(n=>n.endsWith('.json')&&idPattern.test(n.slice(0,-5)))){
  const stored=JSON.parse(await fs.readFile(path.join(folder,name),'utf8'));
  const row=stored.record??stored;
  if(row.id!==name.slice(0,-5))throw Error('Identity mismatch');
  if(stored.record&&hash(JSON.stringify(row))!==stored.checksum){
   if(dir!=='evidence')throw Error('Record integrity failure');
   row.digest=null;
  }
  rows.push(row);
 }
 return rows;
}
const validText=(v:any)=>typeof v==='string'&&v.trim().length>0&&v.length<=2000;
const steps=['Open','Investigating','Planned','Implemented','Regression','Awaiting review','Closed','Reopened'];
async function cases(){
 const events=await list('events');
 return (await list('problems')).map(p=>{
  const history=events.filter(e=>e.problemId===p.id).sort((a,b)=>a.index-b.index);
  const current=history.at(-1);
  return {...p,history,state:current?.state??'Open',regressionAfter:history.filter(e=>e.state==='Regression').at(-1)?.date??p.date};
 });
}
async function advance(p:any,state:string,actor:string,fields:object){
 const index=p.history.length;
 const id=hash(p.id+'-'+index).slice(0,36);
 await save('events',id,{id,index,problemId:p.id,state,actor,date:new Date().toISOString(),...fields});
}
const wrap=(fn:(req:Request,res:Response)=>Promise<unknown>)=>(req:Request,res:Response)=>{void fn(req,res).catch((e)=>res.status(e?.code==='EEXIST'?409:500).json({error:'Validation storage unavailable'}));};
export function mountValidationEvidence(app:Express){
 const admin=requireRole('ADMIN');
 app.use('/api/validation',admin,(req,res,next)=>{
  res.setHeader('Cache-Control','no-store');
  if((req as any).auth.user.id==='admin_demo_01')return res.status(403).json({error:'Demo account prohibited'});
  if(process.env.STREESURE_VALIDATION_ENABLED!=='true')return res.status(503).json({error:'Engineering evidence service disabled'});
  if(req.method!=='GET'&&req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({error:'Cross-site write rejected'});
  if(req.method==='POST'&&!req.is('application/json'))return res.status(415).json({error:'JSON required'});
  if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'Append only'});
  if(req.method==='POST'&&req.headers.origin){
   try{if(new URL(req.headers.origin).host!==req.headers.host)throw Error()}
   catch{return res.status(403).json({error:'Origin mismatch'})}
  }
  next();
 });
 app.post('/api/validation/analysis',wrap(async(req,res)=>{
  const {action,version,readings,split,fitLot,rationale}=req.body||{};
  const actor=(req as any).auth.user.id;
  if(!Number.isInteger(version)||version<1||version>65535||!['calibration','lock','repeat','verify'].includes(action))
   return res.status(400).json({error:'Valid version and action required'});
  const dir=action==='calibration'||action==='verify'?'profiles':'limits';
  const id=hash(dir+version).slice(0,36);
  const existing=(await list(dir)).find(x=>x.id===id);
  if(action==='verify'){
   const candidate=req.body.report;
   if(!existing||!candidate||candidate.sha256!==existing.sha256||hash(JSON.stringify(candidate.analysis))!==existing.sha256)
    return res.status(409).json({error:'Profile does not match stored version'});
   return res.json(existing);
  }
  if(existing&&action!=='repeat')return res.status(409).json({error:'Version already locked'});
  if(action==='repeat'&&!existing)return res.status(409).json({error:'Lock the baseline first'});
  if(typeof readings!=='string'||!readings.trim()||(action==='calibration'&&(!safeToken(fitLot)||typeof split!=='string'))||
     (action==='lock'&&(typeof rationale!=='string'||!rationale.trim()||rationale.length>500)))
   return res.status(400).json({error:'Invalid analysis inputs'});
  const result=await new Promise<string|null>(resolve=>{
   const proc=execFile('python3',[path.resolve('engineering/tools/bench_analysis.py')],{timeout:15000,maxBuffer:8000000},
    (err,out)=>resolve(err?null:out));
   proc.stdin?.on('error',()=>resolve(null));
   proc.stdin?.end(JSON.stringify({action,version,readings,split,fitLot,locked:existing?.analysis}));
  });
  if(!result)return res.status(422).json({error:'Check CSV schema, level split, sample counts and locked baseline'});
  const analysis=JSON.parse(result);
  const record={id,version,analysis,sha256:hash(JSON.stringify(analysis)),actor,date:new Date().toISOString(),
    rationale:action==='lock'?rationale:undefined,status:'ENGINEERING ONLY'};
  if(action!=='repeat')await save(dir,id,record);
  return res.status(201).json(record);
 }));
 app.get('/api/validation/measurements',wrap(async(_req,res)=>{
  const rows=await list('measurements');
  return res.json(rows.sort((a,b)=>b.timestamp-a.timestamp));
 }));
 app.post('/api/validation/measurements',wrap(async(req,res)=>{
  const {packet,expected,commit,source}=req.body||{};
  if(!Array.isArray(packet)||packet.length!==25||packet.some(x=>!Number.isInteger(x)||x<0||x>255)||
     !expected||typeof commit!=='string'||!/^[a-f0-9]{40}$/.test(commit)||!['SIMULATED','UNVERIFIED_BENCH'].includes(source))
   return res.status(400).json({error:'Complete frame, session, commit and source required'});
  let frame;
  try{frame=decodeBenchPacket(Uint8Array.from(packet),expected)}
  catch{return res.status(400).json({error:'Invalid packet or session'})}
  const {device,timestamp}=frame;
  const id=hash(String(device)+'/'+timestamp).slice(0,36);
  if((await list('measurements')).some(r=>r.device===device&&r.timestamp>=timestamp))
   return res.status(409).json({error:'Stale or duplicate packet'});
  const record={...frame,id,commit,source,unit:'mg/dL',sha256:crypto.createHash('sha256').update(Buffer.from(packet)).digest('hex'),
   operator:(req as any).auth.user.id,received:new Date().toISOString()};
  await save('measurements',id,record);
  return res.status(201).json(record);
 }));
 app.post('/api/validation/simulate', (req,res)=>{
  const {analyte,value,hours,range}=req.body||{};
  try {res.json({environment:'SIMULATED',...classify(analyte,value,hours,range)});}
  catch {res.status(400).json({error:'Invalid simulation'});}
 });
 app.get('/api/validation/traceability',wrap(async(req,res)=>{
  const {commit,firmware,calibration}=req.query;
  if(typeof commit!=='string'||!(/^[a-f0-9]{40}$/.test(commit))||typeof firmware!=='string'||typeof calibration!=='string'||!safeToken(firmware)||!safeToken(calibration))return res.status(400).json({error:'Exact revision required'});
  const records=(await list('evidence')).map(r=>({...r,integrity:intact(r)}));
  return res.json(assessTrace(records,await list('reviews'),await cases(),(await list('events')).filter(x=>x.state==='Closed'),{commit,firmware,calibration}));
 }));
 app.get('/api/validation/status',wrap(async(_req,res)=>{
  const evidence=await list('evidence'),reviews=await list('reviews'),problems=await cases(),closures=(await list('events')).filter(x=>x.state==='Closed');
  return res.json({release:'BLOCKED',configuration,tests,records:evidence.map(({content,...x})=>({...x,integrity:intact(evidence.find(r=>r.id===x.id))})),reviews,problems,closures});
 }));
 app.post('/api/validation/evidence',wrap(async(req,res)=>{
  const b=req.body||{};
  if(!revisionValid(b)||!tests.includes(b.testId)||!safeToken(b.firmware)||!safeToken(b.calibration)||!(/^[a-f0-9]{40}$/.test(b.commit||''))||!['SIMULATED','NATIVE','ESP32','PHYSICAL','USABILITY'].includes(b.environment)||!['PASS','FAIL','BLOCKED'].includes(b.result)||typeof b.content!=='string'||!b.content.trim()||Buffer.byteLength(b.content)>100000||b.noPatientData!==true)return res.status(400).json({error:'Invalid evidence metadata or content'});
  const {expected,observed,description,filename,corrects}=b;
  if(![expected,observed,description].every(validText)||typeof filename!=='string'||!/^[a-zA-Z0-9_-]{1,100}\.(txt|log|json|csv)$/i.test(filename)||b.content.includes('\0'))
   return res.status(400).json({error:'Valid text filename, description and expectations required'});
  if(corrects&&!(await list('evidence')).some(r=>r.id===corrects&&r.testId===b.testId))
   return res.status(400).json({error:'Missing original test record'});
  if(filename.toLowerCase().endsWith('.json'))try{JSON.parse(b.content)}catch{return res.status(400).json({error:'Malformed JSON evidence'})}
  const key=req.header('Idempotency-Key');
  if(key!==undefined&&!safeToken(key))return res.status(400).json({error:'Invalid request key'});
  const id=key?hash(JSON.stringify([(req as any).auth.user.id,key])).slice(0,36):crypto.randomUUID();const row={id,expected,observed,description,filename,corrects:corrects||null,application:b.commit,testId:b.testId,firmware:b.firmware,calibration:b.calibration,commit:b.commit,environment:b.environment,result:b.result,content:b.content,sha256:hash(b.content),tester:(req as any).auth.user.id,date:new Date().toISOString()};
  await save('evidence',id,{...row,digest:hash(JSON.stringify(row))});const {content,...meta}=row;return res.status(201).json(meta);
 }));
 app.get('/api/validation/evidence/:id',wrap(async(req,res)=>{
  if(!idPattern.test(req.params.id))return res.status(400).json({error:'Invalid ID'});
  const row=(await list('evidence')).find(x=>x.id===req.params.id);
  if(!row)return res.status(404).json({error:'Not found'});
  if(!intact(row))return res.status(409).json({error:'Integrity failure'});
  return res.json(row);
 }));
 app.post('/api/validation/reviews',wrap(async(req,res)=>{
  const b=req.body||{},row=(await list('evidence')).find(x=>x.id===b.evidenceId),reviewer=(req as any).auth.user.id;
  if(!row||row.tester===reviewer||!intact(row)||!['ACCEPT','REJECT'].includes(b.decision))return res.status(400).json({error:'Independent reviewer and intact evidence required'});
  const id=hash(JSON.stringify([row.id,reviewer,b.decision])).slice(0,36);await save('reviews',id,{id,evidenceId:row.id,sha256:row.sha256,reviewer,decision:b.decision,date:new Date().toISOString()});return res.status(201).json({id});
 }));
 app.post('/api/validation/problems',wrap(async(req,res)=>{
  const b=req.body||{};if(!revisionValid(b)||!tests.includes(b.testId)||typeof b.description!=='string'||!b.description.trim()||b.description.length>2000||b.noPatientData!==true)return res.status(400).json({error:'Invalid problem'});
  const {owner,severity,hazard,requirement,expected,observed,target}=b;
  if(![owner,expected,observed].every(validText)||!['Low','Moderate','High','Critical'].includes(severity)||
    !riskControls.some(r=>r.id===hazard)||typeof requirement!=='string'||!Object.hasOwn(mapping,requirement)||!mapping[requirement].includes(b.testId)||
    typeof target!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(target)||!Number.isFinite(Date.parse(target))||new Date(target).toISOString().slice(0,10)!==target)
   return res.status(400).json({error:'Complete the problem fields with a matching requirement and date'});
  const id=crypto.randomUUID();await save('problems',id,{id,owner,severity,hazard,requirement,expected,observed,target,testId:b.testId,description:b.description,commit:b.commit,firmware:b.firmware,calibration:b.calibration,actor:(req as any).auth.user.id,date:new Date().toISOString()});return res.status(201).json({id});
 }));
 app.post('/api/validation/transitions',wrap(async(req,res)=>{
  const b=req.body||{},actor=(req as any).auth.user.id;
  const p=(await cases()).find(p=>p.id===b.problemId);
  const next=p?.state==='Reopened'?'Investigating':steps[steps.indexOf(p?.state)+1];
  if(!p||!next||next==='Closed'||next!==b.state||b.noPatientData!==true||typeof b.note!=='string'||!b.note.trim()||b.note.length>2000)
   return res.status(400).json({error:'Invalid transition or missing note'});
  if(next==='Implemented'&&!validText(b.implementationEvidence))return res.status(400).json({error:'Implementation reference required'});
  await advance(p,next,actor,{note:b.note,implementationEvidence:next==='Implemented'?b.implementationEvidence:undefined,reopeningReason:next==='Reopened'?b.note:undefined});
  return res.status(201).json({state:next});
 }));
 app.post('/api/validation/closures',wrap(async(req,res)=>{
  const b=req.body||{},actor=(req as any).auth.user.id;
  const problem=(await cases()).find(x=>x.id===b.problemId),row=(await list('evidence')).find(x=>x.id===b.evidenceId);
  const reviews=await list('reviews');
  const superseded=row&&(await list('evidence')).some(x=>x.testId===row.testId&&x.environment===row.environment&&x.commit===row.commit&&x.firmware===row.firmware&&x.calibration===row.calibration&&x.result==='FAIL'&&x.date>=row.date);
  if(!validText(b.preventiveAction)||!validText(b.closureReason)||!problem||problem.state!=='Awaiting review'||!row||row.date<=problem.regressionAfter||superseded||!requiredEnvironments(problem.testId).includes(row.environment)||row.commit!==problem.commit||row.firmware!==problem.firmware||row.calibration!==problem.calibration||row.date<=problem.date||problem.actor===actor||row.tester===actor||row.testId!==problem.testId||row.result!=='PASS'||!intact(row)||!reviews.some(x=>x.evidenceId===row.id&&x.sha256===row.sha256&&x.decision==='ACCEPT')||reviews.some(x=>x.evidenceId===row.id&&x.decision==='REJECT')||typeof b.rootCause!=='string'||!b.rootCause.trim()||b.rootCause.length>2000||typeof b.fix!=='string'||!b.fix.trim()||b.fix.length>2000||b.noPatientData!==true)return res.status(400).json({error:'Independent closure and reviewed regression evidence required'});
  await advance(problem,'Closed',actor,{reviewer:actor,preventiveAction:b.preventiveAction,closureReason:b.closureReason,evidenceId:row.id,rootCause:b.rootCause,fix:b.fix});return res.status(201).json({state:'Closed'});
 }));
}
