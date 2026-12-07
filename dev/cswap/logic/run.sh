#!/bin/sh
# run.sh TEST.mjs: copies the mod next to stub modules (the shared tools/kit-stub.mjs, the
# harness's herdr-fake.js and sample.js) and runs a node test on it, in a folder of its own
# under .local/logic/, which goes when the run ends, however it ends.
export S=$(cd "$(dirname "$0")/.." && pwd)
export L=$(cd "$S/../../cswap" && pwd)
mkdir -p "$S/.local/logic"
D=$(mktemp -d "$S/.local/logic/run.XXXXXX") || exit 1
trap 'rm -rf "$D"' EXIT
trap 'exit 130' INT TERM HUP
python3 -I - "$D" <<'PY'
import json, sys, glob, os
d = sys.argv[1]
S, L = os.environ["S"], os.environ["L"]
theme = json.load(open(S + "/harness/theme.json"))
open(d + "/herdr-fake.mjs", "w").write(open(S + "/harness/herdr-fake.js").read().replace("__THEME__", json.dumps(theme)).replace("__ACTIVE__", ""))
open(d + "/kit-stub.mjs", "w").write(open(S + "/../../tools/kit-stub.mjs").read())
open(d + "/sample.mjs", "w").write(open(S + "/harness/sample.js").read())
for f in glob.glob(L + "/mods/cswap/*.js"):
    s = open(f).read()
    s = s.replace('from "herdr"', 'from "./herdr-fake.mjs"').replace('from "gpui-kit"', 'from "./kit-stub.mjs"').replace('from "gpui-base"', 'from "./kit-stub.mjs"')
    s = s.replace('from "./data.js"', 'from "./data.mjs"')
    open(d + "/" + os.path.basename(f).replace(".js", ".mjs"), "w").write(s)
PY
[ $? = 0 ] || exit 1
cp "$S/logic/$1" "$D/test.mjs" || exit 1
cd "$D" && node test.mjs
