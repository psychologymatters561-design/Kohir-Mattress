#!/usr/bin/env bash
# Rebuild after editing products.json, the FAQ or the explorer source.
# Needs: python3 (and fonttools for the Telugu/Hindi heading subsets), esbuild + three (npm) for the explorer bundle.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -n "${NPM_DIR:-}" ]; then
  NODE_PATH="$NPM_DIR/node_modules" "$NPM_DIR/node_modules/.bin/esbuild" tools/explorer.src.js \
    --bundle --minify --format=esm --target=es2020 --outfile=assets/js/explorer.js --legal-comments=none
fi
KOHIR_NOTO_DIR="${NPM_DIR:+$NPM_DIR/node_modules/@fontsource}" python3 tools/build.py
