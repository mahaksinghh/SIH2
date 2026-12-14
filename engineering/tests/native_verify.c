#include "protocol.h"
#include <assert.h>
#include <math.h>
#include <string.h>
#include <stdio.h>
#define C(a,v,h,c) assert(classify(a,v,h,0)==c)
int main(void){
 C(GLU,99,8,NORMAL);C(GLU,100,8,PRE);C(GLU,125,8,PRE);C(GLU,126,8,DIAB);C(GLU,199,7,REPEAT);C(GLU,200,7,RANDOM_HIGH);
 C(TC,199,0,DESIRABLE);C(TC,200,0,TC_BORDER);C(TC,239,0,TC_BORDER);C(TC,240,0,TC_HIGH);
 C(TG,149,9,NORMAL);C(TG,150,9,TG_BORDER);C(TG,199,9,TG_BORDER);C(TG,200,9,TG_HIGH);C(TG,499,9,TG_HIGH);C(TG,500,9,TG_VERY);C(TG,300,8,TG_REPEAT);
 C(GLU,99.4,8,NORMAL);C(GLU,99.6,8,PRE);C(GLU,125.6,8,DIAB);C(GLU,199.6,7,RANDOM_HIGH);C(TC,199.6,0,TC_BORDER);C(TC,239.6,0,TC_HIGH);C(TG,149.6,9,TG_BORDER);C(TG,199.6,9,TG_HIGH);C(TG,499.6,9,TG_VERY);
 for(int a=0;a<3;a++){assert(classify(a,10,8,-1)==BELOW);assert(classify(a,10,8,1)==ABOVE);C(a,10,NAN,INVALID);C(a,-1,8,INVALID);}
 for(int i=-3;i<=11;i++){assert(!strstr(label(i),"PCOS"));assert(!strstr(label(i),"diagnosis"));assert(!strstr(label(i),"%"));}
 limits l={1023,10,100,3000,1000,2000};sample s={100,100,100,200,3300,1,1,1500};assert(signal_check(s,l)==OK);
 sample q=s;q.present=0;assert(signal_check(q,l)==NO_STRIP);q=s;q.matched=0;assert(signal_check(q,l)==WRONG_STRIP);q=s;q.elapsed=999;assert(signal_check(q,l)==TIMING);q.elapsed=2001;assert(signal_check(q,l)==TIMING);q=s;q.mv=2999;assert(signal_check(q,l)==LOW_VOLTAGE);q=s;q.led=99;assert(signal_check(q,l)==LED_LOW);q=s;q.r=1023;assert(signal_check(q,l)==SATURATION);q=s;q.r=q.g=q.b=0;assert(signal_check(q,l)==DARK);
 for(int i=0;i<100;i++){uint8_t p[25]={0};p[0]=(uint8_t)i;uint16_t c=crc16(p,23);p[23]=(uint8_t)c;p[24]=(uint8_t)(c>>8);if(i%10==0)p[i%23]^=1;assert(packet_valid(p,25)==(i%10!=0));}
 uint8_t cal[38]={1,0,0,2};uint16_t c=crc16(cal,36);cal[36]=(uint8_t)c;cal[37]=(uint8_t)(c>>8);assert(calibration_valid(cal,38,1));assert(!calibration_valid(cal,38,2));cal[4]^=1;assert(!calibration_valid(cal,38,1));
 double out=-1;assert(linear(5,10,2,1,100,&out)==0&&out==20);assert(linear(0,0,2,1,100,&out)==-1&&out==20);assert(linear(60,0,2,1,100,&out)==1&&out==20);assert(linear(NAN,0,2,1,100,&out)==2&&out==20);
 double intercept=0,slope=0;
 cal[4]^=1;
 assert(!calibration_decode(cal,38,1,GLU,&intercept,&slope));
 cal[11]=64; /* LE binary32 slope 2 */
 c=crc16(cal,36);cal[36]=(uint8_t)c;cal[37]=(uint8_t)(c>>8);
 assert(calibration_decode(cal,38,1,GLU,&intercept,&slope)&&slope==2&&intercept==0);
 assert(!calibration_decode(cal,38,1,TG,&intercept,&slope));
 assert(!calibration_decode(cal,37,1,GLU,&intercept,&slope));
 assert(linear(-1,0,2,1,100,&out)==2);
 assert(crc16((const uint8_t *)"123456789",9)==0x29b1);
 assert(!packet_valid(cal,24)&&!packet_valid(NULL,25));
 C((analyte)3,123,9,INVALID);C(GLU,INFINITY,9,INVALID);
 l.start=l.end;assert(signal_check(s,l)==CONFIG);
 puts("PASS: native C boundary, signal, packet, calibration checks (synthetic only)");return 0;
}
