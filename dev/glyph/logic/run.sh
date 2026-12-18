#!/bin/sh
# run.sh TEST.mjs: copies the look's mod next to stub modules and runs a node test on it, in a
# folder of its own under .local/logic/, which goes when the run ends, however it ends: two
# runs at once never meet.
export S=$(cd "$(dirname "$0")/.." && pwd)
export L=$(cd "$S/../../glyph" && pwd)
mkdir -p "$S/.local/logic"
D=$(mktemp -d "$S/.local/logic/run.XXXXXX") || exit 1
trap 'rm -rf "$D"' EXIT
trap 'exit 130' INT TERM HUP
if [ "$1" = machines-test.mjs ]; then
    python3 "$S/tools/machine-dialogs.py" "$D" || exit 1
    [ -f "$D/screen-add.js" ] || { echo "needs Herdr's machine dialogs"; exit 1; }
fi
python3 -I - "$D" <<'PY'
import json, sys, glob, os
d = sys.argv[1]
S, L = os.environ["S"], os.environ["L"]
t = json.load(open(L + "/themes/glyph.json"))
theme = {**t["colors"], "cursor": t["cursor"], **{f"ansi{i}": c for i, c in enumerate(t["ansi"])}}
lay = json.load(open(L + "/layouts/glyph.json"))
fake = open(S + "/harness/herdr-fake.js").read().replace("__ROLE__", os.environ.get("ROLE", "bar")).replace("__PANE__", os.environ.get("PANE", "p3")).replace("__ACTIVE__", os.environ.get("ACTIVE", "alpha/sp4"))
fake = fake.replace("__THEME__", json.dumps(theme)).replace("__LAYOUT__", json.dumps(lay)).replace("__COPIES__", "false")
open(d + "/herdr-fake.mjs", "w").write(fake)
open(d + "/kit-stub.mjs", "w").write(open(S + "/../../tools/kit-stub.mjs").read())
files = {os.path.basename(f): f for f in glob.glob(L + "/mods/glyph/*.js")}
if os.path.isfile(d + "/screens.js"):
    files.update({os.path.basename(f): f for f in glob.glob(d + "/screen*.js")})
    with open(d + "/kit-stub.mjs", "a") as kit:
        kit.write("\nexport const Scrollbar = { vertical: div }, TextView = {}, Popup = {};\n")
    with open(d + "/herdr-fake.mjs", "a") as app:
        app.write("\nexport const themes = () => [], fonts = () => [], telemetry = () => null, layoutOptions = () => ({}), layouts = () => [], playSound = () => {}, writeTextFile = () => {};\n")
for f in files.values():
    s = open(f).read()
    s = s.replace('from "herdr"', 'from "./herdr-fake.mjs"').replace('from "gpui-kit"', 'from "./kit-stub.mjs"').replace('from "gpui-base"', 'from "./kit-stub.mjs"')
    for name in files:
        s = s.replace('from "./%s"' % name, 'from "./%s.mjs"' % name[:-3])
    open(d + "/" + os.path.basename(f).replace(".js", ".mjs"), "w").write(s)
PY
[ $? = 0 ] || exit 1
cp "$S/logic/$1" "$D/test.mjs" || exit 1
cd "$D" && node test.mjs
