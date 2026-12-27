#!/bin/sh
# Bake the shared heads and outfits, then photograph the people in the game.
# Run from the repository root with a Vite dev server running. --home needs no server.
set -eu
site=${1:-http://localhost:5173}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
home_stills() {
  npx vite build --outDir "$work/dist"
  node tools/still.mjs --dist "$work/dist" "$@"
}
if [ "$site" = --home ]; then
  shift
  home_stills "$@"
  exit
fi
# Refresh just the cast artwork from existing bakes while the home scene is being worked on.
if [ "$site" = --pictures ]; then
  site=${2:-http://localhost:5173}
else
  npm run people -- --cast
fi
node tools/who.mjs "$site"
node tools/who.mjs "$site" --wear island --name face
python3 tools/heads.py
ids=$(node --input-type=module -e 'import { LOOK_IDS } from "./src/people.ts"; console.log(LOOK_IDS.join(","))')
node tools/emotes.mjs --out "$work/plates" --plates --who "$ids"
node tools/emotes-sheet.mjs "$work/plates"
node tools/runners.mjs "$work/run"
node tools/runners.mjs "$work/run" --built --loop
sh tools/runloop.sh "$work/run"
if [ "${1:-}" != --pictures ]; then home_stills; fi
