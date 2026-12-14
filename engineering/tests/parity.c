#include "protocol.h"
#include <stdio.h>
int main(void){
 double times[]={0,7.999,8,8.999,9,12};
 for(int a=0;a<3;a++)for(int h=0;h<6;h++)for(int n=0;n<=65535;n++)puts(label(classify((analyte)a,n,times[h],0)));
 return 0;
}
