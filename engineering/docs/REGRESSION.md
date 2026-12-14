# Regression procedure
After dependency install (`npm install`, `python -m pip install platformio pyserial`), run `bash engineering/tools/run_regression.sh`. The script runs Python syntax checks, offline packet test, application module tests, TypeScript lint/build, native Unity, ESP32 compilation. An attached ESP32 is required for `pio test -e esp32dev`. The workflow is in .github/workflows/engineering-validation.yml. No test run is represented as passed by adding this script. Synthetic records are not patient or bench measurements.

See [current handover](HANDOVER.md) for the installed CI workflow and extended regression commands.
