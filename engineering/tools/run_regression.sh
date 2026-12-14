#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
npm run check:phase16
npm run check:phase17
npm run audit:medical-copy
npm run check:knowledge
python3 -m compileall -q engineering/tools
bash engineering/tools/native_verify.sh
bash engineering/tools/parity.sh
python3 -m unittest discover -s engineering/tests -v
npx --no-install tsx --test engineering/tests/bench.test.ts
npm run lint
npm run build
node engineering/tests/vercel.mjs
node --import tsx engineering/tests/integration.mjs
cd engineering/firmware
pio test -e native
pio run -e esp32dev
