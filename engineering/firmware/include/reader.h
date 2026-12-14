#ifndef STREESURE_READER_H
#define STREESURE_READER_H
#include "protocol.h"
#ifdef __cplusplus
extern "C" {
#endif
typedef enum { IDLE, DETECT, VERIFY_CONFIG, WAIT_REACTION, ACQUIRE, QUALITY,
 CALIBRATE, CLASSIFY, PACK, TRANSMIT, COMPLETE, FAILED, CANCELLED } phase;
typedef struct {
 limits optical;
 double intercept[3],slope[3],low[3],high[3];
 uint16_t version;
} profile;
typedef struct {
 void *ctx;
 int (*strip)(void *,int); /* 0 absent, 1 matched, other wrong */
 int (*load_verified)(void *,profile *); /* adapter verifies provenance and CRC */
 uint32_t (*elapsed)(void *);
 int (*light)(void *,int);
 int (*capture)(void *,int,sample *,double *);
 int (*send_frame)(void *,const uint8_t *,size_t);
 void (*log_state)(void *,phase);
} reader_io;
typedef struct {
 phase state;
 reader_io io;
 profile config;
 uint32_t device,timestamp;
 uint16_t firmware,calibration,minutes;
 sample samples[3];
 double raw[3],value[3];
 int range[3];
 uint8_t frame[25];
 fault error;
} reader;
int reader_begin(reader *,reader_io,uint32_t,uint32_t,uint16_t,uint16_t,uint16_t);
int reader_step(reader *);
int reader_cancel(reader *);
#ifdef __cplusplus
}
#endif
#endif
