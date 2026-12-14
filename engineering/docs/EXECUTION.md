# Bench execution plan
No human blood. Store only de-identified engineering data. Never edit raw files. Record SHA-256, firmware/calibration version, commit, tester, date and independent reviewer. Keep source CSV and screenshots in controlled evidence storage; do not publish personal data in this public repository.
## Stage 1
Run native Unity and ESP32 Unity on same commit. Confirm rounding and compare displayed values. Verify advice/disclaimer separately.
## Stage 2
Obtain signed strip insert, sensor and pinout. Closed dark box and fixed geometry. 30 reads per labelled reference card per day, three days. Approve and freeze day-one limit before days 2–3. Fault injection: missing/wrong strip, white/black card, LED disabled, low supply (within board safe limits), saturation, early/late reads. Record expected/observed error and no number. Send 100 frames, corrupt 10. Test calibration bad checksum and version at boot; replay captured raw files and compare PC/ESP32 outputs. Offline tools do not replace physical tests.
## Stage 3
Approve split and curve before fitting. Use strip-compatible commercial control solutions, two lots; fit lot one only, validate both lots on separate levels. Report actual bias, CV and glucose fraction. ISO 15197 values are bench targets here, not clinical compliance. Capture approval, raw files and curve version/checksum.
## Stage 4
T4-01 missing fasting blocks; T4-02 each category from controls through reader and app; T4-03 disconnect/reconnect without partial result; T4-04 audit 20 records; T4-05 screenshot wording and disclaimer; T4-06 each device error no numeric result; T4-07 five independent testers with instructions only. Track problems and rerun affected tests.
## Release
Blocked until approved configuration, all applicable tests on both hosts where required, reviewed evidence on the same tagged firmware/calibration version, and no open hazard-related problems. This branch does not authorize release.
