#include "reader.h"
#include <math.h>
#include <string.h>
static int enter(reader *r, phase next){
 r->state=next;
 if(r->io.log_state)r->io.log_state(r->io.ctx,next);
 return 1;
}
static void clear_result(reader *r){
 memset(r->value,0,sizeof r->value);
 memset(r->frame,0,sizeof r->frame);
}
static int fail(reader *r,fault why){
 clear_result(r);
 r->error=why;
 return enter(r,FAILED);
}
int reader_begin(reader *r,reader_io io,uint32_t device,uint32_t ts,uint16_t fw,uint16_t cal,uint16_t mins){
 if(!r||r->state!=IDLE||!io.strip||!io.load_verified||!io.elapsed||!io.light||
    !io.capture||!io.send_frame||!device||!ts||!fw||!cal||mins==UINT16_MAX)return 0;
 r->io=io;r->device=device;r->timestamp=ts;r->firmware=fw;r->calibration=cal;r->minutes=mins;
 return enter(r,DETECT);
}
int reader_cancel(reader *r){
 if(!r||r->state<IDLE+1||r->state>=COMPLETE)return 0;
 clear_result(r);
 return enter(r,CANCELLED);
}
static void put16(uint8_t *p,uint16_t n){p[0]=(uint8_t)n;p[1]=(uint8_t)(n>>8);}
static void put32(uint8_t *p,uint32_t n){put16(p,(uint16_t)n);put16(p+2,(uint16_t)(n>>16));}
int reader_step(reader *r){
 if(!r)return 0;
 reader_io io=r->io;void *ctx=io.ctx;profile *p=&r->config;
 switch(r->state){
 case DETECT:
  for(int i=0;i<3;i++){
   int status=io.strip(ctx,i);
   if(status!=1)return fail(r,status?WRONG_STRIP:NO_STRIP);
  }
  return enter(r,VERIFY_CONFIG);
 case VERIFY_CONFIG:{
  if(!io.load_verified(ctx,p)||p->version!=r->calibration)return fail(r,CONFIG);
  limits l=p->optical;
  if(!l.max||l.dark>=l.max||!l.led_min||!l.min_mv||l.start>=l.end)return fail(r,CONFIG);
  for(int i=0;i<3;i++){
   double tmp;
   if(linear(0,p->intercept[i],p->slope[i],p->low[i],p->high[i],&tmp)==2||p->high[i]>65535)return fail(r,CONFIG);
  }
  return enter(r,WAIT_REACTION);
 }
 case WAIT_REACTION:{
  uint32_t elapsed=io.elapsed(ctx);
  if(elapsed>p->optical.end)return fail(r,TIMING);
  return elapsed<p->optical.start?1:enter(r,ACQUIRE);
 }
 case ACQUIRE:
  if(!io.light(ctx,1)){io.light(ctx,0);return fail(r,LED_LOW);}
  for(int i=0;i<3;i++){
   if(!io.capture(ctx,i,&r->samples[i],&r->raw[i])){
    io.light(ctx,0);return fail(r,CONFIG);
   }
   r->samples[i].elapsed=io.elapsed(ctx);
  }
  if(!io.light(ctx,0))return fail(r,LED_LOW);
  return enter(r,QUALITY);
 case QUALITY:
  for(int i=0;i<3;i++){
   fault f=signal_check(r->samples[i],p->optical);
   if(f!=OK)return fail(r,f);
   if(!isfinite(r->raw[i])||r->raw[i]<0)return fail(r,CONFIG);
  }
  return enter(r,CALIBRATE);
 case CALIBRATE:
  for(int i=0;i<3;i++){
   r->range[i]=linear(r->raw[i],p->intercept[i],p->slope[i],p->low[i],p->high[i],r->value+i);
   if(r->range[i]==2)return fail(r,CONFIG);
  }
  return enter(r,CLASSIFY);
 case CLASSIFY:
  for(int i=0;i<3;i++){
   category c=classify((analyte)i,r->value[i],r->minutes/60.0,r->range[i]);
   if(c==INVALID)return fail(r,CONFIG);
   r->frame[20+i]=(uint8_t)c;
   put16(r->frame+14+2*i,r->range[i]?0:(uint16_t)floor(r->value[i]+0.5));
  }
  return enter(r,PACK);
 case PACK:
  put32(r->frame,r->device);put16(r->frame+4,r->firmware);put16(r->frame+6,r->calibration);
  put32(r->frame+8,r->timestamp);put16(r->frame+12,r->minutes);
  put16(r->frame+23,crc16(r->frame,23));
  return enter(r,TRANSMIT);
 case TRANSMIT:
  if(!packet_valid(r->frame,25)||!io.send_frame(ctx,r->frame,25))return fail(r,TRANSPORT_ERROR);
  return enter(r,COMPLETE);
 default:return 0;
 }
}
