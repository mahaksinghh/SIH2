# StreeSure engineering verification

## Decision boundary

The implemented software checks exercise a single local Express process, the file database, synthetic CSV and packet fixtures, and a non-acquiring ESP32 image. The matrix separates software results from the independent evidence gate. A software pass permits further bench integration work only. No physical accuracy, usability, clinical or regulatory conclusion follows.

## Verification index

| Function | Implementation | Executed checks and evidence |
|---|---|---|
| BLE and history | src/hardware/benchBluetooth.ts, benchPacket.ts, components/MeasurementHistory.tsx and server/validationEvidence.ts | bench.test.ts and flows.mjs exercise incomplete frames, invalid metadata, integrity, GATT cancellation, stale sequence, 20 persisted inputs, disconnection, reconnection, nine simulated faults, timeout and recovery. See history.png. |
| Calibration | engineering/tools/calibration.py, bench_analysis.py, repeatability.py, src/components/AnalysisWorkspace.tsx and CalibrationReportPanel.tsx | test_analysis.py, test_lock.py and flows.mjs cover splits, duplicate IDs, nonfinite inputs, missing replicates, known slope, sample CV, two lots, residuals, artifact verification and a baseline locked before subsequent imports. See plots-analysis.png. |
| CAPA | server/validationEvidence.ts and src/components/ValidationReviewPanel.tsx | integration.mjs and flows.mjs submit a structured problem, investigate, plan, record implementation evidence, regress, independently review and close, then reopen. See closed.png and chromium.zip. |
| Evidence | server/auth.ts, server.ts, server/validationEvidence.ts and ValidationEvidencePanel.tsx | security.mjs and integration.mjs use actual cookies, production HTTP, temporary directories and server processes. See SECURITY_VERIFICATION_REPORT.md. |
| Trace | server/validationTrace.ts and src/hardware/riskControls.ts | bench.test.ts compares the mapping to the protocol JSON. API tests cover commit, firmware, calibration, rejected and absent review, superseded result, linked problem and closure. The trace download includes test gaps, risk controls and review decisions. |
| Browser and backend | engineering/tests/integration.mjs, flows.mjs and security.mjs | See END_TO_END_TEST_REPORT.md. All credentials, revisions and measurement payloads inside test traces are disposable fixtures. |
| Regression | engineering/tools/run_regression.sh and verify_report.py | See FINAL_REGRESSION_REPORT.md. Exact run outputs accompany the tested revision separately to avoid self-referencing commit hashes. |

## Reading the matrix

The 82 entries comprise 13 requirements, 14 classification groups, 7 reader groups, layer 2, 7 full-system groups and 40 acceptance checks. Follow the referenced test IDs for each SR. The results describe observed software behavior. T4-07 is a human protocol. The three Git and CI rows are bound by the post-push evidence package. The independent trace API evaluates records for a selected revision. Running automated tests never inserts reviewed evidence.

## Acceptance rules

Keep each production evidence directory private. Use a non-demo administrator and independent review identities. Interpret the versioned day-one approval as an operator's decision for a specified study, never a manufacturer approval. Use approved bench materials and lock the fitting lot, split, version and day-one protocol before any real measurements. All synthetic data supplied in public/engineering are explicitly named. The zero-row files there are templates.
