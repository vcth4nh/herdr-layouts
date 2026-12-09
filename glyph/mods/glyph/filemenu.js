// The right-click menu of the Files panel and of the transfer window, and what its rows do
// to a person's files. Its host (files.js, transfer.js) opens it as a popup at the pointer:
// on a row, on several picked rows, on the empty part of a list or tree, or on the way down.
// It is drawn as a tab's menu is (menu.js): an icon and a few words a row, up and down move,
// Enter runs, Esc and a click beside it close. Opened with props { role: "filemenu", panel,
// menu }: the host's token and the number of the menu.
//
// The menu is another copy of the mod, in a popup. It talks to the host that opened it, and
// to no other: each host enrols here under a token of its own, which the popup's props name.
// A host is any object with a `token` and these three: menuOf(n), its record of menu n while
// that menu is still about something it shows, else null; chose(n, choice); and menuGone(n),
// called as the popup goes, however it went. The host keeps what the menu is about (its
// machine, the folder on show, the thing or things by their way down from it), and the menu
// acts only through that record: it writes its choice there and closes. Once the popup has
// gone (its copy's close()), the host does the choice, from a timer of its own, so that what
// it starts is the host's and outlives the popup, and a name field takes the keyboard after
// Herdr gave it away as the popup went (files.js, menuAt()). The host closes the menu when what
// it shows changes, and when it goes; a menu whose host or record is gone closes itself. A
// press on the menu clears `pressed` on its record: a host marks the record as it hears a press
// elsewhere, and then leaves the keyboard where that press put it, where it would otherwise
// take it back once the popup has gone.
//
// A record is about one thing ({ kind: "file" | "dir", path, name, rel, what }), about the
// folder on show itself ({ kind: "top", what: "d" }), or about several things of one machine
// ({ kind: "many", items: [{ path, name, rel, dir, what }] }), with { n, on, top, home, rows,
// copy } in each, and `flat` for a list of one folder's rows (the transfer window), `send` for
// a copy to the transfer window's other side, `at` for the row right-clicked of several (the
// Files panel's tree, where New file and New folder are made for that row). `what` is what a look found the thing to be
// (lookMany()): "l" a link, "d" a folder, "f" anything else, "gone", or { why, label } when
// it can't be changed from here; null until the host has looked. Several things are looked at,
// and removed, by one script for many (shWhatMany, shRemoveMany, psWhatMany, psRemoveMany),
// cut into runs that each fit in one command line (RUN_SH, RUN_PS), and each thing gets an
// answer of its own: lookMany(), removeMany(). A copy under way is asked what it reads before
// anything it uses is renamed or removed (using()).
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
//     /usr/bin/trash, Linux's gio, Windows' Recycle Bin), and for good everywhere else. A
//     script deletes for good only when it is told so ("gone"): told a way it does not know,
//     or to remove a link (`unlink`) where there is something else, it removes nothing (3).
//   - Nothing destructive comes from one key press, one click, a drag or a drop.
//   - While a script runs, its row is busy and takes no second action.
//   - What a copy under way reads from or writes into is neither renamed nor removed: the
//     host asks using() first, and says why instead.
//   - Several things removed at once: each one's kind is looked at as the menu opens, the red
//     row's words hold for every one of them, each is removed as its kind says (a link as a
//     link), one whose kind changed since is left as it is, and so is one inside a folder
//     that is removed with it. Afterwards one notice says how many went and why the first
//     that did not (removedNotice()).
// A Unix machine runs the sh scripts (plain POSIX: dash, bash as sh, busybox). A Windows
// computer or machine runs the PowerShell ones, whether it has Git's sh or not.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, closeOverlay, exec, hc, checking, window as win } from "herdr";
import { quote, drive, plain, base, join, within, copies } from "./copy.js";
import { ICON, danger, alpha } from "./ui.js";

// px the menu is wide. A row that says what a deletion will do may take two lines.
export const MENU_W = 260;

// The hosts (a Files panel, a transfer window), by the token each enrols with: a menu acts
// only through its own host.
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

// The rows a menu has, by what it is about: { kind: "file" | "dir" | "top" | "many", on }.
// New things first, then what is about the thing itself, then Delete, as Close is last in a
// tab's menu. A row that can't be done there is left out: a file manager is this computer's
// only. Several things have their paths and Delete, which says how many. `flat`: the rows of
// one folder (the transfer window), where a folder's row opens as its chevron does and a
// relative path is only its name. `send`: { icon, label }, a copy to the transfer window's
// other side, which comes first. What is on another machine can be downloaded (download.js),
// where what is on this computer can be shown in its file manager.
export function rowsFor(s, local = LOCAL, system = win()?.platform) {
  const rows = s.send ? [{ verb: "send", icon: s.send.icon, label: s.send.label }] : [];
  rows.push({ verb: "file", icon: "file-plus", label: "New file", rule: rows.length > 0 }, { verb: "folder", icon: "folder-plus", label: "New folder" });
  const group = rows.length;
  if (s.kind === "many") {
    rows.push({ verb: "copy", icon: "copy", label: "Copy paths", rule: true });
    if (s.on !== null) rows.push({ verb: "download", icon: "download", label: `Download ${s.items.length} items` });
    rows.push({ verb: "delete", icon: "trash", label: `Delete ${s.items.length} items`, rule: true, twice: true });
    return rows;
  }
  if (s.kind === "dir") rows.push({ verb: "into", icon: "folder-open", label: s.flat ? "Open" : "Go into it" });
  if (s.kind !== "top") rows.push({ verb: "rename", icon: "pen", label: "Rename" });
  rows.push({ verb: "copy", icon: "copy", label: "Copy path" });
  if (s.kind === "file" && !s.flat) rows.push({ verb: "relative", icon: "copy", label: "Copy relative path" });
  if (s.on === null && local.show) rows.push({ verb: "show", icon: "reveal", label: system === "macos" ? "Show in Finder" : system === "windows" ? "Show in Explorer" : "Show in file manager" });
  if (s.on !== null && s.kind !== "top") rows.push({ verb: "download", icon: "download", label: "Download" });
  rows[group] = { ...rows[group], rule: true };
  if (s.kind !== "top") rows.push({ verb: "delete", icon: "trash", label: "Delete", rule: true, twice: true });
  return rows;
}

// What the red row says once Delete was chosen, and what the second choice then does
// (`how`): "trash", "gio" or "recycle" into this computer's trash, "unlink" for a link,
// "gone" for good, "none" for something that can't be removed. `ready` is false until the
// panel has looked at what the row is: nothing is done that was not said.
export function deleteWords(rec, local = LOCAL) {
  if (rec?.kind === "many") return manyWords(rec, local);
  const w = rec?.what;
  if (w == null || (rec.on === null && !local.done)) return { ready: false, how: null, label: "Delete" };
  if (w === "gone") return { ready: true, how: "none", label: "It is not there any more" };
  if (typeof w === "object") return { ready: true, how: "none", label: w.label ?? w.why };
  if (w === "l") return { ready: true, how: "unlink", label: "Again to remove the link" };
  const trash = rec.on === null ? local.trash : null;
  if (trash === "recycle") return { ready: true, how: trash, label: "Again to move it to the Recycle Bin" };
  if (trash) return { ready: true, how: trash, label: "Again to move it to the Trash" };
  return { ready: true, how: "gone", label: w === "d" ? "Again to delete it for good, and all that is in it" : "Again to delete it for good" };
}

// The same for several things, in words that hold for every one of them: how many links are
// removed as links, how many go to the trash or for good, and which stay as they are and why
// (one gone already, or { why }). `how` is what the things that are not links get; "unlink"
// when all are links, "none" when none can go. Not ready until each has been looked at.
function manyWords(rec, local) {
  const items = rec.items ?? [], n = items.length;
  if (!n || items.some((x) => x.what == null) || (rec.on === null && !local.done)) return { ready: false, how: null, label: `Delete ${n} items` };
  const go = items.filter((x) => x.what === "f" || x.what === "d"), links = items.filter((x) => x.what === "l");
  const stay = items.filter((x) => !["f", "d", "l"].includes(x.what));
  const all = (k) => (k < n ? String(k) : n === 2 ? "both" : `all ${n}`);
  const trash = rec.on === null ? local.trash : null;
  const parts = [];
  if (links.length) parts.push(links.length === n ? `remove ${all(n)} links` : `remove ${links.length === 1 ? "1 link" : `${links.length} links`}`);
  if (go.length && trash) parts.push(`move ${all(go.length)} to the ${trash === "recycle" ? "Recycle Bin" : "Trash"}`);
  else if (go.length) parts.push(`delete ${all(go.length)} for good${go.some((x) => x.what === "d") ? `, and all that is in ${go.length === 1 ? "it" : "them"}` : ""}`);
  const first = stay[0];
  const left = !first ? "" : `${first.name} ${first.what === "gone" ? "is not there any more" : `stays: ${first.what.why}`}${stay.length > 1 ? `, and ${stay.length - 1} more ${stay.length === 2 ? "stays as it is" : "stay as they are"}` : ""}`;
  if (!parts.length) return { ready: true, how: "none", label: stay.every((x) => x.what === "gone") ? (n === 2 ? "Neither is there any more" : "None of them is there any more") : left };
  return { ready: true, how: go.length ? trash ?? "gone" : "unlink", label: `Again to ${parts.join(" and ")}${left ? `. ${left}` : ""}` };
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
// Only "gone" deletes for good: a way it does not know removes nothing (3), and neither does
// "unlink" for what is not a link.
const REMOVE = [
  'case $4 in trash|gio|gone|unlink) ;; *) echo "it was not said how to delete it, so nothing was deleted" >&2; exit 3 ;; esac',
  ...WAY,
  GONE,
  'if [ -L "$p" ]; then k=l; elif [ -d "$p" ]; then k=d; else k=f; fi',
  'if [ "$k" != "$3" ]; then echo "$r changed since the menu opened" >&2; exit 7; fi',
  ...HOME,
  'if [ "$k" = l ]; then rm -- "$p"',
  'elif [ "$4" = trash ]; then /usr/bin/trash -s "$p"',
  'elif [ "$4" = gio ]; then gio trash -- "$p"',
  'elif [ "$4" != gone ]; then echo "$r is not a link, so nothing was deleted" >&2; exit 3',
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

// The sh scripts for several things at once, given after the folder on show. Each thing gets
// an answer of its own, in the order given, as fields that each end in a NUL, which no name
// holds. The way down of each is checked as WAY checks it, by a function that says why (6)
// where WAY ends the script: `p` is then the thing's path and `n` its name.
const WAY_EACH = [
  "way() {",
  "  x=$1",
  '  case /$x/ in */../*|*/./*|*//*) w="that leads out of the folder on show"; return 6 ;; esac',
  "  d=${t%/}",
  "  while :; do",
  "    case $x in */*) ;; *) break ;; esac",
  "    d=$d/${x%%/*} x=${x#*/}",
  '    if [ -L "$d" ]; then w="${d##*/} is a link: go into it to change what is in it"; return 6; fi',
  "  done",
  "  p=$d/$x n=$x",
  "}",
];
// What each thing is: "l", "d", "f" or "gone" as WHAT has it, or "!" and why it can't be looked at.
const WHAT_MANY = [
  "t=$1",
  "shift",
  'cd "$t" 2>/dev/null || { echo "the folder on show is not there any more" >&2; exit 4; }',
  ...WAY_EACH,
  'for r in "$@"; do',
  '  if way "$r"; then',
  '    if [ -L "$p" ]; then k=l; elif [ -d "$p" ]; then k=d; elif [ -e "$p" ]; then k=f; else k=gone; fi',
  '  else k="!$w"; fi',
  '  printf "%s\\0" "$k"',
  "done",
];
// Removes each thing, given as its way down and the kind the menu said it is, as REMOVE
// removes one, $2 being how the red row said. For each, its code and the system's words: 0 it
// went, 4 it is not there, 6 it is not inside the folder on show or is the home folder, 7 its
// kind changed, 3 it is not a link and the red row said "unlink", 1 the system refused (the
// words are then its own). A way it does not know ends the run with 3, nothing removed.
const REMOVE_MANY = [
  "t=$1 m=$2",
  "shift 2",
  'case $m in trash|gio|gone|unlink) ;; *) echo "it was not said how to delete them, so nothing was deleted" >&2; exit 3 ;; esac',
  'cd "$t" 2>/dev/null || { echo "the folder on show is not there any more" >&2; exit 4; }',
  ...WAY_EACH,
  'h=$(cd "$HOME" 2>/dev/null && pwd -P)',
  'while [ "$#" -gt 1 ]; do',
  "  w=",
  '  way "$1"; e=$?',
  '  if [ "$e" != 0 ]; then :',
  '  elif [ ! -e "$p" ] && [ ! -L "$p" ]; then e=4 w="$n is not there any more"',
  "  else",
  '    if [ -L "$p" ]; then k=l; elif [ -d "$p" ]; then k=d; else k=f; fi',
  '    if [ "$k" != "$2" ]; then e=7 w="$n changed since the menu opened"',
  '    elif [ "$k" = d ] && [ -n "$h" ] && [ "$(cd "$p" 2>/dev/null && pwd -P)" = "$h" ]; then e=6 w="that is the home folder"',
  '    elif [ "$k" = l ]; then w=$(rm -- "$p" 2>&1) || e=1',
  '    elif [ "$m" = trash ]; then w=$(/usr/bin/trash -s "$p" 2>&1) || e=1',
  '    elif [ "$m" = gio ]; then w=$(gio trash -- "$p" 2>&1) || e=1',
  '    elif [ "$m" != gone ]; then e=3 w="$n is not a link, so nothing was deleted"',
  '    elif [ "$k" = d ]; then w=$(rm -r -- "$p" 2>&1) || e=1',
  '    else w=$(rm -- "$p" 2>&1) || e=1',
  "    fi",
  "  fi",
  '  printf "%s\\0%s\\0" "$e" "$w"',
  "  shift 2",
  "done",
];
export const shWhatMany = (top, rels) => sh([top, ...rels], WHAT_MANY);
export const shRemoveMany = (top, how, items) => sh([top, how, ...items.flatMap((x) => [x.rel, x.what])], REMOVE_MANY);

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
  "if ($h -notin 'recycle', 'gone', 'unlink') { no 3 'it was not said how to delete it, so nothing was deleted' }",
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
  "  elseif ($h -ne 'gone') { no 3 ($n + ' is not a link, so nothing was deleted') }",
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

// The PowerShell scripts for several things, as the sh ones answer: the things are an array
// literal at the end, `@('a', 'b')`, and the folder on show is checked once. For each thing
// $r, PS_EACH finds `$why` it can't be changed from here, else its path $p, its name $m, the
// item $x and its kind $z, as PS_WAY does.
const PS_EACH = [
  "  $s = $r.Split('/'); $why = ''; $z = ''",
  "  if ($s -contains '' -or $s -contains '.' -or $s -contains '..') { $why = 'that leads out of the folder on show' }",
  "  else {",
  "    $d = $t.TrimEnd('/')",
  "    for ($j = 0; $j -lt $s.Length - 1; $j++) {",
  "      $d = $d + '/' + $s[$j]",
  "      $x = Get-Item -LiteralPath $d -Force -ErrorAction SilentlyContinue",
  "      if ($x -and $x.LinkType) { $why = $s[$j] + ' is a link: go into it to change what is in it'; break }",
  "    }",
  "  }",
  "  if (-not $why) {",
  "    $m = $s[-1]; $p = $d + '/' + $m",
  "    $x = Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue",
  "    $z = if (-not $x) { 'gone' } elseif ($x.LinkType -in 'SymbolicLink', 'Junction') { 'l' } elseif ($x.PSIsContainer) { 'd' } else { 'f' }",
  "  }",
];
const psMany = (params, head, list, body) => [`& { param(${params.join(", ")})`, ...PS_HEAD.slice(0, 4), "$a = @($a)", ...body, `} ${head.map(lit).join(" ")} @(${list.map(lit).join(", ")})`].join("\n");
export const psWhatMany = (top, rels) => psMany(["$t", "$a"], [top], rels, [
  "$o = [Text.StringBuilder]::new()",
  "foreach ($r in $a) {",
  ...PS_EACH,
  "  if ($why) { $z = '!' + $why }",
  "  [void]$o.Append($z + [char]0)",
  "}",
  "[Console]::Out.Write($o.ToString())",
]);
// As REMOVE_MANY, and as psRemove for one: 9 when Windows deleted for good what the Recycle
// Bin was asked to take, which only the bin's own records tell. Away from the desktop's
// session nothing is deleted (8, for the whole run).
export const psRemoveMany = (top, how, items) => psMany(["$t", "$h", "$a"], [top, how], items.flatMap((x) => [x.rel, x.what]), [
  "if ($h -notin 'recycle', 'gone', 'unlink') { no 3 'it was not said how to delete them, so nothing was deleted' }",
  "$n = [int]($a.Length / 2); $c = [int[]]::new($n); $y = [string[]]::new($n); $q = [string[]]::new($n); $any = $false",
  "if ($h -eq 'recycle') {",
  "  if (-not [Environment]::UserInteractive) { no 8 'the Recycle Bin can''t be reached from here, so nothing was deleted' }",
  "  Add-Type -AssemblyName Microsoft.VisualBasic",
  "}",
  "$at = [DateTime]::UtcNow.AddSeconds(-2)",
  "for ($i = 0; $i -lt $n; $i++) {",
  "  $r = $a[2 * $i]; $k = $a[2 * $i + 1]; $c[$i] = 0; $y[$i] = ''",
  ...PS_EACH,
  "  if ($why) { $c[$i] = 6; $y[$i] = $why; continue }",
  "  if ($z -eq 'gone') { $c[$i] = 4; $y[$i] = $m + ' is not there any more'; continue }",
  "  if ($z -ne $k) { $c[$i] = 7; $y[$i] = $m + ' changed since the menu opened'; continue }",
  "  if ($z -eq 'd' -and $x.FullName.TrimEnd([char]92) -eq ([string]$HOME).TrimEnd([char]92)) { $c[$i] = 6; $y[$i] = 'that is the home folder'; continue }",
  "  $w = $p.Replace('/', [string][char]92)",
  "  try {",
  "    if ($z -eq 'l' -and $x.PSIsContainer) { [IO.Directory]::Delete($w) }",
  "    elseif ($z -eq 'l') { [IO.File]::Delete($w) }",
  "    elseif ($h -eq 'recycle') {",
  "      if ($z -eq 'd') { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($w, 'OnlyErrorDialogs', 'SendToRecycleBin') }",
  "      else { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($w, 'OnlyErrorDialogs', 'SendToRecycleBin') }",
  "      $q[$i] = $w; $any = $true",
  "    }",
  "    elseif ($h -ne 'gone') { $c[$i] = 3; $y[$i] = $m + ' is not a link, so nothing was deleted' }",
  "    elseif ($z -eq 'd') { [IO.Directory]::Delete($w, $true) }",
  "    else { [IO.File]::Delete($w) }",
  "  } catch { $c[$i] = 1; $y[$i] = $_.Exception.Message }",
  "}",
  "if ($any) {",
  "  $u = ([Security.Principal.WindowsIdentity]::GetCurrent()).User.Value",
  "  $bin = [IO.Path]::GetPathRoot($t.Replace('/', [string][char]92)) + '$Recycle.Bin' + [char]92 + $u",
  "  $kept = @{}",
  "  if ([IO.Directory]::Exists($bin)) { foreach ($f in [IO.Directory]::GetFiles($bin, '$I*')) {",
  "    $b = [IO.File]::ReadAllBytes($f); if ($b.Length -lt 28 -or [DateTime]::FromFileTimeUtc([BitConverter]::ToInt64($b, 16)) -lt $at) { continue }",
  "    $o = if ([BitConverter]::ToInt64($b, 0) -eq 1) { [Text.Encoding]::Unicode.GetString($b, 24, [Math]::Min(520, $b.Length - 24)).Split([char]0)[0] } else { [Text.Encoding]::Unicode.GetString($b, 28, [Math]::Max(0, [BitConverter]::ToInt32($b, 24) - 1) * 2) }",
  "    $kept[$o] = 1",
  "  } }",
  "  for ($i = 0; $i -lt $n; $i++) { if ($q[$i] -and -not $kept.ContainsKey($q[$i])) { $c[$i] = 9; $y[$i] = 'the Recycle Bin did not take it, so it was deleted for good' } }",
  "}",
  "$o = [Text.StringBuilder]::new()",
  "for ($i = 0; $i -lt $n; $i++) { [void]$o.Append([string]$c[$i] + [char]0 + [string]$y[$i] + [char]0) }",
  "[Console]::Out.Write($o.ToString())",
]);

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

// A path as its own system writes it, for the clipboard: a Windows one with "\".
export const native = (path) => (drive(path) ? path.replace(/\//g, "\\") : path);
const why = (e) => String(e?.message ?? e).split("\n").map((l) => l.trim()).filter(Boolean).pop() ?? "";

// Runs a script that looks at or changes something on machine `on`: `sh`, or `ps` on a Windows
// disk (`top` has a drive). { code, out, said }: its exit code (-1 when it could not run), what
// it printed, and the system's own reason (reason()).
export async function runChange(on, top, sh, ps, timeout = 60000) {
  try {
    const r = drive(top)
      ? await exec("powershell", ["-NoProfile", "-NonInteractive", "-Command", ps], { on, timeout })
      : await exec("sh", ["-c", sh, "glyph"], { on, timeout });
    return { code: r.code, out: String(r.stdout ?? ""), said: reason(r.stderr) };
  } catch (e) {
    return { code: -1, out: "", said: why(e) };
  }
}

// The most a script for several things may hold. A Unix machine takes an argument of up to
// 128 KiB (Linux's MAX_ARG_STRLEN), counted in UTF-8 bytes; Windows a whole command line of
// 32767 UTF-16 units, which also holds `powershell -NoProfile -NonInteractive -Command`. A
// longer list is cut into runs, done one after another.
export const RUN_SH = 60000, RUN_PS = 24000;
const sizeOf = (windows, s) => (windows ? s.length : bytes(s));
// Cuts `list` into runs whose scripts fit: `build(part)` is the script for a part of it, and
// `cost(x)` what one thing adds to that. A thing too long for any run gets one of its own.
export function inRuns(list, build, cost, windows) {
  const room = (windows ? RUN_PS : RUN_SH) - sizeOf(windows, build([]));
  const out = [];
  let run = [], used = 0;
  for (const x of list) {
    const c = cost(x);
    if (run.length && used + c > room) {
      out.push(run);
      run = [];
      used = 0;
    }
    run.push(x);
    used += c;
  }
  if (run.length) out.push(run);
  return out;
}
// What one thing adds to a script for several: its words in the list at the script's top (sh)
// or end (PowerShell).
const costOf = (windows, words) => (windows ? words.reduce((n, w) => n + lit(w).length + 2, 0) : words.reduce((n, w) => n + bytes(quote(w)) + 1, 0));
// The runs lookMany() and removeMany() cut their lists into, and the script of a run.
const whatScript = (top, part) => (drive(top) ? psWhatMany(top, part) : shWhatMany(top, part));
const removeScript = (top, how, part) => (drive(top) ? psRemoveMany(top, how, part) : shRemoveMany(top, how, part));
export const whatRuns = (top, rels) => inRuns(rels, (part) => whatScript(top, part), (r) => costOf(Boolean(drive(top)), [r]), Boolean(drive(top)));
export const removeRuns = (top, how, items) => inRuns(items, (part) => removeScript(top, how, part), (x) => costOf(Boolean(drive(top)), [x.rel, x.what]), Boolean(drive(top)));

// What each of several things of `top` is now, by their ways down (`rels`), on machine `on`:
// an answer for each, in their order, as the menu keeps it in `what`: "l", "d", "f", "gone",
// or { why } when it can't be looked at from here, or its run failed.
export async function lookMany(on, top, rels, timeout = 15000) {
  const out = [];
  for (const run of whatRuns(top, rels)) {
    const script = whatScript(top, run);
    const r = await runChange(on, top, script, script, timeout);
    const f = r.code === 0 ? r.out.split("\0") : [];
    run.forEach((_, k) => {
      const w = f[k];
      out.push(["l", "d", "f", "gone"].includes(w) ? w : w?.startsWith("!") ? { why: w.slice(1) } : { why: r.said || "It can't be looked at" });
    });
  }
  return out;
}

// Removes several things of `top` on machine `on`, each as its kind says. `items` are { rel,
// what }: the way down and the kind the menu found and said ("l", "d", "f"). `how` is what
// the red row said the others get ("trash", "gio", "recycle" or "gone"): a link is always
// removed as a link. One whose kind changed since is left as it is. One the menu did not find
// to be l, d or f is not asked for (4: gone, 2: it can't be, with why), nor is one inside a
// folder that goes with it, which gets that folder's answer. Runs one run after another,
// each for as long as Herdr lets a program run.
// An answer for each, in their order: { code, said }. 0 it went as said; 9 it went, but for
// good, as the Recycle Bin did not take it; 4 it is not there; 6 it is not inside the folder
// on show, or is a home; 7 its kind changed since; 1 the system refused, `said` being its own
// words; 8 for a whole run that could not reach the Recycle Bin, which deleted nothing; -1 its
// run could not start, or ended without saying.
export async function removeMany(on, top, how, items, timeout = 600000) {
  const windows = Boolean(drive(top));
  const out = items.map(() => null);
  const ask = [];
  items.forEach((x, k) => {
    if (["l", "d", "f"].includes(x.what) && how !== "none") ask.push(k);
    else out[k] = x.what === "gone" ? { code: 4, said: `${base(x.rel)} is not there any more` } : { code: 2, said: x.what?.why ?? "it can't be deleted from here" };
  });
  // Inside a folder that is removed too: that folder's answer.
  const key = (r) => (windows ? r.toLowerCase() : r);
  const folders = new Map(ask.filter((k) => items[k].what === "d").map((k) => [key(items[k].rel), k]));
  const under = new Map();
  for (const k of ask) {
    const parts = key(items[k].rel).split("/");
    for (let d = 1; d < parts.length; d++) {
      const j = folders.get(parts.slice(0, d).join("/"));
      if (j !== undefined) {
        under.set(k, j);
        break;
      }
    }
  }
  const own = ask.filter((k) => !under.has(k)).map((k) => ({ k, rel: items[k].rel, what: items[k].what }));
  for (const run of removeRuns(top, how, own)) {
    const script = removeScript(top, how, run);
    const r = await runChange(on, top, script, script, timeout);
    const f = r.code === 0 ? r.out.split("\0") : null;
    run.forEach((x, i) => {
      const code = f && f[2 * i] ? Number(f[2 * i]) : NaN;
      out[x.k] = Number.isInteger(code) ? { code, said: code === 0 ? "" : reason(f[2 * i + 1]) }
        : { code: r.code === 0 ? -1 : r.code, said: r.code === 0 ? "it ended without saying whether it went" : r.said };
    });
  }
  for (const [k, j] of under) out[k] = out[j];
  return out;
}

// What one notice says once one or several things were removed (`items`, with their names,
// and removeMany()'s answers), or null when each went as the red row said: how many went, and
// the first that did not, with why.
export function removedNotice(items, results) {
  const n = items.length, went = (r) => r?.code === 0 || r?.code === 9;
  const good = results.filter((r) => r?.code === 9).length;
  const bad = results.findIndex((r) => !went(r));
  if (n === 1) {
    const r = results[0], name = items[0].name;
    if (r?.code === 0) return null;
    if (r?.code === 9) return { title: `${name} was deleted for good`, body: "The Recycle Bin did not take it.", level: "warning" };
    return { title: r?.code === 4 ? `${name} is not there any more` : `${name} could not be deleted`, body: r?.code === 4 ? "Nothing was deleted." : r?.said ?? "", level: "warning" };
  }
  if (bad < 0) return good ? { title: good === n ? `All ${n} were deleted for good` : `${good} of ${n} were deleted for good`, body: "The Recycle Bin did not take them.", level: "warning" } : null;
  const k = results.filter(went).length, name = items[bad].name, said = (results[bad]?.said || "it did not say why").replace(/[.\s]+$/, "");
  return {
    title: k ? `${k} of ${n} were deleted` : n === 2 ? "Neither was deleted" : `None of the ${n} was deleted`,
    body: `${said.startsWith(name) ? said : `${name}: ${said}`}.${good ? ` ${good} went for good: the Recycle Bin did not take ${good === 1 ? "it" : "them"}.` : ""}`,
    level: "warning",
  };
}

// What copies under way read: their sources, from the arguments hc started them with (hc get),
// kept by id, as those never change. Null when hc could not say.
const SOURCES = new Map();
// The sources in a copy's arguments, as copy.js writes them (scpArgs, directArgs): after "--",
// all but the last. One of another machine is `[user@]host:path`, its pattern letters escaped;
// one of this machine starts with "/" or a drive. A Windows computer's own cp has them in its
// script, each in sh's quotes. The scp a Windows computer starts itself ("-3" after "scp") has
// its pattern letters in brackets instead ("[[]"), in a path of its own too.
export function sourcesIn(argv) {
  if (!Array.isArray(argv)) return null;
  if (argv[0] === "sh" && argv[1] === "-c" && /^cp -R -- /.test(argv[2] ?? "")) {
    const words = [...String(argv[2]).matchAll(/'((?:[^']|'"'"')*)'/g)].map((m) => m[1].replace(/'"'"'/g, "'"));
    return words.slice(0, -1).map(plain);
  }
  const at = argv.indexOf("--");
  if (at < 0) return null;
  const windows = win()?.platform === "windows" && argv[1] === "-3";
  const bare = (p) => (windows ? p.replace(/\[([[*?])\]/g, "$1") : p);
  return argv.slice(at + 1, -1).map((a) => {
    if (a.startsWith("/") || /^[A-Za-z]:[\\/]/.test(a)) return plain(bare(a));
    const m = /^(?:[^@/]*@)?(?:\[[^\]]*\]|[^:/[]+):([\s\S]*)$/.exec(a);
    return m ? plain(windows ? bare(m[1]) : m[1].replace(/\\([\s\S])/g, "$1")) : a;
  });
}
async function sourcesOf(c) {
  if (SOURCES.has(c.id)) return SOURCES.get(c.id);
  let got = null;
  try {
    got = sourcesIn(JSON.parse((await hc(["get", c.id, "--json"])).stdout).argv);
  } catch {}
  if (got) SOURCES.set(c.id, got);
  return got;
}
// Whether a copy under way uses each of `paths` of machine `on` (null: this computer): why
// not to rename or remove it, or null. A copy writes into its folder and the names it brings,
// and reads its sources and what is in them. A copy whose sources hc could not say is taken to
// read anything of its machine named as its first source is.
export async function using(on, paths, list = copies()) {
  const live = list.filter((c) => !c.failed && (c.from === on || c.to === on));
  const ends = await Promise.all(live.map(async (c) => ({ c, from: await sourcesOf(c) })));
  return paths.map((p) => {
    for (const { c, from } of ends) {
      if (c.to === on && within(c.dir, p)) return "a copy under way writes into it";
      // A download that lands under another name than its own writes that name.
      const names = c.as ? [c.as] : from ? from.map(base) : [c.name];
      if (c.to === on && names.some((x) => within(p, join(c.dir, x)))) return "a copy under way writes it";
      if (c.from === on && (from ? from.some((x) => within(x, p) || within(p, x)) : base(p) === c.name)) return "a copy under way reads from it";
    }
    return null;
  });
}
// A thing's `what` when a copy under way uses it: the red row says so, in its own words.
export const inUse = (said) => ({ why: said, label: said[0].toUpperCase() + said.slice(1) });

export class FileMenu {
  constructor(cx) {
    this.at = 0;
    this.sure = false; // Delete chosen once
    this.closing = false;
    this.handle = cx.focus_handle();
    this.handle.focus();
    // The host looks at what the row is once the menu is open: drawn again when it knows.
    const p = props() ?? {};
    const rec = panelOf(p.panel)?.menuOf(p.menu);
    if (rec?.known) cx.spawn(async (cx) => {
      await rec.known;
      cx.notify();
    });
  }

  // The popup goes, however it was closed: the host's record of it goes too.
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
      // Its host went, or went elsewhere: the menu goes too, after this draw.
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
      // What was said: the kind found of the thing, or of each of several, in their order.
      panel.chose(rec.n, it.twice ? { verb: it.verb, how: words.how, what: rec.kind === "many" ? rec.items.map((x) => x.what) : rec.what } : { verb: it.verb });
      close();
      return false;
    };
    // A press on the menu is the menu's: a host that heard it as a press beside itself
    // (on_mouse_down_out) does not take it for one elsewhere.
    const mine = () => {
      rec.pressed = false;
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
      .on_mouse_down("left", mine)
      .on_mouse_down("right", mine)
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
