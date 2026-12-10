#!/bin/sh
# check.sh [TAG] [ACTIVE]: copies the mod, swaps Herdr's live data for the fixed sample
# (herdr-fake.js) and what cswap would have printed there (sample.js), and runs
# `herdr-app check --print-spec` on that copy. Output: .local/harness/out/TAG.txt, put there
# whole once the check has ended. The copy is made in a folder of its own under
# .local/harness/run/, which goes when the run ends, however it ends.
# ACTIVE is the machine whose project is on show ("" for this computer, the default).
# Env hooks pretend a state the check can't reach by itself:
#   VIEW=all        the view of every machine, as if someone had picked it
#   USAGE_TIME=local or utc   the saved reset timer format (time left when unset)
#   READ=a,b        only those machines have answered ("local" for this computer, "none"
#                   for no machine); the others are being asked
#   FAILED=name     that machine never answered ("local" for this computer)
#   EMPTY=name      cswap keeps no account on that machine
#   SWITCH=name:n   that machine is switching to its account in slot n
#   ALONE=1         Herdr lists this computer only
#   MANY=1          this computer's cswap keeps nine accounts
#   LISTS=file      what real machines printed, as tools/read-pass.sh kept it, in place of the
#                   sample: the picture then holds real emails, so it stays under .local/
S=$(cd "$(dirname "$0")/.." && pwd)
export S
L=$(cd "$S/../../cswap" && pwd)
export L
TAG=${1:-here}; ACTIVE=${2:-}
mkdir -p "$S/.local/harness/run" "$S/.local/harness/out"
R=$(mktemp -d "$S/.local/harness/run/$TAG.XXXXXX") || exit 1
trap 'rm -rf "$R"' EXIT
trap 'exit 130' INT TERM HUP
D=$R/cswap
mkdir -p "$D"
cp "$L"/mods/cswap/*.js "$L/mods/cswap/mod.json" "$D/"
cp -R "$L/mods/cswap/icons" "$D/icons"
cp "$S/harness/sample.js" "$D/sample.js"
python3 -I - "$D" "$ACTIVE" <<'PY' || { echo "check.sh: could not stage the mod (see above)"; exit 1; }
import json, os, sys
d, active = sys.argv[1:3]
S = os.environ["S"]
# The mod follows whatever theme is on. The pictures are drawn in Herdr's own: theme.json is
# what theme() gave a mod under a bare `herdr-app check` (herdr-app 0.1.20).
theme = json.load(open(S + "/harness/theme.json"))
fake = open(S + "/harness/herdr-fake.js").read().replace("__THEME__", json.dumps(theme)).replace("__ACTIVE__", active)
fake = "globalThis.__checking = true;\n" + fake
if os.environ.get("ALONE"): fake = "globalThis.__alone = true;\n" + fake
if os.environ.get("USAGE_TIME"): fake += '\nsetShared("glyph.usage.timeFormat", %s);\n' % json.dumps(os.environ["USAGE_TIME"])
open(d + "/herdr-fake.js", "w").write(fake)
env = lambda k: os.environ.get(k, "")
local = lambda name: "" if name == "local" else name
for name in ("data.js", "main.js"):
    s = open(d + "/" + name).read().replace('from "herdr"', 'from "./herdr-fake.js"')
    if name == "main.js" and env("VIEW"):
        head = 'this.chosen = null; // the view someone picked, "here" or "all": null until then'
        assert s.count(head) == 1
        s = s.replace(head, "this.chosen = %s;" % json.dumps(env("VIEW")))
    if name == "data.js":
        # What was read, as the mod's own parse() and take() keep it.
        seed = ['import { lists, row, DANA, LEE, SAM, USED } from "./sample.js";', "{", "  const said = %s, now = Date.now();" % (open(env("LISTS")).read() if env("LISTS") else "lists()")]
        if env("MANY"):
            seed.append('  said[""] = JSON.stringify({ schemaVersion: 1, accounts: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => row(n, { ...[DANA, LEE, SAM][n % 3], email: `team${n}@example.com`, org: `org-${n}` }, [USED.dana, USED.lee, USED.sam][n % 3](), { active: n === 1, age: 40 })) });')
        if env("EMPTY"): seed.append("  said[%s] = JSON.stringify({ schemaVersion: 1, accounts: [] });" % json.dumps(local(env("EMPTY"))))
        only = json.dumps([local(n) for n in env("READ").split(",") if n != "none"]) if env("READ") else "Object.keys(said)"
        seed.append("  for (const on of %s) take(state(on), parse(said[on], now), now);" % only)
        seed.append("  for (const on of Object.keys(said)) if (state(on).accounts === null) Object.assign(state(on), { asked: now, busy: true });")
        if env("FAILED"): seed.append('  Object.assign(state(%s), { asked: now, busy: false, accounts: null, none: false, at: null, failed: "the machine is unreachable" });' % json.dumps(local(env("FAILED"))))
        if env("SWITCH"):
            on, n = env("SWITCH").split(":")
            seed.append("  { const s = state(%s); s.switching = key(s.accounts.find((a) => a.number === %d)); }" % (json.dumps(local(on)), int(n)))
        seed.append("}")
        s += "\n" + "\n".join(seed) + "\n"
    open(d + "/" + name, "w").write(s)
PY
( herdr-app check "$D" --print-spec > "$R/out.txt" 2>&1; echo "exit=$?" >> "$R/out.txt" ) & pid=$!
i=0; while kill -0 $pid 2>/dev/null && [ $i -lt 60 ]; do sleep 0.5; i=$((i+1)); done
kill -0 $pid 2>/dev/null && { echo "HUNG: killing"; kill $pid; }
mv "$R/out.txt" "$S/.local/harness/out/$TAG.txt"
grep -c 'check passed' "$S/.local/harness/out/$TAG.txt" | sed 's/^0$/check FAILED/; s/^1$/check passed/'
grep -i 'error\|interrupted\|check failed' "$S/.local/harness/out/$TAG.txt" | head -5 | cut -c1-400
