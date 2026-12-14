import React,{useEffect,useRef,useState} from 'react';
import {BenchBluetooth} from '../hardware/benchBluetooth';
import {disclaimer} from '../hardware/metabolicProtocol';
export function BenchBluetoothPanel({persist}:{persist:(data:any)=>Promise<void>}){
 const [saved,setSaved]=useState(false);
 const [result,setResult]=useState<BenchBluetooth['result']>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const transport=useRef<BenchBluetooth|null>(null);if(!transport.current)transport.current=new BenchBluetooth(()=>setResult(transport.current?.result??null));
 const epoch=useRef(0);useEffect(()=>()=>{epoch.current++;transport.current?.disconnect()},[]);
 const [metadata,setMetadata]=useState(['','','','']);
 function clear(){epoch.current++;transport.current?.disconnect();setSaved(false);setResult(null);setBusy(false);}
 async function read(e:React.FormEvent){e.preventDefault();clear();const token=epoch.current;setError('');setBusy(true);try{
  if(metadata.some(x=>!x.trim()||!/^\d+$/.test(x)))throw Error('All session metadata required');
  const [d,f,c,m]=metadata.map(Number);if(d<1||d>4294967295||f<1||f>65535||c<1||c>65535||m>65534)throw Error('Metadata out of range');
  const bluetooth=(navigator as any).bluetooth;if(!bluetooth)throw Error('Web Bluetooth unavailable');
  const service='7f4f0001-8b8f-4a6a-9a8a-5f5e8a9a1001',characteristic='7f4f0002-8b8f-4a6a-9a8a-5f5e8a9a1001';
  const measurement=await transport.current!.read(()=>bluetooth.requestDevice({filters:[{services:[service]}]}),service,characteristic,{device:d,firmware:f,calibration:c,fastingMinutes:m});
  if(token!==epoch.current)return;
  await persist(measurement);
  if(token===epoch.current&&transport.current?.result===measurement)setSaved(true);
 }catch(e){if(token===epoch.current){transport.current?.disconnect();setSaved(false);setError(String(e))};}finally{if(token===epoch.current)setBusy(false);}}
 return <section className="bg-white p-4 rounded space-y-2"><h2 className="font-bold">Binary BLE engineering reader</h2><p>Bench controls only. No patient data. Physical protocol compatibility pending.</p><form onSubmit={read} className="space-y-2">{['Device ID','Firmware version','Calibration version','Fasting minutes'].map((label,i)=><label key={label} className="block">{label}<input required inputMode="numeric" value={metadata[i]} onChange={e=>{clear();setMetadata(old=>old.map((v,j)=>i===j?e.target.value:v));}}/></label>)}<button disabled={busy} className="border p-2">Read engineering packet</button><button type="button" onClick={clear} className="border p-2">Disconnect / clear</button></form>{error&&<p role="alert">{error}</p>}{saved&&result&&<div role="status"><p>Unverified engineering input · simulation or bench only</p>{result.results.map(r=><p key={r.analyte}>{r.analyte}: {r.value===null?'No numeric result':r.value+' mg/dL'} — {r.category}. {r.advice}</p>)}<p>{disclaimer}</p></div>}</section>;
}
