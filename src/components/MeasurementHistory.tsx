import React,{useEffect,useState} from 'react';
import {BenchBluetoothPanel} from './BenchBluetoothPanel';
import {crc16} from '../hardware/benchPacket';
export const faults=['No strip detected','Incorrect strip','Dark optical signal','LED output too low','Sensor saturated','Low supply voltage','Outside reaction window','Invalid configuration or calibration','Transmission failed'];
const endpoint='/api/validation/measurements';
export function MeasurementHistory(){
 const [mock,setMock]=useState(false);
 const [rows,setRows]=useState<any[]>([]),[commit,setCommit]=useState(''),[error,setError]=useState(''),[fault,setFault]=useState('');
 async function refresh(){
  const r=await fetch(endpoint,{signal:AbortSignal.timeout(15000)});
  if(!r.ok){setRows([]);setError('History requires an enabled administrator session');return}
  setRows(await r.json());setError('');
 }
 useEffect(()=>{void refresh().catch(()=>setError('History unavailable'))},[]);
 async function save(frame:any,source=mock?'SIMULATED':'UNVERIFIED_BENCH'){
  const {device,firmware,calibration,fastingMinutes,packet}=frame;
  const r=await fetch(endpoint,{signal:AbortSignal.timeout(15000),method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({commit,source,packet,expected:{device,firmware,calibration,fastingMinutes}})});
  if(!r.ok)throw Error((await r.json()).error);
  await r.json();await refresh();
 }
 async function simulate(){
  setError('');
  if(fault)return;
  const packet=new Uint8Array(25),d=new DataView(packet.buffer);
  d.setUint32(0,1,true);d.setUint16(4,1,true);d.setUint16(6,1,true);
  d.setUint32(8,Math.floor(Date.now()/1000),true);d.setUint16(12,600,true);
  [99,199,149].forEach((v,i)=>d.setUint16(14+i*2,v,true));packet[21]=5;
  d.setUint16(23,crc16(packet.subarray(0,23)),true);
  try{await save({device:1,firmware:1,calibration:1,fastingMinutes:600,packet:Array.from(packet)},'SIMULATED')}
  catch(e){setError(String(e))}
 }
 return <section className="space-y-3 break-all">
 <h2 className="font-bold">Engineering measurement history</h2>
 <label>Measurement commit <input value={commit} onChange={e=>setCommit(e.target.value)} /></label>
 <label className="block">Synthetic reader fault <select value={fault} onChange={e=>setFault(e.target.value)}>
 <option value="">None</option>{faults.map((f,i)=><option key={f} value={i+1}>{f}</option>)}</select></label>
 {fault?<p role="alert" data-testid="fault">SIMULATED — {faults[Number(fault)-1]}. Measurement suppressed.</p>:<>
 <button onClick={simulate}>Save synthetic control</button>
 <label className="block"><input type="checkbox" checked={mock} onChange={e=>setMock(e.target.checked)}/> Mock GATT source</label>
 <div key={commit+String(mock)}><BenchBluetoothPanel persist={save}/></div></>}
 {error&&<p role="alert">{error}</p>}
 <details><summary>Inspect measurements ({rows.length})</summary>{rows.map(r=><details key={r.id}>
 <summary>{r.source} · device {r.device} · {r.timestamp}</summary>
 <pre className="whitespace-pre-wrap">{JSON.stringify(r,null,2)}</pre></details>)}</details></section>
}
