#!/bin/sh
# The gate for the people: every part is there, triangles and weights fit docs/character/model-sheet.json, looks saved by older versions can be read (peoplecheck.mjs),
# and cloth never has the colour of skin (clothcheck.mjs). Usage: sh tools/char-gate.sh
cd "$(dirname "$0")/.." || exit 1
bad=0
node tools/peoplecheck.mjs || bad=1
node tools/clothcheck.mjs || bad=1
exit $bad
