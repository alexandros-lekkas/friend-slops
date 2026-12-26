#!/bin/sh
# From a clean checkout, bring up just the dependencies this shoot needs.
set -eu
cd "$(dirname "$0")/../.."
for command in node npm ffmpeg ffprobe google-chrome; do
  command -v "$command" >/dev/null || { echo "Missing $command" >&2; exit 1; }
done
if [ ! -x node_modules/.bin/vite ]; then npm ci; fi
if [ ! -f node_modules/playwright/index.mjs ]; then
  npm install --no-save --package-lock=false --no-audit playwright
fi
exec node tools/film/shoot.mjs "$@"
