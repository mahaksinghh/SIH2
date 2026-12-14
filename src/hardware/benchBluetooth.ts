import {BenchTransfer,decodeBenchPacket} from './benchPacket';
type Expected=Parameters<typeof decodeBenchPacket>[1];
export interface BenchDevice {gatt?:{connect():Promise<{getPrimaryService(uuid:string):Promise<{getCharacteristic(uuid:string):Promise<{readValue():Promise<DataView>}>}>}>;disconnect():void};addEventListener(type:string,fn:()=>void):void}
export class BenchBluetooth {
 private transfer=new BenchTransfer();
 private device:BenchDevice|null=null;
 private generation=0;
 constructor(private changed:()=>void=()=>{}){}
 get result(){return this.transfer.result}
 disconnect(){this.generation++;this.transfer.disconnect();const d=this.device;this.device=null;d?.gatt?.disconnect();this.changed();}
 async read(select:()=>Promise<BenchDevice>,service:string,characteristic:string,expected:Expected){
  this.disconnect();const token=this.generation;
  const check=()=>{if(token!==this.generation)throw Error('Connection interrupted');};
  try{const device=await select();check();this.device=device;device.addEventListener('gattserverdisconnected',()=>{if(this.device===device){this.generation++;this.transfer.disconnect();this.device=null;this.changed();}});
   if(!device.gatt)throw Error('GATT unavailable');const server=await device.gatt.connect();check();const s=await server.getPrimaryService(service);check();const c=await s.getCharacteristic(characteristic);check();
   const result=await this.transfer.receive(async()=>{const view=await c.readValue();check();return new Uint8Array(view.buffer,view.byteOffset,view.byteLength).slice();},expected);check();this.changed();return result;
  }catch(e){if(token===this.generation)this.disconnect();throw e;}
 }
}
