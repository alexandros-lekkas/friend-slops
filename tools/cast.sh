#!/bin/sh
# Bake the shared heads and outfits, then photograph the people in the game.
# Run from the repository root with a Vite dev server running.
set -eu
site=${1:-http://localhost:5173}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
npm run people -- --cast
node tools/who.mjs "$site"
node tools/who.mjs "$site" --wear island --name face
python3 tools/heads.py
ids=$(node --input-type=module -e 'import { LOOK_IDS } from "./src/people.ts"; console.log(LOOK_IDS.join(","))')
node tools/emotes.mjs --out "$work/plates" --plates --who "$ids"
node tools/emotes-sheet.mjs "$work/plates"
node tools/runners.mjs "$work/run"
node tools/runners.mjs "$work/run" --built --loop
sh tools/runloop.sh "$work/run"
npx vite build --outDir "$work/dist"
node tools/still.mjs --dist "$work/dist"
