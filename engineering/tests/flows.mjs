import assert from 'node:assert/strict'
import {crc16} from '../../src/hardware/benchPacket.ts'
export function frame(timestamp,device=42){
 const p=new Uint8Array(25),d=new DataView(p.buffer)
 d.setUint32(0,device,true);d.setUint16(4,1,true);d.setUint16(6,2,true);d.setUint32(8,timestamp,true);d.setUint16(12,600,true)
 ;[99,199,149].forEach((x,i)=>d.setUint16(14+i*2,x,true))
 p[21]=5;d.setUint16(23,crc16(p.slice(0,23)),true)
 return {source:'SIMULATED',commit:'a'.repeat(40),expected:{device,firmware:1,calibration:2,fastingMinutes:600},packet:Array.from(p)}
}
export async function measurements(api,stop,start){
 for(let i=1;i<=20;i++)await api('measurements',201,'a',frame(1700000000+i))
 for(const t of [1700000020,1700000001])await api('measurements',409,'a',frame(t))
 const bad=frame(1700000021);bad.packet[12]^=1
 await api('measurements',400,'a',bad)
 await stop();await start()
 const rows=await api('measurements',200)
 assert.equal(rows.length,20)
 for(const [i,r] of rows.entries()){
  const f=frame(1700000020-i)
  assert.deepEqual(r.packet,f.packet)
  for(const k of Object.keys(f.expected))assert.equal(r[k],f.expected[k])
  assert.equal(r.source,f.source);assert.equal(r.commit,f.commit)
  assert.equal(r.crc16,crc16(r.packet.slice(0,23)));assert.equal(r.sha256.length,64)
  assert.deepEqual(r.results.map(x=>[x.analyte,x.value,x.category]),[['glucose',99,'Normal'],['cholesterol',199,'Desirable'],['triglycerides',149,'Normal']])
 }
 console.log('PASS T4-04 persisted 20 synthetic binary frames after restart')
}
export async function mockReader(page){
 await page.getByLabel('Measurement commit').fill('a'.repeat(40))
 for(let i=1;i<=9;i++){
  await page.getByLabel('Synthetic reader fault').selectOption(String(i))
  assert.doesNotMatch(await page.getByTestId('fault').innerText(),/mg\/dL|\d/)
  assert.equal(await page.getByText('Read engineering packet').count(),0)
 }
 await page.getByLabel('Synthetic reader fault').selectOption('')
 await page.evaluate(packet=>{
  let drop,first=true
  const device={addEventListener(_,f){drop=f},gatt:{disconnect(){},async connect(){return {
   async getPrimaryService(){return {async getCharacteristic(){return {async readValue(){
    if(first){first=false;drop()}
    return new DataView(Uint8Array.from(packet).buffer)
   }}}}}
  }}}}
  Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>device},configurable:true})
 },frame(1700000030).packet)
 for(const [name,value] of Object.entries({'Device ID':42,'Firmware version':1,'Calibration version':2,'Fasting minutes':600}))
  await page.getByLabel(name,{exact:true}).fill(String(value))
 const read=()=>page.getByText('Read engineering packet').click()
 await read();await page.getByText(/Connection interrupted/).waitFor()
 await read();await page.getByText(/glucose: 99 mg/).waitFor()
 await page.getByText('Inspect measurements (21)').click()
 await page.getByText(/device 42 · 1700000030/).click()
 await page.getByText(/"crc16"/).first().waitFor()
 await page.getByText('Disconnect / clear').click()
 assert.equal(await page.getByText(/glucose: 99 mg/).count(),0)
 console.log('PASS T4-02/03/06 mock GATT disconnect, recovery, history and nine faults')
}
