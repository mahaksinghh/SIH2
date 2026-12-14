import {createHash} from 'node:crypto'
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
 await page.getByLabel('Mock GATT source').check()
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
 await page.route('**/api/validation/measurements',route=>route.abort(),{times:1})
 await page.getByText('Save synthetic control').click()
 await page.getByText(/Failed to fetch/).waitFor()
 await page.route('**/api/validation/measurements',async route=>{
  await new Promise(resolve=>setTimeout(resolve,15500))
  await route.abort().catch(()=>{})
 },{times:1})
 await page.getByText('Save synthetic control').click()
 await page.getByText(/TimeoutError|signal timed out/i).waitFor({timeout:22000})
 await page.getByText('Save synthetic control').click()
 await page.getByText('Inspect measurements (22)').waitFor()
 console.log('PASS network interruption, API timeout and successful recovery')
 assert.equal(await page.getByText(/glucose: 99 mg/).count(),0)
 console.log('PASS T4-02/03/06 mock GATT disconnect, recovery, history and nine faults')
}
export function controls(){
 let readings='analyte,lot,level_id,set,reading_id,known_mgdl,raw\n',split='analyte,level_id,set\n'
 for(const a of ['glucose','cholesterol','triglycerides'])for(const y of [50,100,150]){
  const set=y===150?'validate':'fit'
  split+=a+','+y+','+set+'\n'
  for(const lot of ['A','B'])for(const n of [0,1])readings+=[a,lot,y,set,lot+y+n,y,y/2+(lot==='B'?1:0)].join(',')+'\n'
 }
 return {readings,split}
}
export async function calibration(page,api,dir){
 const file=(label,contents)=>page.getByLabel(label,{exact:true}).setInputFiles({name:'fixture.csv',mimeType:'text/csv',buffer:Buffer.from(contents)})
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 const wait=text=>page.getByText(text,{exact:true}).waitFor()
 const {split,readings}=controls()
 await page.getByLabel('Study version').fill('17')
 await page.getByLabel('Fit lot').fill('A')
 await file('Readings CSV','bad')
 await file('Split CSV',split)
 await click('Generate calibration')
 await page.getByText(/Check CSV schema/).waitFor()
 await file('Readings CSV',readings)
 await click('Generate calibration');await wait('Calibration generated')
 const mobile=page.viewportSize()
 await page.setViewportSize({width:1100,height:2100})
 for(const a of ['cholesterol','triglycerides','glucose']){
  await page.getByLabel('Plot analyte').selectOption(a)
  const plots=page.getByTestId('analysis-plots')
  await plots.locator('svg.recharts-surface').nth(4).waitFor()
  await plots.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await plots.screenshot({path:dir+'/'+(a==='glucose'?'plots':a)+'-analysis.png'})
 }
 await page.setViewportSize(mobile)
 const dl=page.waitForEvent('download')
 await click('Download analysis report')
 const saved=await (await dl).path()
 await page.getByLabel('Saved profile JSON').setInputFiles(saved)
 await click('Verify saved profile');await wait('Version verified')
 const report=JSON.parse((await import('node:fs')).readFileSync(saved))
 assert.equal(report.analysis.results.glucose.artifact_hex.length,76)
 report.analysis.results.glucose.slope=0
 await api('analysis',409,'a',{action:'verify',version:17,report})
 const baseline='day,card_id,r,g,b\n'+'2026-01-01,A,1,2,3\n'.repeat(30)
 await file('Readings CSV',baseline)
 await page.getByLabel('Approval rationale').fill('Synthetic envelope fixture')
 await click('Approve and lock day one');await wait('Day one locked')
 await click('Approve and lock day one');await page.getByText(/Version already locked/).waitFor()
 const all=baseline+'2026-01-02,A,1,2,3\n'.repeat(30)+'2026-01-03,A,2,2,3\n'.repeat(30)
 await api('analysis',422,'a',{action:'repeat',version:17,readings:all.replace('A,1','A,0')})
 await file('Readings CSV',all)
 await click('Analyze three days');await wait('Three-day analysis complete')
 await page.getByText(/"within_day1_envelope": false/).waitFor()
 console.log('PASS CSV rejection, graphs, profile verification, frozen envelope and three days')
}
export async function lifecycle(page,api,cookies,base,dir){
 const label=name=>['Severity','Result','Problem','Regression evidence'].includes(name)?page.getByRole('combobox',{name,exact:true}):page.getByLabel(name,{exact:true})
 const button=name=>page.getByRole('button',{name,exact:true})
 const upload=(name,body)=>page.locator('input[accept=".csv,.txt,.json,.log"]').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(body)})
 const post=async(path,name)=>{
  console.log("UI submitting",path)
  const pending=page.waitForResponse(r=>r.url().endsWith('/validation/'+path)&&r.request().method()==='POST')
  await button(name).click()
  const response=await pending
  assert.equal(response.status(),201,path)
  const status=await api('status',200)
  if(path==='problems')return status.problems.find(x=>x.description==='Browser fixture')
  if(path==='evidence')return status.records.find(x=>x.sha256===createHash('sha256').update('Browser regression fixture').digest('hex'))
 }
 await page.getByLabel(/Problem description/).fill('Browser fixture')
 for(const [k,v] of Object.entries({'Responsible owner':'qa','Requirement ID':'SR-07','Expected behavior':'expected','Observed behavior':'observed','Target date':'2027-01-01'}))await label(k).fill(v)
 await label('Severity').selectOption('High')
 const {id}=await post('problems','Create problem')
 const article=page.locator('article').filter({hasText:'Browser fixture'})
 async function move(state){
  console.log("UI transition",state)
  const form=article.locator('form')
  await form.locator('textarea').fill('reason for '+state)
  if(state==='Implemented')await form.locator('input').fill('synthetic implementation record')
  await form.getByText('Move to '+state,{exact:true}).click()
  await article.locator('strong').filter({hasText:new RegExp(state+'$')}).waitFor()
 }
 for(const s of ['Investigating','Planned','Implemented','Regression'])await move(s)
 await label('Result').selectOption('PASS')
 await label('No patient or personal data').check()
 for(const key of ['Test expectation','Test observation','Run description'])await label(key).fill('synthetic '+key)
 await upload('synthetic.txt','Browser regression fixture')
 const row=await post('evidence','Save immutable evidence')
 await move('Awaiting review')
 await page.context().addCookies([{url:base,name:'streesure_session',value:cookies.b}])
 await page.reload()
 if(await page.locator('#btn-demo-guest').isVisible())await page.locator('#btn-demo-guest').click()
 await button('Inspect T3-01 '+row.id.slice(0,8)).click()
 await page.getByText('Browser regression fixture',{exact:true}).waitFor()
 await post('reviews','ACCEPT')
 await label('No patient or personal data in problem records').check()
 await label('Problem').selectOption(id)
 await label('Regression evidence').selectOption(row.id)
 for(const k of ['Root cause','Corrective action','Preventive action','Closure reason'])await label(k).fill('Synthetic '+k)
 await post('closures','Submit independent closure')
 await article.getByText(/T3-01 · Closed/).waitFor()
 await article.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 await article.screenshot({path:dir+'/closed.png'})
 await move('Reopened')
 const state=(await api('status',200)).problems.find(p=>p.id===id)
 assert.equal(state.history.length,7)
 assert.equal(state.history[5].reviewer,'b')
 assert.equal(state.history[6].reopeningReason,'reason for Reopened')
 for(const [k,v] of [['Commit SHA','a'.repeat(40)],['Firmware','fw1'],['Calibration','v1']])await label(k).fill(v)
 await button('Assess selected revision').click()
 const downloading=page.waitForEvent('download')
 await button('Download traceability').click()
 const trace=JSON.parse((await import('node:fs')).readFileSync(await (await downloading).path()))
 assert(trace.openProblems.includes(id));assert.equal(trace.physical,'BLOCKED')
 assert(trace.requirements.find(r=>r.id==='SR-07').controls.some(c=>c.id==='H01'))
 console.log('PASS browser problem to independent closure, reopening and trace download')
}
export async function wording(page,dir){
 const form=page.locator('form').filter({hasText:'Synthetic boundary simulator'})
 const cases=[['glucose',8,[99,100,126]],['glucose',7,[199,200]],['cholesterol',0,[199,200,240]],['triglycerides',9,[149,150,200,500]],['triglycerides',8,[300]]]
 for(const [a,h,values] of cases)for(const n of values){
  await form.locator('select').selectOption(a)
  await form.getByLabel(/Synthetic concentration/).fill(String(n))
  await form.getByLabel(/Hours since/).fill(String(h))
  await form.getByText('Run simulation').click()
  const status=form.getByRole('status')
  const text=await status.innerText()
  assert.match(text,/SIMULATED: .*mg\/dL/)
  assert.match(text,/Screening aid only.*laboratory test and a doctor/)
  assert.doesNotMatch(text,/diagnosis|PCOS|%/i)
  if(!/Normal|Desirable/.test(text))assert.match(text,/consult a doctor/)
  await status.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await status.screenshot({path:dir+'/'+a+'-'+h+'-'+n+'.png'})
 }
 console.log('PASS T4-05 thirteen simulated result screenshots and consultation language')
}
