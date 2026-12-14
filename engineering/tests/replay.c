#include "protocol.h"
#include <math.h>
#include <stdio.h>
#include <string.h>
int main(void){
 char line[256],extra;
 if(!fgets(line,sizeof line,stdin)||strcmp(line,"analyte,raw,intercept,slope,low,high,hours\n"))return 1;
 puts("index,analyte,category,mgdl");
 int n=0,a;
 double raw,x,y,low,high,h;
 while(fgets(line,sizeof line,stdin)){
  if(sscanf(line,"%d,%lf,%lf,%lf,%lf,%lf,%lf %c",&a,&raw,&x,&y,&low,&high,&h,&extra)!=7||raw<0)return 2;
  double v=0;
  int range=linear(raw,x,y,low,high,&v);
  category c=classify((analyte)a,v,h,range);
  if(c==INVALID)return 3;
  printf("%d,%d,%d,",++n,a,c);
  if(!range)printf("%.0f",floor(v+0.5));
  putchar('\n');
 }
 return n?0:4;
}
