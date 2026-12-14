#!/usr/bin/env bash
# Usage: bash engineering/tools/acceptance.sh /path/to/supplied/kit /path/to/new/output
set -euo pipefail
cd "$(dirname "$0")/../.."
kit="$(cd "${1:?Supply the original test kit directory}" && pwd)"
out="${2:?Supply an unused output directory}"
mkdir "$out"
out="$(cd "$out" && pwd)"
revision="$(git rev-parse HEAD)"
git diff --quiet HEAD -- || { echo "Tracked files differ from HEAD" >&2; exit 2; }
cp -R "$kit" "$out/kit"
run_suite(){
 echo "Revision $revision"
 node --version
 npm --version
 python3 --version
 cc --version
 pio --version
 npm ci
 npm audit --omit=dev
 (cd "$out/kit"; bash scripts/run_host_tests.sh)
 STREESURE_TEST_ARTIFACTS="$out/browser" npm run verify
 test -s "$out/browser/chromium.zip"
 test -s "$out/browser/plots-analysis.png"
 git diff --exit-code HEAD --
 test "$revision" = "$(git rev-parse HEAD)"
}
trap 'rc=$?; python3 engineering/tools/verify_report.py "$out/regression.log" "$revision" --exit-code "$rc" > "$out/summary.json"' EXIT
run_suite > "$out/regression.log" 2>&1
python3 engineering/tools/release_gate.py > "$out/gate.json" && exit 1
python3 -c 'import sys,json;assert json.load(open(sys.argv[1]))["release"]=="BLOCKED"' "$out/gate.json"
