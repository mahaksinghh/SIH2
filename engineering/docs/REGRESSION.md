# Independent execution

For clean, kit-inclusive execution and evidence capture use [the handover](HANDOVER.md). Run these commands from the root after setup.

```bash
bash engineering/tools/native_verify.sh
REPLAY_CSV=engineering/tests/replay.csv bash engineering/tools/native_verify.sh
bash engineering/tools/parity.sh
python3 -m unittest discover -s engineering/tests -v
node --import tsx --test engineering/tests/bench.test.ts
npm run lint
npm run build
node --import tsx engineering/tests/integration.mjs
(cd engineering/firmware && pio test -e native && pio run -e esp32dev)
npm audit --omit=dev
npm run verify
npx playwright show-trace verification-artifacts/chromium.zip
```

The integration script uses its own localhost server and removes its own disposable database. Only test fixtures should ever be used. The Playwright trace includes ephemeral session data and de-identified test records. Do not reuse the harness with real accounts.
