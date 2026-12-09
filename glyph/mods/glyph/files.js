// The Files panel: the folder of the pane that has the keyboard, on that pane's machine, as a
// tree, in the panel beside the panes, where Herdr's Changes panel is the other page. It
// follows that pane: another pane, or the same pane in another folder, brings its folder back
// with the folders that were open there and the file that was on show.
// On top is the way down to the folder on show, as the transfer window draws it: home as a
// house, the folder's own name bright, the parts before it cut first when room is short. A
// click on a part goes there, and a click beside the parts makes the way a field holding the
// whole path, as a file manager's address bar does: Enter goes there once that machine has
// read it (a file's path goes to its folder and shows the file), Esc goes nowhere. A place
// gone to by hand stays until the pane with the keyboard changes, or until the button that
// goes back to that pane's folder, which is lit while the panel is elsewhere.
// A folder's row opens and closes at a click, and a double-click makes it the folder on show.
// git's state is a color: a changed file's name takes its state's (new and added green,
// changed peach, deleted and in conflict red, as the Changes panel has them), with its letter
// at the row's end. A deleted file keeps its row, struck through. A folder that holds changes
// wears a dot in the color of the most urgent one inside it.
// The find box narrows the panel to the files under the folder on show whose names have the
// characters typed, in that order (find.js), best first, each with its folder after it. In a
// git repo those are the files git knows or would add, elsewhere what a walk of the folder
// finds, at most NAMES of either. Where neither can be had it goes through the open folders.
// A file is shown under the tree, read-only and in color, with a head of its own that copies
// its path, gives it the whole panel and closes it.
// Picking is the transfer window's, in the tree and in the files found. Click a row to pick it
// alone (and show the file, or open or close the folder); Shift-click for every row on show
// from the last one clicked to this one; Cmd-click (Ctrl elsewhere) for one more, or one fewer;
// neither of the two opens or shows anything. Hold a row and move down or up to sweep the rows
// on the way, or sideways to carry it. A press on the tree's empty part lets go. The outline
// is the keys': a press leaves it on its row, and the arrows move it, with Shift picking every
// row from the last one clicked to it. What is picked is kept by path, as long as its row is in
// the tree or among the files found.
// Carried onto a terminal, the picked rows type their paths there (Herdr's own drag): a row
// that was picked before the press carries every picked row, whichever way it moves.
// Files dragged in from outside the app and let go on a folder's row are copied into that
// folder, and anywhere else on the tree into the folder they are in, on whichever machine the
// panel shows (copy.js). That folder is lit meanwhile.
// What is on another machine can be downloaded, into this computer's Downloads folder
// (download.js): the picked rows by the button in the head, or by letting them go on the head
// while they are held, which is drawn as the place to let go meanwhile; the file on show by a
// button in its own head; and a row, or several, by the menu.
// A right-click opens a menu (filemenu.js): a new file or folder, made in place in a name
// field, a rename in the row's own name, Delete in two choices, a path copied, the folder or
// the file shown in the system's file manager. On one of several picked rows it is the
// transfer window's menu about several: their paths copied, one a line, and Delete of all of
// them, picks out of sight included; its New file and New folder are made where they would be
// for the row pressed alone. A right-click on the tree's empty part lets go of what is picked,
// as a left press there does; on the way down it leaves it. Nothing a copy under way reads or
// writes is renamed or removed. Once a menu has gone, the keyboard is back where it was as the
// menu opened, as the transfer window takes it back. filemenu.js has the rules they keep to.
// With the keyboard (after a click in the panel): letters start a find, `/` or `~` a path,
// Backspace with nothing found goes up a folder, Enter takes the first file found, the arrows
// walk the tree, F5 reads everything again (from a field too), and Esc undoes one thing at a
// time: the path field, the find, the file on show, then what is picked.
// A folder it goes to is read at once, git too, whether the window is in front or not, and so
// is the folder on show when the panel comes back on show. It notices changes by itself: a
// watch on the folder on show (this computer's), and a look every POLL while the window is in
// front, put off further after a slow git.
// Shown by the layout with props { role: "files" }.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle, Editor, EditorState } from "gpui-base";
import { theme, spaces, panes, focused, exec, readTextFile, watchFolder, notify, settings, layout, checking, openOverlay, closeOverlay, window as win } from "herdr";
import { fleet, tilde, here } from "./data.js";
import { listing, parse, startCopy, copies, typedPath, within, quietFor, quote, base, join, plain, drive, NO_SH, MOST } from "./copy.js";
import { rank, runs, words, chars } from "./find.js";
import { download } from "./download.js";
import { enrol, leave, lookAround, rowsFor, nameProblem, stem, relOf, inside, isHome, reason, fileUri, native, runChange, lookMany, removeMany, removedNotice, using, inUse, LOCAL, MENU_W, shMake, shRename, shRemove, shWhat, shShow, psMake, psRename, psRemove, psWhat, psShow } from "./filemenu.js";
import { ICON, DISPLAY, alpha, mix, textWidth } from "./ui.js";

// The most rows the tree draws. Herdr cuts a draw off after 50 ms, which a busy or slower
// computer eats into, and a row takes about 0.05 to 0.1 ms to build, its guides included: the
// whole panel took 30 ms with 300 rows on a busy Mac (tools/speed.sh). Past this the tree says
// how many there are, and the rest are reached by folding folders or by name.
const ROWS = 200;
// The most files a find draws, and the most names it goes through.
const FOUND = 150, NAMES = 5000;
// ms between two looks at the folder and git while nothing said that something changed. A
// git that takes over half a second puts the next look off by five times as long, up to SLOW.
const POLL = 10000, SLOW = 60000;
// How many folders are read at once, and the most open ones read again in one look.
const BATCH = 6, OPEN = 60;
// How many folders the panel remembers what was open in, and which file was on show.
const PLACES = 40;
// The most characters the preview shows of a file (Herdr reads one of up to 1 MiB).
const TEXT = 400000;
// px a level of the tree stands in from the one above it.
const STEP = 14;
// ms the copy button wears its tick after it copied a path.
const COPIED = 1500;
// ms after a name field opens in which it may lose the keyboard and take it back: Herdr
// hands the keyboard back to the pane as the menu's popup goes, which can come after.
const GRACE = 600;
// How far, in pixels, a held row has to move before the press is more than a click, as in the
// transfer window. Herdr's own drag starts at 2px, but only from a row drawn as a source of
// paths, which a held row is once its hold is a carry (see track()).
const SLACK = 5;
// Counts the panels, for the token each enrols with (filemenu.js).
let PANELS = 0;

// What every git the panel runs is given first. The panel follows whatever folder a pane is
// in, so git runs in repos the person only stepped into. `core.fsmonitor` in a repo's own
// config can name a program for git to run when it reads the index or the work tree: it is
// set off. `--no-optional-locks` keeps git from writing the index back (a refresh), so the
// panel never takes a lock that the person's own git would then meet. None of the three calls
// runs a hook: `rev-parse` reads neither, `status` and `ls-files` only read. `status` may still
// run a clean filter a repo's attributes name, for a file whose size or time changed, as any
// `git status` there does (a shell's prompt too): no setting turns every filter off.
export const GIT = ["--no-optional-locks", "-c", "core.fsmonitor=false"];
// git's states, by how urgent each is: a folder's dot shows the most urgent one inside it.
const URGENT = { added: 1, changed: 2, deleted: 3, conflict: 4 };
// Each state's letter, as Herdr's Changes panel writes it.
export const LETTER = { added: "A", changed: "M", deleted: "D", conflict: "U" };
// A file's state from the two letters `git status --porcelain` gives it. New ("??") and added
// are one, as in the Changes panel. A file gone from its folder is deleted.
export function stateOf(xy) {
  if (xy === "??") return "added";
  if (xy.includes("U") || xy === "AA" || xy === "DD") return "conflict";
  if (xy.includes("D")) return "deleted";
  return xy[0] === "A" ? "added" : "changed";
}
export const inkOf = (t, s) => (s === "added" ? t.ansi2 : s === "changed" ? t.blocked : t.ansi1);

// What `git status --porcelain=v1 -z` said, for the folder on show: `prefix` is that folder's
// place in the repo (`git rev-parse --show-prefix`), and every path is made one under it.
//   marks: path -> state, for each file git names
//   dots: folder -> the most urgent state of the files under it
//   gone: folder -> the names of the deleted files in it, which no listing has
export function gitState(prefix, out) {
  const marks = new Map(), dots = new Map(), gone = new Map();
  let n = 0;
  for (const entry of String(out ?? "").split("\0")) {
    if (entry.length < 4 || entry[2] !== " ") continue;
    if ((n += 1) > NAMES) break;
    const whole = entry.slice(3).replace(/\/+$/, "");
    if (!whole.startsWith(prefix)) continue;
    const rel = whole.slice(prefix.length);
    if (!rel) continue;
    const s = stateOf(entry.slice(0, 2));
    marks.set(rel, s);
    const cut = rel.lastIndexOf("/");
    if (s === "deleted") {
      const dir = cut < 0 ? "" : rel.slice(0, cut);
      (gone.get(dir) ?? gone.set(dir, []).get(dir)).push(rel.slice(cut + 1));
    }
    for (let up = cut < 0 ? "" : rel.slice(0, cut); up; up = up.includes("/") ? up.slice(0, up.lastIndexOf("/")) : "") {
      if (URGENT[s] > (URGENT[dots.get(up)] ?? 0)) dots.set(up, s);
    }
  }
  return { repo: true, marks, dots, gone };
}
const NO_GIT = { repo: false, marks: new Map(), dots: new Map(), gone: new Map() };

// The pane with the keyboard and where it is: its machine, its folder, and a key that changes
// with any of them. A peek's terminal has no pane, and its address names its machine. Null
// while nothing with a folder has the keyboard (this panel, say): the panel stays where it is.
export function where() {
  const s = spaces().find((x) => x.active) ?? null, f = focused();
  if (f && !f.pane && !f.terminal) return null;
  const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
  const on = !pane && f?.terminal ? (f.terminal.includes("/") ? f.terminal.split("/")[0] : null) : s?.machine ?? null;
  const cwd = plain(pane?.cwd || f?.cwd || s?.folder || "");
  return { key: JSON.stringify([s?.id ?? null, f?.pane ?? f?.terminal ?? null, on, cwd]), on, cwd };
}

// A file's language, for its colors: the editor names one by its usual extension, and these
// go by another one's.
const SPEAKS = { ts: "js", tsx: "js", mts: "js", cts: "js", jsx: "js", mjs: "js", cjs: "js", jsonc: "json", json5: "json", toml: "yaml", yml: "yaml", svelte: "html", vue: "html", htm: "html", markdown: "md" };
const languageOf = (name) => {
  const ext = name.includes(".") ? name.split(".").pop().toLowerCase() : "txt";
  return SPEAKS[ext] ?? ext;
};
// The folder above a path, or null at the top ("/", or a drive's "C:/").
const above = (path) => {
  const top = drive(path) ?? "/";
  if (!path || path === top) return null;
  const up = path.replace(/\/+$/, "").replace(/\/[^/]*$/, "");
  return up.length < top.length ? top : up;
};
const why = (e) => String(e?.message ?? e).split("\n").map((l) => l.trim()).filter(Boolean).pop() ?? "";
// The folder a path is in ("/" or a drive's "C:/" at the top).
const folderOf = (path) => above(path) ?? path;

// A walk of a folder for the find, where git has no list: every file under it, at most
// NAMES and one, skipping git's own folder and node_modules. find(1) is asked for by its
// whole path, since on Windows a `find` on the way could be Windows' own, which does
// something else. The path is set at the top of the script, as copy.js sets the reader's.
const WALK = [
  'cd "$1" 2>/dev/null || exit 2',
  "f=/usr/bin/find",
  '[ -x "$f" ] || f=find',
  `"$f" . -name .git -prune -o -name node_modules -prune -o -type f -print 2>/dev/null | head -n ${NAMES + 1}`,
].join("\n");

// A Windows computer or machine without sh: its folder is read with PowerShell, which every
// Windows has, and printed as copy.js's reader prints one (LIST there), for its `parse`: the
// folder and home with their drive and "/", a file's name when the path was a file's, each
// entry, and a line in the form of `ls -l` for each file's size. The path is a literal of
// PowerShell's own, in which a quote is written twice, curly ones too.
const PS = (path) => [
  "& { param($p)",
  "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
  "$ErrorActionPreference = 'Stop'",
  "$h = $HOME",
  "if (-not $p -or $p -eq '~') { $p = $h } elseif ($p.StartsWith('~/') -or $p.StartsWith('~' + [char]92)) { $p = Join-Path $h $p.Substring(2) }",
  "$f = ''",
  "$i = Get-Item -LiteralPath $p -Force",
  "if (-not $i.PSIsContainer) { $f = $i.Name; $i = $i.Directory }",
  "$z = [string][char]0",
  "$o = [Text.StringBuilder]::new()",
  "$l = [Text.StringBuilder]::new()",
  "[void]$o.Append($i.FullName.Replace([char]92, '/') + $z + $h.Replace([char]92, '/') + $z + $f + $z)",
  "$k = 0",
  "foreach ($e in Get-ChildItem -LiteralPath $i.FullName -Force) {",
  `  $k++; if ($k -gt ${MOST + 1}) { break }`,
  "  if ($e.PSIsContainer) { [void]$o.Append('d' + $z + $e.Name + $z) } else { [void]$o.Append('f' + $z + $e.Name + $z); [void]$l.Append('-rw-r--r-- 1 0 0 ' + $e.Length + ' Jan 1 00:00 ' + $e.Name + [char]10) }",
  "}",
  "[Console]::Out.Write($o.ToString() + $z + $l.ToString())",
  `} '${String(path ?? "").replace(/['‘’‚‛]/g, "$&$&")}'`,
].join("\n");

export class Files {
  constructor(cx) {
    this.alive = true;
    // The keyboard: the panel takes it at a press on its rows. `keyboard` is the field that
    // has it ("path" or "find"), or null when the panel itself has it, or nothing does.
    this.handle = cx.focus_handle();
    this.keyboard = null;
    this.ctx = null;     // the pane followed: where()
    this.top = null;     // the folder on show: { on, path, home }, path as that machine writes it
    this.away = false;   // gone to by hand, away from the pane's folder
    this.seq = 0;        // counts the places gone to, so that what was read for another goes nowhere
    this.dirs = new Map(); // machine and folder -> { entries, more, error, loading }
    this.open = new Set(); // the open folders, by their way down from the folder on show ("src/lib")
    this.places = new Map(); // machine and folder -> { open, file }: as they were left there
    this.git = NO_GIT;
    this.flat = null;    // the tree's rows as last worked out: see sift()
    this.cursor = null;  // the row the arrows are on, by its path
    this.picked = new Set(); // the rows picked, by their paths: see press()
    this.anchor = null;  // the row a Shift-click counts from: the last one clicked
    this.hold = null;    // a row, or the tree's empty part, under a held button: see press()
    this.pressed = null; // the last press on a row, and whether its click acts: see tap()
    this.clicked = null; // the folder a click last opened or closed, and what was open before it
    this.file = null;    // the file on show under the tree, by its path
    this.page = null;    // what shows of it: { code, note, cut, loading }
    this.wide = false;   // the file has the whole panel
    this.copied = 0;     // when its path was copied
    this.shows = 0;      // counts the files asked for, so that only the last one shows
    // The find: what is typed, whether its field is open, the names it goes through for the
    // folder on show (see names()), and what they came to (see seek()).
    this.find = "";
    this.finding = false;
    this.list = null;
    this.found = null;
    // The path field: open, after a path that could not be read, and the paths tried in it.
    this.editing = false;
    this.bad = false;
    this.tries = 0;
    // Reading: whether a look is under way, and whether another was asked for meanwhile.
    this.reading = false;
    this.again = false;
    // A read put off while the panel was out of sight: the folder on show was never read, or
    // may have changed unwatched. It is done as soon as the panel is on show: see owe().
    this.owed = false;
    this.dirtyAt = 0;    // when the watch last said something changed, 0 when nothing did since
    this.pollAt = 0;     // when the next look is due anyway
    this.watchAt = 0;    // the soonest a look may follow a change: later after a slow git
    this.watching = null; // the watch on the folder on show, and its pending call
    this.inactive = false; // the window was not in front at the last tick
    this.seen = null;    // the copies there were at the last tick
    // Files dragged in from outside the app: when they were last heard of (0: none are), the
    // folder they would land in, and whether a press in Herdr's window began the drag.
    this.outside = 0;
    this.under = { at: null, x: NaN, y: NaN };
    this.down = false;
    this.quieting = false;
    // Downloads (download.js): how many this panel is starting, and whether the pointer is
    // over the head, where held rows of another machine are let go: see reached().
    this.getting = 0;
    this.over = false;
    this.address = InputState.new({ placeholder: "Path" });
    this.address.on("submit", (_e, cx) => this.reach(cx));
    this.address.on("change", (_e, cx) => {
      if (!this.bad) return;
      this.bad = false;
      cx.notify();
    });
    this.address.on("focus", (_e, cx) => this.heard("path", true, cx));
    this.address.on("blur", (_e, cx) => this.heard("path", false, cx));
    this.finder = InputState.new({ placeholder: "Find a file" });
    this.finder.on("change", (_e, cx) => this.seek(this.finder.value(), cx, false));
    this.finder.on("submit", (_e, cx) => this.take(cx));
    this.finder.on("focus", (_e, cx) => this.heard("find", true, cx));
    this.finder.on("blur", (_e, cx) => this.heard("find", false, cx));
    this.scroll = ScrollHandle.new();
    this.scrollFound = ScrollHandle.new();
    this.following = null; // the pane a draw found, which a task is about to follow
    // The right-click menu (filemenu.js) and what its rows start. The menu is another copy of
    // the mod, which acts through this panel only: see menuAt().
    this.token = `files-${(PANELS += 1)}-${Date.now()}`;
    enrol(this);
    this.menus = 0;        // counts the menus opened: each answers by its number
    this.menu = null;      // the menu open, what it is about, and the choice it is waited on for
    this.naming = null;    // a name being typed, for a new file or folder or a rename: see name()
    this.busy = new Map(); // path -> what a script is doing to it; such a row takes no other action
    this.landing = null;   // a thing just made, brought into sight once its folder is read
    this.asked = null;     // a menu's choice, to be done from the next draw: see act()
    this.namer = InputState.new({ placeholder: "Name" });
    this.namer.on("submit", (_e, cx) => this.named(cx));
    this.namer.on("change", (_e, cx) => {
      if (!this.naming?.bad) return;
      this.naming.bad = false;
      cx.notify();
    });
    this.namer.on("focus", (_e, cx) => this.heard("name", true, cx));
    this.namer.on("blur", (_e, cx) => this.heard("name", false, cx));
    if (!checking()) lookAround();
    // The one timer that repeats ends with the panel (gone()).
    this.ticking = cx.timer.every(1000, (cx) => this.tick(cx));
    cx.spawn(async (cx) => this.follow(cx));
  }

  // The panel goes: the watch and the timer end, its menu closes, and the file's text is let go.
  gone() {
    this.alive = false;
    this.hold = null;
    this.dismiss();
    leave(this);
    this.unwatch();
    this.ticking?.cancel();
    this.page?.code?.release();
    this.page = null;
  }

  // A folder's place among those read: its machine and its path.
  spot(on, path) {
    return `${on ?? ""}\n${path}`;
  }

  // Whether the layout shows the panel now: its block, every block around it, and in a stack
  // the child on show. One that no block of the layout holds counts as on show.
  shown() {
    let found = false;
    const walk = (n, open) => {
      if (!n || typeof n !== "object") return false;
      const here = open && !n.hidden;
      if (n.content?.mod === "glyph" && n.content?.props?.role === "files") {
        found = true;
        return here;
      }
      const kids = Array.isArray(n.children) ? n.children : [];
      const active = n.type === "stack" ? kids.find((c) => c.id === n.active) ?? kids[0] : null;
      return kids.map((c) => walk(c, here && (!active || c === active))).some(Boolean);
    };
    const on = walk(layout(), true);
    return on || !found;
  }

  // The pane with the keyboard changed, or its folder did: the panel goes there.
  follow(cx) {
    const at = where();
    this.following = null;
    if (!at || at.key === this.ctx?.key) return;
    this.ctx = at;
    this.goTo(at.on, at.cwd, false, cx);
  }

  // A draw that finds another pane with the keyboard leaves following it to a timer: a draw
  // may not ask to be drawn again, and a task's body runs at once, inside the draw.
  noticed(cx) {
    const at = where();
    if (!at || at.key === this.ctx?.key || at.key === this.following) return;
    this.following = at.key;
    cx.timer.after(0, (cx) => this.follow(cx));
  }

  // The folder on show becomes `path` on machine `on`, gone to by hand (`away`) or not. What
  // was open there, and the file that was on show, come back; `file` shows that file instead.
  // `got`: that folder as it was just read.
  goTo(on, path, away, cx, file = null, got = null) {
    this.keep();
    this.unwatch();
    // A menu, and a name being typed, were about the folder left: they go with it, and a
    // field that goes gives the panel the keyboard back.
    this.dismiss();
    this.naming = null;
    if (this.keyboard === "name") this.handle.focus();
    this.seq += 1;
    const home = this.top?.on === on ? this.top.home : "";
    this.top = path ? { on, path, home } : null;
    this.away = away && Boolean(this.ctx) && !(this.ctx.on === on && this.ctx.cwd === path);
    const was = path ? this.places.get(this.spot(on, path)) : null;
    this.open = new Set(was?.open ?? []);
    this.git = NO_GIT;
    this.list = null;
    this.found = null;
    this.cursor = null;
    // What was picked was in the folder left.
    this.picked = new Set();
    this.anchor = null;
    this.hold = null;
    this.pressed = null;
    this.reading = false;
    this.again = false;
    this.dirtyAt = 0;
    this.owed = false;
    if (this.find) this.seek("", cx, true);
    this.finding = false;
    if (this.keyboard === "find") this.handle.focus();
    this.shut(cx);
    // The cache of folders read keeps to the machine on show and to fewer than 400.
    if (this.dirs.size > 400) for (const k of [...this.dirs.keys()]) if (!k.startsWith(`${on ?? ""}\n`) || this.dirs.size > 200) this.dirs.delete(k);
    if (got) {
      this.top.home = got.home;
      this.dirs.set(this.spot(on, path), { entries: got.entries, more: got.more, error: null, loading: false });
    }
    this.show(file ?? (was?.file ? join(path, was.file) : null), cx);
    this.sift();
    this.scroll.scroll_to_item(0);
    // A panel out of sight reads its folder as soon as it is on show again (owe()).
    if (this.top && this.shown()) this.refresh(cx, true);
    else if (this.top) this.owed = true;
    cx?.notify();
  }

  // The read that was put off while the panel was out of sight, now that it is on show: the
  // folder, its open folders and git, once, whether Herdr's window is in front or not, as a
  // visit to a folder is read. Only the looks that repeat wait for the window. It may come from
  // a draw: nothing here asks to be drawn again before the read's task does.
  owe(cx) {
    if (!this.owed || !this.top || this.reading || checking() || !this.alive || !this.shown()) return;
    this.owed = false;
    this.refresh(cx, true);
  }

  // What was open in the folder on show, and the file on show there, kept for the next time
  // the panel is there. The oldest place is forgotten first.
  keep() {
    const top = this.top;
    if (!top?.path) return;
    const k = this.spot(top.on, top.path);
    const file = this.file && within(this.file, top.path) && this.file !== top.path ? this.file.slice(top.path.replace(/\/+$/, "").length + 1) : null;
    this.places.delete(k);
    this.places.set(k, { open: [...this.open], file });
    while (this.places.size > PLACES) this.places.delete(this.places.keys().next().value);
  }

  // Back to the folder of the pane with the keyboard.
  back(cx) {
    if (!this.ctx || !this.away) return;
    this.goTo(this.ctx.on, this.ctx.cwd, false, cx);
  }

  // A folder of the machine on show, or `path`'s folder: read by its sh, else with PowerShell
  // on a Windows computer or machine that has none. Rejects with why it can't be read.
  async read(on, path) {
    try {
      return await listing(on, path);
    } catch (e) {
      const said = why(e);
      if (said !== NO_SH && !/^Folders are read with sh, which .* lacks$/.test(said)) throw e;
      const r = await exec("powershell", ["-NoProfile", "-NonInteractive", "-Command", PS(path)], { on }).catch(() => null);
      if (!r) throw e;
      if (r.code !== 0) throw new Error(why(r.stderr) || "This folder can't be read");
      return parse(r.stdout);
    }
  }

  // Reads the folder on show and the open folders in it again, then git's state there.
  // `force`: now, whatever was read last, and git too while the window is not in front.
  refresh(cx, force = false) {
    const top = this.top;
    if (!top || checking() || !this.alive) return;
    if (this.reading) {
      this.again = this.again === "force" || force ? "force" : true;
      return;
    }
    this.reading = true;
    if (!this.watching) this.watch(cx);
    const seq = this.seq, at = Date.now();
    cx.spawn(async (cx) => {
      try {
        await this.load("", seq);
        if (seq !== this.seq) return;
        this.sift();
        cx.notify();
        // Open folders whose folders above are open too, the nearest first.
        const rels = [...this.open].filter((r) => this.visible(r)).sort((a, b) => a.split("/").length - b.split("/").length).slice(0, OPEN);
        for (let i = 0; i < rels.length; i += BATCH) {
          await Promise.all(rels.slice(i, i + BATCH).map((r) => this.load(r, seq)));
          if (seq !== this.seq) return;
        }
        await this.status(seq, force);
      } finally {
        if (seq === this.seq) {
          this.reading = false;
          if (this.dirtyAt && this.dirtyAt <= at) this.dirtyAt = 0;
          this.sift();
          this.prune();
          // What a find goes through is read again too, behind what it found so far.
          if (this.list) this.list.stale = true;
          if (words(this.find).length) this.names(cx);
          // A thing just made comes into sight once its folder is read.
          if (this.landing) {
            const k = this.rows().findIndex((r) => r.path === this.landing);
            if (k >= 0 && k < ROWS) this.scroll.scroll_to_item(k);
            this.landing = null;
          }
          cx.notify();
          const more = this.again;
          this.again = false;
          if (more) this.refresh(cx, more === "force");
        }
      }
    });
  }

  // Reads folders that were just opened, by their way down from the folder on show.
  fetch(rels, cx) {
    if (!rels.length || checking()) return;
    const seq = this.seq, top = this.top;
    // Being read from now on, for the row's turning mark.
    for (const r of rels) {
      const k = this.spot(top.on, join(top.path, r));
      this.dirs.set(k, Object.assign(this.dirs.get(k) ?? { entries: [], more: false, error: null }, { loading: true }));
    }
    cx.spawn(async (cx) => {
      for (let i = 0; i < rels.length; i += BATCH) {
        await Promise.all(rels.slice(i, i + BATCH).map((r) => this.load(r, seq)));
        if (seq !== this.seq) return;
        this.sift();
        cx.notify();
      }
    });
  }

  // Whether a folder's row is on show: every folder above it is open.
  visible(rel) {
    for (let at = rel.lastIndexOf("/"); at > 0; at = rel.lastIndexOf("/", at - 1)) if (!this.open.has(rel.slice(0, at))) return false;
    return true;
  }

  // Reads one folder, by its way down from the folder on show ("" is that folder itself).
  async load(rel, seq) {
    const top = this.top, path = rel ? join(top.path, rel) : top.path, k = this.spot(top.on, path);
    const d = this.dirs.get(k) ?? { entries: [], more: false, error: null };
    d.loading = true;
    this.dirs.set(k, d);
    let got = null, error = null;
    try {
      got = await this.read(top.on, path);
    } catch (e) {
      error = why(e) || "This folder can't be read";
    }
    // Read or not, it is no longer being read, even when the panel has gone elsewhere since.
    d.loading = false;
    if (seq !== this.seq) return;
    if (!got) Object.assign(d, { entries: [], more: false, error });
    else {
      // git's own folder is git's business, not a folder to browse, as in Herdr's own panel.
      Object.assign(d, { entries: got.entries.filter((e) => !(e.dir && e.name === ".git")), more: got.more, error: null });
      if (!rel) top.home = got.home;
    }
  }

  // git's state of the folder on show, unless the window is not in front (or `force`). A git
  // that takes long puts the next look off.
  async status(seq, force) {
    const top = this.top, at = Date.now();
    if (!force && win()?.active === false) return;
    let state = NO_GIT;
    try {
      const pre = await exec("git", [...GIT, "rev-parse", "--show-prefix"], { cwd: top.path, on: top.on, timeout: 15000 });
      if (pre.code === 0) {
        const r = await exec("git", [...GIT, "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all", "--", "."], { cwd: top.path, on: top.on, timeout: 30000 });
        if (r.code === 0) state = gitState(pre.stdout.trim(), r.stdout);
      }
    } catch {}
    if (seq !== this.seq) return;
    this.git = state;
    const now = Date.now(), took = now - at, wait = took < 500 ? 0 : Math.min(SLOW, 5 * took);
    this.watchAt = now + wait;
    this.pollAt = now + Math.max(POLL, wait);
  }

  // A watch on the folder on show, for this computer's folders. Home and the top of a disk
  // are not watched: too much changes there. Where no watch can be had the looks go on.
  watch(cx) {
    const top = this.top;
    if (!top || top.on !== null || checking()) return;
    if (top.path === "/" || drive(top.path) === top.path || (top.home && top.path.replace(/\/+$/, "") === top.home.replace(/\/+$/, ""))) return;
    const me = { pending: null };
    this.watching = me;
    cx.spawn(async (cx) => {
      while (this.watching === me && this.alive) {
        let paths;
        try {
          me.pending = watchFolder(top.path);
          paths = await me.pending;
        } catch {
          if (this.watching === me) this.watching = null;
          return;
        }
        if (this.watching !== me) return;
        if (paths?.length) {
          this.dirtyAt = Date.now();
          this.due(cx);
        }
      }
    });
  }

  unwatch() {
    this.watching?.pending?.cancel?.();
    this.watching = null;
  }

  // A look that repeats (the poll, a change the watch or a copy told of), when one is due and
  // the window and the panel are on show.
  due(cx) {
    if (!this.top || this.reading || checking()) return;
    if (win()?.active === false || win()?.visible === false || !this.shown()) return;
    const now = Date.now();
    if ((this.dirtyAt && now >= this.watchAt) || now >= this.pollAt) this.refresh(cx);
  }

  // Every second: the pane followed, a copy that started or ended (it may have changed a
  // folder on show), and a look when one is due. The window coming back to the front catches
  // up at once with what changed meanwhile.
  tick(cx) {
    if (!this.alive) return;
    this.follow(cx);
    // What this computer has for the menu (a trash, a file manager), asked once Herdr says
    // which system it is: it may not have said yet when the panel started.
    if (!checking()) lookAround();
    const list = copies().map((c) => c.id + (c.failed ? "!" : "")).join(" ");
    if (this.seen !== null && list !== this.seen) this.dirtyAt = this.dirtyAt || Date.now();
    this.seen = list;
    const active = win()?.active !== false;
    if (active && this.inactive && this.dirtyAt) this.watchAt = 0;
    this.inactive = !active;
    // Out of sight, the folder is not watched: what changed meanwhile is read when it is back.
    // A menu open on it closes. A choice whose popup was never said to go is done anyway.
    if (!this.shown()) this.dismiss();
    if (this.menu?.choice && Date.now() - this.menu.chosenAt > 2000) this.menuGone(this.menu.n);
    if (this.watching && !this.shown()) {
      this.unwatch();
      this.owed = true;
    }
    this.owe(cx);
    this.due(cx);
  }

  // What the tree shows, as rows, worked out when what was read, what is open or git's state
  // changes, and never while the panel is drawn. Each row is a file or a folder, or a note
  // under an open folder (empty, can't be read, not all read); `at` is the folder a drop on
  // it goes into, and `up` the folder it is in. The tree draws the first ROWS of them.
  sift() {
    const top = this.top, rows = [];
    let more = false; // a folder on show has more entries than were read
    // A new file or folder being named stands first in the folder it will be made in.
    const naming = this.naming && this.naming.verb !== "rename" ? this.naming : null;
    const named = (path, depth) => rows.push({ kind: "name", path: `${path}\n+`, depth, at: path, up: path, dir: naming.verb === "folder", busy: naming.busy });
    if (top?.path) {
      const walk = (path, rel, depth) => {
        if (naming?.dir === path) named(path, depth);
        const d = this.dirs.get(this.spot(top.on, path));
        if (!d) return;
        more = more || d.more;
        const there = new Set(d.entries.map((e) => e.name));
        const ghosts = (this.git.gone.get(rel) ?? []).filter((n) => !there.has(n)).map((name) => ({ name, dir: false, ghost: true }));
        for (const e of [...d.entries, ...ghosts]) {
          const p = join(path, e.name), r = rel ? `${rel}/${e.name}` : e.name;
          const open = e.dir && this.open.has(r);
          const sub = open ? this.dirs.get(this.spot(top.on, p)) : null;
          rows.push({
            kind: "row", path: p, rel: r, name: e.name, dir: e.dir, ghost: Boolean(e.ghost), depth, open, at: e.dir ? p : path, up: path,
            // An open folder being read (`loading`), or not read yet (`waiting`): only a read
            // under way turns its chevron.
            loading: Boolean(open && sub?.loading && !sub.entries.length && !sub.error), waiting: Boolean(open && !sub),
            state: e.dir ? null : e.ghost ? "deleted" : this.git.marks.get(r) ?? null,
            dot: e.dir ? this.git.dots.get(r) ?? null : null,
          });
          if (!open) continue;
          if (!sub) {
            if (naming?.dir === p) named(p, depth + 1);
            continue;
          }
          const note = (text, bad = false) => rows.push({ kind: "note", path: `${p}\n${text}`, depth: depth + 1, text, bad, at: p });
          if (sub.error) note(sub.error, true);
          else if (!sub.loading && !sub.entries.length && !this.git.gone.get(r)?.length && naming?.dir !== p) note("Empty");
          else {
            // Said first, where it is seen: rows past the cut are not drawn.
            if (sub.more) note(`The first ${MOST} are listed: find by name for the rest`);
            walk(p, r, depth + 1);
          }
        }
      };
      walk(top.path, "", 0);
    }
    this.flat = { rows, more, top: top?.path ?? null, open: this.open.size };
    return this.flat;
  }

  // The tree's rows, as sift() last worked them out.
  rows() {
    return this.flat?.top === (this.top?.path ?? null) ? this.flat.rows : this.sift().rows;
  }

  // A folder's row opens or closes. A folder opened is read, unless it was a moment ago.
  // Closed, the folders inside it close too, and what was picked in it is let go.
  toggle(r, cx) {
    if (this.open.has(r.rel)) {
      for (const o of [...this.open]) if (o === r.rel || o.startsWith(`${r.rel}/`)) this.open.delete(o);
    } else {
      this.open.add(r.rel);
      const d = this.dirs.get(this.spot(this.top.on, r.path));
      if (!d || (!d.loading && !d.entries.length)) this.fetch([r.rel], cx);
    }
    this.sift();
    this.prune();
    cx.notify();
  }

  // Every folder folds.
  fold(cx) {
    this.open.clear();
    this.cursor = null;
    this.sift();
    this.prune();
    this.scroll.scroll_to_item(0);
    cx.notify();
  }

  // A click on a row: a folder opens or closes, and a double-click makes it the folder on show.
  // A file shows under the tree. The first click of a double-click has opened or closed the
  // folder already: what was open is put back as it was before it, so that the folder left is
  // found as it was on coming back.
  hit(r, count, cx) {
    if (r.ghost) return;
    this.cursor = r.path;
    if (!r.dir) this.show(r.path, cx);
    else if (count >= 2) {
      if (this.clicked?.rel === r.rel && this.clicked.seq === this.seq) this.open = this.clicked.open;
      this.clicked = null;
      this.goTo(this.top.on, r.path, true, cx);
    } else {
      this.clicked = { rel: r.rel, seq: this.seq, open: new Set(this.open) };
      this.toggle(r, cx);
    }
    cx.notify();
  }

  // Picking, as in the transfer window. `path` alone is picked, and is where a Shift-click
  // counts from.
  alone(path) {
    this.picked = new Set([path]);
    this.anchor = path;
  }

  // One row more, or one fewer.
  also(path) {
    if (!this.picked.delete(path)) this.picked.add(path);
    this.anchor = path;
  }

  // Nothing is picked any more. False when nothing was.
  letGo() {
    if (!this.picked.size && this.anchor === null) return false;
    this.picked = new Set();
    this.anchor = null;
    return true;
  }

  // The rows from one path to another, both included, of those on show and in the order on
  // show: the tree's (as far as it is drawn), or the files found. Notes, deleted files and
  // rows out of the list on show are left out.
  span(a, b) {
    const rows = this.walkable();
    const x = rows.findIndex((r) => r.path === a), y = rows.findIndex((r) => r.path === b);
    if (y < 0) return [];
    if (x < 0) return [b];
    return rows.slice(Math.min(x, y), Math.max(x, y) + 1).map((r) => r.path);
  }

  // What is picked, in the order on show, then what is picked out of sight (hidden by the
  // find, or past the rows drawn).
  pickedPaths() {
    const shown = this.walkable().map((r) => r.path).filter((p) => this.picked.has(p));
    const seen = new Set(shown);
    return [...shown, ...[...this.picked].filter((p) => !seen.has(p))];
  }

  // What is picked stays as far as its row is still there: in the tree (a file read again and
  // not found is a deleted file's row, or no row), or among the files found. Done once a read
  // has ended, a folder has closed, or the find has changed.
  prune() {
    if (!this.picked.size) return;
    const there = new Set();
    for (const r of this.rows()) if (r.kind === "row" && !r.ghost) there.add(r.path);
    for (const r of this.found?.rows ?? []) there.add(r.path);
    for (const p of [...this.picked]) if (!there.has(p)) this.picked.delete(p);
  }

  // A press on a row, by its path. Plain: that row alone. With Shift: every row from the last
  // one clicked to this one, in place of what was picked (with Cmd or Ctrl too: added to it).
  // With Cmd, or Ctrl: this row too, or no longer. Only a plain press goes on to what its click
  // does (see tap()). It may be the start of more, so the row is held until the button comes
  // up: see track(). A row that was picked already is left as it is for now, so that several
  // picked rows can be carried by any one of them.
  press(path, ev, cx) {
    const k = ev?.modifiers ?? {}, more = Boolean(k.platform || k.control);
    const was = this.picked.has(path);
    this.hold = null;
    this.pressed = { path, was, act: !k.shift && !more };
    // The keys go on from the row pressed.
    this.cursor = path;
    if (k.shift) {
      const from = this.anchor !== null && this.walkable().some((r) => r.path === this.anchor) ? this.anchor : path;
      if (!more) this.picked = new Set();
      for (const p of this.span(from, path)) this.picked.add(p);
      this.anchor = from;
    } else if (more) this.also(path);
    else {
      if (!was) this.alone(path);
      else this.anchor = path;
      const at = ev?.position ?? { x: 0, y: 0 };
      this.hold = { path, was, x: at.x, y: at.y, kind: null, to: path };
    }
    cx.notify();
  }

  // A press on the tree's empty part lets go of what is picked. Held and moved up over the
  // rows, it sweeps them from the last one.
  blank(ev, cx) {
    const k = ev?.modifiers ?? {};
    this.hold = null;
    this.pressed = null;
    if (k.shift || k.platform || k.control) return;
    const at = ev?.position ?? { x: 0, y: 0 };
    this.hold = { path: null, was: false, x: at.x, y: at.y, kind: null, to: null };
    if (this.letGo()) cx.notify();
  }

  // A click on a row: the button came up where it went down. It acts (shows a file, opens or
  // closes a folder) only after a plain press that stayed one, and the row is then picked
  // alone, one of several picked too. True when it acts.
  tap(path) {
    const p = this.pressed;
    this.pressed = null;
    if (p?.path === path && !p.act) return false;
    if (p?.path !== path || p.was) this.alone(path);
    return true;
  }

  // A held row, with the button down. Once the pointer is SLACK away from the press, the press
  // becomes one of two things. Up or down first: a sweep, which picks every row from the held
  // one to the one under the pointer (`row`). Sideways first, or from a row that was picked
  // before the press: a carry. The held row is then drawn as a source of every picked path
  // (drag_paths), and Herdr's own drag of them begins at the next move: a press is remembered
  // by the row it was on, and the drag starts from the row as it was last drawn. A sweep that
  // began on a row becomes a carry of that row alone once the pointer leaves the panel
  // (`away`). A press that became either is no click. True when the panel is to be drawn again.
  track(h, row, ev, away) {
    if (!h.kind) {
      const p = ev?.position;
      if (!p) return false;
      const dx = Math.abs(p.x - h.x), dy = Math.abs(p.y - h.y);
      if (Math.max(dx, dy) < SLACK) return false;
      h.kind = h.path === null || (!h.was && dy >= dx) ? "sweep" : "carry";
      if (this.pressed) this.pressed.act = false;
      if (h.kind === "carry") return true;
    }
    if (h.kind === "sweep" && h.path !== null && away) {
      this.alone(h.path);
      h.kind = "carry";
      return true;
    }
    if (h.kind !== "sweep" || row === null || row === h.to) return false;
    const shown = this.walkable();
    const from = h.path ?? shown[shown.length - 1]?.path ?? row;
    const rows = this.span(from, row);
    if (!rows.length) return false;
    this.picked = new Set(rows);
    this.anchor = from;
    this.cursor = row;
    h.to = row;
    return true;
  }

  // Shows a file of the machine on show under the tree, or none (null). Its text is read by
  // Herdr, of up to 1 MiB. A file that is binary, or can't be read, says so in a line.
  show(path, cx) {
    this.shows += 1;
    this.page?.code?.release();
    this.page = null;
    this.file = path || null;
    this.copied = 0;
    if (!path) {
      if (!this.file) this.wide = false;
      return;
    }
    const seq = this.shows, on = this.top?.on ?? null, name = base(path);
    this.page = { code: null, note: null, cut: false, loading: true };
    if (checking() || !cx) return;
    cx.spawn(async (cx) => {
      let text = null, error = null;
      try {
        text = await readTextFile(path, { on });
      } catch (e) {
        error = e;
      }
      if (seq !== this.shows || !this.alive) return;
      this.page = this.paper(name, text, error);
      cx.notify();
    });
  }

  // What shows of a file whose text was read (null: it is not there), or could not be
  // (`error`): its text in color, or a line that says why there is none. Herdr refuses a file
  // that is not UTF-8, which a binary one is not; one that is has NULs in it.
  paper(name, text, error = null) {
    const said = error ? why(error).replace(/^`[^`]*`: /, "") : "";
    const note = /valid UTF-8/i.test(said) || text?.includes("\0") ? "A binary file, which is not shown"
      : error ? `It can't be shown: ${said || "not text, or over 1 MiB"}`
      : text === null ? "It is not there any more"
      : null;
    if (note) return { code: null, note, cut: false, loading: false };
    const t = theme(), s = settings() ?? {}, cut = text.length > TEXT;
    const code = EditorState.new({
      language: languageOf(name), value: cut ? text.slice(0, TEXT) : text, readonly: true,
      ...(s.font_family ? { font_family: s.font_family } : {}), font_size: 12,
      syntax: { keyword: t.accent, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.blocked, constant: t.ansi6, boolean: t.blocked, operator: t.ansi6 },
    });
    return { code, note: null, cut, loading: false };
  }

  // The file on show: the way down to it opens in the tree, so that it is there when the find
  // empties. Its folders are read as they open.
  reveal(path, cx) {
    const top = this.top;
    if (!top || !within(path, top.path) || path === top.path) return;
    const rel = path.slice(top.path.replace(/\/+$/, "").length + 1).split("/");
    const opened = [];
    for (let k = 1; k < rel.length; k++) {
      const r = rel.slice(0, k).join("/");
      if (this.open.has(r)) continue;
      this.open.add(r);
      opened.push(r);
    }
    this.cursor = path;
    if (!opened.length) return;
    this.sift();
    this.fetch(opened.filter((r) => !this.dirs.get(this.spot(top.on, join(top.path, r)))?.entries.length), cx);
  }

  // Copies the path of the file on show, as its system writes it.
  copyPath(cx) {
    if (!this.file) return;
    cx.write_to_clipboard(native(this.file));
    const at = (this.copied = Date.now());
    cx.timer.after(COPIED, (cx) => {
      if (this.copied !== at) return;
      this.copied = 0;
      cx.notify();
    });
    cx.notify();
  }

  // A field got the keyboard (`on`) or lost it. The path field that loses it gives the way
  // down back and goes nowhere. An empty find field that loses it is the button again.
  heard(kind, on, cx) {
    if (on) this.keyboard = kind;
    else if (this.keyboard === kind) this.keyboard = null;
    if (!on && kind === "path") this.shut(cx);
    // A name field that loses the keyboard (a click elsewhere) gives up, unless what was typed
    // is being made. One that only just opened takes it back: Herdr gives the keyboard to the
    // pane as the menu's popup goes, which may come after the field took it (GRACE).
    const n = this.naming;
    if (!on && kind === "name" && n && !n.busy) {
      if (Date.now() - n.since > GRACE) this.unname(cx);
      else cx?.timer.after(0, () => {
        if (this.naming === n && this.keyboard !== "name") this.namer.focus();
      });
    }
    if (kind === "find") this.finding = on || Boolean(this.find);
    cx?.notify();
  }

  // The way down becomes a field holding `text`, with the keyboard: the whole path of the
  // folder on show, all of it picked so that what is typed replaces it, or the character
  // typed to start a path, the caret after it.
  edit(text, cx, all = false) {
    if (!this.top) return;
    this.tries += 1;
    this.editing = true;
    this.bad = false;
    this.address.set_value(text);
    if (all) this.address.set_selected_range({ start: 0, end: text.length });
    this.address.focus();
    cx.notify();
  }

  // The path field closes, and what was typed goes nowhere, a path being read included. The
  // panel takes the keyboard back if the field had it.
  shut(cx) {
    this.tries += 1;
    if (!this.editing) return;
    this.editing = false;
    this.bad = false;
    if (this.keyboard === "path") this.handle.focus();
    cx?.notify();
  }

  // Enter in the path field. The path is read on the machine on show first, and the panel
  // stays as it is meanwhile. A folder becomes the folder on show, and a file's path shows its
  // folder and that file. A path that can't be read leaves the field open in peach, and a
  // notice says why. Only the last path tried counts.
  reach(cx) {
    const top = this.top;
    if (!top) return;
    const path = typedPath(this.address.value(), top.path || top.home);
    if (path === null) return;
    const seq = (this.tries += 1), on = top.on;
    cx.spawn(async (cx) => {
      let got = null, said = "";
      try {
        got = await this.read(on, path);
      } catch (e) {
        said = why(e);
      }
      if (seq !== this.tries || this.top?.on !== on) return;
      if (!got) {
        this.bad = true;
        notify({ title: `${base(path) || path} can't be read`, body: `${said || "It is not there"}.`, level: "warning" });
        cx.notify();
        return;
      }
      this.shut(cx);
      const file = got.file ? join(got.path, got.file) : null;
      if (got.path === this.top.path) {
        if (file) this.show(file, cx);
        this.refresh(cx, true);
      } else this.goTo(on, got.path, true, cx, file, got);
      // The file is picked alone, as a click on its row would pick it.
      if (file) {
        this.cursor = file;
        this.alone(file);
      }
      cx.notify();
    });
  }

  // The find box opens, with the keyboard, and the names it goes through are read.
  look(cx) {
    if (!this.top) return;
    this.finding = true;
    this.finder.focus();
    this.names(cx);
    cx.notify();
  }

  // What is found, set from the panel (`own`) or typed in the field. The names are ranked
  // here, where the words change, and never while the panel is drawn.
  seek(text, cx, own = true) {
    this.find = text;
    if (own && this.finder.value() !== text) this.finder.set_value(text);
    this.rank();
    this.scrollFound.scroll_to_item(0);
    if (words(text).length) this.names(cx);
    cx?.notify();
  }

  // The names that have the words typed, best first: the first FOUND, each in runs of the
  // letters found and the others. A deleted file is not found. A file picked among those
  // found stays picked while it is found, or while its row is in the tree.
  rank() {
    const items = this.list?.items;
    if (!words(this.find).length || !items) {
      this.found = null;
      this.prune();
      return;
    }
    const all = rank(items, this.find, (x) => x.name).filter((r) => this.git.marks.get(r.item.rel) !== "deleted");
    this.found = { total: all.length, rows: all.slice(0, FOUND).map((r) => ({ ...r.item, runs: runs(r.item.name, r.hits) })) };
    this.prune();
  }

  // The files a find goes through, read once for the folder on show, and again after it is
  // read again: in a git repo the files git knows or would add (it runs no sh), elsewhere a
  // walk of the folder, and where neither can be had, the files of the open folders. At most
  // NAMES, the nearest the top first.
  names(cx) {
    const top = this.top;
    if (!top?.path || checking() || (this.list && !this.list.stale) || this.list?.asking) return;
    // Read again, what was found so far stays until the new names are in.
    const list = this.list ?? (this.list = { items: null, how: null, cut: false, why: "" });
    list.asking = true;
    const seq = this.seq;
    cx.spawn(async (cx) => {
      let paths = null, how = "git", said = "";
      try {
        const r = await exec("git", [...GIT, "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: top.path, on: top.on, timeout: 20000 });
        if (r.code === 0) paths = r.stdout.split("\0").filter(Boolean);
      } catch {}
      if (!paths) {
        how = "walk";
        try {
          const r = await exec("sh", ["-c", `set -- ${quote(top.path)}\n${WALK}`, "glyph"], { on: top.on, timeout: 20000 });
          if (r.code === 0) paths = r.stdout.split("\n").filter(Boolean).map((p) => p.replace(/^\.\//, ""));
          else said = why(r.stderr);
        } catch {
          said = top.on === null ? "this computer has no sh" : `${top.on} has no sh`;
        }
      }
      if (list !== this.list || seq !== this.seq) return;
      this.listed(paths, how, said);
      cx.notify();
    });
  }

  // The names a find goes through, as they were read: paths under the folder on show, or
  // null when neither git nor a walk could list them, and the open folders' files stand in.
  listed(paths, how, said = "") {
    const top = this.top;
    if (!paths) {
      how = "open";
      paths = [];
      for (const r of this.rows()) if (r.kind === "row" && !r.dir && !r.ghost) paths.push(r.rel);
    }
    const cut = paths.length > NAMES;
    // The nearest the folder on show first: of two names found as well, the one higher up wins.
    const byDepth = [];
    for (const p of paths.slice(0, NAMES)) {
      const at = p.lastIndexOf("/"), depth = p.split("/").length - 1;
      (byDepth[depth] ??= []).push({ rel: p, name: p.slice(at + 1), dir: at < 0 ? "" : p.slice(0, at), path: join(top.path, p) });
    }
    this.list = Object.assign(this.list ?? {}, { items: byDepth.flat(), how, cut, why: said, stale: false, asking: false });
    this.rank();
  }

  // Enter in the find: the first file found, as a click on it.
  take(cx) {
    const first = this.found?.rows[0];
    if (!first) return;
    this.alone(first.path);
    this.showFound(first, cx);
  }

  // A file found, clicked: it shows, and the way down to it opens in the tree.
  showFound(item, cx) {
    this.show(item.path, cx);
    this.reveal(item.path, cx);
    cx.notify();
  }

  // The find empties. Its field goes back to the button, unless it keeps the keyboard;
  // `release`: the panel takes the keyboard back from it.
  clear(cx, release = false) {
    if (this.find) this.seek("", cx, true);
    const had = this.keyboard === "find";
    if (!had || release) this.finding = false;
    if (had && release) this.handle.focus();
    cx?.notify();
  }

  // Esc with the panel's own keyboard: one thing undone. The path field, then the find, then
  // the file on show, then what is picked: the preview goes first, as a file manager's does.
  // False when nothing was left to undo.
  undo(cx) {
    if (this.editing) this.shut(cx);
    else if (this.find || this.finding) this.clear(cx, true);
    else if (this.file) {
      this.show(null, cx);
      this.wide = false;
      cx.notify();
    } else if (this.picked.size) {
      this.letGo();
      cx.notify();
    } else return false;
    return true;
  }

  // The rows the arrows walk: the files found while there are, else the tree's.
  walkable() {
    if (words(this.find).length) return this.found?.rows ?? [];
    return this.rows().slice(0, ROWS).filter((r) => r.kind === "row" && !r.ghost);
  }

  // The arrows: up and down move along the rows, right opens a folder or goes into it, left
  // closes it or goes to the folder it is in. Enter takes the row the arrows are on. The
  // arrows move the outline (which a press, or a sweep, leaves on its last row), not what is
  // picked: with Shift, up and down also pick every row from the last one clicked (else from
  // the outline's row) to the one they reach.
  arrow(key, cx, shift = false) {
    const list = this.walkable();
    if (!list.length) return;
    let k = list.findIndex((r) => r.path === this.cursor);
    const r = list[k];
    if (key === "down" || key === "up") k = k < 0 ? 0 : Math.max(0, Math.min(list.length - 1, k + (key === "down" ? 1 : -1)));
    else if (!r?.kind) return;
    else if (key === "right" && r.dir && !r.open) return this.toggle(r, cx);
    else if (key === "right" && r.dir) k += 1;
    else if (key === "left" && r.dir && r.open) return this.toggle(r, cx);
    else if (key === "left") {
      const up = list.findIndex((x) => x.dir && x.path === r.up);
      if (up < 0) return;
      k = up;
    } else return;
    const next = list[Math.min(k, list.length - 1)];
    if (shift && (key === "down" || key === "up")) {
      const from = this.anchor !== null && list.some((x) => x.path === this.anchor) ? this.anchor : r?.path ?? next.path;
      this.picked = new Set(this.span(from, next.path));
      this.anchor = from;
    }
    this.cursor = next.path;
    const all = this.found && words(this.find).length ? null : this.rows();
    (all ? this.scroll : this.scrollFound).scroll_to_item(all ? all.indexOf(next) : k);
    cx.notify();
  }

  // A key, while the panel or one of its fields has the keyboard. In a field every key is the
  // field's, except Esc, which a field lets through once it has nothing of its own to dismiss:
  // it then ends what that field is doing. Keys with Cmd, Ctrl or Alt are Herdr's.
  key(e, cx) {
    const k = e?.modifiers ?? {}, f = this.keyboard;
    if (e?.key === "escape") {
      if (f === "path") this.shut(cx);
      else if (f === "find") this.clear(cx, true);
      else if (f === "name") this.unname(cx);
      else if (!this.undo(cx)) return;
      cx.stop_propagation();
      return;
    }
    if (k.platform || k.control) return;
    // F5 reads everything again, from a field too: none of them takes it. It is the one key
    // taken with Alt: sent to Herdr on Linux (xdotool, under Xvfb) it came with it.
    if (e?.key === "f5") {
      this.refresh(cx, true);
      cx.stop_propagation();
      return;
    }
    if (f || !this.handle.is_focused() || k.alt) return;
    const ch = e?.key_char ?? "";
    const typed = ch && !/[\u0000-\u001f\u007f]/.test(ch) && (this.find || ch.trim());
    if (e?.key === "backspace") {
      if (this.find) this.seek(chars(this.find).slice(0, -1).join(""), cx);
      else if (this.top && above(this.top.path)) this.goTo(this.top.on, above(this.top.path), true, cx);
    } else if (e?.key === "enter") {
      // The row the arrows are on, as a click on it: picked alone, and taken.
      const list = this.walkable(), r = list.find((x) => x.path === this.cursor);
      if (r) {
        this.alone(r.path);
        if (r.kind === "row") this.hit(r, 1, cx);
        else this.showFound(r, cx);
      } else this.take(cx);
    } else if (["up", "down", "left", "right"].includes(e?.key)) this.arrow(e.key, cx, Boolean(k.shift));
    else if (typed) {
      if (ch === "/" || ch === "~") this.edit(ch, cx);
      else {
        this.seek(this.find + ch, cx);
        this.look(cx);
      }
    } else return;
    cx.stop_propagation();
  }

  // The pointer moved: over a row (`row`, its path, when it can be picked) or the tree (`at`,
  // the folder a drop there goes into), or anywhere in Herdr's window (null: the window-wide
  // event, whose `local_position` is against the panel's box). A held row is followed while
  // the left button is (track()), and a move without it ends a hold whose release was not
  // heard. A move with the left button held that no press in Herdr's window began is files
  // dragged in from outside the app.
  move(at, ev, cx, row = null) {
    const p = ev?.position ?? { x: NaN, y: NaN };
    const left = ev?.pressed_button === "left";
    const before = this.aim();
    const here = this.under.x === p.x && this.under.y === p.y;
    if (at !== null) this.under = { at: here && this.under.at !== null && at === this.top?.path ? this.under.at : at, x: p.x, y: p.y };
    else if (!here) this.under = { at: null, x: p.x, y: p.y };
    const h = this.hold;
    let changed = false;
    if (h && !left) {
      this.hold = null;
      changed = Boolean(h.kind);
    } else if (h) {
      const l = ev?.local_position, b = ev?.bounds;
      const away = at === null && Boolean(l && b) && (l.x < 0 || l.y < 0 || l.x > b.width || l.y > b.height);
      changed = this.track(h, row, ev, away);
    }
    if (left && !this.down) {
      const fresh = !this.outside;
      this.outside = Date.now();
      if (fresh) this.quiet(cx);
    }
    if (!left) {
      this.down = false;
      this.outside = 0;
    }
    if (changed || this.aim() !== before) cx.notify();
  }

  // Where files dragged in would land if let go now: a folder's path, or null.
  aim() {
    return this.outside && this.top ? this.under.at : null;
  }

  // Herdr says nothing when a drag from outside leaves the window: it is over once nothing
  // was heard of it for a while (quietFor in copy.js).
  quiet(cx) {
    if (this.quieting) return;
    this.quieting = true;
    const wait = quietFor();
    const look = (cx) => {
      const left = wait - (Date.now() - this.outside);
      if (this.outside && left > 0) return cx.timer.after(left, look);
      this.quieting = false;
      if (!this.outside) return;
      this.outside = 0;
      cx.notify();
    };
    cx.timer.after(wait, look);
  }

  // The left button came up anywhere in Herdr's window: a hold is over. What was carried was
  // let go on a terminal, or elsewhere, which Herdr deals with: nothing lands in the panel. A
  // row's click, which comes after this, asks the press itself whether it acts (tap()).
  loose(cx) {
    this.down = false;
    const h = this.hold;
    this.hold = null;
    // Carried rows of another machine let go on the head are downloaded.
    if (h?.kind === "carry" && this.over && this.far()) this.bring(this.things(this.pickedPaths()), cx, true);
    if (!this.outside && !h?.kind) return;
    this.outside = 0;
    cx.notify();
  }

  // Whether the folder on show is on another machine: what is in it can be downloaded.
  far() {
    return Boolean(this.top) && this.top.on !== null;
  }

  // Paths as a download takes them, each with whether it is a folder: one is by its row in
  // the tree, and a file found is a file.
  things(paths) {
    const dirs = new Set();
    for (const r of this.rows()) if (r.kind === "row" && r.dir) dirs.add(r.path);
    return paths.map((path) => ({ path, dir: dirs.has(path) }));
  }

  // Downloads things of the machine on show ({ path, dir }) into this computer's Downloads
  // folder (download.js), which tells of one that did not start. `picks`: they are what is
  // picked, which is let go once their copies have started, as the transfer window lets go of
  // what its arrow sent, unless something else is picked by then.
  bring(things, cx, picks = false) {
    const top = this.top;
    if (!this.far() || !things.length || checking()) return;
    this.getting += 1;
    cx.notify();
    cx.spawn(async (cx) => {
      const went = await download(top.on, things);
      this.getting -= 1;
      if (went && picks && this.top === top && this.picked.size === things.length && things.every((x) => this.picked.has(x.path))) this.letGo();
      cx.notify();
    });
  }

  // The pointer moved, anywhere in Herdr's window, as the panel's head hears it (its
  // `local_position` is against the head's box): whether it is over the head, where held
  // rows of another machine are let go to be downloaded. A sweep that began on a row and
  // reaches the head becomes a carry of that row alone, as one that leaves the panel does
  // (track()): the rows swept on the way are let go.
  reached(ev, cx) {
    const l = ev?.local_position, b = ev?.bounds;
    const over = Boolean(l && b) && l.x >= 0 && l.y >= 0 && l.x <= b.width && l.y <= b.height;
    const h = this.hold;
    let changed = Boolean(h) && over !== this.over;
    this.over = over;
    if (over && h?.kind === "sweep" && h.path !== null && ev?.pressed_button === "left" && this.far()) {
      this.alone(h.path);
      h.kind = "carry";
      changed = true;
    }
    if (changed) cx.notify();
  }

  // Files dropped from outside the app (this computer's) go into folder `dir` of the machine
  // on show. A drop is one gesture, with no second press to ask for, so it replaces nothing:
  // that folder is read first, and when a name is already in it nothing is copied. A folder of
  // this computer never goes into itself, nor into a folder inside it.
  drop(dir, dropped, cx) {
    this.outside = 0;
    cx.notify();
    const top = this.top;
    // Windows names dropped files with "\", which the panel writes as "/" (plain()).
    const paths = (dropped ?? []).map(plain);
    if (!top || !dir || !paths.length) return;
    const on = top.on;
    const self = on === null ? paths.find((p) => within(dir, p.replace(/\/+$/, ""))) : null;
    if (self) {
      notify({ title: `${base(self)} can't be copied into itself`, body: "Nothing was copied.", level: "warning" });
      return;
    }
    const name = base(dir) || dir;
    cx.spawn(async (cx) => {
      let got;
      try {
        got = await this.read(on, dir);
      } catch (e) {
        notify({ title: `${name} can't be read`, body: `${why(e)}. Nothing was copied.`, level: "warning" });
        return;
      }
      const there = new Set(got.entries.map((e) => e.name));
      const clash = paths.map(base).filter((n) => there.has(n));
      if (clash.length) {
        notify({ title: `${clash[0]} is already in ${name}`, body: "Nothing was copied. Use the transfer window to replace it.", level: "warning" });
        return;
      }
      try {
        await startCopy({ from: null, paths, to: on, dir }, on === null ? [] : await fleet() ?? [], false);
      } catch (e) {
        notify({ title: "The copy did not start", body: why(e), level: "error" });
      }
      cx.notify();
    });
  }

  // A right-click on a row, on the tree's empty part or on the way down: its menu opens at
  // the pointer (filemenu.js). `s` is what it is about: { kind: "file" | "dir" | "top", path,
  // name, from: "tree" | "found" | "blank" | "way" }. The menu is another copy of the mod,
  // which acts only through this panel's record of it, by its number. Its choice is kept on
  // that record until its popup has gone (menuGone()), which is when Herdr gives the keyboard
  // back to the pane: a name field that takes it before then would lose it. A promise that a
  // task of this panel awaits then hands the choice over. That task wakes inside the menu's
  // own call, where whatever it started would be the menu's and end with it: so it only notes
  // the choice and has the panel drawn, and the draw starts the work in a task of the panel's
  // own (act()). What a menu is about is kept by its path, never by its place in a list.
  // A row that is one of several picked (a right press keeps them, see menuOn in render()):
  // the menu is about every row picked, in the order on show, those out of sight too (hidden
  // by the find, or past the rows drawn), as the count in the head says. Its New file and New
  // folder are made where they would be for the row pressed alone.
  menuAt(s, cx) {
    const top = this.top;
    if (!top?.path || checking() || !this.alive) return;
    const paths = s.kind === "top" ? [] : this.picked.size > 1 && this.picked.has(s.path) ? this.pickedPaths() : [s.path];
    if (paths.some((p) => this.busyNear(p))) return;
    lookAround();
    this.dismiss();
    if (this.naming && !this.naming.busy) this.unname(null);
    const n = (this.menus += 1);
    const rel = s.kind === "top" ? "" : relOf(s.path, top.path);
    if (rel === null) return;
    // Each thing by its way down; a folder by its row in the tree (a file found is a file).
    const dirs = new Map();
    for (const r of this.rows()) if (r.kind === "row") dirs.set(r.path, r.dir);
    const items = paths.map((p) => ({ name: base(p), rel: relOf(p, top.path), path: p, dir: Boolean(dirs.get(p)), what: null })).filter((x) => inside(x.rel));
    const many = items.length > 1;
    const rec = many
      ? { n, on: top.on, top: top.path, home: top.home, kind: "many", items, at: { kind: s.kind, path: s.path }, from: s.from, path: s.path, name: s.name, rel, what: null }
      : { n, on: top.on, top: top.path, home: top.home, ...s, rel, items, what: s.kind === "top" ? "d" : null };
    rec.rows = rowsFor(rec);
    rec.copy = many ? items.map((x) => native(x.path)).join("\n") : native(s.path);
    rec.relative = drive(top.path) ? rel.replace(/\//g, "\\") : rel;
    rec.wait = new Promise((r) => { rec.answer = r; });
    let knew;
    rec.known = new Promise((r) => { knew = r; });
    // Where the keyboard was as the menu opened: the panel's, its find field's, or neither.
    // Herdr gives it to the pane as the popup goes; it comes back here then (perform()),
    // unless a press elsewhere closed the menu (`pressed`) and so said where it goes.
    rec.keys = this.keyboard === "find" ? "find" : this.handle.is_focused() ? "panel" : null;
    rec.pressed = false;
    this.menu = rec;
    rec.overlay = openOverlay({ mod: "glyph", kind: "popup", width: MENU_W, props: { role: "filemenu", panel: this.token, menu: n } });
    cx.spawn(async (cx) => {
      const choice = await rec.wait;
      if (this.menu === rec) this.menu = null;
      if (this.alive) this.asked = { rec, choice };
      cx.notify();
    });
    // What each thing is now, for the words of Delete, whether a copy under way uses it, and
    // whether this computer has a trash. One thing is looked at by its own script, several by
    // one script for all.
    cx.spawn(async (cx) => {
      if (items.length) {
        const [kinds, used] = await Promise.all([many ? lookMany(rec.on, rec.top, items.map((x) => x.rel)) : this.whatIs(rec).then((w) => [w]), using(rec.on, items.map((x) => x.path))]);
        items.forEach((x, k) => { x.what = used[k] ? inUse(used[k]) : kinds[k]; });
        if (!many) rec.what = items[0].what;
      }
      if (rec.on === null) await LOCAL.known;
      knew();
      cx.notify();
    });
    cx.notify();
  }

  // A menu's choice, noted by the task that waited for it, is done from this panel's draw,
  // on a timer the draw starts. A timer is this panel's, and runs as this panel's own call,
  // with its window and its keyboard to give: what it starts (a program, a task, a timer) is
  // this panel's too. A task's step left waiting after a draw could be run by whichever copy
  // of the mod runs next, and what it started then would be that copy's: a program started
  // that way for the menu's popup was dropped with it, and never said it had ended.
  act(cx) {
    const a = this.asked;
    if (!a) return;
    this.asked = null;
    cx.timer.after(0, (cx) => cx.spawn(async (cx) => {
      await this.perform(a.rec, a.choice, cx);
      cx.notify();
    }));
  }

  // The menu `n`, while it is about the folder on show; else null, and the menu closes itself.
  menuOf(n) {
    const m = this.menu, top = this.top;
    return m && m.n === n && top?.path === m.top && top?.on === m.on ? m : null;
  }

  // The menu `n` chose a row: { verb, how, what }, done once its popup has gone. False when
  // the menu is no longer this panel's.
  chose(n, choice) {
    const m = this.menuOf(n);
    if (!m) return false;
    m.choice = choice;
    m.chosenAt = Date.now();
    return true;
  }

  // The menu's popup went, however it was closed: what it chose, if anything, is done now.
  menuGone(n) {
    const m = this.menu;
    if (m?.n !== n) return;
    this.menu = null;
    m.answer(m.choice ?? null);
  }

  // The open menu closes: the folder it was about is no longer on show, or the panel goes.
  dismiss() {
    const m = this.menu;
    if (!m) return;
    this.menu = null;
    m.answer(null);
    closeOverlay(m.overlay);
  }

  // Whether a script is at work on `path`, on a folder it is in, or on something inside it.
  busyNear(path) {
    for (const b of this.busy.keys()) if (within(path, b) || within(b, path)) return true;
    return false;
  }

  // What a menu chose, done here, if the folder on show is still the menu's. A menu that went
  // without a choice comes here too, for the keyboard.
  async perform(rec, choice, cx) {
    const v = choice?.verb, there = this.top?.path === rec.top && this.top?.on === rec.on;
    const field = there && (v === "file" || v === "folder" || v === "rename");
    // The keyboard back where it was as the menu opened, as the transfer window takes it back,
    // unless a name field is to take it, another menu is open by now, or the panel is out of
    // sight, where an element given the keyboard would leave nothing holding it.
    if (!field && rec.keys && !rec.pressed && !this.menu && this.alive && this.shown()) (rec.keys === "find" && (this.find || this.finding) ? this.finder : this.handle).focus();
    if (!choice || !there) return;
    if (field) this.name(rec, v, cx);
    else if (v === "into") this.goTo(rec.on, rec.path, true, cx);
    else if (v === "show") await this.showIn(rec);
    else if (v === "download") this.bring(rec.items.map((x) => ({ path: x.path, dir: x.dir })), cx, true);
    else if (v === "delete") await this.remove(rec, choice, cx);
  }

  // What a menu's row is now: "l" a link, "d" a folder, "f" a file, "gone", or { why } it
  // can't be changed from here.
  async whatIs(rec) {
    const r = await runChange(rec.on, rec.top, shWhat(rec.top, rec.rel), psWhat(rec.top, rec.rel), 15000);
    const w = r.out.trim();
    if (r.code === 0 && ["l", "d", "f", "gone"].includes(w)) return w;
    return { why: r.said || "It can't be looked at" };
  }

  // Shows the menu's thing in the system's file manager, picked in its folder, or the folder
  // on show opened. This computer's only.
  async showIn(rec) {
    if (rec.on !== null || !LOCAL.show) return;
    const one = rec.kind !== "top";
    let r;
    try {
      r = LOCAL.show === "open" ? await exec("open", one ? ["-R", rec.path] : [rec.path])
        : LOCAL.show === "explorer" ? await exec("powershell", ["-NoProfile", "-NonInteractive", "-Command", psShow(rec.path, one)])
        : await exec("sh", ["-c", shShow(fileUri(rec.path), one ? folderOf(rec.path) : rec.path, one), "glyph"]);
    } catch (e) {
      r = { code: -1, stderr: why(e) };
    }
    if (r.code !== 0) notify({ title: `${rec.name} can't be shown`, body: reason(r.stderr) || "The file manager did not take it.", level: "warning" });
  }

  // A name field opens, with the keyboard: in place of the row's name for a rename, the part
  // before the last dot picked, or as a row of its own, first in the folder a new file or
  // folder will be made in, which opens (with those above it) if it was closed.
  name(rec, verb, cx) {
    const top = this.top;
    if (verb === "rename") {
      if (!inside(rec.rel) || rec.kind === "many") return;
      this.naming = { verb, path: rec.path, dir: folderOf(rec.path), name: rec.name, kind: rec.kind, since: Date.now(), bad: false, busy: false };
      this.namer.set_value(rec.name);
      this.namer.set_selected_range({ start: 0, end: stem(rec.name, rec.kind === "dir") });
    } else {
      // About several: where it would be made for the row pressed alone.
      const at = rec.kind === "many" ? rec.at : rec;
      const dir = at.kind === "dir" ? at.path : at.kind === "top" ? top.path : folderOf(at.path);
      const rel = relOf(dir, top.path);
      if (rel === null) return;
      // Out of the find, back to the tree, where the new row stands.
      if (this.find || this.finding) {
        this.seek("", cx, true);
        this.finding = false;
      }
      const opened = [];
      if (rel) {
        const parts = rel.split("/");
        for (let k = 1; k <= parts.length; k++) {
          const r = parts.slice(0, k).join("/");
          if (!this.open.has(r)) {
            this.open.add(r);
            opened.push(r);
          }
        }
      }
      this.naming = { verb, dir, kind: verb === "folder" ? "d" : "f", since: Date.now(), bad: false, busy: false };
      this.namer.set_value("");
      if (opened.length) this.fetch(opened.filter((r) => !this.dirs.get(this.spot(top.on, join(top.path, r)))?.entries.length), cx);
      this.sift();
      const k = this.rows().findIndex((r) => r.kind === "name");
      if (k >= 0) this.scroll.scroll_to_item(k);
    }
    this.sift();
    this.grab(cx);
    cx.notify();
  }

  // The name field takes the keyboard, and again a moment later if the popup that went gave
  // it back to the pane after that.
  grab(cx) {
    const n = this.naming;
    this.namer.focus();
    for (const ms of [120, 400]) {
      cx.timer.after(ms, () => {
        if (this.naming === n && n && !n.busy && this.keyboard !== "name") this.namer.focus();
      });
    }
  }

  // The name field goes, and what was typed with it: Esc, an empty or unchanged name, or a
  // click elsewhere. Not while what was typed is being made.
  unname(cx) {
    if (!this.naming || this.naming.busy) return;
    this.naming = null;
    if (this.keyboard === "name") this.handle.focus();
    this.sift();
    cx?.notify();
  }

  // The names a folder of the machine on show had when it was last read, or null.
  listedIn(dir) {
    const d = this.dirs.get(this.spot(this.top?.on ?? null, dir));
    return d && !d.error && (!d.loading || d.entries.length) ? d.entries : null;
  }

  // Enter in the name field. A name that can't be one, or that the folder already has as it
  // was last read, leaves the field open in peach with a notice, and nothing is run. Else the
  // script makes or renames, and it alone decides: it refuses a name that is there by then.
  named(cx) {
    const n = this.naming, top = this.top;
    if (!n || n.busy || !top?.path) return;
    const windows = Boolean(drive(top.path));
    const said = nameProblem(this.namer.value(), { windows, nested: n.verb !== "rename" });
    if (said.empty || (n.verb === "rename" && said.name === n.name)) return this.unname(cx);
    const refuse = (title) => {
      n.bad = true;
      notify({ title, level: "warning" });
      this.namer.focus();
      cx.notify();
    };
    if (said.why) return refuse(said.why);
    // A Mac's disk and Windows' take two names that differ only in case for one.
    const fold = windows || (top.on === null && win()?.platform === "macos");
    const same = (a, b) => (fold ? a.toLowerCase() === b.toLowerCase() : a === b);
    if (n.verb === "rename") {
      if (this.listedIn(n.dir)?.some((e) => same(e.name, said.name) && e.name !== n.name)) return refuse(`${said.name} is already there`);
      return this.renameTo(n, said.name, cx);
    }
    let dir = n.dir;
    for (const [k, part] of said.parts.entries()) {
      const e = this.listedIn(dir)?.find((x) => same(x.name, part));
      if (!e) break;
      if (k === said.parts.length - 1) return refuse(`${part} is already there`);
      if (!e.dir) return refuse(`${part} is a file, so nothing can be made in it`);
      dir = join(dir, e.name);
    }
    this.make(n, said.parts, cx);
  }

  // Makes what the name field holds. A new file is then the row the arrows are on, in sight,
  // with the folders down to it open.
  make(n, parts, cx) {
    const top = this.top, seq = this.seq;
    const rel = [relOf(n.dir, top.path), ...parts].filter(Boolean).join("/");
    if (!inside(rel)) return;
    const path = join(top.path, rel);
    n.busy = true;
    this.sift();
    cx.notify();
    cx.spawn(async (cx) => {
      const r = await runChange(top.on, top.path, shMake(top.path, rel, n.kind), psMake(top.path, rel, n.kind));
      n.busy = false;
      if (seq !== this.seq || this.naming !== n) return;
      if (r.code === 0) {
        this.naming = null;
        const way = rel.split("/");
        for (let k = 1; k < way.length; k++) this.open.add(way.slice(0, k).join("/"));
        this.cursor = this.landing = path;
        if (this.keyboard === "name") this.handle.focus();
      } else if (r.code === 5) {
        n.bad = true;
        notify({ title: r.said || `${base(path)} is already there`, level: "warning" });
        this.namer.focus();
      } else {
        this.naming = null;
        if (this.keyboard === "name") this.handle.focus();
        notify({ title: `${base(path)} could not be made`, body: r.said, level: "warning" });
      }
      this.sift();
      this.refresh(cx, true);
      cx.notify();
    });
  }

  // Renames the row the name field is on, unless a copy under way uses it, as the transfer
  // window refuses it. Afterwards the tree is as it was but for the name: what was open in a
  // folder stays open, and a file on show stays on show.
  renameTo(n, name, cx) {
    const top = this.top, seq = this.seq;
    const rel = relOf(n.path, top.path);
    if (!inside(rel) || this.busyNear(n.path)) return;
    const now = join(n.dir, name);
    n.busy = true;
    this.busy.set(n.path, "rename");
    cx.notify();
    cx.spawn(async (cx) => {
      const [used] = await using(top.on, [n.path]);
      // The same thing under another case of its name is no other thing to the script.
      const r = used ? null : await runChange(top.on, top.path, shRename(top.path, rel, name, name.toLowerCase() === n.name.toLowerCase()), psRename(top.path, rel, name, name.toLowerCase() === n.name.toLowerCase()));
      n.busy = false;
      this.busy.delete(n.path);
      if (seq !== this.seq) return;
      if (used) {
        if (this.naming === n) this.naming = null;
        if (this.keyboard === "name") this.handle.focus();
        notify({ title: `${n.name} is not renamed`, body: `${inUse(used).label}.`, level: "warning" });
      } else if (r.code === 0) {
        if (this.naming === n) this.naming = null;
        this.moved(n.path, now, cx);
        this.cursor = now;
        if (this.keyboard === "name") this.handle.focus();
      } else if (r.code === 5 && this.naming === n) {
        n.bad = true;
        notify({ title: r.said || `${name} is already there`, level: "warning" });
        this.namer.focus();
      } else {
        if (this.naming === n) this.naming = null;
        if (this.keyboard === "name") this.handle.focus();
        notify({ title: r.code === 4 ? `${n.name} is not there any more` : `${n.name} could not be renamed`, body: r.code === 4 ? "Nothing was renamed." : r.said, level: "warning" });
      }
      this.sift();
      this.refresh(cx, true);
      cx.notify();
    });
  }

  // Something at `old` is now at `now`: what was open under it, what was read there, the
  // file on show and the row the arrows are on go with it.
  moved(old, now, cx) {
    const top = this.top, ro = relOf(old, top.path), rn = relOf(now, top.path);
    const swap = (p) => (p === old ? now : p.startsWith(`${old}/`) ? now + p.slice(old.length) : p);
    const swapRel = (r) => (r === ro ? rn : r.startsWith(`${ro}/`) ? rn + r.slice(ro.length) : r);
    this.open = new Set([...this.open].map(swapRel));
    for (const [k, d] of [...this.dirs]) {
      const [on, p] = [k.slice(0, k.indexOf("\n")) || null, k.slice(k.indexOf("\n") + 1)];
      if (on !== top.on || !within(p, old)) continue;
      this.dirs.delete(k);
      this.dirs.set(this.spot(on, swap(p)), d);
    }
    for (const [k, v] of [...this.places]) {
      const [on, p] = [k.slice(0, k.indexOf("\n")) || null, k.slice(k.indexOf("\n") + 1)];
      if (on !== top.on || !within(p, old)) continue;
      this.places.delete(k);
      this.places.set(this.spot(on, swap(p)), v);
    }
    if (this.file && within(this.file, old)) {
      const f = swap(this.file);
      // Another kind of file shows in other colors: read it again under its new name.
      if (languageOf(base(f)) !== languageOf(base(this.file))) this.show(f, cx);
      else this.file = f;
    }
    if (this.cursor && within(this.cursor, old)) this.cursor = swap(this.cursor);
    this.picked = new Set([...this.picked].map(swap));
    if (this.anchor) this.anchor = swap(this.anchor);
    if (this.list) this.list.stale = true;
  }

  // Delete, chosen twice: what the red row said (`how`), on what the menu found each thing to
  // be (`what`: one kind, or one for each of several), as the transfer window does it. Never
  // the folder on show, a home, a drive's top or "/", and nothing a copy under way uses: each
  // of those stays as it is, and the notice says so. The rows are busy meanwhile. What went is
  // forgotten, and picked no more. One notice says what did not go (removedNotice()). One
  // thing goes by its own script, several by one script for all (removeMany()), in which a
  // thing inside a folder that goes too gets that folder's answer.
  async remove(rec, choice, cx) {
    const top = this.top;
    const kinds = Array.isArray(choice.what) ? choice.what : [choice.what];
    const items = (rec.items ?? [{ name: rec.name, rel: rec.rel, path: rec.path }]).map((x, k) => ({ ...x, what: kinds[k] ?? null }));
    const can = (x) => ["l", "d", "f"].includes(x.what);
    if (choice.how === "none" || !items.some(can)) {
      this.refresh(cx, true);
      return;
    }
    if (items.some((x) => this.busyNear(x.path))) return;
    for (const x of items) {
      if (can(x) && (!inside(x.rel) || x.path === top.path || isHome(x.path, top.home) || drive(x.path) === x.path || x.path === "/")) x.what = { why: "it is the folder on show, a home or the top of a disk" };
    }
    const seq = this.seq, on = top.on, at = top.path;
    const going = items.filter(can).map((x) => x.path);
    for (const p of going) this.busy.set(p, "delete");
    cx.notify();
    const used = await using(on, items.map((x) => x.path));
    items.forEach((x, k) => { if (used[k] && can(x)) x.what = inUse(used[k]); });
    // A big folder takes a while to remove: as long as Herdr lets a program run.
    const one = items.length === 1 && can(items[0]) ? items[0] : null;
    const results = one
      ? [await runChange(on, at, shRemove(at, one.rel, one.what, choice.how), psRemove(at, one.rel, one.what, choice.how), 600000).then((r) => ({ code: r.code, said: r.said }))]
      : await removeMany(on, at, choice.how, items.map((x) => ({ rel: x.rel, what: x.what })));
    for (const p of going) this.busy.delete(p);
    const said = removedNotice(items, results);
    if (said) notify(said);
    if (seq !== this.seq) return;
    // 9: gone, but not into the Recycle Bin as the red row said (Windows): the notice says so.
    items.forEach((x, k) => { if (results[k]?.code === 0 || results[k]?.code === 9) this.forget(x.path, cx); });
    this.refresh(cx, true);
  }

  // Something at `path` is gone: the preview closes if it showed it or something in it, and
  // what was open or read under it is forgotten.
  forget(path, cx) {
    const top = this.top, rel = relOf(path, top.path);
    for (const r of [...this.open]) if (r === rel || r.startsWith(`${rel}/`)) this.open.delete(r);
    for (const k of [...this.dirs.keys()]) {
      const on = k.slice(0, k.indexOf("\n")) || null, p = k.slice(k.indexOf("\n") + 1);
      if (on === top.on && within(p, path)) this.dirs.delete(k);
    }
    for (const k of [...this.places.keys()]) {
      const on = k.slice(0, k.indexOf("\n")) || null, p = k.slice(k.indexOf("\n") + 1);
      if (on === top.on && within(p, path)) this.places.delete(k);
    }
    if (this.file && within(this.file, path)) {
      this.show(null, cx);
      this.wide = false;
    }
    if (this.cursor && within(this.cursor, path)) this.cursor = null;
    for (const p of [...this.picked]) if (within(p, path)) this.picked.delete(p);
    if (this.list) this.list.stale = true;
  }

  render(cx) {
    this.noticed(cx);
    this.owe(cx);
    this.act(cx);
    const t = theme();
    const top = this.top;
    const keyed = this.handle.is_focused();
    const aim = this.aim();
    const finding = words(this.find).length > 0;
    const all = this.rows(), drawn = all.slice(0, ROWS);
    const cut = all.length > ROWS;
    // A new name's row is drawn even when it comes just past the cut.
    const shown = all[ROWS]?.kind === "name" ? all.slice(0, ROWS + 1) : drawn;
    // A folder of more entries than are read: the count has a + on it.
    const plus = this.flat?.more ? "+" : "";
    const loaded = top ? this.dirs.get(this.spot(top.on, top.path)) : null;
    // A held row: no row is lit under the pointer meanwhile. Once the hold is a carry, the held
    // row alone is a source of every picked path, for Herdr's drag, and the picked rows are
    // faint in their place. No other row is ever such a source (see track()).
    const held = Boolean(this.hold);
    const carry = this.hold?.kind === "carry" ? this.hold.path : null;
    const carried = carry ? this.pickedPaths().map(native) : null;
    const source = (el, path) => (carry !== null && path === carry && carried.length ? el.drag_paths(carried, { on: top.on }) : el);
    // A menu open about rows: each of them keeps an accent outline meanwhile.
    const about = this.menu && this.menu.kind !== "top" ? new Set((this.menu.items ?? []).map((x) => x.path)) : null;
    // Another machine's folder: what is in it can be downloaded. `wanted`: how many rows the
    // head's button would take. `getting`: downloads from that machine are starting or under
    // way. `landing`: rows are held, and the head is where they are let go to be downloaded.
    const far = this.far();
    const wanted = far ? this.picked.size : 0;
    const getting = far ? this.getting + copies().filter((c) => c.down && !c.failed && c.from === top.on).length : 0;
    const landing = far && Boolean(this.hold?.kind) && this.hold.path !== null;
    const mine = here().replace(/^T/, "t");

    // A small button of the panel's: its icon, its words on hover, lit (`on`) while what it
    // does is in force, in the accent (`hot`) while it asks to be pressed, turning (`spin`)
    // while it works.
    const tool = (id, icon, tip, press, o = {}) => div().id(id).flex_none().size(24).rounded(6).flex().items_center().justify_center()
      .text_color(o.hot ? t.accent : o.on ? t.foreground : t.dim)
      .when(Boolean(o.on), (el) => el.bg(t.selected))
      .when(!o.idle, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover).text_color(o.hot ? t.accent : t.foreground)))
      .when(Boolean(tip), (el) => el.tooltip(tip))
      .on_click((_e, cx) => press(cx))
      .child(svg(ICON(icon)).size(o.glyph ?? 14).flex_none().when(Boolean(o.spin), (el) => el.spin(900)));

    // The way down to the folder on show: from home when it is under home, else from the top,
    // "/" or the drive ("C:"). A long way shows its end, and short of room the parts before
    // the folder's own name give way first.
    const crumbs = () => {
      const home = top.home.length > 1 ? top.home.replace(/\/+$/, "") : "";
      const under = Boolean(home) && within(top.path, home);
      const disk = drive(top.path);
      const from = under ? home : disk ? disk.slice(0, 2) : "";
      const rest = top.path.slice(from.length).split("/").filter(Boolean);
      const first = under ? { home: true, label: "~", path: home } : disk ? { label: disk.slice(0, 2), path: disk } : { label: "/", path: "/" };
      const way = [first, ...rest.map((seg, k) => ({ label: seg, path: `${from}/${rest.slice(0, k + 1).join("/")}` }))];
      const shown = way.length > 4 ? [{ ...way[way.length - 4], label: "…" }, ...way.slice(-3)] : way;
      const keep = (c) => (c.home ? 20 : Math.min(Math.ceil(textWidth(c.label, 12)) + 8, 120));
      // A right-click on a part opens the box's menu: its hover words go meanwhile, as those
      // of the box beside it do (box()).
      return h_flex().flex_shrink(1).h(22).min_w(0).gap(1).items_center().overflow_x_hidden().text_size(12)
        .children(shown.flatMap((c, k) => {
          const last = k === shown.length - 1;
          const part = h_flex().id(`files-c${k}`).flex_shrink(last ? 1 : 4).min_w(last ? keep(c) : 0).h(22).px(4).items_center().rounded(5).cursor_pointer()
            .text_color(last ? t.foreground : t.muted)
            .hover((x) => x.bg(t.hover).text_color(t.foreground))
            .when(!this.menu, (el) => el.tooltip(last ? "Read this folder again" : c.home ? "Home" : tilde(c.path)))
            .on_click((_e, cx) => (last ? this.refresh(cx, true) : this.goTo(top.on, c.path, true, cx)))
            .child(c.home ? svg(ICON("home")).size(12).flex_none() : div().min_w(0).truncate().line_height("22px").child(c.label));
          return k ? [svg(ICON("chevron-right")).size(9).flex_none().text_color(t.dim), part] : [part];
        }));
    };

    // The box on top: the way down, or the path field, or the find field.
    const box = () => {
      const el = h_flex().id("files-way").flex_1().min_w(0).h(26).items_center().rounded(6).border_1();
      if (!top) return el.border_color(alpha(t.border, "00")).px(6).text_size(12).text_color(t.dim).child("No folder");
      if (this.editing) {
        return el.px(6).bg(t.background).border_color(this.bad ? t.blocked : t.accent)
          .child(Input.new(this.address).flex_1().h_full().text_size(12).text_color(t.foreground));
      }
      if (this.finding || this.find) {
        const on = this.keyboard === "find";
        return el.pl(6).pr(2).gap(5).bg(t.background).border_color(on ? t.accent : t.border)
          // A press anywhere in the box gives the field the keyboard. It stops there, or the
          // panel around it would take the keyboard as the press goes on.
          .on_mouse_down("left", (_e, cx) => {
            this.down = true;
            cx.stop_propagation();
            this.finder.focus();
          })
          .child(svg(ICON("search")).size(12).flex_none().text_color(on ? t.accent : t.dim))
          .child(Input.new(this.finder).flex_1().h_full().text_size(12).text_color(t.foreground))
          .when(Boolean(this.find), (x) => x.child(div().id("files-unfind").flex_none().size(18).rounded(4).flex().items_center().justify_center().cursor_pointer()
            .text_color(t.dim).hover((s) => s.bg(t.hover).text_color(t.foreground))
            .tooltip("Clear")
            .on_click((_e, cx) => this.clear(cx))
            .child(svg(ICON("x")).size(10))));
      }
      return el.border_color(alpha(t.border, "00")).hover((x) => x.border_color(t.border))
        // A right-click: the menu of the folder on show. What is picked stays as it is, as in
        // the transfer window; on the tree's empty part it is let go (menuOn).
        .on_mouse_down("right", (_e, cx) => {
          cx.stop_propagation();
          this.menuAt({ kind: "top", path: top.path, name: base(top.path) || top.path, from: "way" }, cx);
        })
        .child(crumbs())
        // Its hover words go while a menu is open: Herdr keeps a tooltip drawn, over the menu
        // too, until the pointer moves, unless its element is drawn without it.
        .child(div().id("files-type").flex_1().h_full().cursor_text().when(!this.menu, (el) => el.tooltip("Type a path"))
          .on_click((_e, cx) => this.edit(top.path, cx, true)));
    };

    // The download button, for another machine's folder: in the accent while rows are picked,
    // which a press downloads, with a ring turning around it while downloads from that
    // machine are starting or under way, as around the bar's transfer button.
    const down = () => div().relative().flex_none()
      .when(getting > 0, (el) => el.child(div().absolute().top(0).left(0).size(24).child(svg(ICON("ring")).size(24).text_color(t.working).spin(1300))))
      .child(tool("files-down", "download",
        [wanted ? `Download ${wanted === 1 ? base([...this.picked][0]) : `${wanted} items`} to ${mine}` : "Pick rows to download them", getting ? `${getting} under way` : ""].filter(Boolean).join(", "),
        (cx) => this.bring(this.things(this.pickedPaths()), cx, true), { hot: wanted > 0, idle: !wanted }));
    // Rows of another machine are held: the head is where they are let go to be downloaded,
    // dashed until the pointer is over it, then filled.
    const land = () => h_flex().id("files-land").flex_1().min_w(0).h(28).gap(7).items_center().justify_center().rounded(7).border_1()
      .when(!this.over, (el) => el.border_dashed().border_color(alpha(t.accent, "99")))
      .when(this.over, (el) => el.border_color(t.accent).bg(mix(t.background, t.accent, 0.15)))
      .text_size(12).text_color(t.accent)
      .child(svg(ICON("download")).size(14).flex_none())
      .child(div().min_w(0).truncate().child("Drop here to download"));

    const head = h_flex().id("files-head").flex_none().h(40).pl(7).pr(6).gap(3).items_center().border_b(1).border_color(t.border)
      // Every move in Herdr's window, for whether the pointer is over the head: see reached().
      .on_window_mouse_move((ev, cx) => this.reached(ev, cx))
      .when(landing, (el) => el.child(land()))
      .when(!landing, (el) => el
        .child(box())
        // How many rows are picked, when more than one: some may be out of sight. The badge
        // the transfer window's arrow wears for the same.
        .when(this.picked.size > 1, (el) => el.child(h_flex().id("files-picked").flex_none().h(16).min_w(16).px(4).justify_center().items_center().rounded_full()
          .bg(t.chrome).border_1().border_color(t.accent).text_color(t.accent)
          .text_size(10).font_family(DISPLAY).font_bold().child(String(this.picked.size))))
        .when(far, (el) => el.child(down()))
        // While the tree draws fewer rows than it has, how many of how many, where it is seen
        // at once: its foot says so too, out of sight until the tree is scrolled to it.
        .when(cut && !finding, (el) => el.child(div().id("files-cut").flex_none().px(2).text_size(11).text_color(t.dim)
          .tooltip("Fold folders, or find by name, for the rest").child(`${ROWS} / ${all.length}${plus}`)))
        // The find button opens the find field, which then stands in its place: the field has
        // a magnifier and a clear button of its own.
        .when(!this.finding && !this.find, (el) => el.child(tool("files-find", "search", "Find a file by name", (cx) => this.look(cx), { idle: !top })))
        .child(tool("files-refresh", "refresh", "Read again", (cx) => this.refresh(cx, true), { spin: this.reading, idle: !top }))
        .child(tool("files-fold", "fold", "Fold every folder", (cx) => this.fold(cx), { idle: !this.open.size }))
        .child(tool("files-back", "locate", this.away ? "Back to this pane's folder" : "This pane's folder", (cx) => this.back(cx), { hot: this.away, idle: !this.away })));

    // Thin lines down the tree, one for each level a row stands in, under the chevron of the
    // folder it is in.
    const guides = (depth) => Array.from({ length: depth }, (_, l) => div().absolute().top(0).bottom(0).left(8 + l * STEP + 5).w(1).bg(t.border));
    const note = (id, depth, text, ink) => div().id(id).relative().flex_none().h(22).pl(8 + depth * STEP + 17).pr(8).text_size(11.5).text_color(ink).line_height("22px").truncate()
      .children(guides(depth)).child(text);
    // Files dragged in from outside the app, over this row or this folder: where they land.
    // Over a row that can be picked (`row`), where a sweep has reached too.
    const lands = (at, row = null) => (ev, cx) => this.move(at, ev, cx, row);
    // A press in the tree gives the panel the keyboard: on a row it picks (press()), on the
    // empty part it lets go (blank()).
    const own = (_e, cx) => {
      this.down = true;
      this.handle.focus();
    };
    const pressOn = (path) => (ev, cx) => {
      own(ev, cx);
      this.press(path, ev, cx);
    };

    // A name being typed: a field in an accent border, peach after a name that can't be
    // one, with a turning mark while it is being made. A press in it is its own.
    const naming = this.naming;
    const field = (busy) => h_flex().id("files-namer").flex_1().min_w(0).h(22).px(5).items_center().rounded(5).border_1().bg(t.background)
      .border_color(naming?.bad ? t.blocked : t.accent)
      .on_mouse_down("left", (_e, cx) => {
        cx.stop_propagation();
        this.namer.focus();
      })
      .child(Input.new(this.namer).flex_1().h_full().text_size(12.5).text_color(t.foreground))
      .when(busy, (el) => el.child(svg(ICON("ring")).size(12).flex_none().text_color(t.working).spin(1300)));
    // A row a script is at work on: its icon turns, and it takes no action.
    const turning = () => svg(ICON("ring")).size(14).flex_none().text_color(t.working).spin(1300);
    // A right-click on a row: its menu, about it by its path. A row that is not picked is
    // picked alone first, and one of several picked keeps them. On the tree's empty part, the
    // folder on show's menu, and nothing is picked any more.
    const menuOn = (s) => (_e, cx) => {
      cx.stop_propagation();
      if (s.kind === "top") this.letGo();
      else if (!this.picked.has(s.path)) this.alone(s.path);
      this.menuAt(s, cx);
      cx.notify();
    };

    const row = (r) => {
      if (r.kind === "note") {
        return note(`files-n-${r.path}`, r.depth, r.text, r.bad ? t.blocked : t.dim)
          .on_mouse_move(lands(r.at)).on_drop((ev, cx) => this.drop(r.at, ev.paths, cx));
      }
      if (r.kind === "name") {
        return h_flex().id("files-name").relative().h(26).flex_none().pl(8 + r.depth * STEP).pr(6).gap(5).items_center()
          .children(guides(r.depth))
          .child(div().w(12).flex_none())
          .child(svg(ICON(r.dir ? "folder" : "file")).size(14).flex_none().text_color(t.accent))
          .child(field(r.busy));
      }
      const renaming = naming?.verb === "rename" && naming.path === r.path;
      const busy = this.busy.has(r.path), marked = Boolean(about?.has(r.path));
      // Picked: tinted, as in the transfer window. On show: its icon in the accent.
      const picked = this.picked.has(r.path);
      const on = r.path === this.file, here = keyed && r.path === this.cursor && !marked, into = aim !== null && r.dir && aim === r.path;
      const edge = here || into || marked;
      const ink = r.state ? inkOf(t, r.state) : r.name.startsWith(".") && !on && !picked ? t.dim : t.foreground;
      let el = h_flex().id(`files-${r.path}`).relative().h(26).flex_none().pl(8 + r.depth * STEP - (edge ? 1 : 0)).pr(edge ? 7 : 8).gap(5).items_center().rounded(7)
        .when(picked, (x) => x.bg(alpha(t.accent, "33")))
        .when(here && !into, (x) => x.border_1().border_color(t.input))
        .when(marked && !into, (x) => x.border_1().border_color(t.accent))
        .when(into, (x) => x.border_1().border_color(t.accent).bg(mix(t.background, t.accent, 0.15)))
        .when(!r.ghost && !busy && !renaming, (x) => x.cursor_pointer())
        .when(!r.ghost && !picked && !into && !busy && !renaming && !held, (x) => x.hover((s) => s.bg(t.hover)))
        .when(busy, (x) => x.opacity(0.6))
        // The rows being carried stay in their place, faint.
        .when(picked && carry !== null, (x) => x.opacity(0.5))
        .children(guides(r.depth))
        .child(r.dir
          ? r.loading || (r.waiting && this.reading) ? svg(ICON("ring")).size(12).flex_none().text_color(t.working).spin(1300) : svg(ICON(r.open ? "chevron-down" : "chevron-right")).size(12).flex_none().text_color(t.dim)
          : div().w(12).flex_none())
        .child(busy && !renaming ? turning() : svg(ICON(r.dir ? (r.open ? "folder-open" : "folder") : "file")).size(14).flex_none().text_color(into || on || renaming ? t.accent : r.dir ? t.muted : t.dim))
        .child(renaming ? field(naming.busy) : div().flex_1().min_w(0).truncate().text_size(12.5).text_color(ink).when(r.ghost, (x) => x.line_through()).child(r.name))
        .when(Boolean(r.dot) && !renaming, (x) => x.child(div().flex_none().size(6).mr(3).rounded_full().bg(inkOf(t, r.dot))))
        .when(Boolean(r.state) && !renaming, (x) => x.child(div().flex_none().w(10).text_size(11).text_color(inkOf(t, r.state)).child(LETTER[r.state])))
        .on_mouse_move(lands(r.at, r.ghost ? null : r.path))
        .on_drop((ev, cx) => this.drop(r.at, ev.paths, cx));
      if (!r.ghost && !busy && !renaming) {
        el = source(el, r.path)
          .on_mouse_down("left", pressOn(r.path))
          .on_mouse_down("right", menuOn({ kind: r.dir ? "dir" : "file", path: r.path, name: r.name, from: "tree" }))
          .on_click((ev, cx) => { if (this.tap(r.path)) this.hit(r, ev?.click_count ?? 1, cx); });
      }
      return el;
    };

    // A file found: its name with the letters found in the accent, then its folder, dim. The
    // first has an outline, as the one Enter takes, unless the arrows are on another.
    const aimed = keyed && Boolean(this.found?.rows.some((f) => f.path === this.cursor));
    const found = (f, k) => {
      const renaming = naming?.verb === "rename" && naming.path === f.path;
      const busy = this.busy.has(f.path), marked = Boolean(about?.has(f.path));
      const picked = this.picked.has(f.path);
      const on = f.path === this.file, here = aimed && f.path === this.cursor, first = k === 0 && !aimed;
      const edge = first || here || marked;
      const state = this.git.marks.get(f.rel) ?? null;
      let el = h_flex().id(`files-g-${f.rel}`).h(26).flex_none().pl(edge ? 7 : 8).pr(edge ? 7 : 8).gap(6).items_center().rounded(7)
        .when(picked, (x) => x.bg(alpha(t.accent, "33")))
        .when((first || here) && !picked && !marked, (x) => x.border_1().border_color(t.input))
        .when(marked, (x) => x.border_1().border_color(t.accent))
        .when(!busy && !renaming, (x) => x.cursor_pointer())
        .when(!picked && !busy && !renaming && !held, (x) => x.hover((s) => s.bg(t.hover)))
        .when(busy, (x) => x.opacity(0.6))
        .when(picked && carry !== null, (x) => x.opacity(0.5))
        .child(busy && !renaming ? turning() : svg(ICON("file")).size(14).flex_none().text_color(on || renaming ? t.accent : t.dim));
      if (renaming) return el.child(field(naming.busy));
      if (!busy) {
        el = source(el, f.path)
          .on_mouse_down("left", pressOn(f.path))
          .on_mouse_move(lands(top.path, f.path))
          .on_mouse_down("right", menuOn({ kind: "file", path: f.path, name: f.name, from: "found" }))
          .on_click((_e, cx) => {
            if (!this.tap(f.path)) return;
            this.cursor = f.path;
            this.showFound(f, cx);
          });
      }
      return el
        .child(h_flex().flex_shrink(1).min_w(0).overflow_x_hidden().text_size(12.5).text_color(state ? inkOf(t, state) : t.foreground)
          .children(f.runs.map((r, n, runs) => (n < runs.length - 1 ? div().flex_none() : div().min_w(0).flex_shrink(1).truncate()).child(r.text)
            .when(r.hit, (el) => el.text_color(t.accent)))))
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(f.dir))
        .when(Boolean(state), (x) => x.child(div().flex_none().w(10).text_size(11).text_color(inkOf(t, state)).child(LETTER[state])));
    };

    const line = (text, ink = t.dim) => div().flex_none().px(8).py(6).text_size(12).text_color(ink).child(text);
    const ring = () => h_flex().flex_none().h(40).justify_center().child(svg(ICON("ring")).size(16).flex_none().text_color(t.working).spin(1300));
    const lit = aim !== null && top && aim === top.path;
    const topMarked = this.menu?.kind === "top";

    // The tree, or what the find found, in a scrolling area. Its empty part, under the rows,
    // takes a drop too, and a press there gives the panel the keyboard and lets go of what is
    // picked.
    const body = () => {
      const area = v_flex().id(finding ? "files-found" : "files-tree").flex_1().min_h(0).m(4).p(3).rounded(8).border_1()
        .border_color(lit || topMarked ? t.accent : alpha(t.border, "00"))
        .bg(lit ? mix(t.background, t.accent, 0.1) : t.background)
        .overflow_y_scrollbar().track_scroll(finding ? this.scrollFound : this.scroll)
        .on_mouse_move(lands(top?.path ?? null))
        .on_drop((ev, cx) => this.drop(top?.path ?? null, ev.paths, cx))
        .when(Boolean(top), (el) => el.on_mouse_down("right", menuOn({ kind: "top", path: top.path, name: base(top.path) || top.path, from: "blank" })));
      const blank = div().id("files-blank").flex_1().min_h(0).on_mouse_move(lands(top?.path ?? null))
        .on_mouse_down("left", (ev, cx) => {
          own(ev, cx);
          this.blank(ev, cx);
        });
      if (!top) return area.child(line("No folder")).child(blank);
      if (finding) {
        const l = this.list, f = this.found ?? { rows: [], total: 0 };
        return area.children(f.rows.map(found))
          .when(!l?.items, (el) => el.child(ring()))
          .when(Boolean(l?.items) && !f.rows.length, (el) => el.child(line("Nothing by that name")))
          .when(f.total > f.rows.length, (el) => el.child(line(`${f.rows.length} of ${f.total} shown`)))
          .when(Boolean(l?.cut), (el) => el.child(line(`The first ${NAMES} files were searched`)))
          .when(l?.how === "open", (el) => el.child(line(`Only the open folders were searched${l.why ? `: ${l.why}` : ""}`)))
          .child(blank);
      }
      return area.children(shown.map(row))
        // The turning mark only while the folder is being read. One not read yet is read as
        // soon as the panel is on show (owe()), so it is not drawn unread for long.
        .when(Boolean(loaded?.loading) && !loaded.entries.length && !loaded.error || (!loaded && this.reading), (el) => el.child(ring()))
        .when(Boolean(loaded?.error), (el) => el.child(line(loaded.error, t.blocked)))
        .when(Boolean(loaded) && !loaded.loading && !loaded.error && !all.length, (el) => el.child(line("Empty")))
        .when(cut, (el) => el.child(line(`${ROWS} of ${all.length}${plus} rows shown: fold folders, or find by name, for the rest`)))
        .child(blank);
    };

    // The file on show: a head with its name, and its text under it.
    const page = () => {
      const p = this.page, state = this.git.marks.get(top && within(this.file, top.path) ? this.file.slice(top.path.replace(/\/+$/, "").length + 1) : "") ?? null;
      const s = settings() ?? {};
      const code = p?.code ? Editor.new(p.code) : null;
      return v_flex().id("files-page").flex_1().min_h(0).border_t(1).border_color(t.border)
        .child(h_flex().id("files-page-head").flex_none().h(32).pl(10).pr(6).gap(5).items_center()
          .child(svg(ICON("file")).size(13).flex_none().text_color(t.accent))
          .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(state ? inkOf(t, state) : t.foreground).child(base(this.file)))
          .when(Boolean(state), (el) => el.child(div().flex_none().w(10).text_size(11).text_color(inkOf(t, state)).child(LETTER[state])))
          .when(Boolean(p?.cut), (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("cut short")))
          // A file of another machine: downloaded by itself, whatever is picked.
          .when(far, (el) => el.child(tool("files-get", "download", `Download to ${mine}`, (cx) => this.bring([{ path: this.file, dir: false }], cx))))
          .child(tool("files-copy", this.copied ? "check" : "copy", this.copied ? null : "Copy its path", (cx) => this.copyPath(cx), { hot: Boolean(this.copied) }))
          .child(tool("files-wide", this.wide ? "unzoom" : "zoom", this.wide ? "Show the tree too" : "Give it the whole panel", (cx) => {
            this.wide = !this.wide;
            cx.notify();
          }))
          .child(tool("files-close", "x", "Close", (cx) => {
            this.show(null, cx);
            this.wide = false;
            cx.notify();
          })))
        .child(code
          ? (s.font_family ? code.font_family(s.font_family) : code).text_size(12).flex_1().min_h(0)
          : p?.loading ? v_flex().flex_1().min_h(0).child(ring())
          : v_flex().flex_1().min_h(0).child(line(p?.note ?? "", t.dim)));
    };

    return v_flex().id("files").track_focus(this.handle).size_full().min_h(0).rounded(10).overflow_hidden().bg(t.background).border_1().border_color(t.border).text_color(t.foreground)
      // The panel's own keys, once it has the keyboard: see key().
      .on_key_down((e, cx) => this.key(e, cx))
      // Every move and every release of the left button in Herdr's window: files dragged in
      // from outside the app are heard there (see move() and loose()).
      .on_window_mouse_move((ev, cx) => this.move(null, ev, cx))
      .on_window_mouse_up("left", (_e, cx) => this.loose(cx))
      // A press here or anywhere else in Herdr's window: a move with the button down is then
      // no drag from outside the app.
      .on_mouse_down("left", () => { this.down = true; })
      // A press outside the panel while its menu is open (one on the menu itself clears this,
      // as filemenu.js does): it closes the menu and says where the keyboard goes.
      .on_mouse_down_out(() => {
        this.down = true;
        if (this.menu) this.menu.pressed = true;
      })
      .child(head)
      .when(!this.file || !this.wide, (el) => el.child(body()))
      .when(Boolean(this.file), (el) => el.child(page()));
  }
}
