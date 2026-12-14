#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cc -std=c99 -Wall -Wextra -Werror -pedantic -Iengineering/firmware/include engineering/firmware/src/protocol.c engineering/tests/native_verify.c -lm -o "$tmp/native"
"$tmp/native"
python3 engineering/tools/packet_corruption.py
cc -std=c99 -Wall -Wextra -Werror -pedantic -Iengineering/firmware/include engineering/firmware/src/{reader,protocol}.c engineering/tests/reader.c -lm -o "$tmp/reader"
"$tmp/reader"
