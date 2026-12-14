import assert from 'node:assert/strict';
import test from 'node:test';
import {classify} from '../../src/hardware/metabolicProtocol';
import {crc16,decodeBenchPacket,BenchTransfer} from '../../src/hardware/benchPacket';
const expected={device:1,firmware:1,calibration:1,fastingMinutes:600};
function packet(timestamp=1700000000){const b=new Uint8Array(25),d=new DataView(b.buffer);d.setUint32(0,1,true);d.setUint16(4,1,true);d.setUint16(6,1,true);d.setUint32(8,timestamp,true);d.setUint16(12,600,true);[99,199,149].forEach((v,i)=>d.setUint16(14+i*2,v,true));b.set([0,5,0],20);d.setUint16(23,crc16(b.subarray(0,23)),true);return b;}
test('fasting required',()=>{assert.throws(()=>classify('glucose',99,NaN));assert.throws(()=>classify('glucose',99,-1));});
test('boundaries and rounding',()=>{assert.equal(classify('glucose',99.4,8).category,'Normal');assert.match(classify('glucose',99.6,8).category,/prediabetes/);assert.match(classify('glucose',126,8).category,/diabetes/);assert.equal(classify('glucose',199,7).category,'No flag, repeat fasting');assert.equal(classify('glucose',200,7).category,'High');assert.equal(classify('cholesterol',240,0).category,'High');assert.equal(classify('triglycerides',500,9).category,'Very high');assert.match(classify('triglycerides',300,8).category,/Not interpretable/);});
test('all 100 frames',()=>{let good=0,bad=0;for(let i=0;i<100;i++){const p=packet(1700000000+i);if(i%10===0){p[i%23]^=1;assert.throws(()=>decodeBenchPacket(p,expected));bad++;}else{assert.equal(decodeBenchPacket(p,expected).results.length,3);good++;}}assert.deepEqual([good,bad],[90,10]);});
test('partial and mismatched metadata rejected',()=>{assert.throws(()=>decodeBenchPacket(packet().subarray(0,24),expected));assert.throws(()=>decodeBenchPacket(packet(),{...expected,calibration:2}));});
test('interrupted asynchronous transfer has no partial result',async()=>{const t=new BenchTransfer();let resolve!:(p:Uint8Array)=>void;const pending=t.receive(()=>new Promise(r=>{resolve=r}),expected);t.disconnect();resolve(packet());await assert.rejects(pending);assert.equal(t.result,null);await t.receive(async()=>packet(),expected);assert.ok(t.result);await assert.rejects(t.receive(async()=>packet().subarray(0,10),expected));assert.equal(t.result,null);});
test('20 synthetic records carry metadata',()=>{const rows=Array.from({length:20},(_,i)=>decodeBenchPacket(packet(1700000000+i),expected));const stored=JSON.parse(JSON.stringify(rows));assert.equal(stored.length,20);for(const r of stored){assert.equal(r.device,1);assert.equal(r.firmware,1);assert.equal(r.calibration,1);assert.equal(r.fastingMinutes,600);assert.ok(r.timestamp);for(const x of r.results)assert.doesNotMatch(x.category+' '+x.disclaimer,/PCOS|diagnosis|%/i);}});
test('range result hides concentration',()=>{const p=packet(),d=new DataView(p.buffer);d.setInt8(20,-2);d.setUint16(23,crc16(p.subarray(0,23)),true);assert.equal(decodeBenchPacket(p,expected).results[0].value,null);});

import {BenchBluetooth} from '../../src/hardware/benchBluetooth';
test('GATT subviews, disconnect during read, reconnect and missing GATT',async()=>{
 const adapter=new BenchBluetooth();
 const frame=new Uint8Array(30);frame.set(packet(),3);
 let drop=()=>{}, interrupt=true;
 const select=async()=>({
  addEventListener:(_:string,fn:()=>void)=>{drop=fn},
  gatt:{disconnect(){},async connect(){return {
   async getPrimaryService(){return {
    async getCharacteristic(){return {
     async readValue(){if(interrupt)drop();return new DataView(frame.buffer,3,25)}
    }}
   }}
  }}}
 });
 const read=()=>adapter.read(select,'service','characteristic',expected);
 await assert.rejects(read());assert.equal(adapter.result,null);
 interrupt=false;
 assert.equal((await read()).results.length,3);
 drop();assert.equal(adapter.result,null);
 await assert.rejects(read(),/Duplicate/);
 await assert.rejects(adapter.read(async()=>({addEventListener(){}}),'s','c',expected));
 assert.equal(adapter.result,null);
});
test('all eight transitions round half up',()=>{
 for(const [a,h,n] of [['glucose',8,100],['glucose',8,126],['glucose',7.999,200],['cholesterol',0,200],['cholesterol',0,240],['triglycerides',9,150],['triglycerides',9,200],['triglycerides',9,500]] as const){
 const category=(v:number)=>classify(a,v,h).category;
 assert.notEqual(category(n-0.500001),category(n));
 assert.equal(category(n-0.5),category(n));
 assert.equal(category(n-0.499999),category(n));
 }
});
test('pending selection timeout, replacement, permission refusal and cancellation',async()=>{
 const adapter=new BenchBluetooth(()=>{},20);
 const wait=()=>adapter.read(()=>new Promise(()=>{}),'s','c',expected);
 await assert.rejects(wait(),/timeout/);
 const first=wait(),second=wait();
 adapter.disconnect();
 await Promise.all([assert.rejects(first),assert.rejects(second)]);
 await assert.rejects(adapter.read(async()=>{throw Error('denied')},'s','c',expected),/denied/);
 assert.equal(adapter.result,null);
});
test('valid CRC cannot rescue invalid metadata or category',()=>{
 for(const [offset,value] of [[0,2],[4,2],[6,2],[12,65535],[20,2]]){
 const bytes=packet(),view=new DataView(bytes.buffer);
 view.setUint16(offset,value,true);
 view.setUint16(23,crc16(bytes.subarray(0,23)),true);
 assert.throws(()=>decodeBenchPacket(bytes,expected));
 }
 for(const n of [0,24,26])assert.throws(()=>decodeBenchPacket(new Uint8Array(n),expected));
});
import {assessTrace,mapping} from '../../server/validationTrace';
import {readFileSync} from 'node:fs';
test('trace matrix is synchronized and all incompatible, missing, rejected or conflicting results fail closed',()=>{
 assert.deepEqual(mapping,JSON.parse(readFileSync('engineering/evidence/traceability.json','utf8')));
 const rev={commit:'a'.repeat(40),firmware:'v1',calibration:'v2'};
 const row={...rev,id:'id',testId:'T3-01',environment:'NATIVE',integrity:true,sha256:'a',tester:'t',result:'PASS',date:'2026-01-01'};
 const review={reviewer:'r',decision:'ACCEPT',sha256:'a',evidenceId:'id'};
 const trace=(rows:any[],reviews:any[])=>assessTrace(rows,reviews,[],[],rev);
 const entry=(rows:any[],reviews:any[])=>trace(rows,reviews).tests.find(x=>x.testId==='T3-01')!;
 for(const fields of [{commit:'b'},{firmware:'v2'},{calibration:'v3'},{environment:'SIMULATED'},{integrity:false}])
  assert(entry([{...row,...fields}],[review]).missing.includes('NATIVE'));
 for(const reviews of [[],[{...review,reviewer:'t'}],[{...review,sha256:'b'}],[review,{...review,decision:'REJECT'}]])
  assert(entry([row],reviews).missing.includes('NATIVE'));
 const fail={...row,id:'failure',result:'FAIL',date:'2026-01-02'};
 assert(entry([row,fail],[review]).unresolvedFailure);
 assert(!entry([{...row,date:'2026-01-03'},fail],[review]).unresolvedFailure);
 assert.equal(trace([row],[review]).physical,'BLOCKED');
 assert.equal(trace([row],[review]).software,'BLOCKED');
});
test('disconnect during connection and service discovery cancels pending read',async()=>{
 for(const stage of ['connect','service']){
  const adapter=new BenchBluetooth();
  let drop=()=>{};
  const device={addEventListener(_:string,fn:()=>void){drop=fn},gatt:{disconnect(){},async connect(){
   if(stage==='connect')drop();
   return {async getPrimaryService(){drop();throw Error('disconnected')}};
  }}};
  await assert.rejects(adapter.read(async()=>device,'s','c',expected));
  assert.equal(adapter.result,null);
 }
});
