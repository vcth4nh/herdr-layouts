#!/bin/sh
# preview.sh [publish]: checks the popup in every state of harness/all.sh, draws the printed
# element trees as web pages and photographs each, as tall as the popup is. Pictures land in
# .local/preview/. With `publish`, the view of every machine becomes the mod's preview.png:
# the sample fleet has invented names and accounts, which a frame of a real window would not.
S=$(cd "$(dirname "$0")/.." && pwd)
L=$(cd "$S/../../cswap" && pwd)
# Playwright's headless Chromium: the last build in its cache, or the binary CHROME_HEADLESS_SHELL names.
HS=${CHROME_HEADLESS_SHELL:-$(ls -d "$HOME"/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell 2>/dev/null | tail -1)}
[ -x "$HS" ] || { echo "no headless Chromium found: set CHROME_HEADLESS_SHELL"; exit 1; }
cd "$S" || exit 1
P=.local/preview; O=.local/harness/out; W=360
mkdir -p $P
sh harness/all.sh
chrome() { "$HS" --hide-scrollbars --force-device-scale-factor=2 --user-data-dir="${TMPDIR:-/tmp}/cswap-hs-prof" "$@" 2>/dev/null; }
for f in $O/*.txt; do
  n=$(basename "$f" .txt)
  python3 ../../tools/spec2html.py $P/$n.html --only body --body $f --w $W --h 1200 > /dev/null
  # The page says how tall the popup came out, and is then photographed at that height.
  printf '<script>document.title = "tall=" + Math.ceil(document.querySelector("body > div > *").getBoundingClientRect().height)</script>' >> $P/$n.html
  tall=$(chrome --window-size=$W,1200 --dump-dom "file://$S/$P/$n.html" | sed -n 's/.*<title>tall=\([0-9]*\)<\/title>.*/\1/p' | head -1)
  chrome --window-size=$W,${tall:-400} --screenshot="$S/$P/$n.png" "file://$S/$P/$n.html" > /dev/null
  echo "$n ${tall:-?}"
done
if [ "$1" = publish ]; then cp $P/all.png "$L/preview.png" && echo "published $L/preview.png"; fi
