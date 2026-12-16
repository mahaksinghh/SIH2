import {security} from './security.mjs'
import {wording,lifecycle,measurements,mockReader,calibration} from './flows.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,symlinkSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium,firefox} from '@playwright/test'
const root=process.cwd(),temp=mkdtempSync(tmpdir()+'/streesure-')
const dir=process.env.STREESURE_TEST_ARTIFACTS || root+'/verification-artifacts'
mkdirSync(dir,{recursive:true})
process.chdir(temp)
symlinkSync(root+'/dist','dist')
symlinkSync(root+'/engineering','engineering')
Object.assign(process.env,{RATE_LIMIT_MAX:'1000',NODE_ENV:'production',PORT:'31883',HOST:'127.0.0.1',SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:'',STREESURE_VALIDATION_DIR:temp+'/vault',STREESURE_VALIDATION_ENABLED:'true'})
const {database}=await import('../../server/database.ts')
const {createSession,hashPassword}=await import('../../server/auth.ts')
const base='http://127.0.0.1:31883', cookies={}
let child,browser
async function stop(){
 if(child&&child.exitCode===null&&!child.signalCode){const done=once(child,'exit');child.kill();await done}
}
async function start(){
 child=spawn(process.execPath,['dist/server.cjs'],{stdio:['ignore','pipe','inherit']})
 await Promise.race([new Promise(resolve=>child.stdout.on('data',b=>{if(b.toString().includes('server running'))resolve()})),once(child,'exit').then(()=>{throw Error('startup failed')})])
}
async function api(path,status,user='a',body,extra={}){
 const r=await fetch(base+'/api/validation/'+path,{method:body?'POST':'GET',headers:{connection:'close',cookie:'streesure_session='+(cookies[user]||''),'content-type':'application/json',...extra},body:JSON.stringify(body)})
 assert.equal(r.status,status,path+' returned '+r.status)
 console.log('PASS',path.split('?')[0],status)
 return r.json()
}
try{
 for(const id of ['a','b','u','admin_demo_01']){
 await database.upsertUser({id,role:id==='u'?'USER':'ADMIN',email:id+'@example.invalid',phone:id,fullName:id,createdAt:new Date().toISOString(),preferredLanguage:'en'})
 cookies[id]=(await createSession(id)).token
 }
 await database.setUserPasswordHash('a',hashPassword('synthetic test password'))
 await start()
 await api('status',401,'none')
 const profile=await fetch(base+'/api/users',{method:'POST',headers:{cookie:'streesure_session='+cookies.u,'content-type':'application/json'},body:JSON.stringify({id:'u',fullName:'User',role:'ADMIN'})})
 assert.equal(profile.status,403)
 await api('status',403,'u')
 await api('status',403,'admin_demo_01')
 await api('evidence',403,'a',{}, {'sec-fetch-site':'cross-site'})
 await api('evidence',415,'a',{}, {'content-type':'text/plain'})
 await measurements(api,stop,start)
 const revision={commit:'a'.repeat(40),firmware:'fw1',calibration:'v1'}
 const sample={filename:'synthetic.txt',expected:'expected',observed:'observed',description:'fixture',...revision,noPatientData:true,testId:'T3-01',result:'PASS',environment:'NATIVE',content:'synthetic fixture'}
 await api('evidence',400,'a',{...sample,noPatientData:false})
 await api('evidence',400,'a',{...sample,content:'x'.repeat(100001)})
 await api('simulate',400,'a',{analyte:'glucose',value:99})
 assert.equal((await api('simulate',200,'a',{analyte:'glucose',value:99,hours:8})).category,'Normal')
 const problemId=(await api('problems',201,'a',{...sample,description:'fixture',owner:'owner',severity:'High',requirement:'SR-07',hazard:'H01',target:'2027-01-01',expected:'safe',observed:'fixture'})).id
 const move=(state,status=201)=>api('transitions',status,'a',{problemId,state,implementationEvidence:'commit fixture',note:'fixture',noPatientData:true})
 const older=await reviewed({content:'prior regression'})
 await move('Closed',400)
 for(const state of ['Investigating','Planned','Implemented','Regression'])await move(state)
 async function reviewed(fields){
 const {id}=await api('evidence',201,'a',{...sample,...fields})
 const review={evidenceId:id,decision:'ACCEPT'}
 await api('reviews',400,'a',review)
 await api('reviews',201,'b',review)
 return {problemId,evidenceId:id,rootCause:'fixture cause',preventiveAction:'test',closureReason:'verified fixture',fix:'fixture fix',noPatientData:true}
 }
 await move('Awaiting review')
 await api('closures',400,'b',older)
 for(const fields of [{environment:'SIMULATED'},{firmware:'other'},{calibration:'other'},{commit:'b'.repeat(40)}]) await api('closures',400,'b',await reviewed(fields))
 const outdated=await reviewed({content:'before failure'})
 await api('evidence',201,'a',{...sample,result:'FAIL',content:'subsequent failure'})
 await api('closures',400,'b',outdated)
 const declined=await reviewed({content:'declined'})
 await api('reviews',201,'b',{evidenceId:declined.evidenceId,decision:'REJECT'})
 await api('closures',400,'b',declined)
 const closure=await reviewed({})
 await api('closures',400,'a',closure)
 await api('closures',201,'b',closure)
 await stop();await start()
 const trace=()=>api('traceability?'+new URLSearchParams(revision),200)
 const t=await trace()
 assert.equal(t.requirements.length,13)
 assert.equal(t.release,'BLOCKED')
 assert.deepEqual(t.openProblems,[])
 assert.deepEqual(t.tests.find(x=>x.testId==='T3-01').missing,['ESP32'])
 await move('Reopened')
 assert.deepEqual((await trace()).openProblems,[problemId])
 await security(api,base,cookies,sample,database,stop,start)
 const path='vault/evidence/'+closure.evidenceId+'.json'
 const row=JSON.parse(readFileSync(path))
 writeFileSync(path,JSON.stringify({...row,record:{...row.record,result:'FAIL'}}))
 await api('evidence/'+row.record.id,409)
 assert.deepEqual((await trace()).openProblems,[problemId])
 console.log('PASS restart, trace and metadata tampering')
 browser=await chromium.launch()
 const context=await browser.newContext({viewport:{width:390,height:844}})
 const login=await context.request.post(base+'/api/auth/login',{data:{identifier:'a@example.invalid',password:'synthetic test password'}})
 assert.equal(login.status(),200)
 assert(!JSON.stringify(await login.json()).includes('passwordHash'))
 cookies.a=(await context.cookies()).find(x=>x.name==='streesure_session').value
 assert.equal((await context.request.get(base+'/api/auth/session')).status(),200)
 console.log('PASS production browser context authentication and cookie session')
 await context.tracing.start({screenshots:true,snapshots:true})
 const page=await context.newPage()
 page.setDefaultTimeout(12000)
 const crashes=[]
 page.on('pageerror',e=>crashes.push(e.message))
 page.on('crash',()=>crashes.push('browser crash'))
 page.on('requestfailed',r=>{if(r.url().startsWith(base+'/api/'))console.log('Network diagnostic',r.method(),new URL(r.url()).pathname,r.failure()?.errorText)})
 page.on('console',msg=>{if(msg.type()==='error')console.log('Browser diagnostic',msg.text().slice(0,160))})
 await page.goto(base+'/validation')
 await page.getByRole('heading',{name:'Engineering Validation Centre'}).waitFor()
 assert.equal(await page.locator('#btn-demo-guest').count(),0)
 await page.getByLabel(/Synthetic concentration/).fill('99')
 await page.getByText('Run simulation').click()
 assert.equal(await page.getByText(/SIMULATED: 99/).count(),0)
 await page.getByLabel(/Hours since/).fill('8')
 await page.getByText('Run simulation').click()
 await page.getByText(/SIMULATED: 99 mg\/dL — Normal/).waitFor()
 await page.getByLabel('Commit SHA').fill(revision.commit)
 await page.getByLabel('Firmware',{exact:true}).fill('fw1')
 await page.getByLabel('Calibration',{exact:true}).fill('v1')
 await page.getByText('Assess selected revision').click()
 await page.getByText(/SR-13: Evidence incomplete/).waitFor()
 await page.getByLabel(/No patient or personal data in problem records/).check()
 await page.getByLabel('Action or evidence reference').fill('synthetic investigation')
 await page.getByText('Move to Investigating').click()
 await page.getByText('Move to Planned').waitFor()
 const levels=['A','B'].map(lot=>({lot,level:'control',n:2,bias_pct:1,cv_pct:2}))
 const curve={slope:1,intercept:0,fit_lot:'A',levels,glucose_by_lot:levels.map(({lot})=>({lot,fraction:1,gap:0}))}
 const report={status:'ANALYSIS ONLY synthetic',raw_sha256:'a'.repeat(64),split_sha256:'b'.repeat(64),results:{glucose:curve,cholesterol:curve,triglycerides:curve}}
 await page.getByLabel('Calibration analysis JSON').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(report))})
 await page.locator('.recharts-surface').first().waitFor()
 console.log('PASS CAPA transition and synthetic calibration chart')
 await wording(page,dir)
 await mockReader(page)
 await page.screenshot({path:dir+'/history.png'})
 if(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth))console.log(await page.evaluate(()=>Array.from(document.querySelectorAll("*")).filter(el=>el.getBoundingClientRect().right>innerWidth+1).slice(0,10).map(el=>el.tagName+" "+el.className)))
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
 await calibration(page,api,dir)
 await lifecycle(page,api,cookies,base,dir)
 assert.deepEqual(crashes,[])
 await context.tracing.stop({path:dir+'/chromium.zip'})
 await browser.close()
 browser=await firefox.launch()
 const ff=await browser.newPage()
 ff.setDefaultTimeout(15000)
 ff.on('pageerror',e=>{console.error(e.message);crashes.push(e.message)})
 await ff.goto(base+'/validation')
 await ff.getByRole('heading',{name:'Engineering Validation Centre'}).waitFor()
 assert.equal(await ff.locator('#btn-demo-guest').count(),0)
 await ff.getByLabel(/Synthetic concentration/).fill('126')
 await ff.getByLabel(/Hours since/).fill('8')
 await ff.getByText('Run simulation').click()
 await ff.getByText(/SIMULATED: 126 mg/).waitFor()
 await ff.screenshot({path:dir+'/firefox.png'})
 await ff.getByText(/Administrator access and enabled evidence/).waitFor()
 await ff.goto(base+'/')
 await ff.locator('#btn-demo-guest').click()
 await ff.getByRole('link',{name:'Engineering Validation Centre',exact:true}).waitFor()
 await ff.locator('#hero-primary-cta + #hero-validation-cta').click()
 await ff.waitForURL(base+'/validation')
 await ff.getByRole('heading',{name:'Engineering Validation Centre'}).waitFor()
 await ff.goto(base+'/')
 await ff.locator('#hero-primary-cta').waitFor()
 await ff.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(kind,...args){
   if(kind==='webgl2')return null
   return original.call(this,kind,...args)
  }
 })
 await ff.reload()
 await ff.getByText(/3D viewer requires WebGL/).first().waitFor()
 console.log('PASS landing page fallback without WebGL 2')
 await ff.locator('#hero-primary-cta').click()
 await ff.locator('#btn-screening-next').waitFor()
 await ff.locator('#demo-switch-admin').click()
 await ff.getByText('StreeSure Central Admin Portal').waitFor()
 assert.equal((await ff.request.get(base+'/api/validation/status')).status(),401)
 assert.deepEqual(crashes,[])
 console.log('PASS Firefox browser simulation, landing, screening navigation and demo dashboard isolation')
 console.log('PASS mobile Chromium fasting, classification and revision trace')
 await stop()
 process.env.NODE_ENV='development'
 process.env.STREESURE_DEMO_MODE='true'
 process.env.STREESURE_BASE_URL=base
 await start()
 for(const file of ['smoke-test','e2e-validation']){
  const proc=spawn(process.execPath,[root+'/scripts/'+file+'.mjs'],{stdio:'inherit'})
  assert.equal((await once(proc,'exit'))[0],0,file)
 }
}finally{
 await browser?.close();await stop();process.chdir(root);rmSync(temp,{recursive:true,force:true})
}
