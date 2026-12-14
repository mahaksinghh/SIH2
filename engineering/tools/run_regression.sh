#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 -m compileall -q engineering/tools
python3 engineering/tools/packet_corruption.py
npx --no-install tsx --test engineering/tests/bench.test.ts
npm run lint
npm run build
cd engineering/firmware
pio test -e native
pio run -e esp32dev
