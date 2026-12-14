#include <unity.h>
#include "protocol.h"
#include <cstring>
#include <cmath>
#ifdef ARDUINO
#include <Arduino.h>
#endif
void setUp(){} void tearDown(){}
#define C(a,v,h,c) TEST_ASSERT_EQUAL_INT(c,classify(a,v,h,0))
void T3_01(){C(GLU,99,10,NORMAL);}
void T3_02(){C(GLU,100,8,PRE);}
void T3_03(){C(GLU,125,10,PRE);}
void T3_04(){C(GLU,126,10,DIAB);}
void T3_05(){C(GLU,199,7.99,REPEAT);}
void T3_06(){C(GLU,200,0,RANDOM_HIGH);}
void T3_07(){C(TC,199,0,DESIRABLE);C(TC,200,0,TC_BORDER);C(TC,239,10,TC_BORDER);C(TC,240,10,TC_HIGH);}
void T3_08(){C(TG,149,9,NORMAL);C(TG,150,9,TG_BORDER);C(TG,199,9,TG_BORDER);C(TG,200,9,TG_HIGH);}
void T3_09(){C(TG,499,9,TG_HIGH);C(TG,500,9,TG_VERY);}
void T3_10(){C(TG,300,8,TG_REPEAT);C(TG,300,0,TG_REPEAT);}
void T3_11(){for(int i=0;i<3;i++){TEST_ASSERT_EQUAL_INT(BELOW,classify((analyte)i,50,10,-1));TEST_ASSERT_EQUAL_INT(ABOVE,classify((analyte)i,50,10,1));}}
void T3_12(){C(GLU,100,-1,INVALID);C(TC,100,NAN,INVALID);}
void T3_13(){for(int i=-3;i<=11;i++){const char *s=label((category)i);TEST_ASSERT_NULL(strstr(s,"PCOS"));TEST_ASSERT_NULL(strstr(s,"diagnosis"));TEST_ASSERT_NULL(strstr(s,"%"));}}
void T3_14(){
 const struct Boundary {analyte a; double h,cut; category low,high;} cases[]={
 {GLU,8,100,NORMAL,PRE},{GLU,8,126,PRE,DIAB},{GLU,7.999,200,REPEAT,RANDOM_HIGH},
 {TC,0,200,DESIRABLE,TC_BORDER},{TC,0,240,TC_BORDER,TC_HIGH},
 {TG,9,150,NORMAL,TG_BORDER},{TG,9,200,TG_BORDER,TG_HIGH},{TG,9,500,TG_HIGH,TG_VERY}};
 for(const auto &b:cases){
 C(b.a,b.cut-.500001,b.h,b.low);
 C(b.a,b.cut-.5,b.h,b.high);
 C(b.a,b.cut-.499999,b.h,b.high);
 }
 C(TG,500,8.999,TG_REPEAT);
 C(GLU,99.4,8,NORMAL);C(GLU,99.6,8,PRE);C(GLU,125.4,8,PRE);C(GLU,125.6,8,DIAB);C(GLU,199.4,0,REPEAT);C(GLU,199.6,0,RANDOM_HIGH);C(TC,199.4,0,DESIRABLE);C(TC,199.6,0,TC_BORDER);C(TC,239.4,0,TC_BORDER);C(TC,239.6,0,TC_HIGH);C(TG,149.4,9,NORMAL);C(TG,149.6,9,TG_BORDER);C(TG,199.4,9,TG_BORDER);C(TG,199.6,9,TG_HIGH);C(TG,499.4,9,TG_HIGH);C(TG,499.6,9,TG_VERY);}
void T1_05(){for(int i=0;i<100;i++){uint8_t p[25]={};p[0]=i;auto crc=crc16(p,23);p[23]=crc&255;p[24]=crc>>8;if(i%10==0)p[i%23]^=1;TEST_ASSERT_EQUAL_INT(i%10!=0,packet_valid(p,25));}}
void T1_06(){uint8_t p[38]={1,0,0,2};auto crc=crc16(p,36);p[36]=crc&255;p[37]=crc>>8;TEST_ASSERT_TRUE(calibration_valid(p,38,1));TEST_ASSERT_FALSE(calibration_valid(p,38,2));p[4]^=1;TEST_ASSERT_FALSE(calibration_valid(p,38,1));}
int run(){UNITY_BEGIN();RUN_TEST(T3_01);RUN_TEST(T3_02);RUN_TEST(T3_03);RUN_TEST(T3_04);RUN_TEST(T3_05);RUN_TEST(T3_06);RUN_TEST(T3_07);RUN_TEST(T3_08);RUN_TEST(T3_09);RUN_TEST(T3_10);RUN_TEST(T3_11);RUN_TEST(T3_12);RUN_TEST(T3_13);RUN_TEST(T3_14);RUN_TEST(T1_05);RUN_TEST(T1_06);return UNITY_END();}
#ifdef ARDUINO
void setup(){delay(2000);run();} void loop(){}
#else
int main(){return run();}
#endif
