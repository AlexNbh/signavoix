#!/bin/sh
# Tests de SignaVoix. Lance un serveur local puis chaque test (Node 18+ et Playwright requis :
# npm i -g playwright && npx playwright install chromium).
cd "$(dirname "$0")/.." || exit 1
python3 -m http.server 8765 >/dev/null 2>&1 & SRV=$!
trap 'kill $SRV' EXIT
sleep 1
cd tests || exit 1
for t in alphabet.test.mjs mots.test.mjs maintien-main.test.mjs *.test.js; do echo "=== $t"; node "$t" || echo "ÉCHEC : $t"; done
