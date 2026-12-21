#!/bin/sh
# Build the three parts of the demo into plain web files, for demo/server.mjs.
set -e
cd "$(dirname "$0")/.."

echo "1/3 Grab website (src/)"
npx vite build --mode demo --logLevel warn

echo "2/3 Web version (ev-hub-demo/)"
npx vite build --config ev-hub-demo/vite.config.js --logLevel warn

echo "3/3 Phone app, web build (mobile/)"
cd mobile && npx expo export --platform web --output-dir dist

echo "Done. Start it with: node demo/server.mjs"
