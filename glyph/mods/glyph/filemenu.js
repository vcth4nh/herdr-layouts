// The Files panel's right-click menu, and what its rows do to a person's files. The panel
// (files.js) opens it as a popup at the pointer, on a file's row, a folder's row, the tree's
// empty part or the way down, or on a file found by name. It is drawn as a tab's menu is
// (menu.js): an icon and a few words a row, up and down move, Enter runs, Esc and a click
// beside it close. Opened with props { role: "filemenu", panel, menu }.
//
// The menu is another copy of the mod, in a popup. It talks to the panel that opened it, and
// to no other: each panel enrols here under a token of its own, which the popup's props name,
// with the number of the menu. The panel keeps what the menu is about (the row's path, its
// folder on show, its machine), and the menu acts only through the panel's own record of that
// one menu: it writes its choice there and closes. Once the popup has gone (its copy's
// close()), the panel does the choice, from a timer of its own, so that what it starts is the
// panel's and outlives the popup, and a name field takes the keyboard after Herdr gave it back
// to the pane (files.js, menuAt()). The panel closes the menu when its folder changes, when it
// goes out of sight and when it goes; a menu whose panel or record is gone closes itself.
//
// These rules hold for everything here that changes a file:
//   - Nothing is ever replaced. A script checks that a name is free before it moves or makes
//     anything ([ -e ] || [ -L ], Get-Item), makes a file without clobbering (set -C,
//     FileMode.CreateNew), and uses no force flag.
//   - The thing is named by the folder on show and its own way down from it (`rel`), never by
//     its place in a list: the tree may be read again while a menu is open. A thing that is
//     gone by then is said to be gone, and nothing is done.
//   - Its way down has no empty part, no `.` or `..`, no leading slash and no drive, and no
//     folder on it may be a link: what is changed is inside the folder on show, on the disk
//     too. The folder on show itself, a home folder, a drive's top and "/" are never renamed
//     or removed.
//   - A link is removed as a link: what it points at is never touched, nor put in a trash.
//   - Every path a script is given is inside the script, quoted, and starts with "/" or a
//     drive, so a name that begins with "-" is never read as an option (and gets "--" too).
//     Herdr on Windows reads an argument as a pattern, which a script never is.
//   - Removing takes two choices, and the second does what the first said in words: to the
//     system's trash on this computer where it has one that asks nobody anything (macOS's
//     /usr/bin/trash, Linux's gio, Windows' Recycle Bin), and for good everywhere else.
//   - Nothing destructive comes from one key press, one click, a drag or a drop.
//   - While a script runs, its row is busy and takes no second action.
// A Unix machine runs the sh scripts (plain POSIX: dash, bash as sh, busybox). A Windows
// computer or machine runs the PowerShell ones, whether it has Git's sh or not.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, closeOverlay, exec, checking, window as win } from "herdr";
import { quote, drive } from "./copy.js";
import { ICON, danger, alpha } from "./ui.js";

// px the menu is wide. A row that says what a deletion will do may take two lines.
export const MENU_W = 260;

// The panels, by the token each enrols with: a menu acts only through its own panel.
const PANELS = new Map();
export const enrol = (panel) => PANELS.set(panel.token, panel);
export const leave = (panel) => {
  if (PANELS.get(panel.token) === panel) PANELS.delete(panel.token);
};
export const panelOf = (token) => PANELS.get(token) ?? null;

// What this computer has: a trash that asks nobody anything ("trash": macOS's /usr/bin/trash,
// "gio": Linux's, "recycle": Windows' Recycle Bin), and a way to show a file in the system's
// file manager ("open", "gdbus" or "xdg-open", "explorer"). Asked once, by the first panel.
export const LOCAL = { trash: null, show: null, known: null, done: false };
const SH_LOCAL = [
  "[ -x /usr/bin/trash ] && echo trash",
  "for c in gio gdbus xdg-open; do command -v \"$c\" >/dev/null 2>&1 && echo \"$c\"; done",
  "exit 0",
].join("\n");
export function lookAround() {
  const system = win()?.platform;
  if (LOCAL.known || checking() || !system) return LOCAL.known;
  if (system === "windows") {
    Object.assign(LOCAL, { trash: "recycle", show: "explorer", done: true });
    return (LOCAL.known = Promise.resolve());
  }
  if (system === "macos") LOCAL.show = "open";
  LOCAL.known = exec("sh", ["-c", SH_LOCAL, "glyph"]).then((r) => {
    const has = new Set(String(r.stdout ?? "").split(/\s+/));
    if (system === "macos") LOCAL.trash = has.has("trash") ? "trash" : null;
    else {
      LOCAL.trash = has.has("gio") ? "gio" : null;
      LOCAL.show = has.has("gdbus") ? "gdbus" : has.has("xdg-open") ? "xdg-open" : null;
    }
  }).catch(() => {}).then(() => {
    LOCAL.done = true;
  });
  return LOCAL.known;
}

// The rows a menu has, by what it is about: { kind: "file" | "dir" | "top", on }. New things
// first, then what is about the thing itself, then Delete, as Close is last in a tab's menu.
// A row that can't be done there is left out: a file manager is this computer's only.
export function rowsFor(s, local = LOCAL, system = win()?.platform) {
  const rows = [
    { verb: "file", icon: "file-plus", label: "New file" },
    { verb: "folder", icon: "folder-plus", label: "New folder" },
  ];
  const group = rows.length;
  if (s.kind === "dir") rows.push({ verb: "into", icon: "folder-open", label: "Go into it" });
  if (s.kind !== "top") rows.push({ verb: "rename", icon: "pen", label: "Rename" });
  rows.push({ verb: "copy", icon: "copy", label: "Copy path" });
  if (s.kind === "file") rows.push({ verb: "relative", icon: "copy", label: "Copy relative path" });
  if (s.on === null && local.show) rows.push({ verb: "show", icon: "reveal", label: system === "macos" ? "Show in Finder" : system === "windows" ? "Show in Explorer" : "Show in file manager" });
  rows[group] = { ...rows[group], rule: true };
  if (s.kind !== "top") rows.push({ verb: "delete", icon: "trash", label: "Delete", rule: true, twice: true });
  return rows;
}

// What the red row says once Delete was chosen, and what the second choice then does
// (`how`): "trash", "gio" or "recycle" into this computer's trash, "unlink" for a link,
// "gone" for good, "none" for something that can't be removed. `ready` is false until the
// panel has looked at what the row is: nothing is done that was not said.
export function deleteWords(rec, local = LOCAL) {
  const w = rec?.what;
  if (w == null || (rec.on === null && !local.done)) return { ready: false, how: null, label: "Delete" };
  if (w === "gone") return { ready: true, how: "none", label: "It is not there any more" };
  if (typeof w === "object") return { ready: true, how: "none", label: w.why };
  if (w === "l") return { ready: true, how: "unlink", label: "Again to remove the link" };
  const trash = rec.on === null ? local.trash : null;
  if (trash === "recycle") return { ready: true, how: trash, label: "Again to move it to the Recycle Bin" };
  if (trash) return { ready: true, how: trash, label: "Again to move it to the Trash" };
  return { ready: true, how: "gone", label: w === "d" ? "Again to delete it for good, and all that is in it" : "Again to delete it for good" };
}

// How many bytes a name takes in UTF-8, which a disk counts up to 255 of. (Herdr's engine
// has no TextEncoder.)
const bytes = (s) => {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
};
// Windows keeps these names for devices, with any extension.
const DEVICES = /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\..*)?$/i;
// A name typed for a new file or folder, or a rename: { name, parts } when it can be one,
// { empty } when nothing was typed, else { why }. `nested`: a new thing, whose name may
// have "/" in it for the folders on the way (`notes/today.md`). `windows`: the folder is on
// a Windows disk, where "\" parts names too and more letters can't be in one.
export function nameProblem(text, o = {}) {
  let s = String(text ?? "").trim();
  if (!s) return { empty: true };
  if (o.windows) s = s.replace(/\\/g, "/");
  if (o.nested && s.length > 1 && s.endsWith("/")) s = s.slice(0, -1);
  if (!o.nested && s.includes("/")) return { why: `A name can't have ${o.windows && String(text).includes("\\") ? "\\" : "/"} in it` };
  if (s.startsWith("/")) return { why: "A path from the top of the disk leads out of this folder" };
  if (o.windows && /^[A-Za-z]:/.test(s)) return { why: "A drive leads out of this folder" };
  const parts = s.split("/");
  for (const [k, p] of parts.entries()) {
    if (!p) return { why: "A name can't be empty" };
    if (p === "..") return { why: ".. leads out of this folder" };
    if (p === ".") return { why: ". is this folder, not a name" };
    if (k === 0 && p === "~" && o.nested) return { why: "~ is home, not a name here" };
    if (/[\u0000-\u001f\u007f]/.test(p)) return { why: "A name can't hold a line break or a control character" };
    if (bytes(p) > 255) return { why: "That name is too long" };
    if (o.windows) {
      const bad = /[<>:"|?*]/.exec(p);
      if (bad) return { why: `A name can't have ${bad[0]} in it on Windows` };
      if (/[. ]$/.test(p)) return { why: "A name can't end with a dot or a space on Windows" };
      if (DEVICES.test(p)) return { why: `${p.split(".")[0].toUpperCase()} is a name Windows keeps for a device` };
    }
  }
  return { name: parts[parts.length - 1], parts };
}

// The part of a file's name a rename picks first: what is before its last dot. A folder's
// whole name, and a name that starts with its only dot (".env").
export function stem(name, dir = false) {
  const at = dir ? -1 : name.lastIndexOf(".");
  return at > 0 ? at : name.length;
}

// A path's way down from a folder, "" for the folder itself, null when it is not under it.
export function relOf(path, top) {
  const t = String(top ?? "").replace(/\/+$/, ""), p = String(path ?? "");
  const lower = (x) => (drive(top) ? x.toLowerCase() : x);
  if (lower(p) === lower(t) || lower(p) === lower(`${t}/`)) return "";
  return lower(p).startsWith(lower(`${t}/`)) ? p.slice(t.length + 1) : null;
}
// Whether a way down names something inside the folder (not the folder itself), the way the
// scripts take it: no empty part, no "." or "..", no leading slash and no drive.
export const inside = (rel) => typeof rel === "string" && rel !== "" && !/^[A-Za-z]:/.test(rel) && rel.split("/").every((p) => p && p !== "." && p !== "..");
// Whether a folder is a home: this machine's (`home`) or one in a usual place for homes.
export const isHome = (path, home = "") => {
  const p = String(path ?? "").replace(/\/+$/, "");
  return /^\/(?:Users|home)\/[^/]+$|^\/root$|^[A-Za-z]:\/Users\/[^/]+$/i.test(p) || (Boolean(home) && p.toLowerCase() === String(home).replace(/\/+$/, "").toLowerCase());
};

// The sh scripts. Each starts with what it is given, set in the script (`set --`), and the
// way down checked: the folder on show ($1) must be there, the way down ($2) must not lead
// out of it, and no folder on it may be a link. `d` is then the folder the thing is in, and
// `r` its name.
const WAY = [
  "t=$1 r=$2",
  'cd "$t" 2>/dev/null || { echo "the folder on show is not there any more" >&2; exit 4; }',
  'case /$r/ in */../*|*/./*|*//*) echo "that leads out of the folder on show" >&2; exit 6 ;; esac',
  "d=${t%/}",
  "while :; do",
  "  case $r in */*) ;; *) break ;; esac",
  "  d=$d/${r%%/*} r=${r#*/}",
  '  if [ -L "$d" ]; then echo "${d##*/} is a link: go into it to change what is in it" >&2; exit 6; fi',
  "done",
  "p=$d/$r",
];
// A folder that is this machine's home is never renamed or removed, by whatever way it is reached.
const HOME = [
  'h=$(cd "$HOME" 2>/dev/null && pwd -P)',
  'if [ -n "$h" ] && [ -d "$p" ] && [ ! -L "$p" ] && [ "$(cd "$p" 2>/dev/null && pwd -P)" = "$h" ]; then echo "that is the home folder" >&2; exit 6; fi',
];
const GONE = 'if [ ! -e "$p" ] && [ ! -L "$p" ]; then echo "$r is not there any more" >&2; exit 4; fi';

// Makes a file ($3 "f") or a folder ("d") at the way down $2, and the folders on the way
// that are not there yet. A folder on the way may already be there, as a folder that is
// not a link. Anything already at the end is left as it is, and what was made on the way
// goes again when the rest could not be made.
const MAKE = [
  "t=$1 r=$2 k=$3 e=0 m= l=",
  'cd "$t" 2>/dev/null || { echo "the folder on show is not there any more" >&2; exit 4; }',
  'case /$r/ in */../*|*/./*|*//*) echo "that leads out of the folder on show" >&2; exit 6 ;; esac',
  "d=${t%/}",
  "while :; do",
  "  case $r in */*) ;; *) break ;; esac",
  "  d=$d/${r%%/*} r=${r#*/}",
  '  if [ -L "$d" ]; then echo "${d##*/} is a link: go into it to make something in it" >&2; e=6; break',
  '  elif [ -d "$d" ]; then :',
  '  elif [ -e "$d" ]; then echo "${d##*/} is a file, so nothing can be made in it" >&2; e=5; break',
  '  elif mkdir -- "$d"; then m=${m:-$d} l=$d',
  "  else e=1; break",
  "  fi",
  "done",
  "p=$d/$r",
  'if [ "$e" = 0 ]; then',
  '  if [ -e "$p" ] || [ -L "$p" ]; then echo "$r is already there" >&2; e=5',
  '  elif [ "$k" = d ]; then mkdir -- "$p" || e=1',
  '  else (set -C; : > "$p") || e=1',
  "  fi",
  "fi",
  'if [ "$e" != 0 ] && [ -n "$l" ]; then',
  '  while rmdir -- "$l" 2>/dev/null && [ "$l" != "$m" ]; do l=${l%/*}; done',
  "fi",
  'exit "$e"',
];

// Gives the thing at $2 the name $3. A name that is there already is never taken, unless
// it is the same thing under another case of its name ($4 1), as a Mac's or Windows' disk has it.
const RENAME = [
  ...WAY,
  'case $3 in ""|.|..|*/*) echo "$3 can\'t be a name" >&2; exit 6 ;; esac',
  "q=$d/$3",
  GONE,
  ...HOME,
  'if [ -e "$q" ] || [ -L "$q" ]; then',
  '  if [ "$4" != 1 ] || [ ! "$p" -ef "$q" ]; then echo "$3 is already there" >&2; exit 5; fi',
  "fi",
  'mv -- "$p" "$q"',
];

// Removes the thing at $2, which must still be what the menu said ($3: "l" a link, "d" a
// folder, "f" anything else), the way the red row said ($4). A link is removed as a link.
// macOS's trash takes no "--": it would look for a file of that name. The path starts with "/".
const REMOVE = [
  ...WAY,
  GONE,
  'if [ -L "$p" ]; then k=l; elif [ -d "$p" ]; then k=d; else k=f; fi',
  'if [ "$k" != "$3" ]; then echo "$r changed since the menu opened" >&2; exit 7; fi',
  ...HOME,
  'if [ "$k" = l ]; then rm -- "$p"',
  'elif [ "$4" = trash ]; then /usr/bin/trash -s "$p"',
  'elif [ "$4" = gio ]; then gio trash -- "$p"',
  'elif [ "$k" = d ]; then rm -r -- "$p"',
  'else rm -- "$p"',
  "fi",
];

// What the thing at $2 is now: "l" a link, "d" a folder, "f" anything else, or "gone".
const WHAT = [
  ...WAY,
  'if [ -L "$p" ]; then echo l; elif [ -d "$p" ]; then echo d; elif [ -e "$p" ]; then echo f; else echo gone; fi',
];

// Shows a thing of this computer in Linux's file manager: picked in its folder ($3 1) or
// the folder itself opened. $1 is it as a file: URI, which a file manager that answers on
// the session's bus takes (org.freedesktop.FileManager1); else the folder ($2) is opened.
const SHOW = [
  "m=ShowFolders",
  '[ "$3" = 1 ] && m=ShowItems',
  "if command -v gdbus >/dev/null 2>&1 && gdbus call --session --dest org.freedesktop.FileManager1 --object-path /org/freedesktop/FileManager1 --method \"org.freedesktop.FileManager1.$m\" \"['$1']\" \"\" >/dev/null 2>&1; then exit 0; fi",
  'exec xdg-open "$2"',
];

const sh = (args, body) => `set -- ${args.map(quote).join(" ")}\n${body.join("\n")}`;
export const shMake = (top, rel, kind) => sh([top, rel, kind], MAKE);
export const shRename = (top, rel, name, same) => sh([top, rel, name, same ? "1" : "0"], RENAME);
export const shRemove = (top, rel, kind, how) => sh([top, rel, kind, how], REMOVE);
export const shWhat = (top, rel) => sh([top, rel], WHAT);
export const shShow = (uri, folder, one) => sh([uri, folder, one ? "1" : "0"], SHOW);
// A path as a file: URI, every letter that is not plain written as %XX ("'" too).
export const fileUri = (path) => `file://${String(path).split("/").map((p) => encodeURIComponent(p).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)).join("/")}`;

// The PowerShell scripts, for Windows. What each is given is a literal of PowerShell's own
// at its end, in which a quote is written twice, curly ones too. Neither "\" nor a double
// quote is in a script: Herdr hands it over in a command line. The way down is checked as
// the sh scripts check it, a link being a folder whose LinkType is SymbolicLink or Junction.
const lit = (s) => `'${String(s ?? "").replace(/['‘’‚‛]/g, "$&$&")}'`;
const ps = (params, args, body) => [`& { param(${params.join(", ")})`, ...PS_HEAD, ...body, `} ${args.map(lit).join(" ")}`].join("\n");
const PS_HEAD = [
  "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
  "$ErrorActionPreference = 'Stop'",
  "function no($c, $w) { [Console]::Error.WriteLine($w); exit $c }",
  "if (-not [IO.Directory]::Exists($t)) { no 4 'the folder on show is not there any more' }",
  "$s = $r.Split('/')",
  "if ($s -contains '' -or $s -contains '.' -or $s -contains '..') { no 6 'that leads out of the folder on show' }",
  "$d = $t.TrimEnd('/')",
];
const PS_WAY = [
  "for ($i = 0; $i -lt $s.Length - 1; $i++) {",
  "  $d = $d + '/' + $s[$i]",
  "  $x = Get-Item -LiteralPath $d -Force -ErrorAction SilentlyContinue",
  "  if ($x -and $x.LinkType) { no 6 ($s[$i] + ' is a link: go into it to change what is in it') }",
  "}",
  "$n = $s[-1]; $p = $d + '/' + $n",
  "$x = Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue",
  "$z = if (-not $x) { 'gone' } elseif ($x.LinkType -in 'SymbolicLink', 'Junction') { 'l' } elseif ($x.PSIsContainer) { 'd' } else { 'f' }",
];
const PS_HOME = "if ($z -eq 'd' -and $x.FullName.TrimEnd([char]92) -eq ([string]$HOME).TrimEnd([char]92)) { no 6 'that is the home folder' }";
const PS_GONE = "if ($z -eq 'gone') { no 4 ($n + ' is not there any more') }";
export const psMake = (top, rel, kind) => ps(["$t", "$r", "$k"], [top, rel, kind], [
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
]);
export const psRename = (top, rel, name, same) => ps(["$t", "$r", "$q", "$c"], [top, rel, name, same ? "1" : "0"], [
  "if ($q -eq '' -or $q -eq '.' -or $q -eq '..' -or $q.IndexOf('/') -ge 0 -or $q.IndexOf([char]92) -ge 0) { no 6 ($q + ' can''t be a name') }",
  ...PS_WAY,
  PS_GONE,
  PS_HOME,
  "$o = $d + '/' + $q",
  "$y = Get-Item -LiteralPath $o -Force -ErrorAction SilentlyContinue",
  "if ($y -and -not ($c -eq '1' -and $y.FullName -eq $x.FullName)) { no 5 ($q + ' is already there') }",
  "try {",
  // .NET Framework's Directory.Move takes no new case of the same name: it goes by a free one.
  "  if ($x.PSIsContainer -and $y) { $v = $p + '.glyph-' + [guid]::NewGuid().ToString('N').Substring(0, 8); [IO.Directory]::Move($p, $v); [IO.Directory]::Move($v, $o) }",
  "  elseif ($x.PSIsContainer) { [IO.Directory]::Move($p, $o) }",
  "  else { [IO.File]::Move($p, $o) }",
  "} catch { no 1 $_.Exception.Message }",
]);
export const psRemove = (top, rel, kind, how) => ps(["$t", "$r", "$k", "$h"], [top, rel, kind, how], [
  ...PS_WAY,
  PS_GONE,
  "if ($z -ne $k) { no 7 ($n + ' changed since the menu opened') }",
  PS_HOME,
  "$w = $p.Replace('/', [string][char]92)",
  "try {",
  "  if ($z -eq 'l' -and $x.PSIsContainer) { [IO.Directory]::Delete($w) }",
  "  elseif ($z -eq 'l') { [IO.File]::Delete($w) }",
  "  elseif ($h -eq 'recycle') {",
  // Away from the desktop (a service's session) the shell deletes for good what it is asked
  // to recycle, and says nothing: nothing is deleted then.
  "    if (-not [Environment]::UserInteractive) { no 8 'the Recycle Bin can''t be reached from here, so nothing was deleted' }",
  "    $at = [DateTime]::UtcNow.AddSeconds(-2)",
  "    Add-Type -AssemblyName Microsoft.VisualBasic",
  "    if ($z -eq 'd') { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($w, 'OnlyErrorDialogs', 'SendToRecycleBin') }",
  "    else { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($w, 'OnlyErrorDialogs', 'SendToRecycleBin') }",
  // It is in the Recycle Bin only if the bin has a record of it from just now ($I files: a
  // version, a size, when, then the path it had). A disk without a bin, or a thing too big
  // for it, is deleted for good: that is said.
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
  "  elseif ($z -eq 'd') { [IO.Directory]::Delete($w, $true) }",
  "  else { [IO.File]::Delete($w) }",
  "} catch { no 1 $_.Exception.Message }",
]);
export const psWhat = (top, rel) => ps(["$t", "$r"], [top, rel], [...PS_WAY, "[Console]::Out.Write($z)"]);
// Shows a thing in Explorer, picked in its folder ($o 1), or the folder itself opened. The
// running shell is asked through its COM object, which starts no program: Herdr's exec ends
// what its program started, and an Explorer started so opened no window. The folder's window
// is found by its address, and the thing picked in it; a window not found in 3 s stays open
// as it is.
export const psShow = (path, one) => [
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
  `} ${lit(path)} ${lit(one ? "1" : "0")}`,
].join("\n");

// The system's own reason in what a script printed on its way out: the last line, without
// sh's name for the script, gio's for the file or PowerShell's for the call, or the words
// macOS's trash quotes in its long line.
export function reason(stderr) {
  const said = String(stderr ?? "");
  const ns = /NSCocoaErrorDomain Code=\d+ "([^"]+)"/.exec(said);
  if (ns) return ns[1];
  const last = said.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean).pop() ?? "";
  return last.replace(/^glyph: (?:line )?\d+: /, "").replace(/^gio: \S+: /, "").replace(/^Exception calling "[^"]+" with "\d+" argument\(s\): "(.*)"$/, "$1");
}

export class FileMenu {
  constructor(cx) {
    this.at = 0;
    this.sure = false; // Delete chosen once
    this.closing = false;
    this.handle = cx.focus_handle();
    this.handle.focus();
    // The panel looks at what the row is once the menu is open: drawn again when it knows.
    const p = props() ?? {};
    const rec = panelOf(p.panel)?.menuOf(p.menu);
    if (rec?.known) cx.spawn(async (cx) => {
      await rec.known;
      cx.notify();
    });
  }

  // The popup goes, however it was closed: the panel's record of it goes too.
  gone() {
    const p = props() ?? {};
    panelOf(p.panel)?.menuGone(p.menu);
  }

  render(cx) {
    const t = theme();
    const p = props() ?? {};
    const panel = panelOf(p.panel);
    const rec = panel?.menuOf(p.menu) ?? null;
    const close = () => closeOverlay(p.overlay);
    if (!rec) {
      // Its panel went, or went elsewhere: the menu goes too, after this draw.
      if (!this.closing && !checking()) {
        this.closing = true;
        cx.spawn(async () => close());
      }
      return div();
    }
    const red = danger(t);
    const rows = rec.rows;
    const del = rows.findIndex((r) => r.twice);
    if (this.sure && del >= 0) this.at = del;
    const words = deleteWords(rec);
    // True when the menu stays open: the first of the two choices Delete takes, or a second
    // one made before the panel knew what it would do.
    const choose = (i, cx) => {
      const it = rows[i];
      if (!it) return false;
      if (it.twice && (!this.sure || !words.ready)) {
        this.sure = true;
        this.at = i;
        return true;
      }
      if (it.verb === "copy" || it.verb === "relative") cx.write_to_clipboard(it.verb === "copy" ? rec.copy : rec.relative);
      panel.chose(rec.n, it.twice ? { verb: it.verb, how: words.how, what: rec.what } : { verb: it.verb });
      close();
      return false;
    };
    const row = (it, i) => {
      const hot = Boolean(it.twice) && this.sure;
      const waiting = hot && !words.ready;
      return h_flex().id(`fm-${i}`).min_h(31).px(8).py(hot ? 6 : 0).gap(9).rounded(7).items_center().text_color(hot ? red : t.foreground)
        .when(i === this.at && !hot, (el) => el.bg(t.selected))
        .when(hot, (el) => el.bg(alpha(red, "33")))
        .when(!hot, (el) => el.hover((s) => s.bg(t.hover)))
        .on_click((_e, cx) => { if (choose(i, cx)) cx.notify(); })
        .child(waiting ? svg(ICON("ring")).size(14).flex_none().text_color(red).spin(1300) : svg(ICON(it.icon)).size(14).flex_none().text_color(hot ? red : t.muted))
        .child(div().flex_1().min_w(0).line_height("18px").child(hot ? words.label : it.label));
    };
    return v_flex().id("filemenu").track_focus(this.handle).w_full().min_h(0).p(5).bg(t.popover).text_size(12.8)
      .on_key_down((e, cx) => {
        if (e.key === "down") this.at = (this.at + 1) % rows.length;
        else if (e.key === "up") this.at = (this.at + rows.length - 1) % rows.length;
        else if (e.key === "enter") { if (!choose(this.at, cx)) return; }
        else if (e.key === "escape") { close(); return; }
        else return;
        // Moving off Delete takes its first choice back.
        if (!rows[this.at]?.twice) this.sure = false;
        cx.stop_propagation();
        cx.notify();
      })
      .children(rows.map((it, i) => v_flex()
        .when(Boolean(it.rule), (el) => el.child(div().mx(7).my(4).h(1).bg(t.border)))
        .child(row(it, i))));
  }
}
