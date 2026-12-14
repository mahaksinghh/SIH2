import assert from 'node:assert/strict';
import fs from 'node:fs';
import {once} from 'node:events';
Object.assign(process.env,{VERCEL:'1',NODE_ENV:'production',SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:''});
const config=JSON.parse(fs.readFileSync('vercel.json'));
assert(fs.existsSync(config.outputDirectory+'/index.html'));
assert(!fs.existsSync(config.outputDirectory+'/server.cjs'));
assert(config.rewrites.some(r=>r.source==='/validation'&&r.destination==='/index.html'));
const {default:app}=await import('../../api/index.js');
const server=app.listen(0,'127.0.0.1');
await once(server,'listening');
try{
 const get=path=>fetch('http://127.0.0.1:'+server.address().port+'/api/'+path);
 assert.equal((await (await get('health')).json()).status,'ok');
 assert.equal((await get('validation/status')).status,503);
 assert.equal((await get('auth/session')).status,401);
 assert.equal((await get('users/demo/profile')).status,503);
 console.log('PASS serverless entry, public output, validation rewrite and private storage boundaries');
}finally{server.close()}
