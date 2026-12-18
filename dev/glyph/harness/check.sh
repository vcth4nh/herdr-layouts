#!/bin/sh
# check.sh ROLE [PANE] [WIDTH] [TAG] [ACTIVE]: copies the look's mod, swaps Herdr's live data
# for the fixed sample, and runs `herdr-app check --print-spec` on that copy.
# Output: .local/harness/out/TAG.txt, put there whole once the check has ended. The copy is made
# in a folder of its own under .local/harness/run/, which goes when the run ends, however it
# ends: two runs at once never meet. ROLE is rail, bar, pane, menu, blank, transfer, goto, wants, history, awake, usage, files or filemenu; for menu, PANE
# is the tab's id, and for wants the state listed (blocked or done). ACTIVE is the project on show (sp9: one showing its empty page; bravo/sp7:
# one with a single tab, and the empty page that stands by behind it; golf/sp10: the home project of golf, a Windows
# machine, which Herdr calls "dana" after its folder).
# Env hooks pretend a state the check can't reach by itself: ROOM, DRAG, ARMED, FOLD, TUCK, PING, HOVER,
# SURE, COPIES, LISTED, PICK, CARRY, OUTSIDE, FIND, ADDRESS, DIRECT, BIG, TIMED, PLATFORM, LIFT, PAST, AWAKE, HELD, FAILED, USAGE, USAGE_TIME, VIEW, SWAP,
# for the Files panel TOP, OPEN, SHOW, WIDE, MENU, NAMING and BUSY (MENU, NAMING and BUSY for the
# transfer window too, by side) and OVER and GETTING, and for the menu SUBJECT, HOW and ON.
export S=$(cd "$(dirname "$0")/.." && pwd)
export L=$(cd "$S/../../glyph" && pwd)
ROLE=$1; PANE=${2:-p3}; WIDTH=${3:-160}; TAG=${4:-$ROLE}; ACTIVE=${5:-sp2}
mkdir -p "$S/.local/harness/run" "$S/.local/harness/out"
R=$(mktemp -d "$S/.local/harness/run/$TAG.XXXXXX") || exit 1
trap 'rm -rf "$R"' EXIT
trap 'exit 130' INT TERM HUP
D=$R/$TAG
mkdir -p "$D/mods/glyph" "$D/icons"
cp $L/mods/glyph/*.js $L/mods/glyph/mod.json "$D/"
cp -R $L/mods/glyph/icons "$D/mods/glyph/icons"
cp ~/.config/herdr-app/icons/*.svg "$D/icons/"
python3 -I - "$D" "$ROLE" "$PANE" "$WIDTH" "$ACTIVE" <<'PY' || { echo "check.sh: could not stage the mod (see above)"; exit 1; }
import json, sys, glob, os
d, role, pane, width, active = sys.argv[1:6]
S, L = os.environ["S"], os.environ["L"]
t = json.load(open(L + "/themes/glyph.json"))
theme = {**t["colors"], "cursor": t["cursor"], **{f"ansi{i}": c for i, c in enumerate(t["ansi"])}}
lay = json.load(open(L + "/layouts/glyph.json"))
lay["children"][0]["size"]["px"] = int(width)
# The Files panel is in the layout's panel, which the layout's file hides: shown, as the bar's
# button shows it, so that the panel reads as it starts.
def unhide(n):
    if isinstance(n, dict):
        if n.get("id") == "panel": n["hidden"] = False
        for c in n.get("children", []): unhide(c)
if role == "files": unhide(lay)
fake = open(S + "/harness/herdr-fake.js").read().replace("__ROLE__", role).replace("__PANE__", pane).replace("__ACTIVE__", active)
# COPIES=1: copies under way and one that failed, as the transfer window started them.
# COPIES=direct: one that goes directly from alpha to bravo, and the window's right side on bravo.
fake = fake.replace("__COPIES__", '"direct"' if os.environ.get("COPIES") == "direct" else "true" if os.environ.get("COPIES") else "false")
fake = fake.replace("__THEME__", json.dumps(theme)).replace("__LAYOUT__", json.dumps(lay))
# PLATFORM=linux or windows: the mod as on that system, in a window whose buttons the system
# does not draw.
if os.environ.get("PLATFORM"): fake = "globalThis.__platform = %s;\nglobalThis.__buttons = true;\n" % json.dumps(os.environ["PLATFORM"]) + fake
# PAST=none: no project was closed yet (the sample has four that were).
if os.environ.get("PAST") == "none": fake = "globalThis.__nopast = true;\n" + fake
# AWAKE=on, agent or off: how this computer is to be kept awake (shared glyph.awake; unset is off).
if os.environ.get("AWAKE"): fake = "globalThis.__awake = %s;\n" % json.dumps(os.environ["AWAKE"]) + fake
# USAGE_TIME=local or utc: the format picked by clicking a reset time.
if os.environ.get("USAGE_TIME"): fake += '\nSHARED["glyph.usage.timeFormat"] = %s;\n' % json.dumps(os.environ["USAGE_TIME"])
if os.environ.get("USAGE") == "agy":
    fake += '''
const agy = { ...P.claude, key: "antigravity", name: "Antigravity", icon: "icons/antigravity.svg" };
const active = PANES.find(p => p.focused);
active.program = TERMS.find(t => t.address === active.terminal).program = agy;
active.app = agy.key;
'''
# The Files panel's menu is opened with the number of a panel's menu, which a stand-in panel answers (below).
if role == "filemenu": fake = 'globalThis.__props = { role: "filemenu", panel: "harness", menu: 1, overlay: "ov1" };\n' + fake
open(d + "/herdr-fake.js", "w").write(fake)
for f in glob.glob(d + "/*.js"):
    if f.endswith("herdr-fake.js"): continue
    s = open(f).read().replace('from "herdr"', 'from "./herdr-fake.js"')
    # ROOM=n: pretend the tab strip was measured n wide (the check itself never lays out).
    if os.environ.get("ROOM"): s = s.replace("this.room = null;", "this.room = %d;" % int(os.environ["ROOM"]))
    # ARMED=tab: pretend a first close press landed on that tab (bar.js).
    if os.environ.get("ARMED") and f.endswith("/bar.js"):
        head = "this.armed = null;      // what a first close press was for"
        assert s.count(head) == 1
        s = s.replace(head, 'this.armed = { id: "%s", tab: "%s", at: Date.now() }; // what a first close press was for' % (os.environ["ARMED"], os.environ["ARMED"]))
    # FOLD=a,b: pretend those machines are folded (rail.js; "local" is this computer).
    if os.environ.get("FOLD") and f.endswith("/rail.js"):
        head = 'this.folded = JSON.parse(localStorage.getItem("folded") ?? "{}");'
        assert s.count(head) == 1
        s = s.replace(head, "this.folded = %s;" % json.dumps({("" if k == "local" else k): True for k in os.environ["FOLD"].split(",")}))
    # TUCK=a,b: pretend those projects are folded (rail.js; by id: sp1, alpha/sp4).
    if os.environ.get("TUCK") and f.endswith("/rail.js"):
        head = 'this.tucked = JSON.parse(localStorage.getItem("tucked") ?? "{}");'
        assert s.count(head) == 1
        s = s.replace(head, "this.tucked = %s;" % json.dumps({k: True for k in os.environ["TUCK"].split(",")}))
    # PING=1: the other machines have answered the rail: alpha in 38 ms, bravo in 270, charlie in
    # 640 and foxtrot in 1400. PING=name:ms,name:x: those answers instead, x for none in time.
    if os.environ.get("PING") and f.endswith("/rail.js"):
        head = "this.pings = {};"
        assert s.count(head) == 1
        said = "alpha:38,bravo:270,charlie:640,foxtrot:1400" if os.environ["PING"] == "1" else os.environ["PING"]
        s = s.replace(head, "this.pings = %s;" % json.dumps({k: [None if v == "x" else int(v)] for k, v in (p.split(":") for p in said.split(","))}))
    # HOVER=1: the pane header as under the pointer. SURE=1: a close clicked or chosen once (pane.js, menu.js).
    if os.environ.get("HOVER") and f.endswith("/pane.js"):
        assert s.count("this.hovered = false;") == 1
        s = s.replace("this.hovered = false;", "this.hovered = true;")
    if os.environ.get("SURE") and f.endswith("/pane.js"):
        assert s.count("this.sure = 0; //") == 1
        s = s.replace("this.sure = 0; //", "this.sure = Date.now(); //")
    if os.environ.get("SURE") and f.endswith("/menu.js"):
        assert s.count("this.sure = false; //") == 1 and s.count("this.at = 0;") == 1
        s = s.replace("this.sure = false; //", "this.sure = true; //").replace("this.at = 0;", "this.at = 2;")
    # FIND=words: the Go-to list, or the list of closed projects, with those words typed.
    # SURE=1: a first close press on the picked tab (goto.js).
    if os.environ.get("FIND") and (f.endswith("/goto.js") or f.endswith("/history.js")):
        assert s.count('this.filter = "";') == 1
        s = s.replace('this.filter = "";', "this.filter = %s;" % json.dumps(os.environ["FIND"]))
    if os.environ.get("SURE") and f.endswith("/goto.js"):
        assert s.count("this.sure = null;    //") == 1
        s = s.replace("this.sure = null;    //", "this.sure = { id: this.list().sel?.id, at: Date.now() }; //")
    # LISTED=1: the transfer window with its folders and the machines read (the check ends before
    # they answer). PICK=side:name,name: those rows picked. SURE=1: its arrow pressed once.
    # CARRY=x,y: the picked rows held and carried to that point of the window, over the other side.
    # CARRY=x,y:name: over that folder's row there. OUTSIDE=side:name: files from outside the
    # app dragged over that folder's row of that side (OUTSIDE=side: over the side's list).
    # With COPIES: how far the first copy is. DIRECT=1: it has learned that alpha can log in
    # to bravo (for ACTIVE alpha/sp4 with COPIES=direct); DIRECT=typed: and a password is typed (transfer.js).
    # FIND=side:word: that word typed in that side's find box (FIND=0:a|1:b: on both).
    # ADDRESS=side: that side's path field open; ADDRESS=side:bad: after a path that could
    # not be read. BIG=side (BIG=0,1: both): that side on a folder of 1200 entries, of which
    # 1000 are read. TIMED=1: how long the window took to draw, as a line at its foot (for
    # tools/speed.sh).
    if os.environ.get("LISTED") and f.endswith("/transfer.js") and role == "transfer":
        head = "    this.load(0, cx);\n    this.load(1, cx);\n"
        names = 'import { copies, listing,'
        assert s.count(head) == 1 and s.count(names) == 1
        seed = "    this.machines = globalThis.__fleet;\n"
        for i in os.environ.get("BIG", "").split(",") if os.environ.get("BIG") else []:
            seed += "    this.sides[%d].path = globalThis.__big(this.sides[%d].on);\n" % (int(i), int(i))
        # The folders as the window shows one it has read, its rows worked out.
        seed += "    this.sides.forEach((s, i) => { this.show(i, parse(globalThis.__list(s.on, s.path))); s.lenient = false; });\n"
        if os.environ.get("PICK"):
            i, picked = os.environ["PICK"].split(":", 1)
            seed += "    for (const n of %s) this.sides[%d].picked.add(n);\n" % (json.dumps(picked.split(",")), int(i))
            if os.environ.get("CARRY"):
                spot, _, row = os.environ["CARRY"].partition(":")
                x, y = spot.split(",")
                seed += '    this.hold = { side: %d, name: %s, was: true, x: 0, y: 0, kind: "carry", to: null, px: %d, py: %d };\n' % (int(i), json.dumps(picked.split(",")[0]), int(x), int(y))
                seed += '    this.under = { side: %d, name: %s, x: %d, y: %d };\n' % (1 - int(i), json.dumps(row or None), int(x), int(y))
        if os.environ.get("OUTSIDE"):
            side, _, row = os.environ["OUTSIDE"].partition(":")
            seed += '    this.outside = Date.now();\n    this.under = { side: %d, name: %s, x: 0, y: 0 };\n' % (int(side), json.dumps(row or None))
        if os.environ.get("DIRECT"):
            seed += '    this.routes.set("alpha\\nbravo", { asking: false, at: Date.now(), hops: globalThis.__hops });\n'
            if os.environ["DIRECT"] == "typed": seed += '    this.secret.set_value("sample");\n'
        # FIND=side:word: that word typed in that side's find box, which has the keyboard.
        if os.environ.get("FIND"):
            for one in os.environ["FIND"].split("|"):
                side, _, word = one.partition(":")
                seed += '    this.seek(%d, %s);\n    this.keyboard = { kind: "find", side: %d };\n    this.sides[%d].finding = true;\n' % (int(side), json.dumps(word), int(side), int(side))
        # ADDRESS=side: that side's path field open, with the keyboard; ADDRESS=side:bad, after
        # a path there that could not be read.
        if os.environ.get("ADDRESS"):
            side, _, how = os.environ["ADDRESS"].partition(":")
            seed += '    Object.assign(this.sides[%d], { editing: true, bad: %s });\n    this.sides[%d].address.set_value(this.sides[%d].path);\n    this.keyboard = { kind: "path", side: %d };\n' % (int(side), "true" if how == "bad" else "false", int(side), int(side), int(side))
        # MENU=side:name,name: the right-click menu open on those rows of that side; MENU=side:.
        # on its folder on show. NAMING=side:file or side:folder: a new file's or folder's name
        # field on top of that side's list; NAMING=side:rename:name: that row's name as a field;
        # :bad after either, after a name that can't be one. BUSY=side:name: a script at work on
        # that row.
        if os.environ.get("MENU"):
            side, _, picked = os.environ["MENU"].partition(":")
            seed += '    this.menu = { n: 1, side: %d, kind: %s, items: %s.map((name) => ({ name })) };\n' % (int(side), json.dumps("top" if picked == "." else "file"), json.dumps([] if picked == "." else picked.split(",")))
        if os.environ.get("NAMING"):
            side, verb, *rest = os.environ["NAMING"].split(":")
            bad = "true" if "bad" in rest else "false"
            at = "this.sides[%d]" % int(side)
            if verb == "rename":
                name = json.dumps([r for r in rest if r != "bad"][0])
                seed += '    this.naming = { side: %d, verb: "rename", on: %s.on, top: %s.path, name: %s, path: join(%s.path, %s), since: 0, bad: %s, busy: false };\n    this.namer.set_value(%s);\n' % (int(side), at, at, name, at, name, bad, name)
            else: seed += '    this.naming = { side: %d, verb: %s, on: %s.on, top: %s.path, kind: %s, since: 0, bad: %s, busy: false };\n' % (int(side), json.dumps(verb), at, at, json.dumps("d" if verb == "folder" else "f"), bad)
        if os.environ.get("BUSY"):
            side, _, name = os.environ["BUSY"].partition(":")
            seed += '    this.busy.set(this.spot(this.sides[%d].on, join(this.sides[%d].path, %s)), "delete");\n' % (int(side), int(side), json.dumps(name))
        s = s.replace(head, seed).replace(names, 'import { parse, copies, listing,')
        if os.environ.get("TIMED"):
            draw = "  render(cx) {\n    this.act(cx);\n"
            assert s.count(draw) == 1
            s = s.replace(draw, "  render(cx) {\n    const at = Date.now(), el = this.drawn(cx);\n    return el.child(div().child(`render ${Date.now() - at} ms`));\n  }\n\n  drawn(cx) {\n    this.act(cx);\n")
        if os.environ.get("SURE"):
            assert s.count("this.armed = 0;     //") == 1
            s = s.replace("this.armed = 0;     //", "this.armed = Date.now(); //")
        if os.environ.get("COPIES"):
            assert s.count("this.meters = {};   //") == 1
            s = s.replace("this.meters = {};   //", 'this.meters = { t90: { line: "stock-2026-11.parquet 42% 59MB 11.2MB/s 00:07 ETA", pct: 42, speed: "11.2MB/s", eta: "00:07" }, t91: { line: "trace-retry.log 17% 1MB 9.8MB/s 00:01 ETA", pct: 17, speed: "9.8MB/s", eta: "00:01" }, "alpha/t93": { line: "trace-retry.log 17% 1MB 9.8MB/s 00:01 ETA", pct: 17, speed: "9.8MB/s", eta: "00:01" } }; //')
    # The Files panel (files.js). LISTED=1: its folder read, and git's state there. TOP=path:
    # on that folder, gone to by hand (one that is not there: the folder can't be read).
    # OPEN=a,b: those folders open, by their way down. FIND=word: that word in the find box,
    # with git's list of files read. ADDRESS=1: the path field open; ADDRESS=bad: after a path
    # that could not be read. SHOW=path: that file on show under the tree (by its way down);
    # WIDE=1 with the whole panel. OUTSIDE=path: files from outside the app over that folder's
    # row, OUTSIDE=. over the tree. TIMED=1: how long it took to draw, as a line at its foot.
    if os.environ.get("LISTED") and f.endswith("/files.js") and role == "files":
        head = "    this.ticking = cx.timer.every(1000, (cx) => this.tick(cx));\n    cx.spawn(async (cx) => this.follow(cx));\n"
        assert s.count(head) == 1
        top = os.environ.get("TOP")
        seed = "    this.ticking = cx.timer.every(1000, (cx) => this.tick(cx));\n    {\n"
        seed += "      const at = where(), top = %s ?? at.cwd, on = at.on;\n" % json.dumps(top)
        seed += "      this.ctx = at;\n      this.top = { on, path: top, home: \"\" };\n      this.away = top !== at.cwd;\n"
        seed += ("      const take = (path) => {\n"
                 "        const out = globalThis.__list(on, path), k = this.spot(on, path);\n"
                 "        if (out === null) { this.dirs.set(k, { entries: [], more: false, error: `can't cd to ${path}`, loading: false }); return null; }\n"
                 "        const got = parse(out);\n"
                 "        this.dirs.set(k, { entries: got.entries, more: got.more, error: null, loading: false });\n"
                 "        return got;\n"
                 "      };\n"
                 "      const got = take(top);\n"
                 "      if (got) this.top.home = got.home;\n")
        for rel in [r for r in os.environ.get("OPEN", "").split(",") if r]:
            seed += "      this.open.add(%s);\n      take(join(top, %s));\n" % (json.dumps(rel), json.dumps(rel))
        seed += ("      const pre = globalThis.__fileGit([\"rev-parse\", \"--show-prefix\"], { cwd: top, on });\n"
                 "      if (pre.code === 0) this.git = gitState(pre.stdout.trim(), globalThis.__fileGit([\"status\"], { cwd: top, on }).stdout);\n"
                 "      this.sift();\n")
        if os.environ.get("FIND"):
            seed += ("      const ls = globalThis.__fileGit([\"ls-files\"], { cwd: top, on });\n"
                     "      this.listed(ls.code === 0 ? ls.stdout.split(\"\\0\").filter(Boolean) : globalThis.__fileWalk(on, top), ls.code === 0 ? \"git\" : \"walk\");\n"
                     "      this.seek(%s);\n      this.finding = true;\n      this.keyboard = \"find\";\n" % json.dumps(os.environ["FIND"]))
        if os.environ.get("ADDRESS"):
            seed += "      Object.assign(this, { editing: true, bad: %s, keyboard: \"path\" });\n      this.address.set_value(top);\n" % ("true" if os.environ["ADDRESS"] == "bad" else "false")
        if os.environ.get("SHOW"):
            seed += "      this.file = join(top, %s);\n      this.page = this.paper(this.file.split(\"/\").pop(), globalThis.__fileText(on, this.file));\n" % json.dumps(os.environ["SHOW"])
            if os.environ.get("WIDE"): seed += "      this.wide = true;\n"
        if os.environ.get("OUTSIDE"):
            spot = os.environ["OUTSIDE"]
            seed += "      this.outside = Date.now();\n      this.under = { at: %s, x: 0, y: 0 };\n" % ("top" if spot == "." else "join(top, %s)" % json.dumps(spot))
        # MENU=path: the right-click menu open on that row (MENU=.: on the tree's empty part);
        # MENU=a,b: open on several picked rows, about all of them.
        # NAMING=file:folder or folder:folder: a new file's or folder's name field in that
        # folder (. for the folder on show); NAMING=rename:path: that row's name as a field;
        # :bad after either, after a name that can't be one. BUSY=path: a script at work on that row.
        if os.environ.get("MENU"):
            m = os.environ["MENU"]
            paths = [] if m == "." else m.split(",")
            kind = "top" if m == "." else "many" if len(paths) > 1 else "file"
            seed += "      this.menu = { n: 1, kind: %s, path: %s, items: %s.map((r) => ({ name: r.split(\"/\").pop(), rel: r, path: join(top, r) })) };\n" % (json.dumps(kind), "top" if m == "." else "join(top, %s)" % json.dumps(paths[0]), json.dumps(paths))
        if os.environ.get("NAMING"):
            verb, where, *how = os.environ["NAMING"].split(":")
            at = "top" if where == "." else "join(top, %s)" % json.dumps(where)
            if verb == "rename": seed += "      this.naming = { verb: \"rename\", path: %s, dir: folderOf(%s), name: base(%s), kind: \"file\", since: 0, busy: false };\n      this.namer.set_value(base(%s));\n" % (at, at, at, at)
            else: seed += "      this.naming = { verb: %s, dir: %s, kind: %s, since: 0, busy: false };\n" % (json.dumps(verb), at, json.dumps("d" if verb == "folder" else "f"))
            seed += "      this.naming.bad = %s;\n      this.sift();\n" % ("true" if how == ["bad"] else "false")
        if os.environ.get("BUSY"): seed += "      this.busy.set(join(top, %s), \"delete\");\n" % json.dumps(os.environ["BUSY"])
        # PICK=a,b: those rows picked, by their way down (in the tree or among the files found);
        # PICK=*: every row of the tree. CARRY=a: the rows picked carried by that row's hold, as
        # Herdr's drag carries them.
        if os.environ.get("PICK") == "*": seed += "      for (const r of this.rows()) if (r.kind === \"row\" && !r.ghost) this.picked.add(r.path);\n"
        elif os.environ.get("PICK"): seed += "      for (const r of %s) this.picked.add(join(top, r));\n" % json.dumps(os.environ["PICK"].split(","))
        if os.environ.get("CARRY"): seed += "      this.hold = { path: join(top, %s), was: true, x: 0, y: 0, kind: \"carry\", to: null };\n" % json.dumps(os.environ["CARRY"])
        # With ACTIVE alpha/sp4, the panel shows a folder of another machine, whose rows can be
        # downloaded: CARRY then draws the head as the place to let go, OVER=1 with the pointer
        # over it. GETTING=n: n downloads from that machine are starting.
        if os.environ.get("OVER"): seed += "      this.over = true;\n"
        if os.environ.get("GETTING"): seed += "      this.getting = %d;\n" % int(os.environ["GETTING"])
        seed += "    }\n"
        s = s.replace(head, seed)
        if os.environ.get("TIMED"):
            draw = "  render(cx) {\n    this.noticed(cx);\n"
            assert s.count(draw) == 1
            s = s.replace(draw, "  render(cx) {\n    const at = Date.now(), el = this.drawn(cx);\n    return el.child(div().child(`render ${Date.now() - at} ms`));\n  }\n\n  drawn(cx) {\n    this.noticed(cx);\n")
    # The Files panel's menu (filemenu.js), answered by a stand-in panel. SUBJECT=file, dir,
    # top or found: on a file's row, a folder's row, the tree's empty part or a file found;
    # many and row below.
    # HOW=trash, recycle, gone or unlink: a trash on this computer, Windows' Recycle Bin, none,
    # or the row is a link; HOW=wait: what the row is not known yet. SURE=1: Delete chosen once.
    if role == "filemenu" and f.endswith("/filemenu.js"):
        kind = os.environ.get("SUBJECT", "file"); how = os.environ.get("HOW", "trash")
        api = "/Users/me/code/inventory-and-order-reports/services/api"
        subject = {"file": ("file", "import.py"), "dir": ("dir", "tests"), "top": ("top", ""), "found": ("file", "src/importer.py"), "row": ("file", "import.py"), "many": ("top", "")}[kind]
        rec = {"n": 1, "on": None, "top": api, "kind": subject[0], "rel": subject[1], "path": api + ("/" + subject[1] if subject[1] else ""), "name": subject[1].split("/")[-1] or "api", "from": "found" if kind == "found" else "tree",
               "what": None if how == "wait" else "l" if how == "unlink" else "d" if subject[0] != "file" else "f"}
        # SUBJECT=many: three picked rows, a folder among them, and for HOW=unlink a link too.
        # SUBJECT=row: a file's row of the transfer window, whose first row copies it to the other side.
        if kind == "many":
            rec.update({"kind": "many", "what": None, "items": [{"name": n, "rel": n, "path": api + "/" + n, "dir": d, "what": None if how == "wait" else w} for n, d, w in (("import.py", False, "f"), ("tests", True, "d"), ("suppliers.csv", False, "l" if how == "unlink" else "f"))]})
        if kind == "row": rec.update({"flat": True, "send": {"icon": "arrow-right", "label": "Copy to acme-shop-backend on alpha"}})
        # ON=name: the menu's host shows a folder of that machine, whose rows can be downloaded.
        if os.environ.get("ON"): rec["on"] = os.environ["ON"]
        s += "\n{\n  Object.assign(LOCAL, { trash: %s, show: win()?.platform === \"windows\" ? \"explorer\" : \"open\", known: Promise.resolve(), done: true });\n" % json.dumps({"trash": "trash", "recycle": "recycle"}.get(how, "trash" if how in ("unlink", "wait") else None))
        s += "  const rec = %s;\n  rec.rows = rowsFor(rec);\n  rec.known = Promise.resolve();\n" % json.dumps(rec)
        s += "  PANELS.set(\"harness\", { menuOf: (n) => (n === 1 ? rec : null), chose: () => true, menuGone() {} });\n}\n"
        if os.environ.get("SURE"):
            assert s.count("this.sure = false; // Delete chosen once") == 1
            s = s.replace("this.sure = false; // Delete chosen once", "this.sure = true; // Delete chosen once")
    # LIFT=kind:id:over: pretend a project (kind space, by id), a machine (kind machine, by
    # name, local for this computer) or a tab (kind tab, by id) is dragged in the rail, over
    # that project, machine or tab (rail.js).
    if os.environ.get("LIFT") and f.endswith("/rail.js"):
        kind, i, over = os.environ["LIFT"].split(":")
        local = lambda x: "" if kind == "machine" and x == "local" else x
        head = "    const h = this.held;\n    if (h && (JSON"
        assert s.count(head) == 1
        s = s.replace(head, "    if (!this.held) { this.hold(%s, %s, { position: { y: 0 } }); Object.assign(this.held, { moved: true, over: %s }); }\n%s" % (json.dumps(kind), json.dumps(local(i)), json.dumps(local(over)), head))
    # HELD=1: a hold that started well is running, keeping this computer awake. FAILED=1: the
    # last hold did not hold, as when caffeinate can't start (awake.js).
    if (os.environ.get("HELD") or os.environ.get("FAILED")) and f.endswith("/awake.js"):
        head = "const beat = { holds: new Set(), next: 0, failed: null, using: 0, round: 0 };"
        assert s.count(head) == 1
        held = "[{ at: Date.now(), ok: true, round: 0 }]" if os.environ.get("HELD") else ""
        failed = json.dumps("caffeinate: program not found") if os.environ.get("FAILED") else "null"
        s = s.replace(head, "const beat = { holds: new Set(%s), next: 0, failed: %s, using: 0, round: 0 };" % (held, failed))
    # USAGE=1: the agents' plan usage as read before the check, which reads nothing: one Claude
    # account (5 hours 9, week 92, Fable 81, its record 2 minutes old) and one Codex account (week
    # 4, its record 3 hours old), both on this computer, each with its login's email, and alpha
    # logged in to both with no record of its own. USAGE=low: all under 80. USAGE=full:
    # Claude's week at 100. USAGE=capped: Claude's 5 hours at 100, starting over in 2h 13m.
    # USAGE=two: and a second Claude account, read on bravo. USAGE=agy: an Antigravity tab
    # and its two model groups. USAGE=none: nothing read (usage.js).
    # The emails are made up. VIEW=all: the popup as if every machine's accounts had been picked.
    # SWAP=1: the popup as with the cswap mod installed.
    if os.environ.get("SWAP") and f.endswith("/usage.js"):
        head = "this.swap = false; // the cswap mod is installed"
        assert s.count(head) == 1
        s = s.replace(head, "this.swap = true;")
    if os.environ.get("VIEW") and f.endswith("/usage.js"):
        head = "this.chosen = null;"
        assert s.count(head) == 1
        s = s.replace(head, "this.chosen = %s;" % json.dumps(os.environ["VIEW"]))
    if os.environ.get("USAGE") and f.endswith("/usage.js"):
        head = "export const reads = new Map();"
        assert s.count(head) == 1
        how = os.environ["USAGE"]
        week, fable = {"low": (42, 35), "full": (100, 81)}.get(how, (92, 81))
        m, h, d = 60000, 3600000, 86400000
        five, fiveIn = (100, 2 * h + 13 * m) if how == "capped" else (9, 57 * m)
        lim = lambda key, name, span, used, ms, model="null": '{ key: "%s", name: "%s", span: %d, used: %g, resets: Date.now() + %d, model: %s }' % (key, name, span, used, ms, model)
        dana, lee, sam = '{ email: "dana@example.com", id: "org-1" }', '{ email: "lee@example.org", id: "acct-7" }', '{ email: "sam@example.net", id: "org-3" }'
        rec = lambda frm, agent, on, ago, limits, who: '{ from: "%s", agent: "%s", on: "%s", at: Date.now() - %d, limits: [%s], who: %s }' % (frm, agent, on, ago, ", ".join(limits), who)
        place = lambda kept, logins: '{ asked: Date.now(), busy: false, how: "sh", seq: 0, kept: { %s }, logins: { %s } }' % (", ".join("%s: %s" % kv for kv in kept), ", ".join("%s: %s" % kv for kv in logins))
        seen = [] if how == "none" else [("", place([
            ("ccstatusline", rec("ccstatusline", "claude", "", 2 * m, [lim("5h", "5 hours", 300, five, fiveIn), lim("week", "Week", 10080, week, 2 * d + 3 * h), lim("week:Fable", "Fable", 10080, fable, 2 * d + 3 * h, '"Fable"')], dana)),
            ("codex", rec("codex", "codex", "", 3 * h, [lim("week", "Week", 10080, 4, 5 * d)], lee))], [("claude", dana), ("codex", lee)])),
            ("alpha", place([], [("claude", dana), ("codex", lee)]))]
        if how == "two": seen.append(("bravo", place([("statusline", rec("statusline", "claude", "bravo", 40 * m, [lim("5h", "5 hours", 300, 30, 3 * h + 10 * m), lim("week", "Week", 10080, 15, 4 * d)], sam))], [("claude", sam)])))
        s = s.replace(head, "export const reads = new Map([%s]);" % ", ".join('["%s", %s]' % kv for kv in seen))
        if how == "agy":
            s += '''
const sample = (window, remaining_fraction, hours) => ({
  window, remaining_fraction, reset_time: hours ? new Date(Date.now() + hours * 3600000).toISOString() : null,
});
const groups = [
  { name: "Gemini Models", buckets: [sample("weekly", 0.15, 72), sample("5h", 1)] },
  { name: "Claude and GPT models", buckets: [sample("weekly", 0.75, 96), sample("5h", 0.625, 1)] },
];
const report = JSON.stringify({ status: "SUCCESS", command: { name: "usage", data: { groups } } });
reads.get("").kept.agy = { ...fromAgy(report, Date.now()), from: "agy", on: "", who: null };
'''
    # DRAG=from:to[:nowidths]: pretend a tab is held and has been moved (bar.js only).
    if os.environ.get("DRAG") and f.endswith("/bar.js"):
        parts = os.environ["DRAG"].split(":"); F, T = int(parts[0]), int(parts[1])
        W = "null" if len(parts) > 2 else "tabs.map((c, i) => (c.title ? rest(c) + widths[i] : c.active ? 61 : 32))"
        head = "    const d = this.drag;\n    const dragging = Boolean(d?.moved) && !d.dropped;\n"
        assert s.count(head) == 1 and s.count("    const chip = (c, i) => {\n") == 1
        s = s.replace(head, "    let d = this.drag;\n    let dragging = false;\n")
        s = s.replace("    const chip = (c, i) => {\n", "    d = { id: tabs[%d].id, from: %d, to: %d, moved: true, dropped: false, away: 0, at: now, order: \"\", widths: %s };\n    dragging = true;\n    const chip = (c, i) => {\n" % (F, F, T, W))
    open(f, "w").write(s)
PY
( herdr-app check "$D" --print-spec > "$R/out.txt" 2>&1; echo "exit=$?" >> "$R/out.txt" ) & pid=$!
i=0; while kill -0 $pid 2>/dev/null && [ $i -lt 60 ]; do sleep 0.5; i=$((i+1)); done
kill -0 $pid 2>/dev/null && { echo "HUNG: killing"; kill $pid; }
mv "$R/out.txt" "$S/.local/harness/out/$TAG.txt"
tail -3 "$S/.local/harness/out/$TAG.txt" | cut -c1-600
