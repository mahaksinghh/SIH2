#ifndef PROTOCOL_H
#define PROTOCOL_H
#include <stdint.h>
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif
typedef enum { GLU, TC, TG } analyte;
typedef enum { INVALID=-3, BELOW=-2, ABOVE=-1, NORMAL=0, PRE, DIAB, REPEAT, RANDOM_HIGH, DESIRABLE, TC_BORDER, TC_HIGH, TG_BORDER, TG_HIGH, TG_VERY, TG_REPEAT } category;
typedef enum { OK, NO_STRIP, WRONG_STRIP, DARK, LED_LOW, SATURATION, LOW_VOLTAGE, TIMING, CONFIG, TRANSPORT_ERROR } fault;
typedef struct { uint16_t r,g,b,led,mv; uint8_t present,matched; uint32_t elapsed; } sample;
typedef struct { uint16_t max,dark,led_min,min_mv; uint32_t start,end; } limits;
category classify(analyte a,double v,double h,int range);
const char *label(category c);
fault signal_check(sample s,limits c);
uint16_t crc16(const uint8_t *p,size_t n);
int packet_valid(const uint8_t *p,size_t n);
int calibration_valid(const uint8_t *p,size_t n,uint16_t expected);
int calibration_decode(const uint8_t *,size_t,uint16_t,analyte,double *,double *);
int linear(double raw,double intercept,double slope,double lo,double hi,double *out);
#ifdef __cplusplus
}
#endif
#endif
