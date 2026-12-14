# Known limitations and release boundaries

* Physical acquisition is disabled. The strip, board, optics, reaction windows, calibration and measurement ranges lack approved inputs. The compiled ESP32 entry point reports the blocked state. It does not sample or transmit.
* The fixed 25-byte frame has no dedicated fault or protocol version field. Nine firmware faults are exercised as labelled software injections. A signed device interface decision is required before transporting fault codes. No extra wire bytes have been invented.
* Staleness means non-increasing Unix timestamps for the same device. Offline replay accepts historical captures. Absolute clock skew, device reset and identity provisioning need an approved clock policy. Mock input never authenticates physical origin.
* A version is the study key. Baseline locking prevents changes to the same key. It cannot establish collection time or prevent a different study being created. The supplied analytical model and rounding rule remain provisional.
* Chrome-family mocked GATT and Firefox fallback testing do not establish hardware or mobile OS compatibility. Independent real-device, accessibility and usability review remain outstanding.
* The local evidence volume is single-instance. See SECURITY_VERIFICATION_REPORT.md for trust and backup limits. The evidence panel supports de-identified text uploads only. Keep screenshots in approved private artifact storage.
* Remote CI and synthetic results are engineering evidence only. No human subjects, specimens, regulatory determinations, formal lifecycle certification or independent clinical approval are included.
