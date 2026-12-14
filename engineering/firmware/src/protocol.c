#include "protocol.h"
#include <math.h>
#include <string.h>
category classify(analyte a,double v,double h,int range){
 if(a<GLU||a>TG||!isfinite(h)||h<0||!isfinite(v)||v<0||v>65535||range<-1||range>1)return INVALID;
 if(range<0)return BELOW;
 if(range>0)return ABOVE;
 v=floor(v+0.5);
 if(a==GLU)return h<8?(v<200?REPEAT:RANDOM_HIGH):(v<100?NORMAL:v<126?PRE:DIAB);
 if(a==TC)return v<200?DESIRABLE:v<240?TC_BORDER:TC_HIGH;
 return h<9?TG_REPEAT:v<150?NORMAL:v<200?TG_BORDER:v<500?TG_HIGH:TG_VERY;
}
const char *label(category c){
 static const char *names[]={"Normal","In the range associated with prediabetes","In the range associated with diabetes","No flag, repeat fasting","High","Desirable","Borderline high","High","Borderline high","High","Very high","Not interpretable, repeat fasting"};
 if(c==BELOW)return "Below range";
 if(c==ABOVE)return "Above range";
 if(c<NORMAL||c>TG_REPEAT)return "Invalid input";
 return names[c];
}
fault signal_check(sample s,limits c){
 if(!c.max||c.dark>=c.max||!c.led_min||!c.min_mv||c.start>=c.end)return CONFIG;
 if(!s.present)return NO_STRIP;
 if(!s.matched)return WRONG_STRIP;
 if(s.mv<c.min_mv)return LOW_VOLTAGE;
 if(s.elapsed<c.start||s.elapsed>c.end)return TIMING;
 if(s.led<c.led_min)return LED_LOW;
 if(s.r>=c.max||s.g>=c.max||s.b>=c.max)return SATURATION;
 if(s.r<=c.dark&&s.g<=c.dark&&s.b<=c.dark)return DARK;
 return OK;
}
uint16_t crc16(const uint8_t *p,size_t n){uint16_t crc=65535;for(size_t i=0;i<n;i++){crc^=(uint16_t)p[i]<<8;for(int b=0;b<8;b++)crc=(uint16_t)((crc<<1)^((crc&0x8000)?0x1021:0));}return crc;}
int packet_valid(const uint8_t *p,size_t n){return p&&n==25&&crc16(p,23)==(uint16_t)(p[23]|((uint16_t)p[24]<<8));}
int calibration_valid(const uint8_t *p,size_t n,uint16_t expected){return p&&n==38&&expected&&((uint16_t)(p[0]|((uint16_t)p[1]<<8)))==expected&&p[2]<=2&&p[3]==2&&crc16(p,36)==(uint16_t)(p[36]|((uint16_t)p[37]<<8));}
static double coefficient(const uint8_t *p){
 uint32_t bits=(uint32_t)p[0]|((uint32_t)p[1]<<8)|((uint32_t)p[2]<<16)|((uint32_t)p[3]<<24);
 float v;
 memcpy(&v,&bits,sizeof bits);
 return v;
}
int calibration_decode(const uint8_t *p,size_t n,uint16_t expected,analyte a,double *intercept,double *slope){
 if(sizeof(float)!=4||!intercept||!slope||!calibration_valid(p,n,expected)||a!=p[2])return 0;
 for(int i=12;i<36;i++)if(p[i])return 0;
 double x=coefficient(p+4),y=coefficient(p+8);
 if(!isfinite(x)||!isfinite(y)||y==0)return 0;
 *intercept=x;*slope=y;return 1;
}
int linear(double raw,double intercept,double slope,double lo,double hi,double *out){
 if(!out||raw<0||!isfinite(raw)||!isfinite(intercept)||!isfinite(slope)||!isfinite(lo)||!isfinite(hi)||lo<0||lo>=hi||slope==0)return 2;
 double v=intercept+slope*raw;if(!isfinite(v))return 2;if(v<lo)return -1;if(v>hi)return 1;*out=v;return 0;
}
