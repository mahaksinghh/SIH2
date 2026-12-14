#ifdef ARDUINO
#include <Arduino.h>
// No sensor pinout or approved strip configuration supplied. Fail closed.
void setup(){Serial.begin(115200);Serial.println("BLOCKED: sensor driver and approved strip configuration required");}
void loop(){delay(1000);}
#endif
