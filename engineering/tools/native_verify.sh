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
cc -std=c99 -Wall -Wextra -Werror -pedantic -Iengineering/firmware/include engineering/firmware/src/protocol.c engineering/tests/replay.c -lm -o "$tmp/replay"
for run in 1 2 3; do "$tmp/replay" < "${REPLAY_CSV:-engineering/tests/replay.csv}" > "$tmp/$run.csv"; done
cmp "$tmp/1.csv" "$tmp/2.csv"
cmp "$tmp/2.csv" "$tmp/3.csv"
cat "$tmp/1.csv"
echo "PASS recorded CSV replay, three identical native runs"
