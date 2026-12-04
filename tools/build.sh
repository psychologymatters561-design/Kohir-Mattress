#!/usr/bin/env bash
# Rebuild after editing products.json or the FAQ, then regenerate the policy pages.
# Needs: python3 (and fonttools plus the @fontsource Noto files for the Telugu/Hindi heading subsets).
set -euo pipefail
cd "$(dirname "$0")/.."
KOHIR_NOTO_DIR="${NPM_DIR:+$NPM_DIR/node_modules/@fontsource}" python3 tools/build.py
python3 tools/policies.py
