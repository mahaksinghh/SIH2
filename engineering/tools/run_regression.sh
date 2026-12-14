#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 -m compileall -q engineering/tools
bash engineering/tools/native_verify.sh
python3 -m unittest discover -s engineering/tests -v
npx --no-install tsx --test engineering/tests/bench.test.ts
npm run lint
npm run build
node --import tsx engineering/tests/integration.mjs
cd engineering/firmware
pio test -e native
pio run -e esp32dev
