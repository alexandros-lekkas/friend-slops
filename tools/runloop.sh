#!/bin/sh
# Puts the frames of `node tools/runners.mjs DIR --loop` and the pictures of `node tools/runners.mjs DIR` into public/art: go-N.webp runs on the
# spot, run-N.webp stands still. Sixteen frames are one step with each leg.   sh tools/runloop.sh DIR ["0 3"]
set -e
small=$(mktemp -d)
for who in ${2:-$(node --input-type=module -e 'import { LOOK_IDS } from "./src/people.ts"; console.log(LOOK_IDS.join(" "))')}; do
  for f in $(seq -w 0 15); do convert "$1/go-$who-$f.png" -resize 342x450 "$small/$who-$f.png"; done
  img2webp -loop 0 -lossy -q 60 -m 6 -d "$(cat "$1/go-$who.ms")" "$small/$who"-*.png -o "public/art/go-$who.webp"
  cp "$1/run-$who.webp" public/art/
done
rm -r "$small"
