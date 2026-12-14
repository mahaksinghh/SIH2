import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {cpSync,readFileSync,writeFileSync,readdirSync} from 'node:fs'
export async function security(api,base,cookies,sample,database,stop,start){
 cookies.old='expired-fixture'
 await database.createSession('u',createHash('sha256').update(cookies.old).digest('hex'),'2000-01-01T00:00:00.000Z')
 await api('status',401,'old')
 const {createSession,destroySession}=await import('../../server/auth.ts')
 cookies.revoked=(await createSession('u')).token;await destroySession(cookies.revoked)
 await api('status',401,'revoked')
 cookies.u=(await createSession('u')).token
 await api('evidence',403,'a',sample,{origin:'https://invalid.example'})
 await api('evidence',400,'a',{...sample,firmware:'../outside'})
 await api('evidence',400,'a',{...sample,testId:'<script>'})
 await api('evidence/..%2Foutside',400)
 await api('evidence',400,'a',{...sample,filename:'../unsafe.txt'})
 await api('evidence',400,'a',{...sample,filename:'bad.json'})
 await api('closures',403,'u',{})
 await api('reviews',400,'b',{evidenceId:'missing',decision:'ACCEPT'})
 const headers={cookie:'streesure_session='+cookies.a,'content-type':'application/json'}
 for(const [body,status] of [['{',400],[JSON.stringify({content:'a'.repeat(270000)}),413]]){
  assert.equal((await fetch(base+'/api/validation/evidence',{method:'POST',headers,body})).status,status)
 }
 const create=i=>api('evidence',201,'a',{...sample,testId:'T3-10',content:'synthetic '+i},{'Idempotency-Key':'row'+i})
 const rows=await Promise.all(Array.from({length:6},(_,i)=>create(i)))
 assert.equal(new Set(rows.map(r=>r.id)).size,6)
 await api('evidence',409,'a',sample,{'Idempotency-Key':'row1'})
 const id=rows[0].id
 await api('reviews',400,'b',{evidenceId:id,decision:'UNKNOWN'})
 await api('evidence/00000000-0000-0000-0000-000000000000',404)
 await api('evidence',201,'a',{...sample,testId:'T3-10',corrects:id})
 for(const method of ['DELETE','PUT','PATCH'])assert.equal((await fetch(base+'/api/validation/evidence/'+id,{method,headers,body:'{}'})).status,405)
 await stop()
 cpSync('vault','recovery',{recursive:true})
 const path='vault/evidence/'+id+'.json'
 const r=JSON.parse(readFileSync(path));r.record.content+=' altered'
 writeFileSync(path,JSON.stringify(r))
 await start();await api('evidence/'+id,409)
 const event='vault/events/'+readdirSync('vault/events')[0]
 const e=JSON.parse(readFileSync(event));e.record.note='altered'
 writeFileSync(event,JSON.stringify(e))
 await api('status',500)
 await stop();cpSync('recovery','vault',{recursive:true});await start()
 assert.equal((await api('evidence/'+id,200)).content,'synthetic 0')
 await api('status',200)
 console.log('PASS expired/revoked sessions, concurrent append, idempotency, audit tamper and offline restore')
}
