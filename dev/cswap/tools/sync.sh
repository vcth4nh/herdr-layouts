#!/bin/sh
# sync.sh: installs the mod into the app's home, or copies what changed into the copy that is
# there (the app reloads on save), then checks it and prints the app's errors.
# A new mod folder has to arrive complete: it is built beside the app's mods and moved in.
S=$(cd "$(dirname "$0")/.." && pwd)
L=$(cd "$S/../../cswap" && pwd)
H="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
if [ ! -d "$H/mods/cswap" ]; then
  N=$(mktemp -d "$H/.cswap-new.XXXXXX") || exit 1
  cp -R "$L/mods/cswap" "$N/cswap" && mv "$N/cswap" "$H/mods/cswap" && echo "installed mods/cswap"
  rmdir "$N"
else
  put() { cmp -s "$1" "$2" || { cp "$1" "$2" && echo "updated ${2#$H/}"; }; }
  mkdir -p "$H/mods/cswap/icons"
  for f in "$L"/mods/cswap/icons/*.svg; do put "$f" "$H/mods/cswap/icons/$(basename "$f")"; done
  # Leaves first, so the app never reloads a file whose imports are not there yet.
  for n in mod.json data.js main.js; do put "$L/mods/cswap/$n" "$H/mods/cswap/$n"; done
fi
herdr-app check "$H/mods/cswap" 2>&1 | grep -i 'check passed\|check failed\|error' | cut -c1-400
sleep 1.5
herdr-app status | python3 -I -c 'import json,sys; d=json.load(sys.stdin); print("layout", d["layout"], "errors", json.dumps(d["errors"])[:1500])'
