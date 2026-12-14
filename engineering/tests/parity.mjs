import {classify} from '../../src/hardware/metabolicProtocol.ts'
import fs from 'node:fs'
const rows=fs.readFileSync(0,'utf8').trimEnd().split('\n')
let i=0
for(const a of ['glucose','cholesterol','triglycerides'])for(const h of [0,7.999,8,8.999,9,12])for(let n=0;n<=65535;n++){
 const result=classify(a,n,h)
 if(rows[i++]!==result.category||result.value!==n)throw Error([a,h,n].join(','))
}
if(i!==rows.length)throw Error('record count')
console.log('PASS synthetic C and TypeScript category parity across',i,'integer inputs at six fasting times, no measuring-range claim')
