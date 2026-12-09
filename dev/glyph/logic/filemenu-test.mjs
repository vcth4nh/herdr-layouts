// The Files panel's right-click menu (filemenu.js) and what it does to files through the
// panel (files.js): the rows each place gets, the words of Delete, the name rules, every
// script's exact text, the sh scripts run for real under dash and bash as sh against a
// folder of their own, and the panel and the menu together, against the fake fleet and then
// against that real folder.
// Run: ACTIVE=sp2 sh logic/run.sh filemenu-test.mjs
import { Files } from "./files.mjs";
import { FileMenu, rowsFor, deleteWords, nameProblem, stem, relOf, inside, isHome, fileUri, reason, LOCAL, MENU_W, panelOf, shMake, shRename, shRemove, shWhat, shShow, psMake, psRename, psRemove, psWhat, psShow } from "./filemenu.mjs";
import { find } from "./data.mjs";
import { byId, walk, focusHandle, FOCUS as KEYBOARD } from "./kit-stub.mjs";
import { CALLS, ASKS, layout } from "./herdr-fake.mjs";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync, lstatSync, readdirSync, symlinkSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) { passed++; if (process.env.SAY) console.log("ok:", what.split(": got")[0]); } else { failed++; console.log("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const timers = [], waits = [];
const clipboard = [];
// The panel Herdr draws again after it asked to be (cx.notify): a menu's choice is done from its draw.
let drawing = null, dirty = false;
const cx = {
  notify() { dirty = true; }, stop_propagation() {}, spawn(fn) { return Promise.resolve().then(() => fn(cx)); },
  timer: { every(ms) { return { ms, cancel() {} }; }, after(ms, fn) { timers.push(fn); waits.push(ms); } },
  focus_handle: () => focusHandle(),
  write_to_clipboard(text) { clipboard.push(text); },
};
KEYBOARD.cx = cx;
const settled = () => new Promise((r) => setTimeout(r, 10));
// A timer of no wait runs at once, as Herdr runs it before the next frame.
const calm = async (n = 4) => {
  for (let i = 0; i < n; i++) {
    await settled();
    if (dirty && drawing) { dirty = false; drawing.render(cx); }
    for (let k = waits.length - 1; k >= 0; k--) if (waits[k] === 0 && timers[k]) { const t = timers[k]; timers[k] = null; t(cx); }
  }
};
const said = () => CALLS.filter((c) => c[0] === "notify").map((c) => [c[1].level, c[1].title, c[1].body ?? null]);
const text = (node) => { const out = []; const go = (n) => { for (const c of n.children) { if (typeof c === "string") out.push(c); else if (c?.__node) go(c.__node); } }; go(node); return out.join(" "); };
const icons = (node) => { const out = []; walk({ __node: node }, (n) => { if (n.kind === "svg") out.push(n.arg.split("/").pop().replace(".svg", "")); }); return out; };
const T = { accent: "#cba6f7", peach: "#fab387", red: "#f38ba8", input: "#45475a" };

// ---- What a menu has, by where it opens -------------------------------------------------
{
  const local = { show: "open" };
  const verbs = (s, l = local, system = "macos") => rowsFor(s, l, system).map((r) => r.verb + (r.rule ? "|" : ""));
  eq(verbs({ kind: "file", on: null }), ["file", "folder", "rename|", "copy", "relative", "show", "delete|"], "a file's row: new things, then rename, both paths and the file manager, then Delete last after a rule");
  eq(verbs({ kind: "dir", on: null }), ["file", "folder", "into|", "rename", "copy", "show", "delete|"], "a folder's row: new things inside it, go into it, rename, its path, the file manager, Delete");
  eq(verbs({ kind: "top", on: null }), ["file", "folder", "copy|", "show"], "the tree's empty part and the way down: new things, the path, the file manager");
  eq(verbs({ kind: "file", on: "alpha" }), ["file", "folder", "rename|", "copy", "relative", "download", "delete|"], "another machine: no file manager row, rather than a grey one, and Download in its place (download-test.mjs)");
  eq(verbs({ kind: "file", on: null }, { show: null }, "linux"), ["file", "folder", "rename|", "copy", "relative", "delete|"], "a computer without a file manager to ask: none either");
  const label = (system) => rowsFor({ kind: "file", on: null }, local, system).find((r) => r.verb === "show").label;
  eq([label("macos"), label("windows"), label("linux")], ["Show in Finder", "Show in Explorer", "Show in file manager"], "the file manager by its name on each system");
  eq(rowsFor({ kind: "file", on: null }, local, "macos").map((r) => [r.icon, r.label]), [["file-plus", "New file"], ["folder-plus", "New folder"], ["pen", "Rename"], ["copy", "Copy path"], ["copy", "Copy relative path"], ["reveal", "Show in Finder"], ["trash", "Delete"]], "each row: an icon and a few words");
  eq(rowsFor({ kind: "file", on: null }, local).filter((r) => r.twice).map((r) => r.verb), ["delete"], "only Delete takes two choices");
  eq(MENU_W, 260, "the menu is 260px wide");
}

// ---- What Delete says it will do, and then does ----------------------------------------
{
  const L = (trash, done = true) => ({ trash, done });
  const w = (rec, l) => { const d = deleteWords(rec, l); return [d.ready, d.how, d.label]; };
  eq(w({ on: null, what: null }, L("trash")), [false, null, "Delete"], "before the panel knows what the row is: nothing said, nothing done");
  eq(w({ on: null, what: "f" }, L("trash", false)), [false, null, "Delete"], "nor before it knows whether this computer has a trash");
  eq(w({ on: null, what: "f" }, L("trash")), [true, "trash", "Again to move it to the Trash"], "a Mac's trash");
  eq(w({ on: null, what: "d" }, L("gio")), [true, "gio", "Again to move it to the Trash"], "Linux's trash, a folder too");
  eq(w({ on: null, what: "f" }, L("recycle")), [true, "recycle", "Again to move it to the Recycle Bin"], "Windows' Recycle Bin");
  eq(w({ on: null, what: "f" }, L(null)), [true, "gone", "Again to delete it for good"], "no trash on this computer: for good, in those words");
  eq(w({ on: null, what: "d" }, L(null)), [true, "gone", "Again to delete it for good, and all that is in it"], "a folder for good: and all that is in it");
  eq(w({ on: "alpha", what: "d" }, L("trash")), [true, "gone", "Again to delete it for good, and all that is in it"], "another machine has no trash of glyph's: for good");
  eq(w({ on: "alpha", what: "f" }, L("trash", false)), [true, "gone", "Again to delete it for good"], "and does not wait for this computer's");
  eq(w({ on: null, what: "l" }, L("trash")), [true, "unlink", "Again to remove the link"], "a link is removed as a link, never put in a trash");
  eq(w({ on: null, what: "gone" }, L("trash")), [true, "none", "It is not there any more"], "gone by then: says so, and does nothing");
  eq(w({ on: "alpha", what: { why: "src is a link: go into it to change what is in it" } }, L(null)), [true, "none", "src is a link: go into it to change what is in it"], "under a link: says why, and does nothing");
}

// ---- Names ------------------------------------------------------------------------------
{
  const n = (t, o = {}) => { const r = nameProblem(t, o); return r.why ?? (r.empty ? "empty" : r.parts.join("|")); };
  eq([n(""), n("   "), n("notes.md"), n("  a b.txt  ")], ["empty", "empty", "notes.md", "a b.txt"], "nothing typed gives up; spaces around a name go");
  eq(n("notes/today.md", { nested: true }), "notes|today.md", "a new name with / makes the folders on the way");
  eq(n("notes/", { nested: true }), "notes", "one / at its end is dropped");
  eq(n("a/b", {}), "A name can't have / in it", "a rename takes no /");
  eq([n("/etc/x", { nested: true }), n("../x", { nested: true }), n("a/../../x", { nested: true }), n("a//b", { nested: true }), n("./x", { nested: true }), n("~/x", { nested: true })],
    ["A path from the top of the disk leads out of this folder", ".. leads out of this folder", ".. leads out of this folder", "A name can't be empty", ". is this folder, not a name", "~ is home, not a name here"], "never a path that leads out of the folder");
  eq([n(".."), n("."), n("a\nb"), n("x".repeat(256)), n("é".repeat(128))], [".. leads out of this folder", ". is this folder, not a name", "A name can't hold a line break or a control character", "That name is too long", "That name is too long"], "what can't be a name anywhere (255 bytes at most)");
  eq(n("-x 'q' \"r\".txt"), "-x 'q' \"r\".txt", "a name may begin with - and hold quotes and spaces");
  eq([n("C:/x", { windows: true, nested: true }), n("a\\b", { windows: true }), n("a\\b.md", { windows: true, nested: true }), n("ab:c", { windows: true }), n("a:b", { windows: true }), n("x.", { windows: true }), n("x ", { windows: true }), n("CON", { windows: true }), n("nul.txt", { windows: true }), n("a?b", { windows: true })],
    ["A drive leads out of this folder", "A name can't have \\ in it", "a|b.md", "A name can't have : in it on Windows", "A drive leads out of this folder", "A name can't end with a dot or a space on Windows", "x", "CON is a name Windows keeps for a device", "NUL is a name Windows keeps for a device", "A name can't have ? in it on Windows"],
    "on a Windows disk: \\ parts names, a drive (\"a:b\" is drive A) leads out, and its own letters and names can't be one (a space at the end is trimmed like any)");
  eq(n("x.", { windows: true, nested: true }), "A name can't end with a dot or a space on Windows", "nor one ending in a dot");
  eq(n("a:b"), "a:b", "a Unix disk takes a colon");
  eq([n("🙂".repeat(63)), n("🙂".repeat(64))], ["🙂".repeat(63), "That name is too long"], "a name's length is counted in UTF-8 bytes, 4 for an emoji");
  ok(!/new TextEncoder|TextEncoder\(/.test(readFileSync("./filemenu.mjs", "utf8")), "nothing here that Herdr's engine lacks (it has no TextEncoder)");
  eq([stem("report.final.md"), stem(".env"), stem("README"), stem("v1.2", true)], [12, 4, 6, 4], "a rename picks the part before the last dot; a dot name, a name without one and a folder's whole");
}

// ---- Where a thing is -------------------------------------------------------------------
eq([relOf("/a/b/c.txt", "/a/b"), relOf("/a/b", "/a/b"), relOf("/a/bc", "/a/b"), relOf("/x/y", "/"), relOf("C:/Work/A.txt", "c:/work"), relOf("C:/x", "C:/")], ["c.txt", "", null, "x/y", "A.txt", "x"], "a thing's way down from the folder on show");
eq([inside("a/b"), inside(""), inside("a/../b"), inside("./a"), inside("a//b"), inside("/a"), inside("C:x"), inside(null)], [true, false, false, false, false, false, false, false], "only a way down into the folder names something in it");
eq([isHome("/Users/me"), isHome("/home/me/"), isHome("/root"), isHome("C:/Users/me"), isHome("/Users/me/x"), isHome("/srv/u", "/srv/u"), isHome("/srv/u/x", "/srv/u")], [true, true, true, true, false, true, false], "homes, by place and by the machine's own");
eq(fileUri("/a b/it's (1)*!.txt"), "file:///a%20b/it%27s%20%281%29%2A%21.txt", "a file: URI with every letter that is not plain escaped, a quote too");
eq([reason("glyph: 1: cannot create /x/y: Permission denied\n"), reason("glyph: line 20: /x: Permission denied\n"), reason("mv: cannot move 'a' to 'b': Permission denied\n"),
  reason("gio: file:///tmp/a%20b: Trashing on system internal mounts is not supported\n"),
  reason('2026-11-28 00:18:48.182 trash[1:2] # Error attempting to move /x to the trash folder, Error Domain=NSCocoaErrorDomain Code=4 "The file “x” doesn’t exist." UserInfo={}\n')],
  ["cannot create /x/y: Permission denied", "/x: Permission denied", "mv: cannot move 'a' to 'b': Permission denied", "Trashing on system internal mounts is not supported", "The file “x” doesn’t exist."], "the system's own reason, without sh's name for the script, gio's for the file, or the trash tool's stamp");

// ---- Every script's exact text ------------------------------------------------------------
const SCRIPTS = {
  make: [
    "set -- '/Users/me/it'\"'\"'s here' 'notes/to day.md' 'f'",
    "t=$1 r=$2 k=$3 e=0 m= l=",
    "cd \"$t\" 2>/dev/null || { echo \"the folder on show is not there any more\" >&2; exit 4; }",
    "case /$r/ in */../*|*/./*|*//*) echo \"that leads out of the folder on show\" >&2; exit 6 ;; esac",
    "d=${t%/}",
    "while :; do",
    "  case $r in */*) ;; *) break ;; esac",
    "  d=$d/${r%%/*} r=${r#*/}",
    "  if [ -L \"$d\" ]; then echo \"${d##*/} is a link: go into it to make something in it\" >&2; e=6; break",
    "  elif [ -d \"$d\" ]; then :",
    "  elif [ -e \"$d\" ]; then echo \"${d##*/} is a file, so nothing can be made in it\" >&2; e=5; break",
    "  elif mkdir -- \"$d\"; then m=${m:-$d} l=$d",
    "  else e=1; break",
    "  fi",
    "done",
    "p=$d/$r",
    "if [ \"$e\" = 0 ]; then",
    "  if [ -e \"$p\" ] || [ -L \"$p\" ]; then echo \"$r is already there\" >&2; e=5",
    "  elif [ \"$k\" = d ]; then mkdir -- \"$p\" || e=1",
    "  else (set -C; : > \"$p\") || e=1",
    "  fi",
    "fi",
    "if [ \"$e\" != 0 ] && [ -n \"$l\" ]; then",
    "  while rmdir -- \"$l\" 2>/dev/null && [ \"$l\" != \"$m\" ]; do l=${l%/*}; done",
    "fi",
    "exit \"$e\"",
  ],
  rename: [
    "set -- '/Users/me/it'\"'\"'s here' 'a b/-x.txt' 'y'\"'\"'s.txt' '0'",
    "t=$1 r=$2",
    "cd \"$t\" 2>/dev/null || { echo \"the folder on show is not there any more\" >&2; exit 4; }",
    "case /$r/ in */../*|*/./*|*//*) echo \"that leads out of the folder on show\" >&2; exit 6 ;; esac",
    "d=${t%/}",
    "while :; do",
    "  case $r in */*) ;; *) break ;; esac",
    "  d=$d/${r%%/*} r=${r#*/}",
    "  if [ -L \"$d\" ]; then echo \"${d##*/} is a link: go into it to change what is in it\" >&2; exit 6; fi",
    "done",
    "p=$d/$r",
    "case $3 in \"\"|.|..|*/*) echo \"$3 can't be a name\" >&2; exit 6 ;; esac",
    "q=$d/$3",
    "if [ ! -e \"$p\" ] && [ ! -L \"$p\" ]; then echo \"$r is not there any more\" >&2; exit 4; fi",
    "h=$(cd \"$HOME\" 2>/dev/null && pwd -P)",
    "if [ -n \"$h\" ] && [ -d \"$p\" ] && [ ! -L \"$p\" ] && [ \"$(cd \"$p\" 2>/dev/null && pwd -P)\" = \"$h\" ]; then echo \"that is the home folder\" >&2; exit 6; fi",
    "if [ -e \"$q\" ] || [ -L \"$q\" ]; then",
    "  if [ \"$4\" != 1 ] || [ ! \"$p\" -ef \"$q\" ]; then echo \"$3 is already there\" >&2; exit 5; fi",
    "fi",
    "mv -- \"$p\" \"$q\"",
  ],
  remove: [
    "set -- '/Users/me/it'\"'\"'s here' 'dir' 'd' 'gone'",
    "case $4 in trash|gio|gone|unlink) ;; *) echo \"it was not said how to delete it, so nothing was deleted\" >&2; exit 3 ;; esac",
    "t=$1 r=$2",
    "cd \"$t\" 2>/dev/null || { echo \"the folder on show is not there any more\" >&2; exit 4; }",
    "case /$r/ in */../*|*/./*|*//*) echo \"that leads out of the folder on show\" >&2; exit 6 ;; esac",
    "d=${t%/}",
    "while :; do",
    "  case $r in */*) ;; *) break ;; esac",
    "  d=$d/${r%%/*} r=${r#*/}",
    "  if [ -L \"$d\" ]; then echo \"${d##*/} is a link: go into it to change what is in it\" >&2; exit 6; fi",
    "done",
    "p=$d/$r",
    "if [ ! -e \"$p\" ] && [ ! -L \"$p\" ]; then echo \"$r is not there any more\" >&2; exit 4; fi",
    "if [ -L \"$p\" ]; then k=l; elif [ -d \"$p\" ]; then k=d; else k=f; fi",
    "if [ \"$k\" != \"$3\" ]; then echo \"$r changed since the menu opened\" >&2; exit 7; fi",
    "h=$(cd \"$HOME\" 2>/dev/null && pwd -P)",
    "if [ -n \"$h\" ] && [ -d \"$p\" ] && [ ! -L \"$p\" ] && [ \"$(cd \"$p\" 2>/dev/null && pwd -P)\" = \"$h\" ]; then echo \"that is the home folder\" >&2; exit 6; fi",
    "if [ \"$k\" = l ]; then rm -- \"$p\"",
    "elif [ \"$4\" = trash ]; then /usr/bin/trash -s \"$p\"",
    "elif [ \"$4\" = gio ]; then gio trash -- \"$p\"",
    "elif [ \"$4\" != gone ]; then echo \"$r is not a link, so nothing was deleted\" >&2; exit 3",
    "elif [ \"$k\" = d ]; then rm -r -- \"$p\"",
    "else rm -- \"$p\"",
    "fi",
  ],
  what: [
    "set -- '/Users/me/it'\"'\"'s here' 'f.txt'",
    "t=$1 r=$2",
    "cd \"$t\" 2>/dev/null || { echo \"the folder on show is not there any more\" >&2; exit 4; }",
    "case /$r/ in */../*|*/./*|*//*) echo \"that leads out of the folder on show\" >&2; exit 6 ;; esac",
    "d=${t%/}",
    "while :; do",
    "  case $r in */*) ;; *) break ;; esac",
    "  d=$d/${r%%/*} r=${r#*/}",
    "  if [ -L \"$d\" ]; then echo \"${d##*/} is a link: go into it to change what is in it\" >&2; exit 6; fi",
    "done",
    "p=$d/$r",
    "if [ -L \"$p\" ]; then echo l; elif [ -d \"$p\" ]; then echo d; elif [ -e \"$p\" ]; then echo f; else echo gone; fi",
  ],
  show: [
    "set -- 'file:///Users/me/it%27s%20here/a%20b.txt' '/Users/me/it'\"'\"'s here' '1'",
    "m=ShowFolders",
    "[ \"$3\" = 1 ] && m=ShowItems",
    "if command -v gdbus >/dev/null 2>&1 && gdbus call --session --dest org.freedesktop.FileManager1 --object-path /org/freedesktop/FileManager1 --method \"org.freedesktop.FileManager1.$m\" \"['$1']\" \"\" >/dev/null 2>&1; then exit 0; fi",
    "exec xdg-open \"$2\"",
  ],
  psMake: [
    "& { param($t, $r, $k)",
    "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
    "$ErrorActionPreference = 'Stop'",
    "function no($c, $w) { [Console]::Error.WriteLine($w); exit $c }",
    "if (-not [IO.Directory]::Exists($t)) { no 4 'the folder on show is not there any more' }",
    "$s = $r.Split('/')",
    "if ($s -contains '' -or $s -contains '.' -or $s -contains '..') { no 6 'that leads out of the folder on show' }",
    "$d = $t.TrimEnd('/')",
    "$e = 0; $w = ''; $m = @()",
    "try {",
    "  for ($i = 0; $i -lt $s.Length - 1; $i++) {",
    "    $d = $d + '/' + $s[$i]",
    "    $x = Get-Item -LiteralPath $d -Force -ErrorAction SilentlyContinue",
    "    if ($x -and $x.LinkType) { $e = 6; $w = $s[$i] + ' is a link: go into it to make something in it'; break }",
    "    if ($x -and -not $x.PSIsContainer) { $e = 5; $w = $s[$i] + ' is a file, so nothing can be made in it'; break }",
    "    if (-not $x) { [void][IO.Directory]::CreateDirectory($d); $m += $d }",
    "  }",
    "  if ($e -eq 0) {",
    "    $n = $s[-1]; $p = $d + '/' + $n",
    "    if (Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue) { $e = 5; $w = $n + ' is already there' }",
    "    elseif ($k -eq 'd') { [void][IO.Directory]::CreateDirectory($p) }",
    "    else { [IO.File]::Open($p, 'CreateNew', 'Write').Dispose() }",
    "  }",
    "} catch { $e = 1; $w = $_.Exception.Message }",
    "if ($e -ne 0) { [array]::Reverse($m); foreach ($y in $m) { try { [IO.Directory]::Delete($y) } catch {} }; no $e $w }",
    "} 'C:/Users/me/it''s' 'notes/to day.md' 'f'",
  ],
  psRename: [
    "& { param($t, $r, $q, $c)",
    "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
    "$ErrorActionPreference = 'Stop'",
    "function no($c, $w) { [Console]::Error.WriteLine($w); exit $c }",
    "if (-not [IO.Directory]::Exists($t)) { no 4 'the folder on show is not there any more' }",
    "$s = $r.Split('/')",
    "if ($s -contains '' -or $s -contains '.' -or $s -contains '..') { no 6 'that leads out of the folder on show' }",
    "$d = $t.TrimEnd('/')",
    "if ($q -eq '' -or $q -eq '.' -or $q -eq '..' -or $q.IndexOf('/') -ge 0 -or $q.IndexOf([char]92) -ge 0) { no 6 ($q + ' can''t be a name') }",
    "for ($i = 0; $i -lt $s.Length - 1; $i++) {",
    "  $d = $d + '/' + $s[$i]",
    "  $x = Get-Item -LiteralPath $d -Force -ErrorAction SilentlyContinue",
    "  if ($x -and $x.LinkType) { no 6 ($s[$i] + ' is a link: go into it to change what is in it') }",
    "}",
    "$n = $s[-1]; $p = $d + '/' + $n",
    "$x = Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue",
    "$z = if (-not $x) { 'gone' } elseif ($x.LinkType -in 'SymbolicLink', 'Junction') { 'l' } elseif ($x.PSIsContainer) { 'd' } else { 'f' }",
    "if ($z -eq 'gone') { no 4 ($n + ' is not there any more') }",
    "if ($z -eq 'd' -and $x.FullName.TrimEnd([char]92) -eq ([string]$HOME).TrimEnd([char]92)) { no 6 'that is the home folder' }",
    "$o = $d + '/' + $q",
    "$y = Get-Item -LiteralPath $o -Force -ErrorAction SilentlyContinue",
    "if ($y -and -not ($c -eq '1' -and $y.FullName -eq $x.FullName)) { no 5 ($q + ' is already there') }",
    "try {",
    "  if ($x.PSIsContainer -and $y) { $v = $p + '.glyph-' + [guid]::NewGuid().ToString('N').Substring(0, 8); [IO.Directory]::Move($p, $v); [IO.Directory]::Move($v, $o) }",
    "  elseif ($x.PSIsContainer) { [IO.Directory]::Move($p, $o) }",
    "  else { [IO.File]::Move($p, $o) }",
    "} catch { no 1 $_.Exception.Message }",
    "} 'C:/Users/me' 'a/b.txt' 'c’’s.txt' '1'",
  ],
  psRemove: [
    "& { param($t, $r, $k, $h)",
    "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
    "$ErrorActionPreference = 'Stop'",
    "function no($c, $w) { [Console]::Error.WriteLine($w); exit $c }",
    "if (-not [IO.Directory]::Exists($t)) { no 4 'the folder on show is not there any more' }",
    "$s = $r.Split('/')",
    "if ($s -contains '' -or $s -contains '.' -or $s -contains '..') { no 6 'that leads out of the folder on show' }",
    "$d = $t.TrimEnd('/')",
    "if ($h -notin 'recycle', 'gone', 'unlink') { no 3 'it was not said how to delete it, so nothing was deleted' }",
    "for ($i = 0; $i -lt $s.Length - 1; $i++) {",
    "  $d = $d + '/' + $s[$i]",
    "  $x = Get-Item -LiteralPath $d -Force -ErrorAction SilentlyContinue",
    "  if ($x -and $x.LinkType) { no 6 ($s[$i] + ' is a link: go into it to change what is in it') }",
    "}",
    "$n = $s[-1]; $p = $d + '/' + $n",
    "$x = Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue",
    "$z = if (-not $x) { 'gone' } elseif ($x.LinkType -in 'SymbolicLink', 'Junction') { 'l' } elseif ($x.PSIsContainer) { 'd' } else { 'f' }",
    "if ($z -eq 'gone') { no 4 ($n + ' is not there any more') }",
    "if ($z -ne $k) { no 7 ($n + ' changed since the menu opened') }",
    "if ($z -eq 'd' -and $x.FullName.TrimEnd([char]92) -eq ([string]$HOME).TrimEnd([char]92)) { no 6 'that is the home folder' }",
    "$w = $p.Replace('/', [string][char]92)",
    "try {",
    "  if ($z -eq 'l' -and $x.PSIsContainer) { [IO.Directory]::Delete($w) }",
    "  elseif ($z -eq 'l') { [IO.File]::Delete($w) }",
    "  elseif ($h -eq 'recycle') {",
    "    if (-not [Environment]::UserInteractive) { no 8 'the Recycle Bin can''t be reached from here, so nothing was deleted' }",
    "    $at = [DateTime]::UtcNow.AddSeconds(-2)",
    "    Add-Type -AssemblyName Microsoft.VisualBasic",
    "    if ($z -eq 'd') { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($w, 'OnlyErrorDialogs', 'SendToRecycleBin') }",
    "    else { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($w, 'OnlyErrorDialogs', 'SendToRecycleBin') }",
    "    $u = ([Security.Principal.WindowsIdentity]::GetCurrent()).User.Value",
    "    $bin = [IO.Path]::GetPathRoot($w) + '$Recycle.Bin' + [char]92 + $u",
    "    $kept = $false",
    "    if ([IO.Directory]::Exists($bin)) { foreach ($f in [IO.Directory]::GetFiles($bin, '$I*')) {",
    "      $b = [IO.File]::ReadAllBytes($f); if ($b.Length -lt 28 -or [DateTime]::FromFileTimeUtc([BitConverter]::ToInt64($b, 16)) -lt $at) { continue }",
    "      $o = if ([BitConverter]::ToInt64($b, 0) -eq 1) { [Text.Encoding]::Unicode.GetString($b, 24, [Math]::Min(520, $b.Length - 24)).Split([char]0)[0] } else { [Text.Encoding]::Unicode.GetString($b, 28, [Math]::Max(0, [BitConverter]::ToInt32($b, 24) - 1) * 2) }",
    "      if ($o -eq $w) { $kept = $true; break }",
    "    } }",
    "    if (-not $kept) { no 9 'the Recycle Bin did not take it, so it was deleted for good' }",
    "  }",
    "  elseif ($h -ne 'gone') { no 3 ($n + ' is not a link, so nothing was deleted') }",
    "  elseif ($z -eq 'd') { [IO.Directory]::Delete($w, $true) }",
    "  else { [IO.File]::Delete($w) }",
    "} catch { no 1 $_.Exception.Message }",
    "} 'C:/Users/me' 'a b' 'd' 'recycle'",
  ],
  psWhat: [
    "& { param($t, $r)",
    "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
    "$ErrorActionPreference = 'Stop'",
    "function no($c, $w) { [Console]::Error.WriteLine($w); exit $c }",
    "if (-not [IO.Directory]::Exists($t)) { no 4 'the folder on show is not there any more' }",
    "$s = $r.Split('/')",
    "if ($s -contains '' -or $s -contains '.' -or $s -contains '..') { no 6 'that leads out of the folder on show' }",
    "$d = $t.TrimEnd('/')",
    "for ($i = 0; $i -lt $s.Length - 1; $i++) {",
    "  $d = $d + '/' + $s[$i]",
    "  $x = Get-Item -LiteralPath $d -Force -ErrorAction SilentlyContinue",
    "  if ($x -and $x.LinkType) { no 6 ($s[$i] + ' is a link: go into it to change what is in it') }",
    "}",
    "$n = $s[-1]; $p = $d + '/' + $n",
    "$x = Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue",
    "$z = if (-not $x) { 'gone' } elseif ($x.LinkType -in 'SymbolicLink', 'Junction') { 'l' } elseif ($x.PSIsContainer) { 'd' } else { 'f' }",
    "[Console]::Out.Write($z)",
    "} 'C:/Users/me' 'x'",
  ],
  psShow: [
    "& { param($p, $o)",
    "$w = $p.Replace('/', [string][char]92)",
    "$sh = New-Object -ComObject Shell.Application",
    "if ($o -ne '1') { $sh.Open($w); exit 0 }",
    "$d = [IO.Path]::GetDirectoryName($w); $n = [IO.Path]::GetFileName($w); $u = ([Uri]$d).AbsoluteUri",
    "$sh.Open($d)",
    "for ($i = 0; $i -lt 30; $i++) {",
    "  Start-Sleep -Milliseconds 100",
    "  $v = @($sh.Windows() | Where-Object { $_.LocationURL -eq $u }) | Select-Object -Last 1",
    "  if ($v) { $v.Document.SelectItem($v.Document.Folder.ParseName($n), 29); exit 0 }",
    "}",
    "} 'C:/Users/me/a b.txt' '1'",
  ],
};
{
  const T0 = "/Users/me/it's here";
  const got = {
    make: shMake(T0, "notes/to day.md", "f"), rename: shRename(T0, "a b/-x.txt", "y's.txt", false), remove: shRemove(T0, "dir", "d", "gone"), what: shWhat(T0, "f.txt"), show: shShow(fileUri(`${T0}/a b.txt`), T0, true),
    psMake: psMake("C:/Users/me/it's", "notes/to day.md", "f"), psRename: psRename("C:/Users/me", "a/b.txt", "c’s.txt", true), psRemove: psRemove("C:/Users/me", "a b", "d", "recycle"), psWhat: psWhat("C:/Users/me", "x"), psShow: psShow("C:/Users/me/a b.txt", true),
  };
  for (const [k, lines] of Object.entries(SCRIPTS)) {
    const have = got[k].split("\n");
    const at = lines.findIndex((l, i) => l !== have[i]);
    ok(at < 0 && have.length === lines.length, `the ${k} script, word for word${at >= 0 ? `: line ${at + 1} is ${JSON.stringify(have[at])}, not ${JSON.stringify(lines[at])}` : ""}`);
  }
  // No force anywhere: nothing is replaced, nothing removed without a question asked twice.
  // (Get-Item's -Force only lets it see hidden things, so that a hidden name counts as taken.)
  for (const [k, s] of Object.entries(got)) ok(!/ -f\b| -rf\b| -fr\b|--force|-Force\b/.test(s.replace(/Get-Item -LiteralPath \$\w+ -Force -ErrorAction SilentlyContinue/g, "")), `the ${k} script has no force flag`);
  ok(Object.values(got).filter((s) => s.startsWith("& {")).every((s) => !s.includes('"') && !s.includes("\\")), "no PowerShell script holds a double quote or a backslash: Herdr hands it over in a command line");
  ok(!/\/usr\/bin\/trash[^\n]*--/.test(got.remove), "macOS's trash is given no --, which it would take for a file's name");
  eq([shRemove("/t", "x", "f", "trash").split("\n")[0], shRemove("C:/t", "x", "f", "recycle").split("\n")[0]], ["set -- '/t' 'x' 'f' 'trash'", "set -- 'C:/t' 'x' 'f' 'recycle'"], "what a script is given is set inside it, quoted");
}

// ---- The sh scripts, run for real against a folder of their own -------------------------
const ROOT = path.join(process.cwd(), "filemenu-real");
rmSync(ROOT, { recursive: true, force: true });
const SHELLS = [["dash", "/bin/dash"], ["bash as sh", "/bin/sh"]].filter(([, p]) => existsSync(p));
ok(SHELLS.length > 0, "a shell to run the scripts with");
const runIn = (shell, script, env = {}) => {
  const r = spawnSync(shell, ["-c", script, "glyph"], { env: { ...process.env, ...env }, encoding: "utf8" });
  return { code: r.status, err: reason(r.stderr), out: r.stdout };
};
const there = (p) => { try { lstatSync(p); return true; } catch { return false; } };
for (const [name, shell] of SHELLS) {
  const base = path.join(ROOT, name.replace(/ /g, "-"));
  const top = path.join(base, "top");
  const put = (rel, body = "") => { mkdirSync(path.dirname(path.join(top, rel)), { recursive: true }); writeFileSync(path.join(top, rel), body); };
  mkdirSync(top, { recursive: true });
  mkdirSync(path.join(base, "outside"), { recursive: true });
  writeFileSync(path.join(base, "outside", "inner.txt"), "out");
  symlinkSync("../outside", path.join(top, "way"));
  put("a b/-x.txt", "dash");
  put("a b/it's \"q\".txt", "quote");
  put("dir/sub/deep.txt", "deep");
  put("target.txt", "target");
  symlinkSync("target.txt", path.join(top, "link.txt"));
  symlinkSync("dir", path.join(top, "link-to-dir"));
  put("keep.txt", "keep me");
  const run = (script, env) => runIn(shell, script, env);
  const at = (rel) => path.join(top, rel);
  // Making.
  let r = run(shMake(top, "new.txt", "f"));
  eq([r.code, existsSync(at("new.txt")) && readFileSync(at("new.txt"), "utf8")], [0, ""], `${name}: a new file, empty`);
  r = run(shMake(top, "made", "d"));
  eq([r.code, lstatSync(at("made")).isDirectory()], [0, true], `${name}: a new folder`);
  r = run(shMake(top, "notes/today.md", "f"));
  eq([r.code, existsSync(at("notes/today.md"))], [0, true], `${name}: a name with / makes the folders on the way`);
  r = run(shMake(top, "keep.txt", "f"));
  eq([r.code, r.err, readFileSync(at("keep.txt"), "utf8")], [5, "keep.txt is already there", "keep me"], `${name}: a name already there: nothing made, nothing replaced`);
  r = run(shMake(top, "made", "f"));
  eq([r.code, lstatSync(at("made")).isDirectory()], [5, true], `${name}: nor over a folder`);
  r = run(shMake(top, "link.txt", "f"));
  eq([r.code, readFileSync(at("target.txt"), "utf8")], [5, "target"], `${name}: nor through a link`);
  r = run(shMake(top, "keep.txt/x", "f"));
  eq([r.code, r.err], [5, "keep.txt is a file, so nothing can be made in it"], `${name}: a file on the way`);
  r = run(shMake(top, "way/new.txt", "f"));
  eq([r.code, r.err, existsSync(path.join(base, "outside", "new.txt"))], [6, "way is a link: go into it to make something in it", false], `${name}: a link on the way: nothing made where it leads`);
  for (const bad of ["../escape.txt", "a/../../escape.txt", "", "a//b"]) {
    r = run(shMake(top, bad, "f"));
    eq([r.code, existsSync(path.join(base, "escape.txt"))], [6, false], `${name}: ${JSON.stringify(bad)} leads out of the folder: refused`);
  }
  r = run(shMake(top, `r1/r2/${"x".repeat(300)}`, "f"));
  eq([r.code !== 0, existsSync(at("r1"))], [true, false], `${name}: what was made on the way goes again when the rest can't be made (${r.err})`);
  r = run(shMake(top, "-y 'q' \"z\".txt", "f"));
  eq([r.code, existsSync(at("-y 'q' \"z\".txt"))], [0, true], `${name}: a name that begins with - and holds quotes`);
  r = run(shMake(path.join(base, "nope"), "x", "f"));
  eq([r.code, r.err], [4, "the folder on show is not there any more"], `${name}: a folder on show that went`);
  // Renaming.
  r = run(shRename(top, "a b/-x.txt", "-renamed.txt", false));
  eq([r.code, existsSync(at("a b/-renamed.txt")), existsSync(at("a b/-x.txt"))], [0, true, false], `${name}: a rename, a name beginning with - on both ends`);
  r = run(shRename(top, "new.txt", "keep.txt", false));
  eq([r.code, r.err, readFileSync(at("keep.txt"), "utf8"), existsSync(at("new.txt"))], [5, "keep.txt is already there", "keep me", true], `${name}: to a name already there: nothing renamed or replaced`);
  r = run(shRename(top, "new.txt", "made", false));
  eq([r.code, existsSync(at("new.txt")), readdirSync(at("made"))], [5, true, []], `${name}: nor into a folder of that name`);
  r = run(shRename(top, "nothing.txt", "x.txt", false));
  eq([r.code, r.err], [4, "nothing.txt is not there any more"], `${name}: gone by then: said, nothing done`);
  r = run(shRename(top, "way/inner.txt", "x.txt", false));
  eq([r.code, existsSync(path.join(base, "outside", "inner.txt"))], [6, true], `${name}: inside a link: refused`);
  r = run(shRename(top, "dir", "dir2", false));
  eq([r.code, readFileSync(at("dir2/sub/deep.txt"), "utf8")], [0, "deep"], `${name}: a folder renamed keeps what is in it`);
  r = run(shRename(top, "link.txt", "link2.txt", false));
  eq([r.code, lstatSync(at("link2.txt")).isSymbolicLink(), readFileSync(at("target.txt"), "utf8")], [0, true, "target"], `${name}: a link renamed is the link`);
  r = run(shRename(top, "dir2", "x/y", false));
  eq([r.code, existsSync(at("dir2"))], [6, true], `${name}: a new name with / in it: refused`);
  mkdirSync(at("homeish"));
  r = run(shRename(top, "homeish", "elsewhere", false), { HOME: at("homeish") });
  eq([r.code, r.err, existsSync(at("homeish"))], [6, "that is the home folder", true], `${name}: the home folder is never renamed`);
  put("Case.txt", "case");
  const folds = existsSync(at("CASE.TXT"));
  if (folds) {
    r = run(shRename(top, "Case.txt", "case.txt", false));
    eq(r.code, 5, `${name}: another case of a name, not said to be the same thing: refused`);
    r = run(shRename(top, "Case.txt", "case.txt", true));
    eq([r.code, readdirSync(top).includes("case.txt"), readdirSync(top).includes("Case.txt")], [0, true, false], `${name}: the same thing under another case of its name, on a disk that takes the two for one`);
  } else ok(true, `${name}: this disk tells cases apart`);
  // What it is, and removing.
  const what = (rel) => run(shWhat(top, rel));
  eq([what("keep.txt").out, what("dir2").out, what("link2.txt").out, what("link-to-dir").out, what("nothing").out, what("way/inner.txt").code], ["f\n", "d\n", "l\n", "l\n", "gone\n", 6], `${name}: what a row is: a file, a folder, a link (to a folder too), gone, or under a link`);
  r = run(shRemove(top, "new.txt", "f", "gone"));
  eq([r.code, there(at("new.txt"))], [0, false], `${name}: a file deleted for good`);
  put("dir2/sub/more/x.txt", "x");
  r = run(shRemove(top, "dir2", "d", "gone"));
  eq([r.code, there(at("dir2"))], [0, false], `${name}: a folder and all that is in it`);
  mkdirSync(at("dir3/inside"), { recursive: true });
  symlinkSync("dir3", at("link3"));
  r = run(shRemove(top, "link3", "l", "gone"));
  eq([r.code, there(at("link3")), existsSync(at("dir3/inside"))], [0, false, true], `${name}: a link to a folder removed as a link: the folder and what is in it stay`);
  r = run(shRemove(top, "link2.txt", "l", "gone"));
  eq([r.code, there(at("link2.txt")), readFileSync(at("target.txt"), "utf8")], [0, false, "target"], `${name}: a link to a file: the file stays`);
  r = run(shRemove(top, "dir3", "f", "gone"));
  eq([r.code, existsSync(at("dir3"))], [7, true], `${name}: what changed since the menu opened is not removed`);
  r = run(shRemove(top, "nothing", "f", "gone"));
  eq(r.code, 4, `${name}: gone by then`);
  r = run(shRemove(top, "homeish", "d", "gone"), { HOME: at("homeish") });
  eq([r.code, existsSync(at("homeish"))], [6, true], `${name}: the home folder is never removed`);
  r = run(shRemove(top, "way/inner.txt", "f", "gone"));
  eq([r.code, existsSync(path.join(base, "outside", "inner.txt"))], [6, true], `${name}: nothing inside a link is removed`);
  r = run(shRemove(top, "../outside/inner.txt", "f", "gone"));
  eq([r.code, existsSync(path.join(base, "outside", "inner.txt"))], [6, true], `${name}: nor anything outside the folder`);
  r = run(shRemove(top, "-y 'q' \"z\".txt", "f", "gone"));
  eq([r.code, there(at("-y 'q' \"z\".txt"))], [0, false], `${name}: a name that begins with - and holds quotes and a space`);
  r = run(shRemove(top, "a b/it's \"q\".txt", "f", "gone"));
  eq([r.code, there(at("a b/it's \"q\".txt"))], [0, false], `${name}: in a folder with a space`);
  // Deleting for good only when told so: any other way removes nothing.
  put("sure/x.txt", "x");
  put("plain.txt", "plain");
  symlinkSync("plain.txt", at("plain-link"));
  for (const how of ["", "none", "recycle", "Gone", "gone ", "bogus"]) {
    r = run(shRemove(top, "plain.txt", "f", how));
    const d = run(shRemove(top, "sure", "d", how)), l = run(shRemove(top, "plain-link", "l", how));
    eq([r.code, r.err, d.code, l.code, existsSync(at("plain.txt")), existsSync(at("sure/x.txt")), there(at("plain-link"))], [3, "it was not said how to delete it, so nothing was deleted", 3, 3, true, true, true],
      `${name}: told ${JSON.stringify(how)}, a way it does not know: nothing removed, a link neither`);
  }
  r = run(shRemove(top, "plain.txt", "f", "unlink"));
  const d = run(shRemove(top, "sure", "d", "unlink"));
  eq([r.code, r.err, d.code, existsSync(at("plain.txt")), existsSync(at("sure/x.txt"))], [3, "plain.txt is not a link, so nothing was deleted", 3, true, true], `${name}: told to remove a link where there is a file or a folder: nothing removed`);
  r = run(shRemove(top, "plain-link", "l", "unlink"));
  eq([r.code, there(at("plain-link")), readFileSync(at("plain.txt"), "utf8")], [0, false, "plain"], `${name}: and a link, told so, is removed as a link`);
}

// ---- The panel and its menu, against the fake fleet ----------------------------------------
const API = "/Users/me/code/inventory-and-order-reports/services/api";
const id = (rel) => `files-${API}/${rel}`;
find(layout(), "panel").hidden = false;
const MAKES = /\(set -C; : > "\$p"\)/, RENAMES = /mv -- "\$p" "\$q"/, REMOVES = /rm -r -- "\$p"/, WHATS = /echo gone; fi$/;
const scripts = (re) => ASKS.filter((a) => a[0] === "exec" && a[1] === "sh" && re.test(a[2][1] ?? "")).map((a) => a[2][1]);
const fake = { what: "f\n", make: { code: 0 }, rename: { code: 0 }, remove: { code: 0 }, local: "trash\n" };
globalThis.__exec = (command, args, options) => {
  if (command === "open") return { code: 0, stdout: "", stderr: "" };
  if (command !== "sh" || options?.on) return undefined;
  const s = String(args[1] ?? "");
  const answer = (a) => (typeof a === "function" ? a(s) : a);
  const done = (a) => (a?.then ? a.then((x) => ({ stdout: "", stderr: "", ...x })) : { stdout: "", stderr: "", ...a });
  if (s.includes('command -v "$c"')) return { code: 0, stdout: fake.local, stderr: "" };
  if (WHATS.test(s)) return { code: 0, stdout: answer(fake.what), stderr: "" };
  if (MAKES.test(s)) return done(answer(fake.make));
  if (RENAMES.test(s)) return done(answer(fake.rename));
  if (REMOVES.test(s)) return done(answer(fake.remove));
  return undefined;
};
let f = new Files(cx);
drawing = f;
f.tick(cx);
await calm();
eq([LOCAL.trash, LOCAL.show, LOCAL.done], ["trash", "open", true], "this computer looked at once, by the first panel: a Mac with its trash");
let root = f.render(cx);
const right = (root, idd) => byId(root, idd).handlers["on_mouse_down:right"]({ button: "right", click_count: 1, position: { x: 40, y: 60 }, modifiers: {} }, cx);
// A menu copy of the mod, as Herdr would start one for the popup.
let menu = null;
const openMenu = () => {
  const spec = CALLS.filter((c) => c[0] === "openOverlay").at(-1)[1];
  globalThis.__props = { ...spec.props, overlay: "ov1" };
  menu = new FileMenu(cx);
  return spec;
};
const menuRoot = () => menu.render(cx);
const menuRows = () => byId(menuRoot(), "filemenu").children.map((c) => c.__node.children.at(-1).__node).map((n) => text(n));
// When the menu closes its popup, Herdr removes it and calls the copy's close(): so here.
const closes = () => CALLS.filter((c) => c[0] === "closeOverlay").length;
const popupGoes = (before) => { if (menu && closes() > before) menu.gone(); };
const pick = (i) => { const b = closes(); byId(menuRoot(), `fm-${i}`).handlers.on_click({}, cx); popupGoes(b); };
const menuKey = (k) => { const b = closes(); byId(menuRoot(), "filemenu").handlers.on_key_down({ key: k, modifiers: {} }, cx); popupGoes(b); };
const closeMenu = () => { menu.gone(); delete globalThis.__props; menu = null; };

CALLS.length = 0;
right(root, id("import.py"));
let spec = openMenu();
eq([spec.mod, spec.kind, spec.width, spec.at, spec.props.role, spec.props.panel === f.token, spec.props.menu], ["glyph", "popup", 260, undefined, "filemenu", true, 1], "a right-click on a row opens the menu as a popup at the pointer, for this panel and this menu");
eq(panelOf(f.token), f, "the popup's panel, found by its token");
root = f.render(cx);
eq(byId(root, id("import.py")).props.border_color?.[0], T.accent, "the row the menu is about stays marked in the accent while the menu is open");
eq(menuRows(), ["New file", "New folder", "Rename", "Copy path", "Copy relative path", "Show in Finder", "Delete"], "a file's menu, as it draws");
eq(byId(menuRoot(), "fm-0").props.bg?.[0], "#313244", "the first row is picked as it opens");
await calm();
eq([f.menu.what, scripts(WHATS).length], ["f", 1], "the panel looks at what the row is once the menu is open");
// Copy path, and the relative one.
pick(3);
await calm();
eq([clipboard.at(-1), CALLS.filter((c) => c[0] === "closeOverlay").length, f.menu, byId(f.render(cx), id("import.py")).props.border_color?.[0]], [`${API}/import.py`, 1, null, undefined], "Copy path: the whole path, and the menu closes, the mark with it");
closeMenu();
right(f.render(cx), id("import.py"));
openMenu();
pick(4);
eq(clipboard.at(-1), "import.py", "Copy relative path: from the folder on show");
closeMenu();
await calm();
// A folder's row, the empty part, the way down and a file found.
right(f.render(cx), id("tests"));
openMenu();
eq(menuRows(), ["New file", "New folder", "Go into it", "Rename", "Copy path", "Show in Finder", "Delete"], "a folder's menu");
closeMenu();
await calm();
right(f.render(cx), "files-tree");
openMenu();
eq([menuRows(), byId(f.render(cx), "files-tree").props.border_color[0]], [["New file", "New folder", "Copy path", "Show in Finder"], T.accent], "the tree's empty part: the folder on show's menu, the tree's border marked");
eq(f.menu.what, "d", "the folder on show is not looked at: it is a folder");
pick(2);
eq(clipboard.at(-1), API, "its path");
closeMenu();
await calm();
byId(f.render(cx), "files-way").handlers["on_mouse_down:right"]({ button: "right", position: { x: 1, y: 1 }, modifiers: {} }, cx);
openMenu();
eq([f.menu.kind, f.menu.from, menuRows().length], ["top", "way", 4], "the way down: the folder on show's menu too");
closeMenu();
await calm();
f.seek("imp", cx);
await calm();
right(f.render(cx), "files-g-src/importer.py");
openMenu();
eq([menuRows(), f.menu.from, f.menu.rel], [["New file", "New folder", "Rename", "Copy path", "Copy relative path", "Show in Finder", "Delete"], "found", "src/importer.py"], "a file found by name gets a file's menu");
eq(byId(f.render(cx), "files-g-src/importer.py").props.border_color?.[0], T.accent, "and stays marked in the list");
pick(4);
eq(clipboard.at(-1), "src/importer.py", "its relative path goes down through its folders");
closeMenu();
f.clear(cx, true);
await calm();

// The menu's keys.
right(f.render(cx), id("README.md"));
openMenu();
menuKey("down");
menuKey("down");
eq(menu.at, 2, "down moves");
menuKey("up");
menuKey("up");
menuKey("up");
eq(menu.at, 6, "up from the first goes round to the last, Delete");
CALLS.length = 0;
menuKey("escape");
eq(CALLS.filter((c) => c[0] === "closeOverlay").map((c) => c[1]), ["ov1"], "Esc closes it");
closeMenu();
await calm();
eq(f.menu, null, "and the panel forgets it as its popup goes");

// Delete takes two choices; the first one says what the second will do.
right(f.render(cx), id("README.md"));
openMenu();
await calm();
ASKS.length = 0;
menuKey("up");
menuKey("enter");
let red = byId(menuRoot(), "fm-6");
eq([text(red), red.props.text_color[0], icons(red)], ["Again to move it to the Trash", T.red, ["trash"]], "Delete chosen once: the row turns red and says it moves the file to the Trash");
eq([scripts(REMOVES).length, f.busy.size], [0, 0], "nothing is removed at the first choice");
menuKey("up");
eq([menu.sure, text(byId(menuRoot(), "fm-6"))], [false, "Delete"], "moving off Delete takes its first choice back");
menuKey("down");
menuKey("enter");
menuKey("enter");
await calm();
let rm = scripts(REMOVES);
eq([rm.length, rm[0]?.split("\n")[0]], [1, `set -- '${API}' 'README.md' 'f' 'trash'`], "Enter twice: removed, as it said, by its path from the folder on show");
closeMenu();
// A click twice does the same; one click never does.
right(f.render(cx), id("import.py"));
openMenu();
await calm();
ASKS.length = 0;
pick(6);
eq([scripts(REMOVES).length, menu.sure], [0, true], "one click on Delete removes nothing");
pick(6);
await calm();
eq(scripts(REMOVES).length, 1, "the second click does");
closeMenu();
await calm();
// Without a trash, and for a folder.
LOCAL.trash = null;
fake.what = "d\n";
right(f.render(cx), id("tests"));
openMenu();
await calm();
pick(6);
eq(text(byId(menuRoot(), "fm-6")), "Again to delete it for good, and all that is in it", "no trash: for good, in those words, and all that is in a folder");
ASKS.length = 0;
pick(6);
await calm();
eq(scripts(REMOVES)[0]?.split("\n")[0], `set -- '${API}' 'tests' 'd' 'gone'`, "and done for good");
closeMenu();
await calm();
// A link.
fake.what = "l\n";
right(f.render(cx), id("suppliers.csv"));
openMenu();
await calm();
pick(6);
eq(text(byId(menuRoot(), "fm-6")), "Again to remove the link", "a link: the red row says only the link goes");
ASKS.length = 0;
pick(6);
await calm();
eq(scripts(REMOVES)[0]?.split("\n")[0], `set -- '${API}' 'suppliers.csv' 'l' 'unlink'`, "and removes only the link");
closeMenu();
await calm();
// Not looked at yet: the red row waits, and a second choice does nothing until it says.
let answer;
fake.what = () => new Promise((r) => { answer = r; });
const slowWhat = globalThis.__exec;
globalThis.__exec = (command, args, options) => (command === "sh" && WHATS.test(String(args[1])) ? new Promise((r) => { answer = (out) => r({ code: 0, stdout: out, stderr: "" }); }) : slowWhat(command, args, options));
right(f.render(cx), id("import.py"));
openMenu();
pick(6);
red = byId(menuRoot(), "fm-6");
eq([text(red), icons(red)], ["Delete", ["ring"]], "before the panel knows what the row is, the red row turns and says nothing yet");
ASKS.length = 0;
pick(6);
await calm();
eq([scripts(REMOVES).length, menu.sure], [0, true], "a second choice then does nothing");
answer("f\n");
await calm();
eq(text(byId(menuRoot(), "fm-6")), "Again to delete it for good", "once it knows, it says (no trash on this computer now)");
closeMenu();
globalThis.__exec = slowWhat;
fake.what = "f\n";
LOCAL.trash = "trash";
await calm();
// Gone by then.
fake.what = "gone\n";
right(f.render(cx), id("import.py"));
openMenu();
await calm();
pick(6);
eq(text(byId(menuRoot(), "fm-6")), "It is not there any more", "a row whose file went since: the red row says so");
ASKS.length = 0;
pick(6);
await calm();
eq(scripts(REMOVES).length, 0, "and nothing is run");
closeMenu();
fake.what = "f\n";
await calm();

// The busy row: no second action while a script is at work on it.
let finish;
fake.remove = () => new Promise((r) => { finish = r; });
right(f.render(cx), id("import.py"));
openMenu();
await calm();
pick(6);
pick(6);
await calm();
root = f.render(cx);
eq([f.busy.get(`${API}/import.py`), icons(byId(root, id("import.py")))[0], byId(root, id("import.py")).props.opacity?.[0], Boolean(byId(root, id("import.py")).handlers["on_mouse_down:right"]), Boolean(byId(root, id("import.py")).handlers.on_click)],
  ["delete", "ring", 0.6, false, false], "while it is removed, the row turns, is faint, and takes no click and no menu");
CALLS.length = 0;
f.menuAt({ kind: "file", path: `${API}/import.py`, name: "import.py", from: "tree" }, cx);
eq(CALLS.filter((c) => c[0] === "openOverlay").length, 0, "no menu opens on a busy row, whoever asks");
f.menuAt({ kind: "top", path: API, name: "api", from: "blank" }, cx);
eq(CALLS.filter((c) => c[0] === "openOverlay").length, 1, "the folder on show's own menu still opens");
f.dismiss();
closeMenu();
finish({ code: 0 });
await calm();
eq(f.busy.size, 0, "done: no longer busy");
fake.remove = { code: 0 };

// The menu closes when the folder on show changes under it, and goes once it is not the panel's.
right(f.render(cx), id("import.py"));
openMenu();
CALLS.length = 0;
const n = f.menu.n;
f.goTo(null, `${API}/tests`, true, cx);
eq([CALLS.filter((c) => c[0] === "closeOverlay").length, f.menu, f.menuOf(n)], [1, null, null], "another folder on show: the panel closes the menu, which is no longer about anything");
CALLS.length = 0;
menu.closing = false;
menuRoot();
await calm();
eq(CALLS.filter((c) => c[0] === "closeOverlay").map((c) => c[1]), ["ov1"], "a menu that finds itself about nothing closes itself");
eq(f.chose(n, { verb: "delete", how: "gone", what: "f" }), false, "and a choice it made then is not taken");
closeMenu();
f.back(cx);
await calm();
right(f.render(cx), id("import.py"));
openMenu();
find(layout(), "panel").hidden = true;
CALLS.length = 0;
f.tick(cx);
eq(CALLS.filter((c) => c[0] === "closeOverlay").length, 1, "the panel out of sight: its menu closes");
find(layout(), "panel").hidden = false;
closeMenu();
f.tick(cx);
await calm();

// New file: a field in place, first in the folder it will be made in, opened if it was closed.
f.fold(cx);
right(f.render(cx), id("tests"));
openMenu();
pick(0);
await calm();
root = f.render(cx);
const rowsOf = (root) => byId(root, "files-tree").children.map((c) => c?.__node?.id).filter(Boolean);
eq([f.open.has("tests"), rowsOf(root).slice(2, 4)], [true, [id("tests"), "files-name"]], "New file on a folder: it opens, and a name field stands first inside it");
const nameRow = byId(root, "files-name");
eq([nameRow.props.pl[0], icons(nameRow)], [8 + 14, ["file"]], "one level in, with a file's icon");
eq([KEYBOARD.owner === f.namer, f.keyboard], [true, "name"], "the field has the keyboard");
eq(waits.slice(-2), [120, 400], "and takes it again a moment later, should the popup's going give it to the pane");
const field = (root) => byId(root, "files-namer");
eq(field(root).props.border_color[0], T.accent, "an accent border");
closeMenu();
// Esc gives up.
const key = (name, char, mods = {}) => byId(f.render(cx), "files").handlers.on_key_down({ key: name, keystroke: name, key_char: char, modifiers: mods }, cx);
key("escape");
eq([f.naming, Boolean(byId(f.render(cx), "files-name")), KEYBOARD.owner === f.handle], [null, false, true], "Esc gives up: the row goes, and the panel has the keyboard back");
// An empty name gives up too; a click elsewhere gives up once the field has settled.
f.menuAt({ kind: "dir", path: `${API}/tests`, name: "tests", from: "tree" }, cx);
openMenu();
pick(0);
await calm();
closeMenu();
f.namer.submit(cx);
eq(f.naming, null, "Enter with nothing typed gives up");
f.menuAt({ kind: "dir", path: `${API}/tests`, name: "tests", from: "tree" }, cx);
openMenu();
pick(1);
await calm();
closeMenu();
f.handle.focus();
eq(Boolean(f.naming), true, "the field losing the keyboard as it opens (the popup's going) does not give up");
f.namer.focus();
f.naming.since = 0;
f.handle.focus();
eq(f.naming, null, "a click elsewhere then does");
// A name that can't be one, or is already there: peach, a notice, nothing run.
f.menuAt({ kind: "dir", path: `${API}/tests`, name: "tests", from: "tree" }, cx);
openMenu();
pick(0);
await calm();
closeMenu();
ASKS.length = 0;
CALLS.length = 0;
f.namer.type("../out.txt", cx);
f.namer.submit(cx);
root = f.render(cx);
eq([field(root).props.border_color[0], said(), scripts(MAKES).length, Boolean(f.naming)], [T.peach, [["warning", ".. leads out of this folder", null]], 0, true], "a path that leads out: the field stays open in peach, one notice, nothing made");
f.namer.type("test_import.py", cx);
eq(field(f.render(cx)).props.border_color[0], T.accent, "typed over, it is no longer peach");
CALLS.length = 0;
f.namer.submit(cx);
eq([said(), scripts(MAKES).length], [[["warning", "test_import.py is already there", null]], 0], "a name the folder already has: refused before anything runs");
CALLS.length = 0;
f.namer.type("test_import.py/x.md", cx);
f.namer.submit(cx);
eq(said(), [["warning", "test_import.py is a file, so nothing can be made in it", null]], "a file on the way");
// Made: the script decides, by the folder on show and the way down.
CALLS.length = 0;
f.namer.type("notes/today.md", cx);
f.namer.submit(cx);
eq([f.naming.busy, icons(byId(f.render(cx), "files-name")).includes("ring")], [true, true], "while it is made the row turns");
await calm(6);
eq(scripts(MAKES)[0]?.split("\n")[0], `set -- '${API}' 'tests/notes/today.md' 'f'`, "the script is given the folder on show and the whole way down");
eq([f.naming, f.open.has("tests/notes"), f.cursor, KEYBOARD.owner === f.handle], [null, true, `${API}/tests/notes/today.md`, true], "made: the field goes, the folders down to it open, and it is the row the arrows are on");
eq(said(), [], "no notice when it went well");
// Taken by then: the script refuses, the field stays in peach.
f.menuAt({ kind: "dir", path: `${API}/tests`, name: "tests", from: "tree" }, cx);
openMenu();
pick(0);
await calm();
closeMenu();
fake.make = { code: 5, stderr: "late.txt is already there\n" };
CALLS.length = 0;
f.namer.type("late.txt", cx);
f.namer.submit(cx);
await calm(6);
eq([Boolean(f.naming), f.naming?.bad, said()], [true, true, [["warning", "late.txt is already there", null]]], "a name taken by the time the script ran: the field stays open in peach, and nothing was replaced");
fake.make = { code: 1, stderr: "glyph: 1: cannot create /x: Permission denied\n" };
CALLS.length = 0;
f.namer.type("denied.txt", cx);
f.namer.submit(cx);
await calm(6);
eq([f.naming, said()], [null, [["warning", "denied.txt could not be made", "cannot create /x: Permission denied"]]], "any other failure: one notice with the system's reason, and the field goes");
fake.make = { code: 0 };
// New file beside a file, and in the folder on show, and from a file found.
f.menuAt({ kind: "file", path: `${API}/tests/test_import.py`, name: "test_import.py", from: "tree" }, cx);
openMenu();
pick(0);
await calm();
closeMenu();
eq(f.naming.dir, `${API}/tests`, "New file on a file: beside it, in its folder");
key("escape");
f.menuAt({ kind: "top", path: API, name: "api", from: "blank" }, cx);
openMenu();
pick(1);
await calm();
closeMenu();
eq([f.naming.dir, f.naming.kind, rowsOf(f.render(cx))[0], icons(byId(f.render(cx), "files-name"))], [API, "d", "files-name", ["folder"]], "New folder on the empty part: first in the folder on show, with a folder's icon");
key("escape");
f.seek("imp", cx);
await calm();
f.menuAt({ kind: "file", path: `${API}/src/importer.py`, name: "importer.py", from: "found" }, cx);
openMenu();
pick(0);
await calm();
closeMenu();
eq([f.find, f.naming.dir, f.open.has("src"), Boolean(byId(f.render(cx), "files-tree"))], ["", `${API}/src`, true, true], "New file on a file found: the find goes, and the field stands in its folder in the tree");
key("escape");

// A choice waits until its popup has gone, when Herdr gives the keyboard back to the pane; then
// it wakes the panel's task inside the menu's own call, where what it started would be the
// menu's and end with the popup: it is only noted there, and the panel's next draw does it.
f.menuAt({ kind: "file", path: `${API}/import.py`, name: "import.py", from: "tree" }, cx);
openMenu();
drawing = null;
byId(menuRoot(), "fm-2").handlers.on_click({}, cx);
await settled();
eq([f.menu?.choice?.verb, f.asked, f.naming, CALLS.at(-1)], ["rename", null, null, ["closeOverlay", "ov1"]], "a choice is kept on the menu's record, and its popup asked to close");
menu.gone();
await settled();
await settled();
eq([Boolean(f.asked), f.naming, f.menu], [true, null, null], "the popup gone, the choice is handed over and noted: nothing is done in the menu's own call");
drawing = f;
f.render(cx);
eq([f.asked, f.naming, waits.at(-1)], [null, null, 0], "the panel's next draw starts it on a timer of its own");
await calm();
eq(f.naming?.verb, "rename", "which does it");
closeMenu();
key("escape");
// A popup whose going Herdr never told of: its choice is done a moment later anyway.
f.menuAt({ kind: "file", path: `${API}/import.py`, name: "import.py", from: "tree" }, cx);
openMenu();
byId(menuRoot(), "fm-2").handlers.on_click({}, cx);
f.menu.chosenAt = Date.now() - 2500;
f.tick(cx);
await calm();
eq(f.naming?.verb, "rename", "a choice whose popup was never said to go is done after two seconds");
// The field that loses the keyboard as it opens (the popup's going) takes it back.
f.handle.focus();
eq([Boolean(f.naming), waits.at(-1), Boolean(timers.at(-1))], [true, 0, true], "losing the keyboard just after it opened, the field does not give up, and asks for it again");
await calm();
eq(KEYBOARD.owner === f.namer, true, "and has it again");
closeMenu();
key("escape");

// Rename: the row's own name becomes the field, the part before the last dot picked.
f.show(`${API}/import.py`, cx);
await calm();
f.menuAt({ kind: "file", path: `${API}/import.py`, name: "import.py", from: "tree" }, cx);
openMenu();
pick(2);
await calm();
closeMenu();
root = f.render(cx);
eq([Boolean(byId({ __node: byId(root, id("import.py")) }, "files-namer")), f.namer.value(), f.namer.selected_range(), KEYBOARD.owner === f.namer], [true, "import.py", { start: 0, end: 6 }, true], "Rename: the name in a field, \"import\" picked, with the keyboard");
eq(Boolean(byId(root, id("import.py")).handlers.on_click) || Boolean(byId(root, id("import.py")).props.drag_paths), false, "the row being renamed takes no click and no drag");
CALLS.length = 0;
ASKS.length = 0;
f.namer.submit(cx);
eq([f.naming, scripts(RENAMES).length], [null, 0], "Enter on the name unchanged gives up");
f.menuAt({ kind: "file", path: `${API}/import.py`, name: "import.py", from: "tree" }, cx);
openMenu();
pick(2);
await calm();
closeMenu();
f.namer.type("README.md", cx);
f.namer.submit(cx);
eq([f.naming?.bad, said(), scripts(RENAMES).length], [true, [["warning", "README.md is already there", null]], 0], "a name already there: peach, a notice, nothing renamed");
CALLS.length = 0;
f.namer.type("sub/x.py", cx);
f.namer.submit(cx);
eq(said(), [["warning", "A name can't have / in it", null]], "a name with a separator: refused");
f.namer.type("Import.py", cx);
f.namer.submit(cx);
await calm(6);
eq(scripts(RENAMES)[0]?.split("\n")[0], `set -- '${API}' 'import.py' 'Import.py' '1'`, "another case of the same name: the script is told, and decides on the disk");
eq([f.file, f.cursor], [`${API}/Import.py`, `${API}/Import.py`], "renamed: the file on show stays on show under its new name");
// A folder that was open stays open, with what was open inside it.
f.open = new Set(["tests", "tests/fixtures"]);
f.dirs.set(f.spot(null, `${API}/tests`), { entries: [{ name: "fixtures", dir: true, size: null }, { name: "test_import.py", dir: false, size: 1 }], more: false, error: null, loading: false });
f.show(`${API}/tests/test_import.py`, cx);
await calm();
f.menuAt({ kind: "dir", path: `${API}/tests`, name: "tests", from: "tree" }, cx);
openMenu();
pick(3);
await calm();
closeMenu();
eq(f.namer.selected_range(), { start: 0, end: 5 }, "a folder's whole name is picked");
f.namer.type("checks", cx);
f.namer.submit(cx);
await calm(6);
eq([[...f.open].sort(), f.file, f.dirs.has(f.spot(null, `${API}/checks`))], [["checks", "checks/fixtures"], `${API}/checks/test_import.py`, true], "a renamed folder stays open with what was open inside it, and the file on show in it stays on show");
// Gone by then, or refused.
fake.rename = { code: 4, stderr: "import.py is not there any more\n" };
f.menuAt({ kind: "file", path: `${API}/README.md`, name: "README.md", from: "tree" }, cx);
openMenu();
pick(2);
await calm();
closeMenu();
CALLS.length = 0;
f.namer.type("READ.md", cx);
f.namer.submit(cx);
await calm(6);
eq([f.naming, said()], [null, [["warning", "README.md is not there any more", "Nothing was renamed."]]], "gone by then: said, nothing renamed");
fake.rename = { code: 0 };

// Delete's aftermath: the preview closes, and what was open under a deleted folder is forgotten.
f.open = new Set(["checks", "checks/fixtures", "src"]);
f.show(`${API}/checks/fixtures/sample.csv`, cx);
await calm();
fake.what = "d\n";
f.menuAt({ kind: "dir", path: `${API}/checks`, name: "checks", from: "tree" }, cx);
openMenu();
await calm();
pick(6);
pick(6);
await calm(6);
closeMenu();
eq([[...f.open], f.file], [["src"], null], "a folder deleted: what was open under it is forgotten, and the preview of a file in it closes");
fake.remove = { code: 1, stderr: "rm: cannot remove 'x': Permission denied\n" };
f.menuAt({ kind: "dir", path: `${API}/src`, name: "src", from: "tree" }, cx);
openMenu();
await calm();
CALLS.length = 0;
ASKS.length = 0;
pick(6);
pick(6);
await calm(6);
closeMenu();
eq([said(), ASKS.some((a) => a[1] === "sh" && /^set -- '/.test(a[2][1]) && a[2][1].includes("printf"))], [[["warning", "src could not be deleted", "rm: cannot remove 'x': Permission denied"]], true], "a failure: one notice with the system's reason, and the tree reads again");
fake.remove = { code: 0 };
fake.what = "f\n";

// The keyboard after a menu: Herdr gives it to the pane as a popup goes, and the panel takes it
// back where it was as the menu opened, unless a press elsewhere closed the menu.
{
  const pane = focusHandle();
  const goes = async (how) => { how(); pane.focus(); await calm(); };
  f.handle.focus();
  right(f.render(cx), id("README.md"));
  openMenu();
  await goes(() => menuKey("escape"));
  eq(KEYBOARD.owner === f.handle, true, "the panel had it: Esc, and it is the panel's again once the popup went");
  closeMenu();
  f.handle.focus();
  right(f.render(cx), id("README.md"));
  openMenu();
  await goes(() => pick(3));
  eq([clipboard.at(-1), KEYBOARD.owner === f.handle], [`${API}/README.md`, true], "and after a choice");
  closeMenu();
  f.handle.focus();
  right(f.render(cx), id("README.md"));
  openMenu();
  byId(f.render(cx), "files").handlers.on_mouse_down_out({ button: "left", position: { x: 300, y: 300 }, modifiers: {} }, cx);
  await goes(() => closeMenu());
  eq(KEYBOARD.owner === pane, true, "closed by a press beside it: the keyboard stays where that press put it");
  f.handle.focus();
  right(f.render(cx), id("README.md"));
  openMenu();
  byId(f.render(cx), "files").handlers.on_mouse_down_out({ button: "left", position: { x: 300, y: 300 }, modifiers: {} }, cx);
  menuRoot();
  byId(menuRoot(), "filemenu").handlers["on_mouse_down:left"]({}, cx);
  await goes(() => pick(3));
  eq(KEYBOARD.owner === f.handle, true, "a press on the menu itself is no press beside it");
  closeMenu();
  pane.focus();
  right(f.render(cx), id("README.md"));
  openMenu();
  await goes(() => menuKey("escape"));
  eq(KEYBOARD.owner === pane, true, "the pane had it as the menu opened: it stays the pane's");
  closeMenu();
  f.seek("imp", cx);
  f.look(cx);
  await calm();
  right(f.render(cx), "files-g-src/importer.py");
  openMenu();
  await goes(() => menuKey("escape"));
  eq([KEYBOARD.owner === f.finder, f.find], [true, "imp"], "the find field had it: it is the field's again");
  closeMenu();
  f.clear(cx, true);
  await calm();
}

// Nothing destructive from a single key, a click, a drag or a drop.
ASKS.length = 0;
byId(f.render(cx), id("fixtures")).handlers.on_drop({ paths: ["/Users/me/Desktop/x.txt"] }, cx);
await calm();
f.handle.focus();
f.cursor = `${API}/README.md`;
for (const k of ["delete", "enter", "backspace"]) key(k);
await calm();
eq([scripts(REMOVES).length, scripts(RENAMES).length, scripts(MAKES).length], [0, 0, 0], "keys, a drop: nothing removed, renamed or made");
f.back(cx);
await calm();

// Another pane with the keyboard, found by a draw: followed from a timer, not inside the draw,
// where its going elsewhere would ask to be drawn again (and close a menu open there).
{
  const { FOCUS: PANE } = await import("./herdr-fake.mjs");
  PANE.pane = "p4";
  drawing = null;
  const was = f.top.path, n0 = waits.length;
  f.render(cx);
  eq([f.top.path, waits.length - n0, waits.at(-1)], [was, 1, 0], "a draw that finds another pane goes nowhere itself, and starts a timer");
  drawing = f;
  await calm();
  eq(f.ctx.key.includes("p4"), true, "the timer follows it");
  PANE.pane = undefined;
  f.tick(cx);
  await calm();
}

// The refusals the panel makes itself, before any script.
CALLS.length = 0;
await f.remove({ ...f.menu, top: API, on: null, rel: "", path: API, name: "api", kind: "top" }, { verb: "delete", how: "gone", what: "d" }, cx);
await f.remove({ top: "/Users", on: null, rel: "me", path: "/Users/me", name: "me", kind: "dir" }, { verb: "delete", how: "gone", what: "d" }, cx);
eq(said().map((s) => [s[1], s[2]]), [["api could not be deleted", "it is the folder on show, a home or the top of a disk"], ["me could not be deleted", "it is the folder on show, a home or the top of a disk"]], "never the folder on show, nor a home: nothing run, and the notice says why, in the transfer window's words");
f.gone();
eq(panelOf(f.token), null, "a panel that goes leaves the menus' list");

// ---- The panel, end to end, against a real folder ------------------------------------------
{
  const top = path.join(ROOT, "panel");
  rmSync(top, { recursive: true, force: true });
  mkdirSync(path.join(top, "docs/drafts"), { recursive: true });
  writeFileSync(path.join(top, "docs/drafts/plan.md"), "plan");
  writeFileSync(path.join(top, "-dash.txt"), "d");
  writeFileSync(path.join(top, "it's a \"file\".txt"), "q");
  writeFileSync(path.join(top, "notes.txt"), "n");
  mkdirSync(path.join(top, "keep"));
  writeFileSync(path.join(top, "keep/k.txt"), "k");
  symlinkSync("keep", path.join(top, "to-keep"));
  const real = realpathSync(top);
  globalThis.__exec = (command, args, options) => {
    if (command === "open") return { code: 0, stdout: "", stderr: "" };
    if (command !== "sh" || options?.on || !String(args[1] ?? "").includes(ROOT)) return undefined;
    const r = spawnSync("/bin/sh", args, { encoding: "utf8" });
    return { code: r.status, stdout: r.stdout, stderr: r.stderr };
  };
  LOCAL.trash = null;
  const g = new Files(cx);
  drawing = g;
  await calm();
  g.goTo(null, top, true, cx);
  await calm(6);
  const rel = (p) => `files-${top}/${p}`;
  const names = () => byId(g.render(cx), "files-tree").children.map((c) => c?.__node?.id).filter((x) => x?.startsWith(`files-${top}/`)).map((x) => x.slice(top.length + 7));
  eq(names(), ["docs", "keep", "to-keep", "-dash.txt", "it's a \"file\".txt", "notes.txt"], "a real folder, read by the real sh");
  const act = async (subject, row, typed) => {
    g.menuAt(subject, cx);
    const spec = CALLS.filter((c) => c[0] === "openOverlay").at(-1)[1];
    globalThis.__props = { ...spec.props, overlay: "ov1" };
    const m = new FileMenu(cx);
    await calm();
    const rows = g.menu.rows.map((r) => r.verb);
    const i = rows.indexOf(row);
    byId(m.render(cx), `fm-${i}`).handlers.on_click({}, cx);
    if (row === "delete") { await calm(); byId(m.render(cx), `fm-${i}`).handlers.on_click({}, cx); }
    m.gone();
    delete globalThis.__props;
    await calm(6);
    if (typed !== undefined) {
      g.namer.type(typed, cx);
      g.namer.submit(cx);
      await calm(8);
    }
  };
  const file = (name) => ({ kind: "file", path: `${top}/${name}`, name, from: "tree" });
  const dir = (name) => ({ kind: "dir", path: `${top}/${name}`, name, from: "tree" });
  await act({ kind: "top", path: top, name: "panel", from: "blank" }, "file", "fresh.txt");
  eq([existsSync(path.join(top, "fresh.txt")), names().includes("fresh.txt"), g.cursor], [true, true, `${top}/fresh.txt`], "New file in the folder on show: on the disk, read again at once, and the row the arrows are on");
  await act(dir("docs"), "folder", "made/deeper");
  eq([lstatSync(path.join(top, "docs/made/deeper")).isDirectory(), g.open.has("docs"), g.open.has("docs/made"), names().includes("docs/made")], [true, true, true, true], "New folder with / in a folder: made with the folder on the way, and open down to it");
  await act(file("notes.txt"), "file", "notes.txt");
  eq([g.naming?.bad, readFileSync(path.join(top, "notes.txt"), "utf8")], [true, "n"], "a name already there: refused, nothing replaced");
  g.unname(cx);
  await act(file("notes.txt"), "rename", "renamed notes.txt");
  eq([existsSync(path.join(top, "renamed notes.txt")), existsSync(path.join(top, "notes.txt")), names().includes("renamed notes.txt")], [true, false, true], "Rename: on the disk, and in the tree at once");
  g.open.add("docs/drafts");
  g.show(`${top}/docs/drafts/plan.md`, cx);
  await calm(6);
  await act(dir("docs"), "rename", "papers");
  eq([existsSync(path.join(top, "papers/drafts/plan.md")), g.open.has("papers/drafts"), g.file, names().includes("papers/drafts/plan.md")], [true, true, `${top}/papers/drafts/plan.md`, true], "a folder renamed with a file on show in it: open as it was, the file still on show");
  await act(file("-dash.txt"), "delete");
  eq([there(path.join(top, "-dash.txt")), names().includes("-dash.txt")], [false, false], "Delete twice on a name that begins with -: gone from the disk and the tree");
  await act(file("it's a \"file\".txt"), "delete");
  eq(there(path.join(top, "it's a \"file\".txt")), false, "and on one with a space and quotes");
  await act(dir("to-keep"), "delete");
  eq([there(path.join(top, "to-keep")), existsSync(path.join(top, "keep/k.txt"))], [false, true], "a link to a folder: the link goes, the folder and what is in it stay");
  await act(dir("papers"), "delete");
  eq([there(path.join(top, "papers")), g.file, [...g.open].some((r) => r.startsWith("papers"))], [false, null, false], "a folder with things in it, deleted for good: the preview of a file in it closes, and what was open in it is forgotten");
  // Gone behind the panel's back, with the menu open: said, nothing done.
  CALLS.length = 0;
  g.menuAt(file("fresh.txt"), cx);
  rmSync(path.join(top, "fresh.txt"));
  const spec2 = CALLS.filter((c) => c[0] === "openOverlay").at(-1)[1];
  globalThis.__props = { ...spec2.props, overlay: "ov1" };
  const m2 = new FileMenu(cx);
  await calm(6);
  byId(m2.render(cx), "fm-6").handlers.on_click({}, cx);
  eq(text(byId(m2.render(cx), "fm-6")), "It is not there any more", "the red row says it is gone");
  m2.gone();
  delete globalThis.__props;
  // Acted on by its path: the tree read again while a menu is open moves rows, not what is acted on.
  writeFileSync(path.join(top, "a-first.txt"), "a");
  g.menuAt(file("renamed notes.txt"), cx);
  g.refresh(cx, true);
  await calm(6);
  const spec3 = CALLS.filter((c) => c[0] === "openOverlay").at(-1)[1];
  globalThis.__props = { ...spec3.props, overlay: "ov1" };
  const m3 = new FileMenu(cx);
  await calm();
  byId(m3.render(cx), "fm-6").handlers.on_click({}, cx);
  byId(m3.render(cx), "fm-6").handlers.on_click({}, cx);
  m3.gone();
  delete globalThis.__props;
  await calm(8);
  eq([there(path.join(top, "renamed notes.txt")), there(path.join(top, "a-first.txt"))], [false, true], "the row the menu opened on goes, though another row now stands where it stood");
  g.gone();
  rmSync(ROOT, { recursive: true, force: true });
}

// ---- Several things at once, and a menu's other host (the transfer window) ------------------
{
  const M = await import("./filemenu.mjs");
  // Rows: several things, the rows of one folder (flat), and a copy to the other side first.
  const verbs = (s, l = { show: "open" }) => M.rowsFor(s, l, "macos").map((r) => r.verb + (r.rule ? "|" : ""));
  const many = (whats, on = null) => ({ kind: "many", on, items: whats.map((w, k) => ({ name: `n${k}`, rel: `n${k}`, path: `/t/n${k}`, dir: w === "d", what: w })) });
  eq(verbs(many(["f", "f"])), ["file", "folder", "copy|", "delete|"], "several things: new things, their paths, then Delete");
  eq(M.rowsFor(many(["f", "f", "d"]), { show: "open" }, "macos").map((r) => r.label), ["New file", "New folder", "Copy paths", "Delete 3 items"], "in words: Copy paths, and Delete that says how many");
  eq([verbs({ kind: "file", on: null, flat: true }), verbs({ kind: "dir", on: null, flat: true })], [["file", "folder", "rename|", "copy", "show", "delete|"], ["file", "folder", "into|", "rename", "copy", "show", "delete|"]], "one folder's rows: no relative path, which is the name");
  eq(M.rowsFor({ kind: "dir", on: null, flat: true }, { show: "open" }, "macos").find((r) => r.verb === "into").label, "Open", "a folder's row there opens, as its chevron says");
  eq(verbs({ kind: "file", on: null, flat: true, send: { icon: "arrow-right", label: "Copy to x on alpha" } }), ["send", "file|", "folder", "rename|", "copy", "show", "delete|"], "a copy to the other side comes first, under it a rule");
  eq(verbs({ kind: "top", on: null, flat: true }), ["file", "folder", "copy|", "show"], "the folder on show there: as in the panel");

  // What Delete says for several, true for each of them.
  const words = (whats, trash = null, on = null, done = true) => M.deleteWords(many(whats, on), { trash, done }).label;
  const how = (whats, trash = null) => M.deleteWords(many(whats), { trash, done: true }).how;
  eq([words([null, "f"]), M.deleteWords(many(["f", null]), { trash: null, done: true }).ready, words(["f", "f"], "trash", null, false)], ["Delete 2 items", false, "Delete 2 items"], "until each has been looked at, and this computer's trash is known: nothing said, nothing done");
  eq([words(["f", "f"], "trash"), words(["f", "f", "d"], "trash"), words(["f", "d"], "recycle"), how(["f", "d"], "gio")], ["Again to move both to the Trash", "Again to move all 3 to the Trash", "Again to move both to the Recycle Bin", "gio"], "a trash: both, or all of them, to it");
  eq([words(["f", "f"]), words(["f", "d", "f"]), words(["d"].concat(["f"]), null, "alpha"), how(["f", "f"])], ["Again to delete both for good", "Again to delete all 3 for good, and all that is in them", "Again to delete both for good, and all that is in them", "gone"], "for good, with what is in the folders, and on another machine");
  eq([words(["l", "l"]), words(["l", "l", "l"]), how(["l", "l"], "trash"), words(["l", "f", "f"], "trash"), words(["l", "l", "d"])], ["Again to remove both links", "Again to remove all 3 links", "unlink", "Again to remove 1 link and move 2 to the Trash", "Again to remove 2 links and delete 1 for good, and all that is in it"], "links are removed as links, and said apart");
  const stay = (whats, trash) => M.deleteWords({ kind: "many", on: null, items: whats.map((w, k) => ({ name: `n${k}.txt`, what: w })) }, { trash, done: true });
  eq([stay(["f", "gone"], "trash").label, stay(["f", { why: "a copy under way reads from it" }, "gone"]).label], ["Again to move 1 to the Trash. n1.txt is not there any more", "Again to delete 1 for good. n1.txt stays: a copy under way reads from it, and 1 more stays as it is"], "what stays as it is is named, with why");
  eq([stay(["gone", "gone"]).label, stay(["gone", "gone", "gone"]).label, stay(["gone", { why: "x is a link: go into it to change what is in it" }]).label, stay(["gone", "gone"]).how], ["Neither is there any more", "None of them is there any more", "n0.txt is not there any more, and 1 more stays as it is", "none"], "none of them can go: said, and nothing is done");
  eq(M.deleteWords({ kind: "file", on: null, what: M.inUse("a copy under way writes into it") }, { trash: "trash", done: true }), { ready: true, how: "none", label: "A copy under way writes into it" }, "one thing a copy uses: the red row says so, and does nothing");

  // Every script for several, word for word, sh and PowerShell.
  const WAY_EACH = ["way() {", "  x=$1", "  case /$x/ in */../*|*/./*|*//*) w=\"that leads out of the folder on show\"; return 6 ;; esac", "  d=${t%/}", "  while :; do", "    case $x in */*) ;; *) break ;; esac", "    d=$d/${x%%/*} x=${x#*/}", "    if [ -L \"$d\" ]; then w=\"${d##*/} is a link: go into it to change what is in it\"; return 6; fi", "  done", "  p=$d/$x n=$x", "}"];
  const PS_HEAD4 = ["[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)", "$ErrorActionPreference = 'Stop'", "function no($c, $w) { [Console]::Error.WriteLine($w); exit $c }", "if (-not [IO.Directory]::Exists($t)) { no 4 'the folder on show is not there any more' }", "$a = @($a)"];
  const PS_EACH = ["  $s = $r.Split('/'); $why = ''; $z = ''", "  if ($s -contains '' -or $s -contains '.' -or $s -contains '..') { $why = 'that leads out of the folder on show' }", "  else {", "    $d = $t.TrimEnd('/')", "    for ($j = 0; $j -lt $s.Length - 1; $j++) {", "      $d = $d + '/' + $s[$j]", "      $x = Get-Item -LiteralPath $d -Force -ErrorAction SilentlyContinue", "      if ($x -and $x.LinkType) { $why = $s[$j] + ' is a link: go into it to change what is in it'; break }", "    }", "  }", "  if (-not $why) {", "    $m = $s[-1]; $p = $d + '/' + $m", "    $x = Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue", "    $z = if (-not $x) { 'gone' } elseif ($x.LinkType -in 'SymbolicLink', 'Junction') { 'l' } elseif ($x.PSIsContainer) { 'd' } else { 'f' }", "  }"];
  const MANY = {
    whatMany: ["set -- '/Users/me/it'\"'\"'s here' 'a b' '-x' 'q'\"'\"'s/r'", "t=$1", "shift", "cd \"$t\" 2>/dev/null || { echo \"the folder on show is not there any more\" >&2; exit 4; }", ...WAY_EACH,
      "for r in \"$@\"; do", "  if way \"$r\"; then", "    if [ -L \"$p\" ]; then k=l; elif [ -d \"$p\" ]; then k=d; elif [ -e \"$p\" ]; then k=f; else k=gone; fi", "  else k=\"!$w\"; fi", "  printf \"%s\\0\" \"$k\"", "done"],
    removeMany: ["set -- '/t' 'gio' 'a b' 'f' 'dir' 'd' 'lnk' 'l'", "t=$1 m=$2", "shift 2", "case $m in trash|gio|gone|unlink) ;; *) echo \"it was not said how to delete them, so nothing was deleted\" >&2; exit 3 ;; esac", "cd \"$t\" 2>/dev/null || { echo \"the folder on show is not there any more\" >&2; exit 4; }", ...WAY_EACH,
      "h=$(cd \"$HOME\" 2>/dev/null && pwd -P)", "while [ \"$#\" -gt 1 ]; do", "  w=", "  way \"$1\"; e=$?", "  if [ \"$e\" != 0 ]; then :", "  elif [ ! -e \"$p\" ] && [ ! -L \"$p\" ]; then e=4 w=\"$n is not there any more\"", "  else",
      "    if [ -L \"$p\" ]; then k=l; elif [ -d \"$p\" ]; then k=d; else k=f; fi", "    if [ \"$k\" != \"$2\" ]; then e=7 w=\"$n changed since the menu opened\"",
      "    elif [ \"$k\" = d ] && [ -n \"$h\" ] && [ \"$(cd \"$p\" 2>/dev/null && pwd -P)\" = \"$h\" ]; then e=6 w=\"that is the home folder\"",
      "    elif [ \"$k\" = l ]; then w=$(rm -- \"$p\" 2>&1) || e=1", "    elif [ \"$m\" = trash ]; then w=$(/usr/bin/trash -s \"$p\" 2>&1) || e=1", "    elif [ \"$m\" = gio ]; then w=$(gio trash -- \"$p\" 2>&1) || e=1",
      "    elif [ \"$m\" != gone ]; then e=3 w=\"$n is not a link, so nothing was deleted\"", "    elif [ \"$k\" = d ]; then w=$(rm -r -- \"$p\" 2>&1) || e=1", "    else w=$(rm -- \"$p\" 2>&1) || e=1", "    fi", "  fi", "  printf \"%s\\0%s\\0\" \"$e\" \"$w\"", "  shift 2", "done"],
    psWhatMany: ["& { param($t, $a)", ...PS_HEAD4, "$o = [Text.StringBuilder]::new()", "foreach ($r in $a) {", ...PS_EACH, "  if ($why) { $z = '!' + $why }", "  [void]$o.Append($z + [char]0)", "}", "[Console]::Out.Write($o.ToString())", "} 'C:/Users/me/it''s' @('a b', 'c’’s/d', '-x')"],
    psRemoveMany: ["& { param($t, $h, $a)", ...PS_HEAD4,
      "if ($h -notin 'recycle', 'gone', 'unlink') { no 3 'it was not said how to delete them, so nothing was deleted' }", "$n = [int]($a.Length / 2); $c = [int[]]::new($n); $y = [string[]]::new($n); $q = [string[]]::new($n); $any = $false", "if ($h -eq 'recycle') {", "  if (-not [Environment]::UserInteractive) { no 8 'the Recycle Bin can''t be reached from here, so nothing was deleted' }", "  Add-Type -AssemblyName Microsoft.VisualBasic", "}",
      "$at = [DateTime]::UtcNow.AddSeconds(-2)", "for ($i = 0; $i -lt $n; $i++) {", "  $r = $a[2 * $i]; $k = $a[2 * $i + 1]; $c[$i] = 0; $y[$i] = ''", ...PS_EACH,
      "  if ($why) { $c[$i] = 6; $y[$i] = $why; continue }", "  if ($z -eq 'gone') { $c[$i] = 4; $y[$i] = $m + ' is not there any more'; continue }", "  if ($z -ne $k) { $c[$i] = 7; $y[$i] = $m + ' changed since the menu opened'; continue }",
      "  if ($z -eq 'd' -and $x.FullName.TrimEnd([char]92) -eq ([string]$HOME).TrimEnd([char]92)) { $c[$i] = 6; $y[$i] = 'that is the home folder'; continue }", "  $w = $p.Replace('/', [string][char]92)", "  try {",
      "    if ($z -eq 'l' -and $x.PSIsContainer) { [IO.Directory]::Delete($w) }", "    elseif ($z -eq 'l') { [IO.File]::Delete($w) }", "    elseif ($h -eq 'recycle') {",
      "      if ($z -eq 'd') { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($w, 'OnlyErrorDialogs', 'SendToRecycleBin') }", "      else { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($w, 'OnlyErrorDialogs', 'SendToRecycleBin') }", "      $q[$i] = $w; $any = $true", "    }",
      "    elseif ($h -ne 'gone') { $c[$i] = 3; $y[$i] = $m + ' is not a link, so nothing was deleted' }", "    elseif ($z -eq 'd') { [IO.Directory]::Delete($w, $true) }", "    else { [IO.File]::Delete($w) }", "  } catch { $c[$i] = 1; $y[$i] = $_.Exception.Message }", "}",
      "if ($any) {", "  $u = ([Security.Principal.WindowsIdentity]::GetCurrent()).User.Value", "  $bin = [IO.Path]::GetPathRoot($t.Replace('/', [string][char]92)) + '$Recycle.Bin' + [char]92 + $u", "  $kept = @{}",
      "  if ([IO.Directory]::Exists($bin)) { foreach ($f in [IO.Directory]::GetFiles($bin, '$I*')) {", "    $b = [IO.File]::ReadAllBytes($f); if ($b.Length -lt 28 -or [DateTime]::FromFileTimeUtc([BitConverter]::ToInt64($b, 16)) -lt $at) { continue }",
      "    $o = if ([BitConverter]::ToInt64($b, 0) -eq 1) { [Text.Encoding]::Unicode.GetString($b, 24, [Math]::Min(520, $b.Length - 24)).Split([char]0)[0] } else { [Text.Encoding]::Unicode.GetString($b, 28, [Math]::Max(0, [BitConverter]::ToInt32($b, 24) - 1) * 2) }",
      "    $kept[$o] = 1", "  } }", "  for ($i = 0; $i -lt $n; $i++) { if ($q[$i] -and -not $kept.ContainsKey($q[$i])) { $c[$i] = 9; $y[$i] = 'the Recycle Bin did not take it, so it was deleted for good' } }", "}",
      "$o = [Text.StringBuilder]::new()", "for ($i = 0; $i -lt $n; $i++) { [void]$o.Append([string]$c[$i] + [char]0 + [string]$y[$i] + [char]0) }", "[Console]::Out.Write($o.ToString())", "} 'C:/Users/me' 'recycle' @('a b', 'd', 'it''s', 'f', 'j', 'l')"],
  };
  const got = {
    whatMany: M.shWhatMany("/Users/me/it's here", ["a b", "-x", "q's/r"]), removeMany: M.shRemoveMany("/t", "gio", [{ rel: "a b", what: "f" }, { rel: "dir", what: "d" }, { rel: "lnk", what: "l" }]),
    psWhatMany: M.psWhatMany("C:/Users/me/it's", ["a b", "c’s/d", "-x"]), psRemoveMany: M.psRemoveMany("C:/Users/me", "recycle", [{ rel: "a b", what: "d" }, { rel: "it's", what: "f" }, { rel: "j", what: "l" }]),
  };
  for (const [k, lines] of Object.entries(MANY)) {
    const have = got[k].split("\n");
    const at = lines.findIndex((l, i) => l !== have[i]);
    ok(at < 0 && have.length === lines.length, `the ${k} script, word for word${at >= 0 ? `: line ${at + 1} is ${JSON.stringify(have[at])}, not ${JSON.stringify(lines[at])}` : ""}`);
  }
  for (const [k, s] of Object.entries(got)) ok(!/ -f\b| -rf\b| -fr\b|--force|-Force\b/.test(s.replace(/Get-Item -LiteralPath \$\w+ -Force -ErrorAction SilentlyContinue/g, "")), `the ${k} script has no force flag`);
  ok([got.psWhatMany, got.psRemoveMany].every((s) => !s.includes('"') && !s.includes("\\")), "no PowerShell script for several holds a double quote or a backslash");
  ok(!/\/usr\/bin\/trash[^\n]*--/.test(got.removeMany), "macOS's trash is given no -- there either");

  // Cut into runs that each fit in one command line: a Unix machine's 128 KiB argument, in
  // UTF-8 bytes, and Windows' 32767-unit command line.
  const long = Array.from({ length: 2400 }, (_, k) => `report-${String(k).padStart(4, "0")}-${"é".repeat(12)}-${k % 7 ? "x" : "it's"}.txt`);
  const shRuns = M.whatRuns("/t", long), psRuns = M.whatRuns("C:/t", long);
  const pairs = long.map((rel, k) => ({ rel, what: k % 3 ? "f" : "d" }));
  const shGo = M.removeRuns("/t", "gio", pairs), psGo = M.removeRuns("C:/t", "recycle", pairs);
  eq([M.RUN_SH, M.RUN_PS], [60000, 24000], "the most a script for several holds: 60000 bytes for sh, 24000 UTF-16 units for PowerShell");
  ok(shRuns.length > 1 && shRuns.every((r) => Buffer.byteLength(M.shWhatMany("/t", r)) <= M.RUN_SH) && shGo.every((r) => Buffer.byteLength(M.shRemoveMany("/t", "gio", r)) <= M.RUN_SH), `a long list cut into sh runs that fit (${shRuns.length} to look, ${shGo.length} to remove)`);
  ok(psRuns.length > shRuns.length && psRuns.every((r) => M.psWhatMany("C:/t", r).length <= M.RUN_PS) && psGo.every((r) => M.psRemoveMany("C:/t", "recycle", r).length <= M.RUN_PS), `and into PowerShell runs that fit (${psRuns.length} and ${psGo.length}), more of them, as Windows takes less`);
  ok(shRuns.slice(0, -1).every((r) => Buffer.byteLength(M.shWhatMany("/t", [...r, long[0]])) > M.RUN_SH - 200), "each run as full as it can be");
  eq([shRuns.flat(), psRuns.flat(), shGo.flat(), psGo.flat()], [long, long, pairs, pairs], "every thing once, in its order");
  eq(M.whatRuns("/t", ["x".repeat(70000), "y"]).map((r) => r.length), [1, 1], "a thing too long for any run gets one of its own");

  // The sh scripts for several, run for real against a folder of their own.
  const MROOT = path.join(process.cwd(), "filemenu-many");
  for (const [name, shell] of SHELLS) {
    rmSync(MROOT, { recursive: true, force: true });
    const top = path.join(MROOT, name.replace(/ /g, "-"), "top");
    const put = (rel, body = "x") => { mkdirSync(path.dirname(path.join(top, rel)), { recursive: true }); writeFileSync(path.join(top, rel), body); };
    put("a b.txt"); put("-dash.txt"); put("it's \"q\".txt"); put("dir/sub/deep.txt"); put("keep/k.txt"); put("changed");
    mkdirSync(path.join(top, "..", "outside"), { recursive: true });
    writeFileSync(path.join(top, "..", "outside", "o.txt"), "o");
    symlinkSync("keep", path.join(top, "to-keep"));
    symlinkSync("../outside", path.join(top, "way"));
    const at = (rel) => path.join(top, rel);
    const run = (script) => spawnSync(shell, ["-c", script, "glyph"], { encoding: "utf8" });
    let r = run(M.shWhatMany(top, ["a b.txt", "-dash.txt", "it's \"q\".txt", "dir", "to-keep", "nope", "way/o.txt", "../outside", "", "dir/sub/deep.txt"]));
    eq([r.status, r.stdout.split("\0")], [0, ["f", "f", "f", "d", "l", "gone", "!way is a link: go into it to change what is in it", "!that leads out of the folder on show", "!that leads out of the folder on show", "f", ""]], `${name}: what each of several is, one answer each, in order`);
    eq(run(M.shWhatMany(path.join(MROOT, "nope"), ["x"])).status, 4, `${name}: a folder on show that went: 4 for the whole run`);
    rmSync(at("changed"));
    mkdirSync(at("changed"));
    r = run(M.shRemoveMany(top, "gone", [{ rel: "a b.txt", what: "f" }, { rel: "-dash.txt", what: "f" }, { rel: "it's \"q\".txt", what: "f" }, { rel: "dir", what: "d" }, { rel: "to-keep", what: "l" }, { rel: "changed", what: "f" }, { rel: "nope", what: "f" }, { rel: "way/o.txt", what: "f" }, { rel: "../outside/o.txt", what: "f" }]));
    eq([r.status, r.stdout.split("\0")], [0, ["0", "", "0", "", "0", "", "0", "", "0", "", "7", "changed changed since the menu opened", "4", "nope is not there any more", "6", "way is a link: go into it to change what is in it", "6", "that leads out of the folder on show", ""]], `${name}: several removed, each answering for itself`);
    eq([there(at("a b.txt")), there(at("-dash.txt")), there(at("it's \"q\".txt")), there(at("dir")), there(at("to-keep")), existsSync(at("keep/k.txt")), existsSync(at("changed")), existsSync(path.join(top, "..", "outside", "o.txt"))], [false, false, false, false, false, true, true, true],
      `${name}: gone as said; a link's folder, one whose kind changed and anything outside stay`);
    mkdirSync(at("homeish"));
    r = spawnSync(shell, ["-c", M.shRemoveMany(top, "gone", [{ rel: "homeish", what: "d" }]), "glyph"], { encoding: "utf8", env: { ...process.env, HOME: at("homeish") } });
    eq([r.stdout.split("\0").slice(0, 2), existsSync(at("homeish"))], [["6", "that is the home folder"], true], `${name}: the home folder is never removed`);
    put("ro/locked.txt");
    spawnSync("chmod", ["a-w", at("ro")]);
    r = run(M.shRemoveMany(top, "gone", [{ rel: "ro/locked.txt", what: "f" }, { rel: "keep/k.txt", what: "f" }]));
    const f = r.stdout.split("\0");
    eq([f[0], /Permission denied/.test(M.reason(f[1])), f[2], there(at("ro/locked.txt"))], ["1", true, "0", true], `${name}: one the system refuses says the system's words, and the next still goes (${M.reason(f[1])})`);
    spawnSync("chmod", ["u+w", at("ro")]);
    // Deleting for good only when told so: any other way removes nothing.
    put("sure/x.txt"); put("plain.txt", "plain");
    symlinkSync("plain.txt", at("plain-link"));
    const three = [{ rel: "plain.txt", what: "f" }, { rel: "sure", what: "d" }, { rel: "plain-link", what: "l" }];
    for (const how of ["", "none", "recycle", "Gone", "bogus"]) {
      r = run(M.shRemoveMany(top, how, three));
      eq([r.status, M.reason(r.stderr), r.stdout, existsSync(at("plain.txt")), existsSync(at("sure/x.txt")), there(at("plain-link"))], [3, "it was not said how to delete them, so nothing was deleted", "", true, true, true],
        `${name}: told ${JSON.stringify(how)}, a way it does not know: the run ends with 3, nothing removed, a link neither`);
    }
    r = run(M.shRemoveMany(top, "unlink", three));
    eq([r.status, r.stdout.split("\0"), existsSync(at("plain.txt")), existsSync(at("sure/x.txt")), there(at("plain-link"))], [0, ["3", "plain.txt is not a link, so nothing was deleted", "3", "sure is not a link, so nothing was deleted", "0", "", ""], true, true, false],
      `${name}: told to remove links: the link goes, the file and the folder stay, each saying why`);
  }
  rmSync(MROOT, { recursive: true, force: true });

  // lookMany and removeMany against the real sh, through Herdr's exec as the hosts call it,
  // a long list cut into runs.
  {
    const top = path.join(MROOT, "runs");
    mkdirSync(top, { recursive: true });
    const names = Array.from({ length: 1300 }, (_, k) => `entry-${String(k).padStart(4, "0")}-${"ü".repeat(20)}.txt`);
    for (const n of names) writeFileSync(path.join(top, n), "");
    mkdirSync(path.join(top, "folder/inner"), { recursive: true });
    writeFileSync(path.join(top, "folder/inner/x.txt"), "x");
    const ran = [];
    globalThis.__exec = (command, args, options) => {
      if (command !== "sh" || options?.on || !String(args[1] ?? "").includes(MROOT)) return undefined;
      ran.push(Buffer.byteLength(args[1]));
      const r = spawnSync("/bin/sh", args, { encoding: "utf8" });
      return { code: r.status, stdout: r.stdout, stderr: r.stderr };
    };
    const kinds = await M.lookMany(null, top, [...names, "folder", "folder/inner/x.txt", "gone.txt"]);
    eq([kinds.length, kinds.slice(0, 2), kinds.slice(-3), ran.length > 1, ran.every((b) => b <= M.RUN_SH)], [1303, ["f", "f"], ["d", "f", "gone"], true, true], `lookMany: an answer for each of 1303, in ${ran.length} runs that each fit`);
    ran.length = 0;
    const items = [...names.map((rel) => ({ rel, what: "f" })), { rel: "folder", what: "d" }, { rel: "folder/inner/x.txt", what: "f" }, { rel: "gone.txt", what: "gone" }, { rel: "hidden.txt", what: { why: "a copy under way reads from it" } }];
    const res = await M.removeMany(null, top, "gone", items);
    eq([res.length, res.filter((x) => x.code === 0).length, res.at(-3), res.at(-2), res.at(-1), ran.length > 1, readdirSync(top)], [1304, 1302, { code: 0, said: "" }, { code: 4, said: "gone.txt is not there any more" }, { code: 2, said: "a copy under way reads from it" }, true, []],
      "removeMany: each removed as said, in runs; a thing inside a folder that goes gets that folder's answer; what was not found to be l, d or f is not asked for");
    eq(await M.removeMany(null, path.join(MROOT, "nope"), "gone", [{ rel: "a", what: "f" }, { rel: "b", what: "f" }]), [{ code: 4, said: "the folder on show is not there any more" }, { code: 4, said: "the folder on show is not there any more" }], "a run that ends at once: its reason for each thing in it");
    writeFileSync(path.join(top, "stays.txt"), "s");
    mkdirSync(path.join(top, "stays"));
    const told = await M.removeMany(null, top, "bogus", [{ rel: "stays.txt", what: "f" }, { rel: "stays", what: "d" }]);
    eq([told, existsSync(path.join(top, "stays.txt")), existsSync(path.join(top, "stays"))], [[{ code: 3, said: "it was not said how to delete them, so nothing was deleted" }, { code: 3, said: "it was not said how to delete them, so nothing was deleted" }], true, true],
      "removeMany told a way the script does not know: 3 for each, nothing removed");
    globalThis.__exec = () => ({ code: 0, stdout: "0\0\0", stderr: "" });
    eq(await M.removeMany(null, "/t", "gone", [{ rel: "a", what: "f" }, { rel: "b", what: "f" }]), [{ code: 0, said: "" }, { code: -1, said: "it ended without saying whether it went" }], "a run that said less than it was asked: the rest are not taken for gone");
    globalThis.__exec = () => { throw new Error("`herdr.exec`: cannot run sh: program not found"); };
    eq((await M.lookMany(null, "/t", ["a"]))[0], { why: "`herdr.exec`: cannot run sh: program not found" }, "a run that can't start: why, for each");
    ran.length = 0;
    globalThis.__exec = (command, args) => { ran.push([command, args.slice(0, 3)]); return { code: 0, stdout: "f\0", stderr: "" }; };
    await M.lookMany("alpha", "C:/Users/me", ["a"]);
    eq([ran[0][0], ran[0][1].slice(0, 3)], ["powershell", ["-NoProfile", "-NonInteractive", "-Command"]], "a Windows disk: PowerShell");
    rmSync(MROOT, { recursive: true, force: true });
  }

  // The notice afterwards: how many went, and the first that did not, with why.
  const it = (...n) => n.map((name) => ({ name }));
  eq([M.removedNotice(it("a"), [{ code: 0 }]), M.removedNotice(it("a", "b"), [{ code: 0 }, { code: 0 }])], [null, null], "all went as said: no notice");
  eq(M.removedNotice(it("a.txt"), [{ code: 4 }]), { title: "a.txt is not there any more", body: "Nothing was deleted.", level: "warning" }, "one, gone already: as the panel says it");
  eq(M.removedNotice(it("a.txt", "b.txt", "c.txt"), [{ code: 0 }, { code: 1, said: "Permission denied" }, { code: 7, said: "c.txt changed since the menu opened" }]), { title: "1 of 3 were deleted", body: "b.txt: Permission denied.", level: "warning" }, "several: how many went, and the first reason");
  eq([M.removedNotice(it("a", "b"), [{ code: 7, said: "a changed since the menu opened" }, { code: 4, said: "b is not there any more" }]).title, M.removedNotice(it("a", "b", "c"), [{ code: 8, said: "x" }, { code: 8, said: "x" }, { code: 8, said: "x" }]).title], ["Neither was deleted", "None of the 3 was deleted"], "none went");
  eq(M.removedNotice(it("a", "b"), [{ code: 9 }, { code: 0 }]), { title: "1 of 2 were deleted for good", body: "The Recycle Bin did not take them.", level: "warning" }, "the Recycle Bin did not take one: said");

  // What a copy under way reads, from the arguments hc started it with, and what it writes.
  eq(M.sourcesIn(["scp", "-3", "-r", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", "--", "/Users/me/a b.txt", "alpha:/home/me/c\\[1\\] \\{x\\}.txt", "me@[fe80::1]:/srv/x\\*", "C:\\Users\\me\\d.txt", "bravo:/in/"]), ["/Users/me/a b.txt", "/home/me/c[1] {x}.txt", "/srv/x*", "C:/Users/me/d.txt"], "scp's sources: this computer's as written, another machine's unescaped, the folder it goes to left out");
  eq(M.sourcesIn(["sh", "-c", "cp -R -- 'C:/w/a b.txt' 'C:/w/it'\"'\"'s' 'C:/x/'"]), ["C:/w/a b.txt", "C:/w/it's"], "a Windows computer's own cp: its sources in sh's quotes");
  eq([M.sourcesIn(["sleep", "9"]), M.sourcesIn(null)], [null, null], "anything else: not known");
  // On a Windows computer the scp it starts has its pattern letters in brackets, in a path of
  // its own too; a direct copy's scp, started on another machine, has them after a "\".
  globalThis.__platform = "windows";
  eq(M.sourcesIn(["scp", "-3", "-r", "--", "C:/w/a[[]1].txt", "alpha:src/s[*] [[][[]]x] [?].txt", "C:/w/in/"]), ["C:/w/a[1].txt", "src/s* [[]x] ?.txt"], "a Windows computer's scp: its sources out of their brackets");
  eq(M.sourcesIn(["scp", "-r", "-F", "none", "--", "me@10.0.0.6:/home/me/a\\[1\\]", "/home/me/"]), ["/home/me/a[1]"], "a direct copy's, as anywhere");
  delete globalThis.__platform;
  const live = [{ id: "t5", from: null, to: "alpha", dir: "/home/me/in", name: "a b.txt", n: 2 }, { id: "t6", from: "alpha", to: null, dir: "/Users/me/drop", name: "big", n: 1 }, { id: "t7", from: null, to: "bravo", dir: "/x", name: "f", n: 1, failed: "scp: no" }, { id: "t8", from: "bravo", to: null, dir: "/Users/me/w", name: "lost.txt", n: 1 }];
  const ARGV = { t5: ["scp", "-3", "--", "/Users/me/src/a b.txt", "/Users/me/src/tree", "alpha:/home/me/in/"], t6: ["scp", "-3", "--", "alpha:/home/me/big", "/Users/me/drop/"] };
  ASKS.length = 0;
  globalThis.__hc = (args) => (args[0] === "get" ? (ARGV[args[1]] ? { code: 0, stdout: JSON.stringify({ address: args[1], argv: ARGV[args[1]] }), stderr: "" } : { code: 3, stdout: "", stderr: "not found" }) : null);
  const used = await M.using(null, ["/Users/me/src/a b.txt", "/Users/me/src", "/Users/me/src/tree/deep.txt", "/Users/me/src/other.txt", "/Users/me/drop", "/Users/me/drop/big", "/Users/me/drop/else.txt", "/Users/me", "/Users/me/w/lost.txt", "/Users/me/w/x"], live);
  eq(used, ["a copy under way reads from it", "a copy under way reads from it", "a copy under way reads from it", null, "a copy under way writes into it", "a copy under way writes it", null, "a copy under way reads from it", "a copy under way writes it", null],
    "this computer: a source, a folder it is in and what is in it are read; the folder a copy goes to is written into, and what it brings is written; the rest is free, and a failed copy uses nothing");
  eq(ASKS.filter((a) => a[0] === "hc" && a[1][0] === "get").map((a) => a[1][1]).sort(), ["t5", "t6", "t8"], "hc is asked once for each copy that touches the machine");
  eq(await M.using("alpha", ["/home/me/big", "/home/me/in", "/home/me/in/tree", "/home/me/other"], live), ["a copy under way reads from it", "a copy under way writes into it", "a copy under way writes it", null], "another machine's side of the copies");
  ASKS.length = 0;
  await M.using(null, ["/x"], live);
  eq(ASKS.filter((a) => a[0] === "hc" && a[1][1] !== "t8").length, 0, "what hc said is kept: it is not asked again");
  globalThis.__hc = null;
  eq(await M.using(null, ["/elsewhere/lost.txt", "/elsewhere/kept.txt"], [{ id: "t9", from: null, to: "alpha", dir: "/in", name: "lost.txt", n: 1 }]), ["a copy under way reads from it", null], "a copy hc can't say the sources of: anything of its machine named as its first source");

  // The menu with another host, about several things: what it says and what it hands over.
  const rec = { n: 3, kind: "many", on: null, top: "/t", items: [{ name: "a.txt", what: "f" }, { name: "lnk", what: "l" }, { name: "d", what: "d" }], copy: "/t/a.txt\n/t/lnk\n/t/d" };
  rec.rows = M.rowsFor(rec, { show: "open" }, "macos");
  const chosen = [];
  const host = { token: "host-9", menuOf: (n) => (n === 3 ? rec : null), chose: (n, c) => { chosen.push(c); return true; }, menuGone() {} };
  M.enrol(host);
  LOCAL.trash = "trash";
  globalThis.__props = { role: "filemenu", panel: "host-9", menu: 3, overlay: "ov5" };
  const m = new FileMenu(cx);
  const del = rec.rows.findIndex((r) => r.twice);
  byId(m.render(cx), `fm-${del}`).handlers.on_click({}, cx);
  eq(text(byId(m.render(cx), `fm-${del}`)), "Again to remove 1 link and move 2 to the Trash", "the red row for several, from each one's kind");
  byId(m.render(cx), `fm-${del}`).handlers.on_click({}, cx);
  eq(chosen.at(-1), { verb: "delete", how: "trash", what: ["f", "l", "d"] }, "the second choice hands over what was said: the trash, and each one's kind in order");
  byId(m.render(cx), "fm-2").handlers.on_click({}, cx);
  eq([clipboard.at(-1), chosen.at(-1)], ["/t/a.txt\n/t/lnk\n/t/d", { verb: "copy" }], "Copy paths: one a line");
  rec.pressed = true;
  byId(m.render(cx), "filemenu").handlers["on_mouse_down:left"]({ button: "left" }, cx);
  eq(rec.pressed, false, "a press on the menu is the menu's: a host that heard it as one beside itself does not count it");
  M.leave(host);
  delete globalThis.__props;
}

delete globalThis.__exec;
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
