// The Files panel (files.js): the tree of the folder of the pane with the keyboard, git's state
// in it, the path field, the find, the preview, drops, keys, refresh, its caps and its timers,
// and picking rows, sweeping and carrying them.
// Run: ACTIVE=sp2 sh logic/run.sh files-test.mjs
import { Files, gitState, stateOf, where } from "./files.mjs";
import { find } from "./data.mjs";
import { byId, walk, focusHandle, FOCUS as KEYBOARD } from "./kit-stub.mjs";
import { CALLS, ASKS, SHARED, WATCHES, FOCUS, spaces, panes, layout, asWindows } from "./herdr-fake.mjs";
import { LOCAL, deleteWords } from "./filemenu.mjs";

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
let drawn = 0, stopped = 0, held = 0;
const clipboard = [];
const timers = [], waits = []; // what timer.after was given: what to do, and in how many ms
const tasks = []; // what timer.every gave back
const cx = {
  notify() { drawn += 1; }, stop_propagation() { stopped += 1; }, spawn(fn) { return Promise.resolve().then(() => fn(cx)); },
  timer: { every(ms) { const t = { ms, cancelled: false, cancel() { this.cancelled = true; } }; tasks.push(t); return t; }, after(ms, fn) { timers.push(fn); waits.push(ms); } },
  focus_handle: () => focusHandle(() => { held += 1; }),
  write_to_clipboard(text) { clipboard.push(text); },
};
KEYBOARD.cx = cx;
const settled = () => new Promise((r) => setTimeout(r, 10));
const said = () => CALLS.filter((c) => c[0] === "notify").map((c) => [c[1].level, c[1].title]);
const asked = (verb) => ASKS.filter((a) => a[0] === "hc" && a[1][0] === verb).map((a) => a[1]);
// The folders read (sh's reader), git's calls and the files read, each by what it was asked.
const reads = () => ASKS.filter((a) => a[0] === "exec" && a[1] === "sh" && /^set -- '/.test(a[2][1]) && !a[2][1].includes("-prune")).map((a) => /^set -- '((?:[^']|'"'"')*)'/.exec(a[2][1])[1]);
const gitArgs = () => ASKS.filter((a) => a[0] === "exec" && a[1] === "git").map((a) => a[2]);
const gits = () => gitArgs().map((a) => a.find((x, i) => !x.startsWith("-") && a[i - 1] !== "-c"));
const texts = () => ASKS.filter((a) => a[0] === "readTextFile").map((a) => a[1]);
const text = (node) => { const out = []; const go = (n) => { for (const c of n.children) { if (typeof c === "string") out.push(c); else if (c?.__node) go(c.__node); } }; go(node); return out.join(" "); };
const icons = (node) => { const out = []; walk({ __node: node }, (n) => { if (n.kind === "svg") out.push(n.arg.split("/").pop().replace(".svg", "")); }); return out; };
const tipOf = (root, id) => byId(root, id)?.props.tooltip?.[0] ?? null;
const click = (root, id, count = 1) => byId(root, id).handlers.on_click({ click_count: count, modifiers: {} }, cx);
const press = (root, id) => byId(root, id).handlers["on_mouse_down:left"]({ click_count: 1, modifiers: {}, position: { x: 10, y: 10 } }, cx);
const key = (name, char, mods = {}) => byId(f.render(cx), "files").handlers.on_key_down({ key: name, keystroke: name, key_char: char, modifiers: mods }, cx);
// The pointer moves over an element (its id), or anywhere in Herdr's window (null): first
// to the window's listener of every move, then to the elements under it, innermost first.
const glide = (ids, at, button = "left") => {
  const root = f.render(cx), ev = { position: at, local_position: at, modifiers: {}, ...(button ? { pressed_button: button } : {}) };
  byId(root, "files").handlers.on_window_mouse_move(ev, cx);
  for (const id of ids) byId(root, id).handlers.on_mouse_move(ev, cx);
};
// For picking: a press on a row (its id), with the keys held, where, and as which press of a
// double-click. The button stays down until up().
const down = (rowId, keys = {}, at = { x: 980, y: 100 }, count = 1) => byId(f.render(cx), rowId).handlers["on_mouse_down:left"]({ click_count: count, modifiers: keys, position: at }, cx);
// The pointer moves, with the left button held (or none: `button` null), as Herdr tells it:
// first to the panel's listener of every move in Herdr's window, whose `local_position` is
// against the panel's box (PANEL), then to the elements under the pointer (`ids`, innermost
// first). The panel stands from x 900 to 1268: a point left of it is over the panes.
const PANEL = { x: 900, y: 50, width: 368, height: 760 };
const over = (ids, at, button = "left") => {
  const root = f.render(cx), ev = { position: at, local_position: { x: at.x - PANEL.x, y: at.y - PANEL.y }, bounds: PANEL, modifiers: {}, ...(button ? { pressed_button: button } : {}) };
  byId(root, "files").handlers.on_window_mouse_move(ev, cx);
  for (const i of ids) byId(root, i).handlers.on_mouse_move(ev, cx);
};
// The button comes up: first to the panel's listener of every release in Herdr's window, then,
// when it comes up on the row it went down on (`on`) and no drag of Herdr's began, that row's
// click, as gpui gives it.
const up = (on = null, count = 1) => {
  byId(f.render(cx), "files").handlers["on_window_mouse_up:left"]({ button: "left", click_count: count, position: { x: 0, y: 0 }, modifiers: {} }, cx);
  if (on) byId(f.render(cx), on).handlers.on_click({ click_count: count, modifiers: {} }, cx);
};
// A row held and moved sideways past the slack, which makes it a carry: what its row is a
// source of then, for Herdr's drag, before the button comes up off the panel.
const carryOf = (rowId) => {
  down(rowId, {}, { x: 980, y: 100 });
  over([rowId], { x: 992, y: 100 });
  const paths = byId(f.render(cx), rowId).props.drag_paths;
  up();
  return paths;
};
// Every element that is a source of paths for Herdr's drag: its id and what it carries.
const sources = (root = f.render(cx)) => { const out = []; walk(root, (n) => { if (n.props.drag_paths) out.push([n.id, ...n.props.drag_paths]); }); return out; };

const API = "/Users/me/code/inventory-and-order-reports/services/api";
const id = (rel) => `files-${API}/${rel}`;
// The tree's rows on show, by their way down from the api folder.
const tree = (root = f.render(cx)) => {
  const area = byId(root, "files-tree");
  return area ? area.children.map((c) => c?.__node?.id).filter((x) => x?.startsWith(`files-${API}/`)).map((x) => x.slice(`files-${API}/`.length)) : null;
};
const nameOf = (root, rel) => { let node = null; walk({ __node: byId(root, id(rel)) }, (n) => { if (!node && n.kind === "div" && n.props.truncate && n.children.some((c) => typeof c === "string")) node = n; }); return node; };
const inkOf = (root, rel) => nameOf(root, rel)?.props.text_color?.[0];
const T = { green: "#a6e3a1", peach: "#fab387", red: "#f38ba8", accent: "#cba6f7", fore: "#cdd6f4", dim: "#7f849c" };
const shownPanel = (on) => { find(layout(), "panel").hidden = !on; };

// git's two letters as a state, and git's status as marks, folders' dots and deleted names.
{
  eq(["??", " M", "M ", "MM", "A ", "AM", " D", "D ", "MD", "UU", "AA", "DD", "AU", " T"].map(stateOf),
    ["added", "changed", "changed", "changed", "added", "added", "deleted", "deleted", "deleted", "conflict", "conflict", "conflict", "conflict", "changed"], "each state from git's two letters");
  const g = gitState("services/api/", [" M services/api/import.py", "?? services/api/a/b/new.txt", " D services/api/a/old.txt", "UU services/api/c/d.txt", " M services/web/x.js", "?? services/api/e/"].join("\0") + "\0");
  eq([...g.marks], [["import.py", "changed"], ["a/b/new.txt", "added"], ["a/old.txt", "deleted"], ["c/d.txt", "conflict"], ["e", "added"]], "every path made one under the folder on show, and none outside it");
  eq([...g.dots], [["a/b", "added"], ["a", "deleted"], ["c", "conflict"]], "a folder's dot is the most urgent state under it, however deep");
  eq([...g.gone], [["a", ["old.txt"]]], "deleted names by their folder");
  eq(gitState("", "").marks.size, 0, "nothing changed: no marks");
}

// The pane with the keyboard and where it is.
eq(where(), { key: JSON.stringify(["sp2", "p3", null, API]), on: null, cwd: API }, "the pane with the keyboard: its folder, on its machine");
FOCUS.pane = null;
FOCUS.peek = "alpha/t7";
eq(where().on, "alpha", "a peek's terminal: its machine from its address");
FOCUS.peek = null;
FOCUS.pane = undefined;

// A panel out of sight reads nothing; once on show it reads its folder and git's state.
shownPanel(false);
let f = new Files(cx);
await settled();
eq([f.top, reads(), gits()], [{ on: null, path: API, home: "" }, [], []], "out of sight: the pane's folder, not read yet");
eq([tasks.length, tasks[0].ms], [1, 1000], "one timer that repeats, every second");
shownPanel(true);
f.tick(cx);
await settled();
await settled();
let root = f.render(cx);
eq([reads(), gits()], [[API], ["rev-parse", "status"]], "on show: its folder read, then git's state");
const SAFE = ["--no-optional-locks", "-c", "core.fsmonitor=false"];
eq(gitArgs(), [[...SAFE, "rev-parse", "--show-prefix"], [...SAFE, "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all", "--", "."]],
  "git is run with no fsmonitor of the repo's and no lock taken, in the folder on show");
eq(ASKS.filter((a) => a[1] === "git").map((a) => a[3]), [{ cwd: API, on: null, timeout: 15000 }, { cwd: API, on: null, timeout: 30000 }], "there, on its machine, with a time limit");
eq(tree(root), ["fixtures", "src", "tests", ".venv", "import.py", "README.md", "stock-2026-11.parquet", "suppliers.csv", ".env"], "folders first, then files, dot names last");
eq([inkOf(root, "import.py"), inkOf(root, "suppliers.csv"), inkOf(root, "README.md"), inkOf(root, ".env")], [T.peach, T.red, T.fore, T.dim], "a changed file's name in peach, one in conflict in red, an unchanged one plain, a dot name dim");
eq([text(byId(root, id("import.py"))), text(byId(root, id("suppliers.csv")))], ["import.py M", "suppliers.csv U"], "and its letter at the row's end");
const dot = (root, rel) => { let c = null; walk({ __node: byId(root, id(rel)) }, (n) => { if (n.props.rounded_full && n.props.size?.[0] === 6) c = n.props.bg[0]; }); return c; };
eq([dot(root, "fixtures"), dot(root, "src"), dot(root, "tests"), dot(root, ".venv")], [T.green, T.green, T.red, null], "a folder with changes wears a dot: the most urgent inside (tests has a deleted file and a new one)");
eq(icons(byId(root, id("fixtures"))), ["chevron-right", "folder"], "a closed folder: its chevron and folder");
eq(sources(root), [], "at rest no row is a source of paths for a terminal: only a row being carried is");
eq(carryOf(id("import.py")), [[`${API}/import.py`], { on: null }], "a row carried is a source of its path, for Herdr's drag onto a terminal");
eq(carryOf(id("src")), [[`${API}/src`], { on: null }], "a folder's row too");
eq(sources(), [], "and is no longer one once the button is up");
eq(WATCHES.map((w) => w.path), [API], "the folder on show is watched");
eq(text(byId(root, "files-way")), "… inventory-and-order-reports services api", "the way down, from home, its start cut short");
eq([tipOf(root, "files-back"), byId(root, "files-back").props.text_color[0]], ["This pane's folder", T.dim], "the button back to the pane's folder is dim while the panel is there");

// A folder opens at a click and is read; open, its rows stand in, with a guide for each level.
ASKS.length = 0;
press(root, id("tests"));
click(f.render(cx), id("tests"));
root = f.render(cx);
eq(icons(byId(root, id("tests")))[0], "ring", "a folder being read turns where its chevron is");
await settled();
root = f.render(cx);
eq([reads(), tree(root)], [[`${API}/tests`], ["fixtures", "src", "tests", "tests/fixtures", "tests/test_import.py", "tests/test_legacy.py", ".venv", "import.py", "README.md", "stock-2026-11.parquet", "suppliers.csv", ".env"]],
  "opened: its rows under it, and the deleted file that git still names");
eq(icons(byId(root, id("tests"))), ["chevron-down", "folder-open"], "an open folder: its chevron points down, its folder open");
eq([inkOf(root, "tests/test_legacy.py"), Boolean(nameOf(root, "tests/test_legacy.py").props.line_through), text(byId(root, id("tests/test_legacy.py"))), byId(root, id("tests/test_legacy.py")).props.drag_paths], [T.red, true, "test_legacy.py D", undefined],
  "a deleted file: struck through in red with its letter, and nothing to drag");
const guides = (rel) => byId(root, id(rel)).children.filter((c) => c?.__node?.props.absolute).length;
eq([guides("tests"), guides("tests/fixtures"), byId(root, id("tests/fixtures")).props.pl[0] - byId(root, id("fixtures")).props.pl[0]], [0, 1, 14], "a row one level down stands in 14px, beside one guide line");
click(root, id("tests/fixtures"));
await settled();
root = f.render(cx);
eq([guides("tests/fixtures/sample.csv"), inkOf(root, "tests/fixtures/sample.csv"), dot(root, "tests/fixtures")], [2, T.green, T.green], "two levels down: two guides; a new file is green, and so is its folder's dot");
eq(KEYBOARD.owner === f.handle, true, "a press on a row gives the panel the keyboard");
// Closed, the folders inside it close too.
click(root, id("tests"));
eq([tree(f.render(cx)).includes("tests/fixtures"), [...f.open]], [false, []], "a folder closed closes the folders inside it");
click(f.render(cx), id("tests"));
await settled();
eq(tree(f.render(cx)).includes("tests/fixtures/sample.csv"), false, "opened again, the folders inside it stay closed");

// Fold every folder.
click(f.render(cx), id("src"));
await settled();
eq([...f.open].sort(), ["src", "tests"], "two folders open");
click(f.render(cx), "files-fold");
eq([f.open.size, tree().length], [0, 9], "the fold button folds every folder");

// A file shows under the tree: its text in color, read by Herdr.
ASKS.length = 0;
click(f.render(cx), id("import.py"));
root = f.render(cx);
eq([Boolean(byId(root, "files-page")), icons(byId(root, "files-page"))], [true, ["file", "copy", "zoom", "x", "ring"]], "a click on a file shows it under the tree, read first");
await settled();
eq(texts(), [`${API}/import.py`], "read by Herdr");
root = f.render(cx);
const code = () => { let e = null; walk(f.render(cx), (n) => { if (n.kind === "Editor") e = n; }); return e; };
eq([code()?.arg.options.language, code()?.arg.options.readonly, code()?.arg.options.value.split("\n")[0]], ["py", true, "import csv"], "its text, read-only, in its language");
eq([byId(root, id("import.py")).props.bg?.[0], text(byId(root, "files-page-head")), Boolean(byId(root, "files-tree"))], ["#cba6f733", "import.py M", true], "its row picked in the tree, its name and letter in the head, and the tree still there");
// The head's buttons.
click(root, "files-copy");
root = f.render(cx);
eq([clipboard, icons(byId(root, "files-copy")), byId(root, "files-copy").props.text_color[0], waits.at(-1)], [[`${API}/import.py`], ["check"], T.accent, 1500], "copy: its path, and a tick for a moment");
timers.pop()(cx);
eq(icons(byId(f.render(cx), "files-copy")), ["copy"], "then the copy icon again");
click(f.render(cx), "files-wide");
root = f.render(cx);
eq([Boolean(byId(root, "files-tree")), icons(byId(root, "files-wide")), tipOf(root, "files-wide")], [false, ["unzoom"], "Show the tree too"], "the whole panel to the file");
click(root, "files-wide");
eq(Boolean(byId(f.render(cx), "files-tree")), true, "and back");
const first = code().arg;
click(f.render(cx), id("README.md"));
await settled();
eq([first.released, code()?.arg.options.language], [true, "md"], "another file: the last one's text let go, the new one in its own language");
// A binary file, one that is gone, and one that can't be read: one line each.
const line = () => text(byId(f.render(cx), "files-page")).replace(/^\S+ /, "");
click(f.render(cx), id("stock-2026-11.parquet"));
await settled();
eq([line(), code()], ["A binary file, which is not shown", null], "a binary file says so");
f.show(`${API}/gone.txt`, cx);
await settled();
eq(line(), "It is not there any more", "a file that is gone says so");
globalThis.__unreadable = (p) => p.endsWith("suppliers.csv");
click(f.render(cx), id("suppliers.csv"));
await settled();
eq(line(), "U A binary file, which is not shown", "one Herdr refuses as not UTF-8 is a binary file too");
globalThis.__unreadable = null;
const big = f.paper("huge.log", null, new Error("`herdr.readTextFile`: file is larger than 1 MiB"));
eq(big.note, "It can't be shown: file is larger than 1 MiB", "any other refusal says why, without Herdr's name for the call");
delete globalThis.__unreadable;
click(f.render(cx), "files-close");
eq([f.file, Boolean(byId(f.render(cx), "files-page"))], [null, false], "the × closes it");

// Going elsewhere: a double-click on a folder makes it the folder on show, by hand. Its first
// click opened the folder; the second puts that back before it goes.
FOCUS.pane = undefined;
click(f.render(cx), id("src"));
await settled();
eq([...f.open], ["src"], "a click opens a folder");
click(f.render(cx), id("tests"));
eq([...f.open], ["src", "tests"], "the first click of a double-click opens it too");
click(f.render(cx), id("tests"), 2);
await settled();
eq([f.top.path, f.places.get(f.spot(null, API)).open], [`${API}/tests`, ["src"]], "the second goes there, and the folder left is kept as it was before the first click");
f.back(cx);
await settled();
await settled();
eq([...f.open], ["src"], "coming back, that folder is closed as it was");
click(f.render(cx), id("src"));
click(f.render(cx), id("src"), 2);
await settled();
eq(f.places.get(f.spot(null, API)).open, ["src"], "a double-click on an open folder leaves it open there");
f.back(cx);
await settled();
await settled();
ASKS.length = 0;
click(f.render(cx), id("src"), 2);
await settled();
await settled();
root = f.render(cx);
eq([f.top.path, f.away, reads()], [`${API}/src`, true, [`${API}/src`]], "a double-click on a folder: that folder on show");
eq([byId(root, "files-back").props.text_color[0], tipOf(root, "files-back"), WATCHES.at(-2).cancelled, WATCHES.at(-1).path], [T.accent, "Back to this pane's folder", true, `${API}/src`],
  "the button back to the pane's folder is lit, and the watch moved with the folder");
eq(text(byId(root, "files-way")).split(" ").slice(-2), ["api", "src"], "the way down ends at it");
// Back, by the button: what was open there is open again.
click(root, "files-back");
await settled();
await settled();
eq([f.top.path, f.away, [...f.open]], [API, false, ["src"]], "back to the pane's folder, with what was open there");
f.open.add("tests");
// By a crumb, and the last crumb reads the folder again.
root = f.render(cx);
const crumbs = under(byId(root, "files-way")).filter((x) => /^files-c\d$/.test(x));
eq(crumbs.length, 4, "four parts of the way on show");
ASKS.length = 0;
click(root, "files-c3");
await settled();
eq([f.top.path, reads()[0]], [API, API], "the last part reads the folder again");
click(f.render(cx), "files-c2");
await settled();
eq([f.top.path, f.away], ["/Users/me/code/inventory-and-order-reports/services", true], "another part goes there");
// The pane with the keyboard changes: the panel follows, whatever it was showing.
FOCUS.pane = "p4";
f.tick(cx);
await settled();
await settled();
eq([f.top.path, f.away, [...f.open]], [API, false, ["src", "tests"]], "another pane: its folder, with what was open there");
FOCUS.pane = undefined;
f.tick(cx);
await settled();

// The path field.
function under(node) { const all = []; const go = (n) => { if (n.id) all.push(n.id); for (const c of n.children) if (c?.__node) go(c.__node); }; go(node); return all; }
const input = (root, idd) => { let s = null; walk({ __node: byId(root, idd) }, (n) => { if (n.kind === "Input") s = n.arg; }); return s; };
root = f.render(cx);
click(root, "files-type");
root = f.render(cx);
eq([f.editing, input(root, "files-way")?.value(), input(root, "files-way")?.selected_range(), input(root, "files-way")?.has(), byId(root, "files-way").props.border_color[0]], [true, API, { start: 0, end: API.length }, true, T.accent],
  "a click beside the way down: a field holding the whole path, all of it picked, with the keyboard");
ASKS.length = 0;
f.address.type("..", cx);
f.address.submit(cx);
await settled();
await settled();
eq([f.top.path, f.editing, f.away], ["/Users/me/code/inventory-and-order-reports/services", false, true], "`..` goes to the folder above, and the field closes");
for (const [typed, want] of [["~", "/Users/me"], ["code", "/Users/me/code"], [`"${API}/src"`, `${API}/src`], ["  /Users/me/Downloads  ", "/Users/me/Downloads"]]) {
  f.edit(f.top.path, cx, true);
  f.address.type(typed, cx);
  f.address.submit(cx);
  await settled();
  await settled();
  eq(f.top.path, want, `typed ${typed}: there`);
}
f.goTo(null, "/Users/me/code/inventory-and-order-reports", true, cx);
await settled();
await settled();
eq(byId(f.render(cx), "files-tree").children.map((c) => c?.__node?.id).filter((x) => x?.startsWith("files-/")).map((x) => x.split("/").pop()), ["services", "README.md"], "git's own folder is not listed");
// A file's path: its folder, with the file on show.
f.edit(f.top.path, cx, true);
f.address.type(`${API}/README.md`, cx);
f.address.submit(cx);
await settled();
await settled();
await settled();
eq([f.top.path, f.file, f.cursor, Boolean(code())], [API, `${API}/README.md`, `${API}/README.md`, true], "a file's path: its folder, and the file shown");
// A path that is not there: the field stays open, in peach, and a notice says why.
CALLS.length = 0;
f.edit(f.top.path, cx, true);
f.address.type("/nowhere/at-all", cx);
f.address.submit(cx);
await settled();
root = f.render(cx);
eq([f.top.path, f.editing, byId(root, "files-way").props.border_color[0], said()], [API, true, T.peach, [["warning", "at-all can't be read"]]], "a path that is not there: the field stays open in peach, and a notice");
f.address.type("/nowhere/at-al", cx);
eq(byId(f.render(cx), "files-way").props.border_color[0], T.accent, "typed over, it is no longer peach");
key("escape");
eq([f.editing, KEYBOARD.owner === f.handle], [false, true], "Esc closes the field and the panel takes the keyboard back");
// `/` and `~` typed to the panel start a path.
key("/", "/");
eq([f.editing, f.address.value()], [true, "/"], "a / typed to the panel starts a path");
key("escape");

// The find: the files under the folder on show, all of them, not only the open folders'.
f.fold(cx);
f.show(null, cx);
ASKS.length = 0;
let ranked = 0;
const rank = f.rank.bind(f);
f.rank = () => { ranked += 1; rank(); };
key("i", "i");
root = f.render(cx);
eq([f.find, f.finding, input(root, "files-way")?.has(), icons(byId(root, "files-found")).includes("ring")], ["i", true, true, true], "a letter typed to the panel starts a find, in its field, while the names are read");
eq([Boolean(byId(root, "files-find")), icons(byId(root, "files-way"))], [false, ["search", "x"]], "the find field takes the find button's place: one magnifier, and its own clear button");
await settled();
f.finder.type("imp", cx);
root = f.render(cx);
const found = (root = f.render(cx)) => under(byId(root, "files-found")).filter((x) => x.startsWith("files-g-")).map((x) => x.slice(8));
eq([gits().includes("ls-files"), found(root)], [true, ["import.py", "src/importer.py", "tests/test_import.py"]], "git's list: a file in a closed folder is found, the best first");
eq(gitArgs().find((a) => a.includes("ls-files")), [...SAFE, "ls-files", "-z", "--cached", "--others", "--exclude-standard"], "git's list is asked with no fsmonitor and no lock either");
eq([...new Set(gitArgs().map((a) => a.slice(0, 3).join(" ")))], [SAFE.join(" ")], "every git the panel runs starts so");
eq(found(f.render(cx)).includes("tests/test_legacy.py"), false, "a deleted file is not found");
const runsOf = (rel) => { const out = []; walk({ __node: byId(f.render(cx), `files-g-${rel}`) }, (n) => { if (n.kind === "div" && n.children.length === 1 && typeof n.children[0] === "string" && !n.props.w) out.push([n.children[0], n.props.text_color?.[0] === T.accent]); }); return out; };
eq(runsOf("src/importer.py"), [["imp", true], ["orter.py", false], ["src", false]], "the letters found in the accent, then the file's folder");
eq(byId(f.render(cx), "files-g-import.py").props.border_color?.[0], "#45475a", "the first row has an outline: the one Enter takes");
const before = ranked;
for (let n = 0; n < 5; n++) f.render(cx);
glide(["files-found"], { x: 20, y: 30 }, null);
eq(ranked, before, "a draw or a move ranks nothing");
// Enter takes the first: it shows, and the way to it opens in the tree.
f.finder.type("importer", cx);
f.finder.submit(cx);
await settled();
eq([f.file, [...f.open]], [`${API}/src/importer.py`, ["src"]], "Enter shows the first file found and opens its folder in the tree");
click(f.render(cx), "files-g-src/importer.py");
eq(f.cursor, `${API}/src/importer.py`, "a click shows that one");
key("escape");
eq([f.find, f.finding, tree().includes("src/importer.py"), KEYBOARD.owner === f.handle], ["", false, true, true], "Esc empties the find: the tree is back, with the file's folder open");
eq(Boolean(byId(f.render(cx), "files-find")), true, "and the find button is back");
key("escape");
eq(f.file, null, "the next Esc closes the file");
key("escape");
eq(f.file, null, "and one more does nothing else");
// Nothing by that name.
f.seek("zzzz", cx);
eq(text(byId(f.render(cx), "files-found")), "Nothing by that name", "nothing found says so");
f.clear(cx, true);
// Not in a repo: a walk of the folder. Without sh: the open folders, and it says so.
f.goTo(null, "/Users/me/code", true, cx);
await settled();
await settled();
ASKS.length = 0;
f.seek("imp", cx);
await settled();
eq([ASKS.some((a) => a[1] === "sh" && a[2][1].includes("-prune")), found()], [true, ["inventory-and-order-reports/services/api/import.py", "inventory-and-order-reports/services/api/src/importer.py", "inventory-and-order-reports/services/api/tests/test_import.py"]], "outside a repo: a walk finds them, nearest first");
f.clear(cx, true);
// At most 5000 names, and 150 rows drawn of what is found.
globalThis.__git = (args) => (args.includes("ls-files") ? { code: 0, stdout: Array.from({ length: 6000 }, (_, i) => `d${i % 7}/file-${i}.txt\0`).join(""), stderr: "" } : null);
f.list = null;
f.seek("file", cx);
await settled();
root = f.render(cx);
eq([f.list.items.length, f.list.cut, found(root).length], [5000, true, 150], "5000 names kept of 6000, 150 rows drawn");
ok(text(byId(root, "files-found")).endsWith("150 of 5000 shown The first 5000 files were searched"), "and both said");
delete globalThis.__git;
f.clear(cx, true);
f.list = null;

// Drops: files dragged in from outside the app light the folder they would land in.
f.goTo(null, API, false, cx);
await settled();
await settled();
f.open.add("tests");
f.fetch(["tests"], cx);
await settled();
const lit = (root, rel) => byId(root, id(rel)).props.border_color?.[0] === T.accent;
glide([id("tests"), "files-tree"], { x: 50, y: 80 });
root = f.render(cx);
eq([lit(root, "tests"), byId(root, "files-tree").props.border_color[0]], [true, "#31324400"], "over a folder's row: that row is lit, the tree is not");
glide([id("tests/test_import.py"), "files-tree"], { x: 50, y: 110 });
eq(lit(f.render(cx), "tests"), true, "over a file in it: its folder is lit");
glide([id("import.py"), "files-tree"], { x: 50, y: 200 });
root = f.render(cx);
eq([lit(root, "tests"), byId(root, "files-tree").props.border_color[0]], [false, T.accent], "over a file of the folder on show: the tree is lit");
glide(["files-blank", "files-tree"], { x: 50, y: 400 }, "left");
eq(byId(f.render(cx), "files-tree").props.border_color[0], T.accent, "and over its empty part");
glide([], { x: 900, y: 400 });
eq(byId(f.render(cx), "files-tree").props.border_color[0], "#31324400", "beside the panel nothing is lit");
glide(["files-tree"], { x: 50, y: 400 });
eq(waits.includes(1500), true, "the light waits 1.5 s for the next move");
f.outside = Date.now() - 2000;
timers.splice(0).forEach((t) => t(cx));
eq(byId(f.render(cx), "files-tree").props.border_color[0], "#31324400", "and goes once nothing was heard of the drag");
// A press in Herdr's window first: a move with the button down is no drag from outside.
press(f.render(cx), id("import.py"));
glide([id("tests"), "files-tree"], { x: 50, y: 80 });
eq(lit(f.render(cx), "tests"), false, "a drag that began with a press in the window lights nothing");
glide([], { x: 50, y: 80 }, null);
// Let go on a folder's row: that folder is read, then copied into.
CALLS.length = 0; ASKS.length = 0;
byId(f.render(cx), id("tests")).handlers.on_drop({ paths: ["/Users/me/Desktop/shot 1.png", "/Users/me/Desktop/notes"] }, cx);
await settled();
await settled();
eq([reads(), asked("run").map((a) => a.slice(a.indexOf("--") + 1)), said()], [[`${API}/tests`], [["scp", "-3", "-r", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", "--", "/Users/me/Desktop/shot 1.png", "/Users/me/Desktop/notes", `${API}/tests/`]], []],
  "dropped on a folder's row: that folder read, and copied into by the copy the transfer window makes");
eq(asked("run")[0].slice(0, asked("run")[0].indexOf("--")), ["run", "--bg", "--no-parent", "--no-notify", "--json", "--label", "glyph.copy=1"], "a copy of the bar's, which says how it ended");
ASKS.length = 0;
byId(f.render(cx), id("tests/test_import.py")).handlers.on_drop({ paths: ["/Users/me/Desktop/a.txt"] }, cx);
await settled();
await settled();
eq(asked("run").map((a) => a.at(-1)), [`${API}/tests/`], "dropped on a file's row: into the folder it is in");
ASKS.length = 0;
byId(f.render(cx), "files-tree").handlers.on_drop({ paths: ["/Users/me/Desktop/b.txt"] }, cx);
await settled();
await settled();
eq(asked("run").map((a) => a.at(-1)), [`${API}/`], "dropped on the tree: into the folder on show");
// A name already there copies nothing, and so does a folder into itself.
CALLS.length = 0; ASKS.length = 0;
byId(f.render(cx), id("tests")).handlers.on_drop({ paths: ["/Users/me/Desktop/new.txt", "/Users/me/elsewhere/test_import.py"] }, cx);
await settled();
await settled();
eq([asked("run").length, said(), CALLS.find((c) => c[0] === "notify")[1].body], [0, [["warning", "test_import.py is already in tests"]], "Nothing was copied. Use the transfer window to replace it."], "a name already in that folder: nothing copied, and a notice");
CALLS.length = 0; ASKS.length = 0;
byId(f.render(cx), id("tests")).handlers.on_drop({ paths: ["/Users/me/code/inventory-and-order-reports/"] }, cx);
await settled();
eq([asked("run").length, reads().length, said()], [0, 0, [["warning", "inventory-and-order-reports can't be copied into itself"]]], "a folder into a folder inside it: refused before anything is read");
CALLS.length = 0; ASKS.length = 0;
byId(f.render(cx), id(".venv")).handlers.on_drop({ paths: ["/Users/me/Desktop/new.txt"] }, cx);
await settled();
eq([asked("run").length, said()], [0, [["warning", ".venv can't be read"]]], "a folder that can't be read: nothing copied");

// Keys, once the panel has the keyboard: Backspace goes up, the arrows walk the tree, Enter
// takes the row they are on, F5 reads again. Keys with Cmd or Ctrl are Herdr's.
f.handle.focus();
f.cursor = null;
f.open = new Set(["tests"]);
f.sift();
key("down");
eq(f.cursor, `${API}/fixtures`, "down: the first row");
key("down");
key("down");
eq(f.cursor, `${API}/tests`, "down again");
key("left");
eq([f.open.has("tests"), f.cursor], [false, `${API}/tests`], "left on an open folder closes it");
key("right");
await settled();
eq(f.open.has("tests"), true, "right on a closed folder opens it");
key("right");
eq(f.cursor, `${API}/tests/fixtures`, "right on an open folder goes into it");
key("left");
eq(f.cursor, `${API}/tests`, "left on a row goes to its folder");
key("down");
key("down");
key("enter");
await settled();
eq(f.file, `${API}/tests/test_import.py`, "Enter on a file shows it");
eq(byId(f.render(cx), id("tests/test_import.py")).props.border_color?.[0], "#45475a", "the row the arrows are on has an outline");
key("escape");
ASKS.length = 0;
key("f5");
await settled();
await settled();
eq([reads(), gits()], [[API, `${API}/tests`], ["rev-parse", "status"]], "F5 reads the folder, its open folders and git again");
ASKS.length = 0;
key("f5", undefined, { alt: true });
f.look(cx);
key("f5");
await settled();
await settled();
eq([reads().length, f.keyboard], [4, "find"], "F5 with Alt too (as it came from xdotool on Linux), and from the find field, which keeps the keyboard");
f.clear(cx, true);
ASKS.length = 0;
key("f5", undefined, { platform: true });
key("a", "a", { control: true });
await settled();
eq([reads(), f.find], [[], ""], "with Cmd or Ctrl held the keys are Herdr's");
key("backspace");
await settled();
eq([f.top.path, f.away], ["/Users/me/code/inventory-and-order-reports/services", true], "Backspace with nothing found: the folder above");
f.back(cx);
await settled();
await settled();
// Keys while the panel does not have the keyboard reach nothing.
f.address.focus();
f.address.blur();
KEYBOARD.owner = null;
key("x", "x");
eq(f.find, "", "without the keyboard, typing finds nothing");

// The refresh button: everything read again now, git too, even with the window behind.
f.handle.focus();
globalThis.__inactive = true;
ASKS.length = 0;
click(f.render(cx), "files-refresh");
eq(Boolean(byId(f.render(cx), "files-refresh").children[0].__node.props.spin), true, "it turns while the panel reads");
await settled();
await settled();
eq([reads(), gits(), Boolean(byId(f.render(cx), "files-refresh").children[0].__node.props.spin)], [[API, `${API}/tests`], ["rev-parse", "status"], false], "every open folder and git read again, then it stops");
// A look that is due waits while the window is not in front, and catches up after.
ASKS.length = 0;
f.pollAt = 0;
f.tick(cx);
await settled();
eq(reads().length, 0, "no look while the window is behind");
delete globalThis.__inactive;
f.tick(cx);
await settled();
await settled();
eq(reads().length, 2, "and one once it is in front again");
// The watch says something changed: a look.
ASKS.length = 0;
WATCHES.at(-1).resolve([`${API}/import.py`]);
await settled();
await settled();
eq(reads().length, 2, "a change under the folder: read again");
// A copy that starts or ends may change a folder on show.
ASKS.length = 0;
f.tick(cx);
SHARED["glyph.copies"] = [{ id: "t95", from: null, to: null, dir: API, name: "a", n: 1 }];
f.tick(cx);
await settled();
await settled();
eq(reads().length, 2, "a copy that started or ended: read again");
delete SHARED["glyph.copies"];
// A slow git puts the next look off.
globalThis.__git = (args) => (args.includes("status") ? new Promise((r) => setTimeout(() => r({ code: 0, stdout: "", stderr: "" }), 700)) : null);
click(f.render(cx), "files-refresh");
await new Promise((r) => setTimeout(r, 760));
eq([f.pollAt - Date.now() > 3000, f.watchAt - Date.now() > 3000], [true, true], "a git that took 0.7 s puts the next look and the next change off by five times that");
delete globalThis.__git;

// Out of sight, the watch ends; home and the top of a disk are not watched; another machine's
// folder is not watched, and is read there.
shownPanel(false);
f.tick(cx);
eq(WATCHES.at(-1).cancelled, true, "out of sight, the watch ends");
shownPanel(true);
const watched = WATCHES.length;
f.goTo(null, "/Users/me", true, cx);
await settled();
await settled();
eq(WATCHES.length, watched, "home is not watched");
spaces().forEach((s) => { s.active = s.id === "alpha/sp4"; });
ASKS.length = 0;
f.tick(cx);
await settled();
await settled();
root = f.render(cx);
eq([f.top, WATCHES.length, ASKS.filter((a) => a[1] === "sh").map((a) => a[3].on)], [{ on: "alpha", path: "/home/me/acme-shop-backend", home: "/home/me" }, watched, ["alpha"]], "a pane on another machine: its folder read there, and not watched");
eq(carryOf("files-/home/me/acme-shop-backend/README.md"), [["/home/me/acme-shop-backend/README.md"], { on: "alpha" }], "a row drags its path with its machine");
ASKS.length = 0;
byId(root, "files-/home/me/acme-shop-backend/src").handlers.on_drop({ paths: ["/Users/me/Desktop/shot.png"] }, cx);
await settled();
await settled();
eq(asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1)), [["/Users/me/Desktop/shot.png", "alpha:/home/me/acme-shop-backend/src/"]], "a drop copies to that machine");
spaces().forEach((s) => { s.active = s.id === "sp2"; });
f.tick(cx);
await settled();
await settled();

// A big folder: at most 200 rows drawn, and the numbers said, on top and at the foot.
f.goTo(null, "/Users/me/archive", true, cx);
await settled();
await settled();
root = f.render(cx);
const archive = byId(root, "files-tree").children.filter((c) => c?.__node?.id?.startsWith("files-/Users/me/archive/")).length;
eq([archive, text(byId(root, "files-cut")), tipOf(root, "files-cut")], [200, "200 / 1000+", "Fold folders, or find by name, for the rest"], "200 rows of 1000 drawn, the + of a folder of more than are read, and the count on top");
ok(text(byId(root, "files-tree")).endsWith("200 of 1000+ rows shown: fold folders, or find by name, for the rest"), "and at the foot, with what to do");
// Such a folder opened inside the folder on show says so first, where it is seen.
shownPanel(false);
f.goTo(null, "/Users/me", true, cx);
f.dirs.set(f.spot(null, "/Users/me"), { entries: [{ name: "archive", dir: true, size: null }, { name: "notes.txt", dir: false, size: 3 }], more: false, error: null, loading: false });
f.open.add("archive");
f.reading = true;
await f.load("archive", f.seq);
f.reading = false;
f.sift();
root = f.render(cx);
eq(byId(root, "files-tree").children.slice(0, 3).map((c) => text(c.__node)), ["archive", "The first 1000 are listed: find by name for the rest", "set-01"], "a folder of more than are read: the note first under its row");
shownPanel(true);

// A Windows computer without sh: its folders are read with PowerShell.
globalThis.__platform = "windows";
globalThis.__nosh = true;
globalThis.__powershell = (path) => (path === "C:/work" ? { code: 0, stdout: "C:/work\0C:/Users/me\0\0d\0site\0f\0build log.txt\0\0-rw-r--r-- 1 0 0 8812 Jan 1 00:00 build log.txt\n", stderr: "" } : { code: 1, stdout: "", stderr: "Get-Item : Cannot find path 'C:\\nope' because it does not exist.\n" });
ASKS.length = 0;
f.goTo(null, "C:/work", true, cx);
await settled();
await settled();
root = f.render(cx);
eq([byId(root, "files-tree").children.filter((c) => c?.__node?.id?.startsWith("files-C:/work/")).map((c) => c.__node.id.slice(14)), f.top.home], [["site", "build log.txt"], "C:/Users/me"], "the folder read with PowerShell when there is no sh");
const ps = ASKS.find((a) => a[1] === "powershell");
eq([ps[2].slice(0, 3), /'C:\/work'$/.test(ps[2][3])], [["-NoProfile", "-NonInteractive", "-Command"], true], "its path a literal at the end of the script");
eq(carryOf("files-C:/work/build log.txt"), [["C:\\work\\build log.txt"], { on: null }], "a Windows path is dragged as Windows writes it");
eq(text(byId(root, "files-way")).trim(), "C: work", "the way down starts at the drive");
f.goTo(null, "C:/nope", true, cx);
await settled();
await settled();
eq(text(byId(f.render(cx), "files-tree")).trim(), "Get-Item : Cannot find path 'C:\\nope' because it does not exist.", "a folder that can't be read says why, in one line");
// No git and no sh there: a find goes through the files of the open folders, and says so.
globalThis.__nogit = true;
f.goTo(null, "C:/work", true, cx);
await settled();
await settled();
f.seek("bui", cx);
await settled();
eq([found(), text(byId(f.render(cx), "files-found")).endsWith("Only the open folders were searched: this computer has no sh")], [["build log.txt"], true], "no git and no sh: the files of the open folders, and it says so");
f.clear(cx, true);
delete globalThis.__nogit;
delete globalThis.__platform;
delete globalThis.__nosh;
delete globalThis.__powershell;

// A panel that comes on show while Herdr's window is not in front reads its folder at once, git
// too, once. The looks that repeat wait for the window; the button reads whatever its state.
{
  const turning = (root) => icons(byId(root, "files-tree")).includes("ring");
  globalThis.__inactive = true;
  shownPanel(false);
  f.dirs.clear();
  ASKS.length = 0;
  f.goTo(null, `${API}/tests`, true, cx);
  await settled();
  root = f.render(cx);
  eq([reads(), gits(), f.owed, turning(root), tree(root)], [[], [], true, false, []], "out of sight: nothing read, and no turning mark, since nothing is being read");
  shownPanel(true);
  root = f.render(cx);
  eq([f.owed, f.reading, turning(root)], [false, true, true], "on show, the draw itself starts the read, and the mark turns while it runs");
  await settled();
  await settled();
  root = f.render(cx);
  eq([reads(), gits(), turning(root), tree(root)], [[`${API}/tests`], ["rev-parse", "status"], false, ["tests/fixtures", "tests/test_import.py", "tests/test_legacy.py"]],
    "the folder and git read once, with the window behind, and the rows on show");
  ASKS.length = 0;
  f.pollAt = 0;
  f.dirtyAt = Date.now();
  f.watchAt = 0;
  for (let n = 0; n < 3; n++) { f.tick(cx); f.render(cx); }
  await settled();
  eq(reads().length, 0, "no second read while the window is behind: not the poll, not a change told of");
  click(f.render(cx), "files-refresh");
  await settled();
  await settled();
  eq([reads(), gits()], [[`${API}/tests`], ["rev-parse", "status"]], "the button reads, whatever the window's state");
  ASKS.length = 0;
  shownPanel(false);
  f.tick(cx);
  f.tick(cx);
  await settled();
  eq([reads().length, f.owed], [0, true], "out of sight again: nothing read, a read owed");
  shownPanel(true);
  f.tick(cx);
  await settled();
  await settled();
  eq(reads(), [`${API}/tests`], "on show again, read once, the window still behind");
  delete globalThis.__inactive;
  ASKS.length = 0;
  f.pollAt = 0;
  f.tick(cx);
  await settled();
  await settled();
  eq(reads().length, 1, "with the window in front again, the looks go on");
  // An open folder not read yet, with no read under way, has its chevron, not the mark; one
  // being fetched turns.
  f.open.add("fixtures");
  f.sift();
  root = f.render(cx);
  eq([icons(byId(root, id("tests/fixtures")))[0], f.reading], ["chevron-down", false], "an open folder not read, nothing reading it: no turning mark");
  f.fetch(["fixtures"], cx);
  f.sift();
  eq(icons(byId(f.render(cx), id("tests/fixtures")))[0], "ring", "being read: it turns");
  await settled();
  eq(icons(byId(f.render(cx), id("tests/fixtures")))[0], "chevron-down", "read: it stops");
}

// Picking, as in the transfer window: a click, Shift and Cmd clicks, sweeps, carries, the keys,
// the right press, and what keeps what is picked or lets it go.
{
  f.goTo(null, API, false, cx);
  await settled();
  await settled();
  f.open = new Set(["tests"]);
  f.fetch(["tests"], cx);
  await settled();
  f.sift();
  f.show(null, cx);
  f.handle.focus();
  const rel = (p) => p.slice(API.length + 1);
  const picks = () => f.pickedPaths().map(rel);
  const tinted = (root = f.render(cx)) => tree(root).filter((r) => byId(root, id(r)).props.bg?.[0] === "#cba6f733");
  const faint = (root = f.render(cx)) => tree(root).filter((r) => byId(root, id(r)).props.opacity?.[0] === 0.5);
  const badge = (root = f.render(cx)) => (byId(root, "files-picked") ? text(byId(root, "files-picked")) : null);
  const iconInk = (r) => { let c = null; walk({ __node: byId(f.render(cx), id(r)) }, (n) => { if (n.kind === "svg" && /\/(file|folder|folder-open)\.svg$/.test(n.arg)) c = n.props.text_color?.[0]; }); return c; };
  const CMD = { platform: true }, CTRL = { control: true }, SHIFT = { shift: true };
  // Where a row is: 26px apart from the top of the tree.
  const Y = (r) => 100 + 26 * tree().indexOf(r);
  const tap = (r, keys = {}) => { down(id(r), keys, { x: 980, y: Y(r) }); up(id(r)); };
  eq([tree(), picks(), badge()], [["fixtures", "src", "tests", "tests/fixtures", "tests/test_import.py", "tests/test_legacy.py", ".venv", "import.py", "README.md", "stock-2026-11.parquet", "suppliers.csv", ".env"], [], null], "the tree, with nothing picked and no count");
  // A click: that row alone, and what a click does.
  tap("import.py");
  eq([picks(), tinted(), f.file, rel(f.anchor), badge()], [["import.py"], ["import.py"], `${API}/import.py`, "import.py", null], "a click picks the row alone, tinted as in the transfer window, and shows the file");
  eq(iconInk("import.py"), T.accent, "the file on show has its icon in the accent");
  // Shift-click: every row on show from the last one clicked. Nothing opens, closes or shows.
  tap("tests/fixtures", SHIFT);
  eq([picks(), f.file, [...f.open], rel(f.anchor)], [["tests/fixtures", "tests/test_import.py", ".venv", "import.py"], `${API}/import.py`, ["tests"], "import.py"], "Shift-click: every row on show from the last one clicked to it, a deleted file's row left out, and nothing opens, closes or shows");
  let root = f.render(cx);
  eq([badge(root), byId(root, "files-picked").props.border_color[0], byId(root, "files-picked").props.text_color[0]], ["4", T.accent, T.accent], "more than one picked: their number in the head, in the accent");
  eq(iconInk("tests/test_import.py"), T.dim, "a picked file that is not on show keeps its icon's own color");
  // Cmd-click, or Ctrl-click: one more, or one fewer. Nothing opens or shows.
  tap("README.md", CMD);
  tap(".venv", CMD);
  tap("src", CTRL);
  eq([picks(), f.file, [...f.open], rel(f.anchor)], [["src", "tests/fixtures", "tests/test_import.py", "import.py", "README.md"], `${API}/import.py`, ["tests"], "src"], "Cmd-click adds a row or takes one away, Ctrl-click too, and nothing opens or shows");
  // Shift with Cmd: added to what is picked.
  tap("fixtures");
  tap(".env", CMD);
  tap("README.md", { shift: true, platform: true });
  eq(picks(), ["fixtures", "README.md", "stock-2026-11.parquet", "suppliers.csv", ".env"], "Shift with Cmd: every row from the last one clicked, added to what is picked");
  eq(inkOf(f.render(cx), ".env"), T.fore, "a picked dot name is drawn bright");
  // A press on one of several picked keeps them while the button is down: any one of them can
  // carry them all. Let go in place, it is picked alone.
  down(id("README.md"), {}, { x: 980, y: Y("README.md") });
  eq(picks().length, 5, "a press on one of several picked keeps them while the button is down");
  up(id("README.md"));
  eq([picks(), f.file], [["README.md"], `${API}/README.md`], "let go in place: that row alone, and the click does what it does");
  // A Cmd press held and moved sweeps nothing.
  down(id("src"), CMD, { x: 980, y: Y("src") });
  over([id("tests"), "files-tree"], { x: 980, y: Y("tests") });
  eq([picks(), f.hold], [["src", "README.md"], null], "a press with Cmd held and moved: no sweep");
  up();

  // A sweep down from a row: every row from the held one to the one under the pointer.
  const y0 = Y("fixtures");
  down(id("fixtures"), {}, { x: 980, y: y0 });
  over([], { x: 981, y: y0 + 3 });
  eq([picks(), f.hold.kind, sources()], [["fixtures"], null, []], "held, under 5px: the row pressed, alone, and no source of paths");
  over([id("src"), "files-tree"], { x: 981, y: Y("src") });
  eq([picks(), f.hold.kind], [["fixtures", "src"], "sweep"], "moved down first: a sweep");
  over([id("tests/fixtures"), "files-tree"], { x: 982, y: Y("tests/fixtures") });
  eq([picks(), rel(f.cursor)], [["fixtures", "src", "tests", "tests/fixtures"], "tests/fixtures"], "every row on the way, and the outline on the row reached");
  over([id("tests/test_legacy.py"), "files-tree"], { x: 982, y: Y("tests/test_legacy.py") });
  eq(picks(), ["fixtures", "src", "tests", "tests/fixtures"], "over a deleted file's row: nothing more, since it can't be picked");
  over([id("src"), "files-tree"], { x: 982, y: Y("src") });
  eq([picks(), sources(), faint()], [["fixtures", "src"], [], []], "back up: fewer, no row a source of paths and none faint");
  over([id("fixtures"), "files-tree"], { x: 982, y: y0 });
  const opened = [...f.open];
  up(id("fixtures"));
  eq([picks(), [...f.open], f.file], [["fixtures"], opened, `${API}/README.md`], "back on the row it began on and let go there: that row picked, and no click (the folder did not open)");
  // A sweep up: the rows in the order on show.
  down(id("README.md"), {}, { x: 980, y: Y("README.md") });
  over([id("import.py"), "files-tree"], { x: 980, y: Y("import.py") });
  over([id(".venv"), "files-tree"], { x: 980, y: Y(".venv") });
  up();
  eq([picks(), f.file], [[".venv", "import.py", "README.md"], `${API}/README.md`], "a sweep up: the rows in the order on show");
  key("up", undefined, SHIFT);
  eq([picks(), rel(f.cursor)], [["tests/test_import.py", ".venv", "import.py", "README.md"], "tests/test_import.py"], "Shift with Up after it: one more, from where the sweep began");
  // From the tree's empty part: it lets go, and held and moved up it sweeps from the last row.
  down("files-blank", {}, { x: 980, y: 600 });
  eq([picks(), f.anchor], [[], null], "a press on the tree's empty part lets go of what is picked");
  over(["files-blank", "files-tree"], { x: 980, y: 590 });
  over([id("suppliers.csv"), "files-tree"], { x: 980, y: Y("suppliers.csv") });
  eq(picks(), ["suppliers.csv", ".env"], "held and moved up over the rows: swept from the last one");
  over([id("README.md"), "files-tree"], { x: 980, y: Y("README.md") });
  eq(picks(), ["README.md", "stock-2026-11.parquet", "suppliers.csv", ".env"], "and on");
  over([], { x: 700, y: 400 });
  eq([f.hold?.kind, sources()], ["sweep", []], "a sweep from the empty part stays a sweep beside the panel");
  up();
  down("files-blank", SHIFT, { x: 980, y: 600 });
  eq([picks().length, f.hold], [4, null], "with Shift or Cmd held, a press there does nothing");
  up();

  // A carry of a row that was not picked: sideways first.
  f.show(null, cx);
  down(id("import.py"), {}, { x: 980, y: Y("import.py") });
  eq([picks(), sources()], [["import.py"], []], "a press on a row not picked: that row alone, and no source of paths yet");
  over([id("import.py"), "files-tree"], { x: 984, y: Y("import.py") + 1 });
  eq(sources(), [], "under 5px: nothing yet");
  over([id("import.py"), "files-tree"], { x: 988, y: Y("import.py") + 1 });
  eq([f.hold.kind, sources(), faint()], ["carry", [[id("import.py"), [`${API}/import.py`], { on: null }]], ["import.py"]], "sideways first: a carry; the held row alone is a source of its path, for Herdr's drag, and faint in its place");
  over([], { x: 500, y: 300 });
  eq(sources().length, 1, "still, over a terminal");
  up();
  eq([sources(), faint(), picks(), f.file], [[], [], ["import.py"], null], "let go: no source and nothing faint, the row still picked, and nothing shown");
  // Released on its own row before Herdr's drag began, gpui still says it was clicked.
  down(id("README.md"), {}, { x: 980, y: Y("README.md") });
  over([id("README.md")], { x: 992, y: Y("README.md") });
  up(id("README.md"));
  eq([f.file, picks()], [null, ["README.md"]], "a carry let go on its own row is no click");
  // A row picked before the press carries every picked row, whichever way it moves.
  tap("src", CMD);
  tap("import.py", CMD);
  root = f.render(cx);
  eq(sources(root), [], "picked rows at rest: still no source of paths");
  down(id("README.md"), {}, { x: 980, y: Y("README.md") });
  over([id("README.md")], { x: 980, y: Y("README.md") + 3 });
  eq(sources(), [], "pressed, under 5px: none yet");
  over([id("README.md")], { x: 980, y: Y("README.md") + 6 });
  eq([f.hold.kind, picks(), sources(), faint()], ["carry", ["src", "import.py", "README.md"], [[id("README.md"), [`${API}/src`, `${API}/import.py`, `${API}/README.md`], { on: null }]], ["src", "import.py", "README.md"]],
    "moved down, from a row picked before the press: a carry of every picked path, in the order on show, all of them faint");
  up();
  eq([picks(), sources()], [["src", "import.py", "README.md"], []], "let go: they stay picked");
  // A sweep from a row that leaves the panel: that row alone is carried.
  down(id("fixtures"), {}, { x: 980, y: Y("fixtures") });
  over([id("src"), "files-tree"], { x: 980, y: Y("src") });
  eq(picks(), ["fixtures", "src"], "a sweep");
  over([], { x: 880, y: Y("src") });
  eq([f.hold.kind, picks(), sources()], ["carry", ["fixtures"], [[id("fixtures"), [`${API}/fixtures`], { on: null }]]], "out of the panel: the row it began on carried alone, the rows swept let go");
  up();
  // A move without the button ends a hold whose release was not heard.
  down(id("import.py"), {}, { x: 980, y: Y("import.py") });
  over([], { x: 995, y: Y("import.py") });
  eq(sources().length, 1, "a carry");
  over([], { x: 600, y: 300 }, null);
  eq([f.hold, sources(), faint()], [null, [], []], "a move without the button: the hold is over, nothing a source or faint");
  // The arrows: Shift with Up or Down picks from the last one clicked to the outline.
  f.letGo();
  f.cursor = `${API}/import.py`;
  key("down", undefined, SHIFT);
  eq([picks(), rel(f.cursor)], [["import.py", "README.md"], "README.md"], "Shift with Down, nothing clicked: from the outline's row to the row it reaches");
  key("down", undefined, SHIFT);
  eq(picks(), ["import.py", "README.md", "stock-2026-11.parquet"], "again: one more");
  key("up", undefined, SHIFT);
  eq(picks(), ["import.py", "README.md"], "Shift with Up: one fewer");
  key("down");
  eq([picks(), rel(f.cursor)], [["import.py", "README.md"], "stock-2026-11.parquet"], "Down alone moves the outline, and what is picked stays");
  tap(".venv");
  key("down");
  key("down");
  key("down", undefined, SHIFT);
  eq([picks(), rel(f.cursor)], [[".venv", "import.py", "README.md", "stock-2026-11.parquet"], "stock-2026-11.parquet"], "after a click, Shift with the arrows picks from the row clicked");
  key("enter");
  eq([picks(), f.file], [["stock-2026-11.parquet"], `${API}/stock-2026-11.parquet`], "Enter takes the outline's row as a click: picked alone, and shown");
  // Esc: the file on show goes first, then what is picked.
  tap("README.md", CMD);
  key("escape");
  eq([f.file, picks()], [null, ["README.md", "stock-2026-11.parquet"]], "Esc: the file on show closes first, what is picked stays");
  key("escape");
  eq(picks(), [], "Esc again lets go of what is picked");
  const was = stopped;
  key("escape");
  eq(stopped, was, "and with nothing left, Esc goes on to Herdr");
  // The right press.
  const right = (target, at = { x: 980, y: 100 }) => byId(f.render(cx), target).handlers["on_mouse_down:right"]({ button: "right", click_count: 1, position: at, modifiers: {} }, cx);
  tap("import.py");
  tap("suppliers.csv", CMD);
  right(id("README.md"));
  eq([picks(), f.menu.kind, f.menu.path, f.menu.items.map((x) => x.rel)], [["README.md"], "file", `${API}/README.md`, ["README.md"]], "a right press on a row not picked: that row alone, and its menu");
  f.dismiss();
  tap("import.py");
  tap("README.md", CMD);
  tap("suppliers.csv", CMD);
  right(id("README.md"));
  eq([picks(), f.menu.kind, f.menu.items.map((x) => x.rel)], [["import.py", "README.md", "suppliers.csv"], "many", ["import.py", "README.md", "suppliers.csv"]],
    "on one of several picked: they stay picked, and the menu is about all of them, in the order on show");
  f.dismiss();
  right("files-tree");
  eq([picks(), f.menu.kind], [[], "top"], "on the tree's empty part: the folder on show's menu, and nothing picked any more, as at a left press there");
  f.dismiss();
  tap("import.py");
  tap("README.md", CMD);
  byId(f.render(cx), "files-way").handlers["on_mouse_down:right"]({ button: "right", position: { x: 1, y: 1 }, modifiers: {} }, cx);
  eq([picks(), f.menu.kind], [["import.py", "README.md"], "top"], "on the way down: the folder on show's menu, and what is picked stays");
  f.dismiss();

  // What keeps a pick: a read that no longer finds a row lets it go, the rest stays.
  tap("import.py");
  tap("README.md", CMD);
  tap("tests/test_import.py", CMD);
  globalThis.__exec = (command, args) => (command === "sh" && String(args[1]).startsWith(`set -- '${API}'\n`)
    ? { code: 0, stdout: globalThis.__list(null, API).replace("f\0README.md\0", "").replace(/\n[^\n]*README\.md/, ""), stderr: "" } : null);
  f.refresh(cx, true);
  await settled();
  await settled();
  eq([tree().includes("README.md"), picks()], [false, ["tests/test_import.py", "import.py"]], "read again without one of the rows picked: that one is let go, the rest stays");
  delete globalThis.__exec;
  f.refresh(cx, true);
  await settled();
  await settled();
  eq([tree().includes("README.md"), picks()], [true, ["tests/test_import.py", "import.py"]], "read again with it there: what was picked stays as it was");
  // A folder that closes lets go of what was picked in it.
  click(f.render(cx), "files-fold");
  eq(picks(), ["import.py"], "folded: what was picked in the folders that closed is let go");
  // A rename takes its pick along, and a delete lets it go.
  tap("import.py");
  f.moved(`${API}/import.py`, `${API}/import2.py`, cx);
  eq([[...f.picked], f.anchor], [[`${API}/import2.py`], `${API}/import2.py`], "renamed: the pick follows the new name");
  f.moved(`${API}/import2.py`, `${API}/import.py`, cx);
  tap("README.md", CMD);
  f.forget(`${API}/README.md`, cx);
  eq(picks(), ["import.py"], "deleted: let go");

  // The files found: picked by the same rules, over the list on show.
  tap("README.md");
  f.seek("imp", cx);
  await settled();
  const g = (r) => `files-g-${r}`;
  const Yg = (r) => 100 + 26 * found().indexOf(r);
  const tapg = (r, keys = {}) => { down(g(r), keys, { x: 980, y: Yg(r) }); up(g(r)); };
  eq([found(), picks()], [["import.py", "src/importer.py", "tests/test_import.py"], ["README.md"]], "a find: what was picked in the tree stays picked, out of sight");
  tapg("src/importer.py", CMD);
  eq([picks(), badge()], [["src/importer.py", "README.md"], "2"], "Cmd-click on a file found: one more, counted with the one out of sight");
  eq(byId(f.render(cx), g("src/importer.py")).props.bg?.[0], "#cba6f733", "tinted as in the tree");
  tapg("tests/test_import.py", SHIFT);
  eq(picks(), ["src/importer.py", "tests/test_import.py"], "Shift-click: over the files found, in their order, in place of what was picked");
  down(g("import.py"), {}, { x: 980, y: Yg("import.py") });
  over([g("src/importer.py"), "files-found"], { x: 980, y: Yg("src/importer.py") });
  up();
  eq(picks(), ["import.py", "src/importer.py"], "a sweep over the files found");
  down(g("src/importer.py"), {}, { x: 980, y: Yg("src/importer.py") });
  over([], { x: 990, y: Yg("src/importer.py") });
  eq(sources(), [[g("src/importer.py"), [`${API}/import.py`, `${API}/src/importer.py`], { on: null }]], "carried from a file found: every path picked");
  up();
  tapg("tests/test_import.py");
  eq([picks(), f.file, f.open.has("tests")], [["tests/test_import.py"], `${API}/tests/test_import.py`, true], "a click on a file found: that file alone, shown, and its folder open in the tree");
  tapg("src/importer.py", CMD);
  f.seek("test", cx);
  eq(picks(), ["tests/test_import.py"], "found no more and not in the tree (its folder is closed): let go");
  key("escape");
  eq([f.find, picks()], ["", ["tests/test_import.py"]], "Esc empties the find; a file picked there whose row is in the tree stays picked");
  f.seek("importer", cx);
  f.finder.submit(cx);
  await settled();
  eq(picks(), ["src/importer.py"], "Enter in the find: the first file found, picked alone as a click would");
  f.clear(cx, true);

  // Going elsewhere lets go of everything picked: a double-click on a folder, a file's path typed.
  tap("import.py");
  tap("README.md", CMD);
  down(id("tests"), {}, { x: 980, y: Y("tests") });
  up(id("tests"));
  down(id("tests"), {}, { x: 980, y: Y("tests") }, 2);
  up(id("tests"), 2);
  await settled();
  await settled();
  eq([f.top.path, picks(), f.anchor, f.hold], [`${API}/tests`, [], null, null], "a double-click on a folder still goes into it, and what was picked stays with the folder left");
  f.edit(f.top.path, cx, true);
  f.address.type(`${API}/README.md`, cx);
  f.address.submit(cx);
  await settled();
  await settled();
  await settled();
  eq([f.top.path, picks()], [API, ["README.md"]], "a file's path typed: that file picked alone, as a click would");
}

// The menu about several picked rows: what it is about, its rows and words, Copy paths, Delete
// of several with its busy rows and its notice, New file's place, the files found, and what a
// copy under way keeps from being renamed or removed, for one thing and for several.
{
  Object.assign(LOCAL, { trash: "trash", show: "open", known: Promise.resolve(), done: true });
  const CMD = { platform: true };
  f.goTo(null, API, false, cx);
  await settled();
  await settled();
  f.open = new Set(["tests"]);
  f.fetch(["tests"], cx);
  await settled();
  f.sift();
  f.show(null, cx);
  f.handle.focus();
  const rel = (p) => p.slice(API.length + 1);
  const picks = () => f.pickedPaths().map(rel);
  const Y = (r) => 100 + 26 * tree().indexOf(r);
  const tap = (r, keys = {}) => { down(id(r), keys, { x: 980, y: Y(r) }); up(id(r)); };
  const right = (target) => byId(f.render(cx), target).handlers["on_mouse_down:right"]({ button: "right", click_count: 1, position: { x: 980, y: 100 }, modifiers: {} }, cx);
  const bodies = () => CALLS.filter((c) => c[0] === "notify").map((c) => [c[1].title, c[1].body ?? null]);
  // The fake machine's answers: what each thing is (one script for one, one for several), and
  // what a removal of several says, held back while `removing` is pending.
  const DIRS = ["fixtures", "src", "tests", "tests/fixtures", ".venv"];
  const kindOf = (r) => (DIRS.includes(r) ? "d" : "f");
  const words = (script) => [...String(script).split("\n")[0].matchAll(/'((?:[^']|'"'"')*)'/g)].map((m) => m[1].replace(/'"'"'/g, "'"));
  const removals = [], renames = [];
  let removing = null, refuse = new Set();
  globalThis.__exec = (command, args) => {
    const script = String(args?.[1] ?? "");
    if (command !== "sh") return undefined;
    if (script.includes('printf "%s\\0" "$k"')) return { code: 0, stdout: words(script).slice(1).map((r) => `${kindOf(r)}\0`).join(""), stderr: "" };
    if (/echo gone; fi$/.test(script)) return { code: 0, stdout: `${kindOf(words(script)[1])}\n`, stderr: "" };
    if (script.includes('mv -- "$p" "$q"')) { renames.push(words(script)); return { code: 0, stdout: "", stderr: "" }; }
    if (script.includes("t=$1 m=$2")) {
      const w = words(script);
      removals.push(w);
      const pairs = [];
      for (let k = 2; k < w.length; k += 2) pairs.push(w[k]);
      const said = { code: 0, stdout: pairs.map((r) => (refuse.has(r) ? `1\0rm: cannot remove '${r}': Permission denied\0` : "0\0\0")).join(""), stderr: "" };
      return removing ? removing.then(() => said) : said;
    }
    return undefined;
  };
  // A folder, a file inside it and another file, picked; the menu about the three.
  tap("README.md");
  tap("tests", CMD);
  tap("tests/test_import.py", CMD);
  ASKS.length = 0;
  right(id("tests/test_import.py"));
  let m = f.menu;
  eq([m.kind, m.items.map((x) => [x.rel, x.dir]), m.rows.map((r) => r.label), m.copy.split("\n")],
    ["many", [["tests", true], ["tests/test_import.py", false], ["README.md", false]], ["New file", "New folder", "Copy paths", "Delete 3 items"], [`${API}/tests`, `${API}/tests/test_import.py`, `${API}/README.md`]],
    "a right press on one of several picked: the menu is about all of them in the order on show, a folder and a file inside it among them, with the transfer window's rows; Copy paths has every path, one a line");
  let root = f.render(cx);
  eq(["tests", "tests/test_import.py", "README.md", "import.py"].map((r) => byId(root, id(r)).props.border_color?.[0]), [T.accent, T.accent, T.accent, undefined], "every row it is about keeps the accent outline");
  eq(tipOf(root, "files-type"), null, "while a menu is open, the box beside the way down has no hover words, which Herdr would leave over the menu");
  // Its parts open the menu of the folder on show at a right-click too.
  const parts = (root) => { const all = []; walk(root, (n) => { if (/^files-c\d+$/.test(n.id ?? "")) all.push(n.props.tooltip?.[0] ?? null); }); return all; };
  eq([parts(root).length > 1, parts(root).filter(Boolean)], [true, []], "nor has any part of the way down");
  await settled();
  eq([m.items.map((x) => x.what), ASKS.filter((a) => a[1] === "sh" && String(a[2][1]).includes('printf "%s\\0" "$k"')).length], [["d", "f", "f"], 1], "each thing looked at, by one script for all");
  eq(deleteWords(m), { ready: true, how: "trash", label: "Again to move all 3 to the Trash" }, "the red row's words, as the transfer window's for several");
  // Delete, chosen twice: the rows are busy until the script answers.
  f.dismiss();
  eq(tipOf(f.render(cx), "files-type"), "Type a path", "and has them again once it is closed");
  eq([parts(f.render(cx)).every(Boolean), parts(f.render(cx)).at(-1)], [true, "Read this folder again"], "and so have the parts of the way down");
  CALLS.length = 0;
  let answer;
  removing = new Promise((r) => { answer = r; });
  refuse = new Set(["README.md"]);
  const doing = f.perform(m, { verb: "delete", how: "trash", what: m.items.map((x) => x.what) }, cx);
  await settled();
  root = f.render(cx);
  eq(removals.at(-1), [API, "trash", "tests", "d", "README.md", "f"], "removed by one script, as the red row said; the file inside the folder is not asked for, as the folder takes it");
  eq([["tests", "tests/test_import.py", "README.md"].map((r) => byId(root, id(r)).props.opacity?.[0]), Boolean(byId(root, id("README.md")).handlers["on_mouse_down:left"]), Boolean(byId(root, id("README.md")).handlers["on_mouse_down:right"])],
    [[0.6, 0.6, 0.6], false, false], "the rows being removed are busy: faint, and they take no press");
  answer();
  await doing;
  await settled();
  await settled();
  eq(bodies(), [["2 of 3 were deleted", "README.md: rm: cannot remove 'README.md': Permission denied."]], "one notice, the transfer window's: how many went, and the one that did not, with why");
  eq([picks(), f.busy.size, f.open.has("tests")], [["README.md"], 0, false], "what went is forgotten and picked no more, the file inside the folder too; what stayed stays picked");
  removing = null;
  refuse = new Set();
  // New file and New folder from a menu about several: where they would be made for the row
  // pressed alone.
  tap("tests");
  await settled();
  tap("README.md", CMD);
  tap("tests/test_import.py", CMD);
  right(id("tests/test_import.py"));
  m = f.menu;
  f.dismiss();
  await f.perform(m, { verb: "file" }, cx);
  eq([m.kind, f.naming?.verb, f.naming?.dir], ["many", "file", `${API}/tests`], "pressed on a file of several: a new file in that file's folder");
  f.unname(cx);
  right(id("README.md"));
  m = f.menu;
  f.dismiss();
  await f.perform(m, { verb: "folder" }, cx);
  eq([f.naming?.verb, f.naming?.dir], ["folder", API], "on a file of the folder on show: in the folder on show");
  f.unname(cx);
  right(id("tests"));
  m = f.menu;
  f.dismiss();
  await f.perform(m, { verb: "file" }, cx);
  eq(f.naming?.dir, `${API}/tests`, "on a folder: in it");
  f.unname(cx);
  // The files found: a menu about several of them, with a file picked in the tree, out of sight.
  tap("README.md");
  f.seek("imp", cx);
  await settled();
  const g = (r) => `files-g-${r}`;
  const Yg = (r) => 100 + 26 * found().indexOf(r);
  const tapg = (r, keys = {}) => { down(g(r), keys, { x: 980, y: Yg(r) }); up(g(r)); };
  tapg("src/importer.py", CMD);
  tapg("tests/test_import.py", CMD);
  right(g("tests/test_import.py"));
  m = f.menu;
  root = f.render(cx);
  eq([m.kind, m.from, m.items.map((x) => x.rel), [g("src/importer.py"), g("tests/test_import.py"), g("import.py")].map((x) => byId(root, x).props.border_color?.[0])],
    ["many", "found", ["src/importer.py", "tests/test_import.py", "README.md"], [T.accent, T.accent, undefined]],
    "among the files found: the menu is about the ones picked there, and the one picked in the tree that the find hides, as the count says; only the rows it is about are outlined");
  await settled();
  eq(deleteWords(m).label, "Again to move all 3 to the Trash", "and its red row counts it too");
  f.dismiss();
  f.clear(cx, true);
  // A copy under way writes into tests: tests is neither removed nor renamed, and says so.
  SHARED["glyph.copies"] = [{ id: "t97", from: null, to: null, dir: `${API}/tests`, name: "fixtures", n: 1, at: Date.now() }];
  tap("README.md");
  tap("tests", CMD);
  right(id("tests"));
  m = f.menu;
  await settled();
  eq([m.items.map((x) => x.rel), m.items.map((x) => x.what), deleteWords(m).label], [["tests", "README.md"], [{ why: "a copy under way writes into it", label: "A copy under way writes into it" }, "f"], "Again to move 1 to the Trash. tests stays: a copy under way writes into it"],
    "the red row says which stays and why, before the second choice");
  f.dismiss();
  CALLS.length = 0;
  removals.length = 0;
  await f.perform(m, { verb: "delete", how: "trash", what: m.items.map((x) => x.what) }, cx);
  await settled();
  eq([removals.map((w) => w.slice(1)), bodies()], [[["trash", "README.md", "f"]], [["1 of 2 were deleted", "tests: a copy under way writes into it."]]], "only the other one is removed, and the notice says why the first stayed");
  // One thing alone: its menu says so, and so does its Delete, chosen before the copy started.
  tap("tests/fixtures");
  right(id("tests/fixtures"));
  m = f.menu;
  await settled();
  eq([m.kind, m.what, deleteWords(m)], ["dir", { why: "a copy under way writes it", label: "A copy under way writes it" }, { ready: true, how: "none", label: "A copy under way writes it" }], "one thing a copy writes: the red row says so, and does nothing");
  f.dismiss();
  CALLS.length = 0;
  ASKS.length = 0;
  removals.length = 0;
  await f.remove({ ...m, items: undefined }, { verb: "delete", how: "trash", what: "d" }, cx);
  await settled();
  eq([removals.length, ASKS.some((a) => a[1] === "sh" && /rm -r -- "\$p"/.test(String(a[2][1]))), bodies()], [0, false, [["fixtures could not be deleted", "a copy under way writes it"]]], "a Delete chosen before the copy began: nothing run, and the notice says why");
  CALLS.length = 0;
  f.renameTo({ verb: "rename", path: `${API}/tests`, dir: API, name: "tests", kind: "dir", since: 0, bad: false, busy: false }, "tests2", cx);
  await settled();
  await settled();
  eq([renames.length, bodies(), f.busy.size], [0, [["tests is not renamed", "A copy under way writes into it."]], 0], "and a rename of what a copy writes into: nothing renamed, and why");
  delete SHARED["glyph.copies"];
  f.renameTo({ verb: "rename", path: `${API}/README.md`, dir: API, name: "README.md", kind: "file", since: 0, bad: false, busy: false }, "README2.md", cx);
  await settled();
  await settled();
  eq(renames.map((w) => w.slice(1, 3)), [["README.md", "README2.md"]], "with no copy under way, renamed");
  delete globalThis.__exec;
}

// The panel goes: its timer and its watch end, and the file's text is let go.
f.goTo(null, API, false, cx);
await settled();
f.show(`${API}/import.py`, cx);
await settled();
const last = code().arg, w = WATCHES.at(-1), t = tasks[0];
f.gone();
eq([t.cancelled, w.cancelled, last.released, tasks.length], [true, true, true, 1], "gone: the one repeating timer and the watch ended, the file let go");
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
