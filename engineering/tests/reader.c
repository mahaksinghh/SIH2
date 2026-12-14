#include "reader.h"
#include <assert.h>
#include <string.h>
#include <stdio.h>
#include <math.h>
typedef struct {uint32_t time;int mode,on,sent;} mock;
static int strip(void *v,int i){(void)i;return ((mock*)v)->mode==1?0:1;}
static int load(void *v,profile *p){
 p->version=1;p->optical=(limits){1023,10,100,3000,1000,2000};
 for(int i=0;i<3;i++){p->slope[i]=1;p->high[i]=600;}
 if(((mock*)v)->mode==2)p->slope[0]=NAN;
 return ((mock*)v)->mode!=3;
}
static int light(void *v,int on){((mock*)v)->on=on;return 1;}
static uint32_t elapsed(void *v){return ((mock*)v)->time;}
static int capture(void *v,int i,sample *s,double *raw){
 mock *m=v;assert(m->on);
 *s=(sample){100,100,100,200,3300,1,1,0};
 if(m->mode==4)s->r=1023;
 *raw=i==0?99.5:i==1?199:601;
 return m->mode!=5;
}
static int send_frame(void *v,const uint8_t *p,size_t n){
 mock *m=v;assert(!m->on&&packet_valid(p,n));
 assert(p[14]==100&&p[20]==PRE&&p[21]==DESIRABLE&&p[22]==(uint8_t)ABOVE&&!p[18]);
 m->sent++;return m->mode!=6;
}
int main(void){
 uint8_t previous[25]={0};
 for(int mode=0;mode<8;mode++){
  for(int run=0;run<2;run++){
   mock m={999,mode,0,0};reader r={0};
   reader_io io={&m,strip,load,elapsed,light,capture,send_frame,NULL};
   assert(!reader_step(&r));
   assert(reader_begin(&r,io,1,1700000000,1,1,600));
   assert(!reader_begin(&r,io,1,1,1,1,1));
   for(int count=0;count<15&&r.state<COMPLETE;count++){
    assert(reader_step(&r));
    if(count==2){assert(r.state==WAIT_REACTION);m.time=mode==7?2001:run?2000:1000;}
   }
   assert(!m.on&&!reader_step(&r));
   if(mode){assert(r.state==FAILED&&r.error!=OK);assert(!memcmp(r.frame,(uint8_t[25]){0},25));}
   else {assert(m.sent==1&&r.state==COMPLETE);if(run)assert(!memcmp(previous,r.frame,25));memcpy(previous,r.frame,25);}
   reader cancelled={0};assert(reader_begin(&cancelled,io,1,1,1,1,1));
   assert(reader_cancel(&cancelled)&&!reader_step(&cancelled)&&!reader_cancel(&cancelled));
  }
 }
 puts("PASS synthetic reader sequence, cancellation, timing, replay and fault suppression");
}
