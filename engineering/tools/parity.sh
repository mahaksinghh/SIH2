#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
exe=$(mktemp)
trap 'rm -f "$exe"' EXIT
cc -std=c99 -Iengineering/firmware/include engineering/firmware/src/protocol.c engineering/tests/parity.c -lm -o "$exe"
"$exe" | node --import tsx engineering/tests/parity.mjs
