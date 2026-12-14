# StreeSure engineering handover

**Software acceptance is blocked. Medical release is blocked.** Physical validation and analytical accuracy have not run. No human study, regulatory review, clinical authorization or independent acceptance is represented by this report.

## Scope and provenance

The starting branch validation/metabolic-protocol was at 94b38e9eb9d07b3ccac9d185c718d2185fb398dc. It already included 10f0a78 (CAPA and trace) and 94b38e9 (calibration import). The supplied kit was copied into isolation and ran 19 protocol and 5 safety tests plus offline frame checks. The application baseline passed 7 TypeScript and 2 Python tests, a native C executable, typechecking and build. The baseline Python run exposed unclosed CSV readers. The branch retains the existing provisional nearest whole mg/dL rule. Thresholds and experimental criteria were left unchanged. Classification is screening only.

The local regression at 30f4fac passed. See the accompanying regression.log and machine-readable summary for the tested revision. The matrix distinguishes host checks from release evidence. The overall checklist uses BLOCKED wherever a required subset remains outstanding. No completed test count is assigned to individual assertions. The independently counted application suites passed 11 TypeScript tests, 2 Python tests, 16 Unity cases (14 T3 and T1-05/06), 4 smoke checks and 18 legacy E2E checks. Additional C executables, HTTP assertions and one mobile browser sequence are logged separately. TypeScript, Vite, server bundling and ESP32 compilation succeeded. npm audit on production dependencies returned zero reported vulnerabilities. A Vite chunk-size warning remains. Existing application persistence tests initially compared different identifiers. Readback now verifies both the generated row ID and submitted result ID.

## Implementation and remaining work

| Area | Source and observed behavior | Acceptance gap |
|---|---|---|
| BLE | src/hardware/benchBluetooth.ts and benchPacket.ts, engineering/tests/bench.test.ts. GATT subview, disconnect, timeout, permission refusal, cancellation, metadata, rounding and CRC tests passed. | Replay protection is per adapter instance. No absolute clock policy, persistent device history, complete browser transport matrix or physical pairing verification. |
| Calibration | engineering/tools/calibration.py, repeatability.py and src/components/CalibrationReportPanel.tsx. Synthetic regression, leakage, missing fit level and day drift checks passed. Chromium rendered an imported chart. | No signed split, locked day-one limit, complete curve/residual plots, controlled lot selection or validated control data. Fit lot is first in lexical order. |
| CAPA | server/validationEvidence.ts and src/components/ValidationReviewPanel.tsx. Ordered API transitions, closure and reopening passed. Chromium advanced a reopened case. | Structured severity, owner, hazard, prevention and target-date fields, full browser lifecycle and migration of historical closures remain open. |
| Evidence | server/auth.ts, server.ts and validationEvidence.ts. Real sessions tested anonymous, non-admin, demo admin, protected field, consent, cross-site, MIME, size, self-review, metadata tamper and process restart cases. | Local file permissions and digests do not prevent a privileged writer from replacing records. Review backup, deletion detection, concurrency, audit integrity, Supabase and broader staff access before any real data. Old evidence without metadata digests is unverified. Preserve originals for independent migration. |
| Trace | server/validationTrace.ts maps SR-01 through SR-13 and includes mandatory T4-07. Tested missing ESP32, mismatched firmware, simulated closure rejection, reopened problem and blocked release. | No complete reviewed dataset, approval equivalence process or exhaustive negative matrix. |
| End to end | engineering/tests/integration.mjs runs production APIs and mobile Chromium using disposable file storage, then legacy demo checks. | Other browsers, device error mapping, all result screenshots, full workflows and authenticated deployment remain unverified. |
| Firmware and regression | engineering/firmware/src/reader.c, protocol.c, engineering/tests/reader.c and engineering/tools/run_regression.sh. Synthetic early wait, endpoints, late fault, invalid calibration, cancellation, repeated frames and suppression passed. | No approved physical adapter, serial replay parity or on-board tests. The ESP32 entry point intentionally blocks acquisition. The local suite does not cover every requested software case. Remote CI must be checked separately. |

## Architecture and interfaces

React at /validation uses the same TypeScript classifier as POST /api/validation/simulate. Supply analyte, numeric value in mg/dL and hours, with optional ok, below or above range. The simulator is synthetic. Firmware maintains a separate C implementation. No equivalence claim beyond executed fixtures. The portable reader receives verified calibration and injected strip, timer, light, acquisition and transmission callbacks. Initialize a zeroed reader and call reader_begin then reader_step until complete, fault or cancellation. Use a fresh instance for each session. Hardware callbacks must verify board-specific safety and profile provenance.

The 25-byte little-endian bench frame carries device u32 at 0, firmware and calibration u16 at 4 and 6, timestamp u32 at 8, fasting minutes u16 at 12, three concentrations u16 at 14, signed category bytes at 20 and CRC-16/CCITT-FALSE over bytes 0–22 at 23. Range markers -2 and -1 hide numbers. No protocol version field exists. UUIDs in BenchBluetoothPanel.tsx are provisional. Do not connect an unapproved device.

All evidence routes under /api/validation require a non-demo ADMIN session and explicit enablement. GET status, evidence/:id and traceability?commit=…&firmware=…&calibration=… read state. JSON POST evidence requires the exact revision, testId, environment, result, de-identified content up to 100000 bytes and noPatientData=true. POST reviews binds an independent decision to evidenceId. POST problems requires the revision, testId, description and attestation. POST transitions requires problemId, next state, note and attestation. POST closures requires problemId, evidenceId, rootCause, fix and attestation. Use different tester and reviewer accounts. No automated action authorizes release.

## Reproduction from the checkout

Use Node 22 or later, Python 3.12 or 3.13, a C/C++ compiler and platform toolchains. Local run used Node 26.13.1, Python 3.13.7 and Apple Clang 21. Use a private disposable checkout. Never point tests at production.

```bash
npm ci
python3 -m venv .venv
source .venv/bin/activate
python -m pip install platformio==6.1.18
npx playwright install chromium
npm run dev
# Stop the development server before production startup.
npm run build
NODE_ENV=production STREESURE_VALIDATION_ENABLED=true STREESURE_VALIDATION_DIR="$(mktemp -d)" npm start
# Visit http://127.0.0.1:3000/validation
# Use an existing provisioned non-demo administrator for the evidence panel.
bash engineering/tools/native_verify.sh
python3 -m unittest discover -s engineering/tests -v
node --import tsx --test engineering/tests/bench.test.ts
(cd engineering/firmware && pio test -e native && pio run -e esp32dev)
node --import tsx engineering/tests/integration.mjs
npm run verify > regression.log 2>&1
rc=$?
python3 engineering/tools/verify_report.py regression.log "$(git rev-parse HEAD)" --exit-code "$rc" > summary.json
python3 engineering/tools/release_gate.py > gate.json
```

The final gate intentionally exits 1. It is a conservative offline checklist. Use the authenticated trace endpoint for revision-specific assessment. The example server uses temporary storage. For retained engineering records set STREESURE_VALIDATION_DIR to the same private directory outside the served tree at every restart. Local binding defaults to loopback. Use reviewed TLS and session configuration before deployment.

## Hardware handoff and controls

Complete HARDWARE_CONFIGURATION.csv with signed sources, units, version and reviewer for each row. Reject missing parameters, invalid bounds, incompatible identities, expired approvals and unverified curves. No runtime loader authorizes physical use. Follow EXECUTION.md with the blank templates under engineering/evidence. Lock the approved reaction window, day-one limit, fit/validation split, strip lots and reference procedure before subsequent measurements. Capture raw records and screenshots privately with revision, tester and hashes. For authorized bench work use the following commands only after prerequisites are met.

```bash
(cd engineering/firmware && pio test -e esp32dev)
python3 engineering/tools/repeatability.py readings.csv
python3 engineering/tools/calibration.py controls.csv split.csv new-report.json
python3 engineering/tools/compare_replay.py host.csv esp32.csv
```

Five independent non-developers must complete the usability protocol without assistance. Record completion, errors and observations under coded IDs. Keep participant and patient information out of public artifacts. Obtain necessary ethics and clinical approvals before human or specimen work. Risk severity proposals in the register are unreviewed. Residual risk, clinical accuracy and medical release require separate authorized decisions.
