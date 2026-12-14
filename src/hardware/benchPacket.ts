import { classify, type Analyte } from './metabolicProtocol';
const analytes: Analyte[] = ['glucose','cholesterol','triglycerides'];
export function crc16(bytes: Uint8Array) {
 let crc=0xffff;
 for(const b of bytes){crc^=b<<8;for(let i=0;i<8;i++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&0xffff;}
 return crc;
}
function code(a:Analyte,v:number,h:number){
 if(a==='glucose')return h<8?(v<200?3:4):v<100?0:v<126?1:2;
 if(a==='cholesterol')return v<200?5:v<240?6:7;
 return h<9?11:v<150?0:v<200?8:v<500?9:10;
}
export function decodeBenchPacket(bytes:Uint8Array,expected:{device:number;firmware:number;calibration:number;fastingMinutes:number}){
 if(bytes.length!==25)throw Error('Incomplete or oversized packet');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(crc16(bytes.subarray(0,23))!==d.getUint16(23,true))throw Error('Checksum mismatch');
 const device=d.getUint32(0,true),firmware=d.getUint16(4,true),calibration=d.getUint16(6,true),timestamp=d.getUint32(8,true),fastingMinutes=d.getUint16(12,true);
 if(!device||!firmware||!calibration||!timestamp||fastingMinutes===65535)throw Error('Missing metadata');
 if(device!==expected.device||firmware!==expected.firmware||calibration!==expected.calibration||fastingMinutes!==expected.fastingMinutes)throw Error('Session metadata mismatch');
 const results=analytes.map((a,i)=>{
  const v=d.getUint16(14+i*2,true),c=d.getInt8(20+i);
  if(c===-2||c===-1)return {analyte:a,...classify(a,0,fastingMinutes/60,c===-2?'below':'above')};
  if(c!==code(a,v,fastingMinutes/60))throw Error('Category mismatch');
  return {analyte:a,...classify(a,v,fastingMinutes/60)};
 });
 return {device,firmware,calibration,timestamp,fastingMinutes,results,
  packet:Array.from(bytes),crc16:d.getUint16(23,true),protocol:'bench25-le-ccitt-false'};
}
export class BenchTransfer {
 private generation=0;
 private current:ReturnType<typeof decodeBenchPacket>|null=null;
 get result(){return this.current;}
 disconnect(){this.generation++;this.current=null;}
 async receive(read:()=>Promise<Uint8Array>,expected:Parameters<typeof decodeBenchPacket>[1]){
  this.disconnect();const token=this.generation;
  try{const bytes=await read();if(token!==this.generation)throw Error('Interrupted transfer');const next=decodeBenchPacket(bytes,expected);this.current=next;return next;}
  catch(e){if(token===this.generation)this.current=null;throw e;}
 }
}
