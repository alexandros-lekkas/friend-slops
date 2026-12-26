#!/bin/sh
# Puts the frames of `node tools/runners.mjs DIR --loop` and the pictures of `node tools/runners.mjs DIR` into public/art: go-N.webp runs on the
# spot, run-N.webp stands still. Sixteen frames are one step with each leg.   sh tools/runloop.sh DIR ["0 3"]
set -e
small=$(mktemp -d)
for who in ${2:-0 1 2 3 4 5 6 7}; do
  for f in $(seq 16 31); do convert "$1/go-$who-$f.png" -resize 342x450 "$small/$who-$f.png"; done
  img2webp -loop 0 -lossy -q 60 -m 6 -d 33 "$small/$who"-*.png -o "public/art/go-$who.webp"
  cp "$1/run-$who.webp" public/art/
done
rm -r "$small"
