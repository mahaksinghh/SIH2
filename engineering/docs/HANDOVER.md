# StreeSure software handover

The work continues from 7402fad on codex/validation-regression. Use [software verification](SOFTWARE_VERIFICATION.md) for implementation paths and evidence, [the 82-entry matrix](REQUIREMENTS_TRACEABILITY_MATRIX.csv) for software scope and [release readiness](SOFTWARE_RELEASE_READINESS.md) for the decision boundary. This is an engineering prototype. No medical release is authorized.

## Reproduction

Start in a clean checkout. Install Node 22 or newer, Python 3.12 or 3.13 and a C/C++ compiler. Keep the supplied software kit outside the checkout. The verification script copies the kit and runs tests on the copy. Use a new output directory for every run.

```bash
npm ci
python3 -m venv ../validation-venv
source ../validation-venv/bin/activate
python -m pip install platformio==6.1.18
npx playwright install chromium firefox
bash engineering/tools/acceptance.sh /path/to/PCOS_software_test_kit ../verification-output
```

For a shorter developer run after setup, use `npm run verify`. Individual commands are listed in [regression](REGRESSION.md). Start development with `npm run dev`. Stop development before starting the production server.

```bash
npm run build
export STREESURE_VALIDATION_ENABLED=true
export STREESURE_VALIDATION_DIR="$(mktemp -d)"
NODE_ENV=production npm start
```

Visit http://127.0.0.1:3000/validation. Use a separately provisioned non-demo ADMIN and a second independent administrator for review. Preserve the same private directory on restart. The temporary example is for isolated experiments. Never set a storage path inside served assets. The Python analysis tool requires the engineering directory and python3 on PATH. The hashed summary is bound to the exact tested Git checkout and log.

## Workflow

1. Enter fasting duration and a synthetic concentration. The result is a screening message. No combined biochemical score is produced.
2. For calibration, download both synthetic CSVs. Select an unused numeric version and fit lot A. Generate the report, review residuals, bias, sample CV and held-out metrics, export the report and verify the saved profile against its version. A binary coefficient download is provisional only. For repeatability, supply a rationale and 30 measurements per reference card from day one. Lock the version before collecting subsequent days. Submit the same baseline plus the two later days under that version.
3. Supply the exact measurement commit. Use the labelled synthetic control or a mock GATT source. Inspect saved metadata, CRC, frame bytes, SHA-256 and classifications in the history. Device faults in the selector are explicit injections.
4. Record de-identified logs, named expectations and observations, firmware and calibration, application commit and environment. Filter records, inspect and export the evidence. Corrections reference an earlier ID. A reviewer other than the tester must assess each record.
5. Create a problem using a mapped SR and test. Investigate, plan and enter the implementation reference. Enter regression before recording new evidence. Submit for review. Independent closure requires a compatible, reviewed, later pass, root cause, corrective and preventive actions and justification. Record a reason to reopen. Download traceability for the selected revision.

No hardware parameters, clinical cutoffs or experimental acceptance limits were approved by this work. The existing whole-unit rounding rule remains provisional. See [limitations](KNOWN_LIMITATIONS.md) before deployment.
