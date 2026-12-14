import {BenchTransfer,decodeBenchPacket} from './benchPacket';
type Expected=Parameters<typeof decodeBenchPacket>[1];
export interface BenchDevice {
 gatt?:{connect():Promise<{getPrimaryService(uuid:string):Promise<{getCharacteristic(uuid:string):Promise<{readValue():Promise<DataView>}>}>}>;disconnect():void};
 addEventListener(type:string,fn:()=>void):void;
 removeEventListener?(type:string,fn:()=>void):void;
}
export class BenchBluetooth {
 private transfer=new BenchTransfer();
 private cleanup?:()=>void;
 private last=new Map<number,number>();
 constructor(private changed:()=>void=()=>{},private timeoutMs=30000){}
 get result(){return this.transfer.result}
 disconnect(){
  const release=this.cleanup;
  this.cleanup=undefined;
  this.transfer.disconnect();
  release?.();
  this.changed();
 }
 async read(select:()=>Promise<BenchDevice>,service:string,characteristic:string,expected:Expected){
  this.disconnect();
  let device:BenchDevice|undefined;
  let cancel!:(reason:Error)=>void;
  const interrupted=new Promise<never>((_,reject)=>{cancel=reject});
  const dropped=()=>{if(this.cleanup===release)this.disconnect()};
  const release=()=>{
   cancel(Error('Connection interrupted'));
   device?.removeEventListener?.('gattserverdisconnected',dropped);
   device?.gatt?.disconnect();
  };
  this.cleanup=release;
  const timer=setTimeout(()=>cancel(Error('Bluetooth timeout')),this.timeoutMs);
  const check=()=>{if(this.cleanup!==release)throw Error('Connection interrupted')};
  const receive=async()=>{
   device=await select();check();
   device.addEventListener('gattserverdisconnected',dropped);
   if(!device.gatt)throw Error('GATT unavailable');
   const server=await device.gatt.connect();check();
   const s=await server.getPrimaryService(service);check();
   const c=await s.getCharacteristic(characteristic);check();
   const result=await this.transfer.receive(async()=>{
    const view=await c.readValue();check();
    const bytes=new Uint8Array(view.buffer,view.byteOffset,view.byteLength).slice();
    const frame=decodeBenchPacket(bytes,expected);
    if(frame.timestamp<=(this.last.get(frame.device)??0))throw Error('Duplicate or stale packet');
    return bytes;
   },expected);
   check();
   this.last.set(result.device,result.timestamp);
   this.changed();
   return result;
  };
  try{return await Promise.race([interrupted,receive()]);}
  catch(e){if(this.cleanup===release)this.disconnect();throw e;}
  finally{clearTimeout(timer);}
 }
}
