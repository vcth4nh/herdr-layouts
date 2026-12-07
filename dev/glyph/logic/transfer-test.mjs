// The transfer window, what copy.js builds and reads, and the bar's part in a copy.
// Run: ACTIVE=sp2 sh logic/run.sh transfer-test.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Transfer } from "./transfer.mjs";
import { Bar } from "./bar.mjs";
import { LIST, readerArgs, parse, scpArgs, bytes, settle, reach, hops, hopFor, directArgs, meter, listing, NO_SH, plain, drive, base, join } from "./copy.mjs";
import { byId, walk, focusHandle, FOCUS } from "./kit-stub.mjs";
import { CALLS, ASKS, SHARED, spaces, terminals, asWindows, pathOf } from "./herdr-fake.mjs";

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
let drawn = 0; // how often the mod asked to be drawn again
let stopped = 0; // how many presses the mod kept to itself
let held = 0; // how often the mod took the keyboard
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
const timers = [], waits = []; // what timer.after was given: what to do, and in how many ms
const tasks = []; // what timer.every gave back
const cx = {
  notify() { drawn += 1; }, stop_propagation() { stopped += 1; }, spawn(fn) { return Promise.resolve().then(() => fn(cx)); },
  // A timer that repeats is a Task, which the test sees: how often and whether it was ended.
  timer: { every(ms) { const t = { ms, cancelled: false, cancel() { this.cancelled = true; } }; tasks.push(t); return t; }, after(ms, fn) { timers.push(fn); waits.push(ms); } }, focus_handle: () => focusHandle(() => { held += 1; }),
};
FOCUS.cx = cx;
const settled = () => new Promise((r) => setTimeout(r, 10));
const runs = () => CALLS.filter((c) => c[0] === "run").map((c) => [c[1], c[2]]);
const said = () => CALLS.filter((c) => c[0] === "notify").map((c) => [c[1].level, c[1].title]);
const asked = (verb) => ASKS.filter((a) => a[0] === "hc" && a[1][0] === verb).map((a) => a[1]);
// The folders read: a machine's sh asked for a listing (not what ssh is asked about another machine).
// The path asked for, which copy.js sets in the script (readerArgs), is put where it would be
// as an argument: a[2][3].
const reads = () => ASKS.filter((a) => a[0] === "exec" && a[1] === "sh" && !String(a[2][1]).includes("getent")).map((a) => [a[0], a[1], [...a[2], pathOf(a[2][1])], a[3]]);
const under = (node) => { const all = []; const go = (n) => { if (n.id) all.push(n.id); for (const c of n.children) if (c?.__node) go(c.__node); }; go(node); return all; };
const text = (node) => { const out = []; const go = (n) => { for (const c of n.children) { if (typeof c === "string") out.push(c); else if (c?.__node) go(c.__node); } }; go(node); return out.join(" "); };
const icons = (node) => { const out = []; walk({ __node: node }, (n) => { if (n.kind === "svg") out.push(n.arg.split("/").pop().replace(".svg", "")); }); return out; };
// A press on a row or on the empty part of a list: `count` as the app counts presses, the
// keys held, and where in the window. The button stays down until lift().
const CMD = { platform: true }, SHIFT = { shift: true };
const press = (root, id, count = 1, keys = {}, at = { x: 100, y: 100 }) => byId(root, id).handlers["on_mouse_down:left"]({ click_count: count, modifiers: keys, position: at }, cx);
// The pointer moves to a point, as Herdr tells it: first to the window's listener of every
// move in Herdr's window, then to the elements under the pointer (`ids`, innermost first;
// none: beside the transfer window). The left button is held, unless `button` is null.
// `late`: the window's listener hears it last instead. True when the mod redrew.
const step = (root, at, ids = [], button = "left", late = false) => {
  const ev = { position: at, local_position: at, bounds: { x: 0, y: 0, width: 880, height: 560 }, modifiers: {}, ...(button ? { pressed_button: button } : {}) };
  const was = drawn;
  const all = () => byId(root, "transfer").handlers.on_window_mouse_move(ev, cx);
  if (!late) all();
  for (const id of ids) byId(root, id).handlers.on_mouse_move(ev, cx);
  if (late) all();
  return drawn > was;
};
// The same over a row (its id, e0-…), and then its side, or over a side; "transfer": over
// the window between them.
const glide = (root, id, at, button = "left", late = false) => step(root, at, id === "transfer" ? [] : id.startsWith("side") ? [id] : [id, `side${id[1]}`], button, late);
// The left button comes up, as Herdr tells it: to the window's listener of every release in
// Herdr's window, then to the elements under the pointer (none: beside the transfer window).
const release = (root, ids = [], late = false) => {
  const all = () => byId(root, "transfer").handlers["on_window_mouse_up:left"]({ button: "left", click_count: 1, position: { x: 0, y: 0 }, modifiers: {} }, cx);
  if (!late) all();
  for (const id of ids) byId(root, id).handlers["on_mouse_up:left"]({}, cx);
  if (late) all();
};
// The same over a row and what holds it, over a side, or over the window ("transfer").
const lift = (root, id, late = false) => release(root, id === "transfer" ? ["transfer"] : id.startsWith("side") ? [id, "transfer"] : [id, `list${id[1]}`, `side${id[1]}`, "transfer"], late);
// A click on a row: down and up in place. also(): with Cmd held, one more row or one fewer.
const tap = (root, id, keys = {}) => { press(root, id, 1, keys); lift(w.render(), id); };
const also = (root, id) => tap(root, id, CMD);
const click = (root, id) => byId(root, id).handlers.on_click({}, cx);
// The words a hover shows over an element, or null when it has none.
const tipOf = (root, id) => byId(root, id).props.tooltip?.[0] ?? null;
// What the picked rows would do: how many, where to, and how many names are already there.
const planned = () => { const p = w.plan(); return p ? [p.names.length === 1 ? p.names[0] : p.names.length, p.dst.on, p.dst.path, p.clash.length] : null; };
const rows = (root, i) => under(byId(root, `list${i}`)).filter((id) => id.startsWith(`e${i}-`)).map((id) => id.slice(3));

// What a machine's sh prints for a folder, on this computer's own sh and ls, and how it is read.
{
  const dir = mkdtempSync(path.join(tmpdir(), "glyph-list-"));
  mkdirSync(path.join(dir, "sub dir"));
  mkdirSync(path.join(dir, ".cache"));
  mkdirSync(path.join(dir, "empty"));
  const files = [["b10.txt", 5], ["b9.txt", 6], ["a b [1] {x}.txt", 1500], [".env", 3], ["big.bin", 2 * 1024 * 1024], ["-dash", 1], ["it's $HOME *.txt", 7]];
  for (const [n, size] of files) writeFileSync(path.join(dir, n), Buffer.alloc(size));
  // As listing() starts it: the path set at the top of the script.
  const sh = (at) => execFileSync("sh", readerArgs(at), { env: { ...process.env, HOME: dir }, stdio: ["ignore", "pipe", "ignore"] }).toString();
  const got = parse(sh(dir));
  eq([got.path, got.home, got.more], [dir, dir, false], "the folder and home as the machine writes them");
  eq(got.entries.filter((e) => e.dir).map((e) => e.name), ["empty", "sub dir", ".cache"], "folders first, a dot name last");
  eq(got.entries.filter((e) => !e.dir).map((e) => e.name).slice(-1), [".env"], "among the files too");
  eq(got.entries.filter((e) => !e.dir).map((e) => e.name).sort(), files.map((f) => f[0]).sort(), "every file, whatever its name");
  eq(files.map(([n]) => got.entries.find((e) => e.name === n)?.size), files.map((f) => f[1]), "each file's size");
  ok(got.entries.find((e) => e.name === "b9.txt") && got.entries.findIndex((e) => e.name === "b9.txt") < got.entries.findIndex((e) => e.name === "b10.txt"), "numbers in names count as numbers");
  ok(got.entries.filter((e) => e.dir).every((e) => e.size === null), "a folder has no size");
  eq(parse(sh(path.join(dir, "empty"))).entries, [], "an empty folder");
  eq(parse(sh("")).path, dir, "no folder asked: home");
  eq(got.file, null, "a folder's listing names no file");
  // Home as the machine has it: `~` and `~/…` are found by its own sh, not by the window.
  eq([parse(sh("~")).path, parse(sh("~/sub dir")).path, parse(sh("~/")).path], [dir, path.join(dir, "sub dir"), dir], "~ is home there, and ~/… under it");
  // A file's path lists its folder, and names the file.
  const file = parse(sh(path.join(dir, "a b [1] {x}.txt")));
  eq([file.path, file.file, file.entries.length], [dir, "a b [1] {x}.txt", got.entries.length], "a file's path: its folder, all of it, and the file's name");
  eq([parse(sh("~/it's $HOME *.txt")).file, parse(sh("~/-dash")).path], ["it's $HOME *.txt", dir], "a file under ~, whatever its name");
  eq(parse(sh(path.join(dir, "sub dir", ".."))).path, dir, "a way back up is the folder it leads to");
  let code = 0;
  try { sh(path.join(dir, "nope")); } catch (e) { code = e.status; }
  eq(code, 2, "a folder that isn't there ends the listing with 2");
  code = 0;
  try { sh("~/nope"); } catch (e) { code = e.status; }
  eq(code, 2, "and so does one under ~");
  code = 0;
  try { sh(path.join(dir, "b9.txt", "x")); } catch (e) { code = e.status; }
  eq(code, 2, "and a path that goes on past a file");
  // A "\" is part of a name on a Unix machine: only a Windows sh parts folders by it.
  writeFileSync(path.join(dir, "back\\slash"), "x");
  const slash = parse(sh(path.join(dir, "back\\slash")));
  eq([slash.path, slash.file], [dir, "back\\slash"], "a name with a \\ in it is a name");
  // As on Windows, with an sh that can't print a folder with its drive: this sh has no
  // `pwd -W`, so it ends with 3 and says why, in one line.
  let out = "";
  code = 0;
  try { execFileSync("sh", readerArgs(dir), { env: { ...process.env, HOME: dir, OS: "Windows_NT" }, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { code = e.status; out = e.stderr.toString(); }
  eq([code, out], [3, "this sh does not write paths as Windows does, which scp needs\n"], "Windows, and an sh that can't write its paths with their drive: 3, and why");
  // Herdr hands the script to a Windows sh in quotes, where Git's sh reads two backslashes in
  // a row as one: the script has none, a path set in it included.
  eq([/\\\\/.test(readerArgs("C:/Users/me/it's c[1] {x}")[1]), readerArgs("x").length], [false, 3], "the reader's script has no two backslashes in a row, and the path is in it");
  rmSync(dir, { recursive: true, force: true });
}

// What Git's sh on Windows printed for a folder (as LIST has it there, on a Windows 11
// machine, names changed): the folder and home with their drive, and `ls -l` as Git's
// own `ls` writes it.
{
  const out = "C:/work/kites\0C:/Users/me\0\0f\0a file.txt\0d\0sub dir\0\0total 1\n-rw-r--r-- 1 197610 197121 3 Nov 27 12:57 a file.txt\ndrwxr-xr-x 1 197610 197121 0 Nov 27 12:57 sub dir\n";
  const got = parse(out);
  eq([got.path, got.home, got.file, got.entries], ["C:/work/kites", "C:/Users/me", null, [{ name: "sub dir", dir: true, size: null }, { name: "a file.txt", dir: false, size: 3 }]], "a Windows folder, read: its path and home with their drive, and each file's size");
  eq(parse(out.replace("C:/Users/me\0\0", "C:/Users/me\0a file.txt\0")).file, "a file.txt", "and a file's path there names the file");
  // How the window writes a Windows path: with "/", which Windows takes as it takes "\".
  eq([plain("C:\\Users\\me\\a b"), plain("c:\\x"), plain("C:"), plain("C:/x"), plain("/home/me/a\\b"), plain("~\\x"), plain("")], ["C:/Users/me/a b", "c:/x", "C:", "C:/x", "/home/me/a\\b", "~\\x", ""], "plain: a Windows path with /, any other path as it is");
  eq([drive("C:/Users/me"), drive("c:\\x"), drive("C:"), drive("D:/"), drive("/home/me"), drive("C:x"), drive(""), drive("//box/share")], ["C:/", "C:/", "C:/", "D:/", null, null, null, null], "drive: the top of a Windows path's drive, or nothing");
  eq([base("C:\\Users\\me\\a.txt"), base("C:/work/site/"), base("/home/me/a\\b"), base("/")], ["a.txt", "site", "a\\b", ""], "a name at the end of a path: a Windows one cut at either slash, any other at / only");
  eq([join("C:/", "work"), join("C:/work", "site")], ["C:/work", "C:/work/site"], "a name under a Windows folder");
}

// The order of a listing is the order the comparison of two names gave before each name's
// sort key was worked out once: the same names, sorted the old way, come out the same.
{
  const was = (a, b) => {
    const x = a.toLowerCase().match(/\d+|\D+/g) ?? [], y = b.toLowerCase().match(/\d+|\D+/g) ?? [];
    for (let i = 0; i < Math.min(x.length, y.length); i++) {
      if (x[i] === y[i]) continue;
      const both = /^\d/.test(x[i]) && /^\d/.test(y[i]);
      return (both ? Number(x[i]) - Number(y[i]) : 0) || (x[i] < y[i] ? -1 : 1);
    }
    return x.length - y.length || (a < b ? -1 : a > b ? 1 : 0);
  };
  const stems = ["b10", "b9", "B9", "b09", "b010", "a", "A", "a1", "a01", "a1b", "a 1", "a-1", "_a", ".a", ".A", ".b2", "Ölfass", "olive", "été", "z", "Z",
    "x" + "9".repeat(400), "x" + "9".repeat(401), "1e3", "1.5", "007", "7", "README", "readme", "ReadMe.md", "-dash", "~tilde", "日本", "🎉", ""];
  const all = [];
  stems.forEach((a, i) => stems.forEach((b, k) => { if ((i * 7 + k) % 3 === 0) all.push(a + b); }));
  const names = [...new Set(all)].filter(Boolean);
  const out = `/d\0/h\0\0${names.map((n, i) => `${i % 4 ? "f" : "d"}\0${n}\0`).join("")}\0`;
  const dot = (e) => e.name.startsWith(".");
  const want = names.map((name, i) => ({ name, dir: !(i % 4) })).sort((a, b) => Number(b.dir) - Number(a.dir) || Number(dot(a)) - Number(dot(b)) || was(a.name, b.name)).map((e) => e.name);
  eq(parse(out).entries.map((e) => e.name), want, `${names.length} names in the order the old comparison gave`);
}

// The scp a job becomes.
{
  const fleet = [
    { name: "alpha", target: "alpha", via: false }, { name: "bravo", target: "me@bravo.example", via: false },
    { name: "charlie", target: "fly ssh console -a charlie -C", via: true }, { name: "foxtrot", target: "me@10.0.0.7:2222", via: false }, { name: "golf", target: "golf:2222", via: false }, { name: "hotel", target: "hotel:22", via: false },
  ];
  const head = ["scp", "-3", "-r", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20"];
  eq(scpArgs({ from: null, paths: ["/Users/me/a b.txt", "/Users/me/c [1].txt"], to: "alpha", dir: "/home/me/dst [x]" }, fleet),
    [...head, "--", "/Users/me/a b.txt", "/Users/me/c [1].txt", "alpha:/home/me/dst [x]/"], "from here: every path as it is written");
  eq(scpArgs({ from: "alpha", paths: ["/home/me/a[1] {x}*?\\.txt"], to: "bravo", dir: "/srv/in {y}" }, fleet),
    [...head, "--", "alpha:/home/me/a\\[1\\] \\{x\\}\\*\\?\\\\.txt", "me@bravo.example:/srv/in {y}/"], "from another machine: the source's pattern letters are escaped, the folder it goes to is not");
  eq(scpArgs({ from: "foxtrot", paths: ["/data/x"], to: null, dir: "/" }, fleet), [...head, "-P", "2222", "--", "me@10.0.0.7:/data/x", "/"], "a target with a port");
  eq(scpArgs({ from: "foxtrot", paths: ["/x"], to: "golf", dir: "/y" }, fleet).slice(7), ["-P", "2222", "--", "me@10.0.0.7:/x", "golf:/y/"], "two machines on one port");
  const refuses = (job) => { try { scpArgs(job, fleet); return ""; } catch (e) { return e.message; } };
  eq(refuses({ from: "foxtrot", paths: ["/x"], to: "alpha", dir: "/y" }), "The two machines listen for ssh on different ports", "two ports");
  eq(refuses({ from: "golf", paths: ["/x"], to: "hotel", dir: "/y" }), "The two machines listen for ssh on different ports", "two ports, both given");
  eq(refuses({ from: null, paths: ["/x"], to: "charlie", dir: "/y" }), "charlie is not reached over ssh, so scp can't get there", "a machine reached by a command");
  eq(refuses({ from: "zulu", paths: ["/x"], to: null, dir: "/y" }), "zulu is not reached over ssh, so scp can't get there", "a machine hc doesn't know");
  eq([0, 999, 1000, 1536, 18734, 148229120, 2473901162].map(bytes), ["0B", "999B", "1.0K", "1.5K", "18K", "141M", "2.3G"], "sizes");
  // A Windows end: its paths with their drive, which Windows' scp takes as its own and an
  // scp elsewhere as the folder on that machine.
  globalThis.__platform = "windows";
  eq(scpArgs({ from: null, paths: ["C:/Users/me/a b.txt", "C:/Users/me/sub dir"], to: "alpha", dir: "/home/me/in" }, fleet),
    [...head, "--", "C:/Users/me/a b.txt", "C:/Users/me/sub dir", "alpha:/home/me/in/"], "from a Windows computer: its paths with their drive, as they are");
  eq(scpArgs({ from: "alpha", paths: ["/home/me/x [1].txt"], to: null, dir: "C:/Users/me/in" }, fleet),
    [...head, "--", "alpha:/home/me/x [[]1].txt", "C:/Users/me/in/"], "to a Windows computer: the source's [ in brackets, as its scp takes it (below)");
  const cp = scpArgs({ from: null, paths: ["C:/Users/me/a b.txt", "C:/Users/me/sub dir", "C:/Users/me/it's c[1] {x}.txt"], to: null, dir: "C:/work" }, fleet);
  delete globalThis.__platform;
  eq(cp.slice(0, 2), ["sh", "-c"], "between two folders of a Windows computer: its sh's cp, not scp, which hands that copy to cmd without quotes");
  eq([cp.length, /\\\\/.test(cp[2])], [3, false], "with the paths in the script, where Git's sh takes nothing as a pattern, and no two backslashes in a row");
  eq(execFileSync("sh", ["-c", cp[2].replace(/^cp -R --/, "printf '[%s]'")]).toString(), "[C:/Users/me/a b.txt][C:/Users/me/sub dir][C:/Users/me/it's c[1] {x}.txt][C:/work/]", "sh reads each path whole, a ' in a name too");
  eq(scpArgs({ from: null, paths: ["/Users/me/a b.txt"], to: null, dir: "/tmp" }, fleet), [...head, "--", "/Users/me/a b.txt", "/tmp/"], "between two folders of a Mac: scp, as before");
  const win = [...fleet, { name: "india", target: "india", via: false }];
  eq(scpArgs({ from: null, paths: ["/Users/me/a b.txt"], to: "india", dir: "C:/Users/me/in" }, win), [...head, "--", "/Users/me/a b.txt", "india:C:/Users/me/in/"], "to a Windows machine reached from here: its folder with its drive");
  eq(scpArgs({ from: "india", paths: ["C:/Users/me/a [1] b.txt"], to: null, dir: "/tmp" }, win), [...head, "--", "india:C:/Users/me/a \\[1\\] b.txt", "/tmp/"], "from one: its pattern letters escaped, as any source on another machine");
  eq(scpArgs({ from: "india", paths: ["C:/Users/me/x"], to: "alpha", dir: "/home/me" }, win).slice(-2), ["india:C:/Users/me/x", "alpha:/home/me/"], "from one to another machine, through here");
  // This computer a Windows one: its scp matches a path of its own as a pattern too, and takes
  // a "\" for a "/", so a letter it matches by goes in brackets (as measured there, with a twin
  // file beside each name).
  globalThis.__platform = "windows";
  eq(scpArgs({ from: null, paths: ["C:/w/a[1].txt", "C:/w/g[[]1].txt", "C:/w/b{x,y} c] d[.txt"], to: "alpha", dir: "/home/me/in" }, fleet),
    [...head, "--", "C:/w/a[[]1].txt", "C:/w/g[[][[]]1].txt", "C:/w/b{x,y} c] d[[].txt", "alpha:/home/me/in/"], "from a Windows computer: each [ of its paths in brackets, ], { and } as they are");
  eq(scpArgs({ from: null, paths: ["C:/w/x[1]/f.txt"], to: "alpha", dir: "/home/me" }, fleet).at(-2), "C:/w/x[[]1]/f.txt", "a folder with brackets on the way to a file");
  eq(scpArgs({ from: "alpha", paths: ["/home/me/x"], to: null, dir: "C:/w/dir[1]" }, fleet).at(-1), "C:/w/dir[[]1]/", "the folder of this computer they go to");
  eq(scpArgs({ from: "alpha", paths: ["src/r[1].txt", "src/s*.txt", "src/u?.txt", "src/e{f}.txt", "src/k{a,b}.txt", "src/c].txt"], to: null, dir: "C:/w" }, fleet).slice(8, -1),
    ["alpha:src/r[[]1].txt", "alpha:src/s[*].txt", "alpha:src/u[?].txt", "alpha:src/e{f}.txt", "alpha:src/k{a,b}.txt", "alpha:src/c].txt"], "a source on another machine: [, * and ? in brackets and no \\, ], { and } as they are");
  eq(refuses({ from: "alpha", paths: ["/home/me/ok.txt", "/home/me/a\\b.txt"], to: null, dir: "C:/w" }), "scp on Windows takes a \\ in a path for a /, so it can't copy a\\b.txt", "a source on another machine whose path holds a \\: refused, in words");
  eq(scpArgs({ from: "alpha", paths: ["/home/me/x"], to: "bravo", dir: "/srv/q[1] {y}*?" }, fleet).at(-1), "me@bravo.example:/srv/q[1] {y}*?/", "the folder on another machine they go to: as it is written");
  delete globalThis.__platform;
}

// The window. It opens with the left side where you are and the right where it was left.
const API = "/Users/me/code/inventory-and-order-reports/services/api", SHOP = "/home/me/acme-shop-backend";
globalThis.__props = { role: "transfer", overlay: "ov7" };
let w = new Transfer(cx);
await settled();
let root = w.render();
const at = () => w.sides.map((s) => [s.on, s.path]);
eq(at(), [[null, API], ["alpha", SHOP]], "left: the shown project's folder; right: where it was left");
eq(rows(root, 0), ["fixtures", "src", "tests", ".venv", "import.py", "README.md", "stock-2026-11.parquet", "suppliers.csv", ".env"], "left rows: folders, then files, whatever their case; dot names last");
eq([text(byId(root, "e0-suppliers.csv")), text(byId(root, "e0-fixtures"))], ["suppliers.csv 891K", "fixtures"], "a file shows its size, a folder its chevron");
// The list is a card that stays put around a column of rows that scrolls: a list that scrolled
// itself took its border with it, out of sight past its last rows.
{
  const card = byId(root, "list0"), column = byId(root, "rows0");
  eq([["border_1", "rounded", "bg", "overflow_y_scrollbar"].map((k) => k in card.props), ["border_1", "rounded", "bg", "overflow_y_scrollbar", "track_scroll"].map((k) => k in column.props), card.children.map((c) => c.__node.id)],
    [[true, true, true, false], [false, false, false, true, true], ["rows0"]], "the list's border, corners and fill on a card that does not scroll, and inside it the column that does");
}
ok(Boolean(byId(root, "in0-fixtures")) && !byId(root, "in0-README.md"), "only folders open");
eq(under(byId(root, "side0")).filter((i) => i.startsWith("m0-")), ["m0-local", "m0-alpha", "m0-bravo", "m0-charlie", "m0-delta-2", "m0-echo", "m0-foxtrot"], "every machine: this computer, then the others by name");
eq([Boolean(byId(root, "m0-local").props.bg), Boolean(byId(root, "m0-alpha").props.bg), Boolean(byId(root, "m1-alpha").props.bg)], [true, false, true], "each side's machine is raised");
eq([byId(root, "m0-delta-2").props.tooltip[0], byId(root, "m0-echo").props.tooltip[0]], ["delta-2 needs a login: run hc machine login delta-2", "echo: unreachable"], "a machine out of reach says why");
eq(under(byId(root, "side0")).filter((i) => i.startsWith("p0-")), ["p0-home", "p0-root", "p0-sp1", "p0-sp2"], "places: home, the top, this machine's projects (the one at home is the house)");
eq(byId(root, "p0-sp2").props.tooltip[0], "inventory-and-order-reports, ~/code/inventory-and-order-reports/services/api", "a project's tile says where it is");
eq(tipOf(root, "send"), null, "nothing picked: the arrow has no words of its own");
eq(icons(byId(root, "send")), ["transfer"], "and points nowhere");
eq(icons(byId(root, "c1-0")), ["home"], "the way down starts at home, drawn as a house");
eq([text(byId(root, "c1-1")), text(byId(root, "c0-0")), text(byId(root, "c0-3"))], ["acme-shop-backend", "…", "api"], "a long way shows its end");

// A machine out of reach can't be chosen; another one opens at its home.
ASKS.length = 0;
click(root, "m0-echo");
click(root, "m0-delta-2");
eq(reads().length, 0, "a click on a machine out of reach reads nothing");
click(root, "m0-bravo");
await settled();
root = w.render();
eq([at()[0], rows(root, 0)], [["bravo", "/home/me"], ["fieldnotes", "kettle", "notes.txt"]], "another machine: its home");
eq(reads().map((a) => [a[1], a[2][0], a[2][3], a[3]]), [["sh", "-c", "", { on: "bravo" }]], "asked of that machine's own sh");
ok(Boolean(byId(root, "p0-home").props.bg) && under(byId(root, "side0")).includes("p0-bravo/sp6"), "home's tile is filled there; that machine's projects are its places");
// A folder: its chevron opens it, and so does a double-click.
click(root, "in0-kettle");
await settled();
root = w.render();
eq([at()[0], rows(root, 0), text(byId(root, "list0"))], [["bravo", "/home/me/kettle"], [], "Empty"], "an empty folder says so");
click(root, "c0-0");
await settled();
root = w.render();
eq(at()[0], ["bravo", "/home/me"], "a part of the way goes back up");
press(root, "e0-kettle", 1);
eq([...w.sides[0].picked], ["kettle"], "the first press of a double-click picks");
press(w.render(), "e0-kettle", 2);
await settled();
eq([at()[0], [...w.sides[0].picked]], [["bravo", "/home/me/kettle"], []], "the second opens the folder, and nothing stays picked");
press(w.render(), "e1-README.md", 1);
press(w.render(), "e1-README.md", 2);
lift(w.render(), "side1");
eq([...w.sides[1].picked], ["README.md"], "a double-click on a file leaves it picked");
tap(w.render(), "e1-README.md");
eq([...w.sides[1].picked], [], "a click on the one picked row lets it go");
// A folder that can't be read says why, and the way back up still works.
click(w.render(), "in1-logs");
await settled();
root = w.render();
eq([at()[1], rows(root, 1), text(byId(root, "list1"))], [["alpha", `${SHOP}/logs`], [], `${SHOP}/logs: No such file or directory`], "a folder that can't be read");
ok(!w.plan(), "nothing to send");
click(root, "p1-root");
await settled();
root = w.render();
eq([at()[1], rows(root, 1), text(byId(root, "c1-0"))], [["alpha", "/"], ["etc", "home", "tmp", "var"], "/"], "the top folder");
click(root, "p1-alpha/sp4");
await settled();
click(w.render(), "p0-home");
await settled();
click(w.render(), "m0-local");
await settled();
click(w.render(), "p0-sp2");
await settled();
root = w.render();
eq(at(), [[null, API], ["alpha", SHOP]], "a project's tile goes to its folder");
eq(SHARED["glyph.side"], { on: "alpha", path: SHOP }, "where the right side is, is kept");

// Picking. What is picked is on one side, and the arrow points at the other.
tap(root, "e0-import.py");
also(w.render(), "e0-fixtures");
root = w.render();
eq([[...w.sides[0].picked], icons(byId(root, "send"))], [["import.py", "fixtures"], ["arrow-right"]], "picked on the left: the arrow points right");
eq([tipOf(root, "send"), planned()], [null, [2, "alpha", "/home/me/acme-shop-backend", 0]], "two items would go to the other side, and the arrow needs no words for it");
{
  const list = byId(root, "list1");
  eq([rows(root, 1), byId(root, "rows1").children.filter((c) => c?.__node?.props.border_dashed).length, list.props.border_color[0]],
    [["build", "config", "logs", "src", "Makefile", "README.md", "suppliers.csv", "trace-retry.log"], 0, "#cba6f799"],
    "the other side shows its own rows and no dashed ones for what would land, with the accent border of the side that would take them");
}
tap(root, "e1-Makefile");
root = w.render();
eq([[...w.sides[0].picked], [...w.sides[1].picked], icons(byId(root, "send"))], [[], ["Makefile"], ["arrow-left"]], "a pick on the other side takes over, and the arrow turns");
eq(planned(), ["Makefile", null, "/Users/me/code/inventory-and-order-reports/services/api", 0], "one item, to this computer");
// One press copies when nothing is in the way.
CALLS.length = 0; ASKS.length = 0; delete SHARED["glyph.copies"];
click(root, "send");
await settled();
eq(asked("run"), [["run", "--bg", "--no-parent", "--no-notify", "--json", "--label", "glyph.copy=1", "--", "scp", "-3", "-r", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", "--", `alpha:${SHOP}/Makefile`, `${API}/`]], "the copy: scp in a terminal of hc's, with no pane and no parent");
eq(SHARED["glyph.copies"].map(({ at: _at, ...c }) => c), [{ id: "t90", from: "alpha", to: null, dir: API, name: "Makefile", n: 1, one: true }], "it is listed as under way");
eq([[...w.sides[1].picked], said()], [[], []], "nothing stays picked, and nothing is said yet");
// A name that is already there: the first press only arms.
tap(w.render(), "e0-README.md");
also(w.render(), "e0-suppliers.csv");
also(w.render(), "e0-tests");
root = w.render();
eq([tipOf(root, "send"), planned()], [null, [3, "alpha", "/home/me/acme-shop-backend", 2]], "two of the three names are already there");
eq(["README.md", "suppliers.csv", "Makefile"].map((n) => Boolean(byId(root, `e1-${n}`).props.border_dashed)), [true, true, false], "the rows that would be replaced are outlined");
ASKS.length = 0; timers.length = 0;
click(root, "send");
await settled();
root = w.render();
eq([asked("run").length, byId(root, "send").props.tooltip[0], byId(root, "send").props.bg[0], Boolean(byId(root, "send").props.loop)], [0, "Again to replace 2 items", "#f38ba8", true], "first press: nothing is copied, the arrow turns red");
ok(byId(root, "e1-README.md").props.bg?.[0].startsWith("#f38ba8") && !byId(root, "e1-Makefile").props.bg, "and so do the rows it would replace");
timers.splice(0).forEach((fn) => fn(cx));
eq([tipOf(w.render(), "send"), planned()?.[0]], [null, 3], "left alone, the press is taken back");
click(w.render(), "send");
click(w.render(), "send");
await settled();
eq(asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1)), [[`${API}/README.md`, `${API}/suppliers.csv`, `${API}/tests`, `alpha:${SHOP}/`]], "second press in time: the copy starts");
eq(SHARED["glyph.copies"].slice(-1).map((c) => [c.name, c.n, c.one]), [["README.md", 3, false]], "three items are no single file");
// A pick that changes takes the first press back.
tap(w.render(), "e0-README.md");
click(w.render(), "send");
also(w.render(), "e0-import.py");
eq([tipOf(w.render(), "send"), planned()?.[0]], [null, 2], "another pick takes a first press back");
also(w.render(), "e0-README.md");
also(w.render(), "e0-import.py");
// Both sides on one folder: nowhere to copy to.
click(w.render(), "m1-local");
await settled();
click(w.render(), "p1-sp2");
await settled();
tap(w.render(), "e1-import.py");
ASKS.length = 0;
root = w.render();
click(root, "send");
await settled();
eq([byId(root, "send").props.tooltip[0], asked("run").length, Boolean(byId(root, "send").props.cursor_pointer)], ["Both sides show the same folder", 0, false], "the same folder on both sides copies nothing");
// On one machine a folder can't go into itself, nor into a folder inside it.
tap(w.render(), "e0-src");
press(w.render(), "e0-src", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-src", { x: 240, y: 101 });
glide(w.render(), "e1-src", { x: 600, y: 120 });
root = w.render();
eq([Boolean(byId(root, "e1-src").props.border_color), byId(root, "list1").props.bg[0] === byId(root, "list0").props.bg[0]], [false, true], "a folder carried over its own row on the other side, which shows the same folder: nothing is lit");
ASKS.length = 0;
lift(root, "e1-src");
await settled();
eq([asked("run").length, reads().length], [0, 0], "and let go there, nothing is read or copied");
tap(w.render(), "e0-import.py");
press(w.render(), "e0-import.py", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-import.py", { x: 240, y: 101 });
glide(w.render(), "e1-src", { x: 600, y: 120 });
root = w.render();
eq([byId(root, "e1-src").props.border_color?.[0], byId(root, "list1").props.bg[0] === byId(root, "list0").props.bg[0]], ["#cba6f7", true], "a file carried over a folder's row of the same folder: that row is lit, not the list");
ASKS.length = 0;
lift(root, "e1-src");
await settled();
eq(asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1)), [[`${API}/import.py`, `${API}/src/`]], "and let go there, it goes into that folder");
click(w.render(), "in1-fixtures");
await settled();
tap(w.render(), "e0-fixtures");
root = w.render();
ASKS.length = 0;
click(root, "send");
await settled();
eq([tipOf(root, "send"), asked("run").length, Boolean(byId(root, "send").props.cursor_pointer), byId(root, "list1").props.border_color[0]], ["A folder can't be copied into itself", 0, false, "#313244"],
  "the other side inside the picked folder: the arrow says why it can't copy, and the other side is not lit");
press(w.render(), "e0-fixtures", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-fixtures", { x: 240, y: 101 });
glide(w.render(), "side1", { x: 600, y: 120 });
root = w.render();
lift(root, "side1");
await settled();
eq([byId(root, "list1").props.bg[0] === byId(root, "list0").props.bg[0], asked("run").length], [true, 0], "carried there, it is not lit either, and nothing is copied");
tap(w.render(), "e0-src");
eq([tipOf(w.render(), "send"), w.plan().ready], [null, true], "another folder can go there");
click(w.render(), "p1-sp2");
await settled();
tap(w.render(), "e1-import.py");
// A copy that can't start says so.
click(w.render(), "m0-charlie");
await settled();
CALLS.length = 0;
click(w.render(), "send");
await settled();
eq(said(), [["error", "The copy did not start"]], "a machine scp can't reach: the copy does not start");
eq(CALLS.find((c) => c[0] === "notify")[1].body, "charlie is not reached over ssh, so scp can't get there", "and says why");

// Files dropped from outside the app go into the side's folder; a drop replaces nothing.
click(w.render(), "m0-alpha");
await settled();
click(w.render(), "p0-alpha/sp4");
await settled();
CALLS.length = 0; ASKS.length = 0;
byId(w.render(), "side0").handlers.on_drop({ paths: ["/Users/me/Desktop/shot 1.png", "/Users/me/Desktop/notes"] }, cx);
await settled();
eq(asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1)), [["/Users/me/Desktop/shot 1.png", "/Users/me/Desktop/notes", `alpha:${SHOP}/`]], "a drop is copied from this computer");
ASKS.length = 0;
byId(w.render(), "side0").handlers.on_drop({ paths: ["/Users/me/Desktop/new.txt", "/Users/me/elsewhere/README.md"] }, cx);
await settled();
eq([asked("run").length, said()], [0, [["warning", "README.md is already there"]]], "a drop on a name that is there copies nothing and says so");
// Dropped on a folder's row, they go into that folder, which is read first. The row takes
// the drop, so its side does not hear it.
CALLS.length = 0; ASKS.length = 0;
byId(w.render(), "e0-src").handlers.on_drop({ paths: ["/Users/me/Desktop/shot 1.png", "/Users/me/Desktop/notes"] }, cx);
await settled();
eq([reads().map((a) => [a[3].on, a[2][3]]), asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1)), said()], [[["alpha", `${SHOP}/src`]], [["/Users/me/Desktop/shot 1.png", "/Users/me/Desktop/notes", `alpha:${SHOP}/src/`]], []],
  "a drop on a folder's row: that folder is read, and what was dropped goes into it");
ok(!byId(w.render(), "e0-Makefile").handlers.on_drop, "a file's row takes no drop: its side does");
CALLS.length = 0; ASKS.length = 0;
byId(w.render(), "e0-src").handlers.on_drop({ paths: ["/Users/me/Desktop/new.txt", "/Users/me/elsewhere/main.c"] }, cx);
await settled();
eq([asked("run").length, said(), CALLS.find((c) => c[0] === "notify")[1].body], [0, [["warning", "main.c is already in src"]], "Nothing was copied. Open the folder and use the arrow to replace it."],
  "a name that is already in that folder: nothing is copied, and a notice says so, and how to replace it");
CALLS.length = 0; ASKS.length = 0;
byId(w.render(), "e0-logs").handlers.on_drop({ paths: ["/Users/me/Desktop/new.txt"] }, cx);
await settled();
eq([asked("run").length, said(), CALLS.find((c) => c[0] === "notify")[1].body], [0, [["warning", "logs can't be read"]], `${SHOP}/logs: No such file or directory. Nothing was copied.`],
  "a folder that can't be read: nothing is copied, and the notice says why");
// A folder of this computer dropped into itself, or into a folder inside it, goes nowhere.
CALLS.length = 0; ASKS.length = 0;
byId(w.render(), "side1").handlers.on_drop({ paths: ["/Users/me/code/inventory-and-order-reports/", "/Users/me/Desktop/new.txt"] }, cx);
await settled();
eq([at()[1], asked("run").length, reads().length, said()], [[null, API], 0, 0, [["warning", "inventory-and-order-reports can't be copied into itself"]]], "a folder of this computer dropped on a folder inside it: nothing is copied");

// Files dragged in from outside the app: moves with the left button down that no press in
// Herdr's window began. The folder's row, or the list, they would land in is lit.
const lit = (root, id) => byId(root, id).props.border_color?.[0] === "#cba6f7";
const filled = (root, i) => byId(root, `list${i}`).props.border_color[0] === "#cba6f7ff";
release(w.render(), []);
glide(w.render(), "e0-src", { x: 200, y: 150 });
root = w.render();
eq([Boolean(w.outside), lit(root, "e0-src"), filled(root, 0), byId(root, "e0-src").props.bg[0] === byId(root, "list0").props.bg[0]], [true, true, false, false], "dragged in over a folder's row: that row is lit, and filled");
glide(w.render(), "e0-Makefile", { x: 200, y: 230 });
root = w.render();
eq([lit(root, "e0-src"), filled(root, 0), filled(root, 1)], [false, true, false], "over a file's row: the side's list is filled, since they would land in its folder");
glide(w.render(), "e1-import.py", { x: 600, y: 60 });
eq([filled(w.render(), 0), filled(w.render(), 1)], [false, true], "and either side takes them");
step(w.render(), { x: 1400, y: 900 });
eq([filled(w.render(), 0), filled(w.render(), 1)], [false, false], "beside the transfer window, nothing is lit");
glide(w.render(), "e0-src", { x: 200, y: 150 });
release(w.render(), ["e0-src", "list0", "side0", "transfer"]);
CALLS.length = 0; ASKS.length = 0;
byId(w.render(), "e0-src").handlers.on_drop({ paths: ["/Users/me/Desktop/new.txt"] }, cx);
await settled();
eq([w.outside, lit(w.render(), "e0-src"), asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1))], [0, false, [["/Users/me/Desktop/new.txt", `alpha:${SHOP}/src/`]]], "dropped: the light goes, and the file goes into that folder");
glide(w.render(), "e0-src", { x: 200, y: 150 });
eq([glide(w.render(), "e0-src", { x: 201, y: 150 }, null), lit(w.render(), "e0-src"), w.outside], [true, false, 0], "a move without the button: no drag any more");
glide(w.render(), "e0-src", { x: 200, y: 150 });
timers.splice(0).forEach((fn) => fn(cx));
eq([lit(w.render(), "e0-src"), timers.length], [true, 1], "heard a moment ago: still lit, and looked at again later");
w.outside -= 2000;
timers.splice(0).forEach((fn) => fn(cx));
eq([lit(w.render(), "e0-src"), w.outside, timers.length], [false, 0, 0], "nothing heard of it for a while (a drag that left the window says nothing): the light goes");
// How long the light waits depends on the system: Linux tells of such a drag only when the
// pointer moves, so one held still over a row is heard of no more.
for (const [system, wait] of [["macos", 1500], ["windows", 1500], ["linux", 5000]]) {
  globalThis.__platform = system;
  waits.length = 0;
  glide(w.render(), "e0-src", { x: 200, y: 150 });
  w.outside -= 2000;
  timers.splice(0).forEach((fn) => fn(cx));
  const still = lit(w.render(), "e0-src");
  if (w.outside) w.outside -= 4000;
  timers.splice(0).forEach((fn) => fn(cx));
  eq([waits[0], still, lit(w.render(), "e0-src"), timers.length], [wait, wait > 2000, false, 0], `on ${system}, the light lasts ${wait} ms with nothing heard: ${wait > 2000 ? "still lit after 2 s" : "gone after 2 s"}, gone after 6 s`);
  glide(w.render(), "e0-src", { x: 200, y: 150 });
  glide(w.render(), "e0-src", { x: 201, y: 150 }, null);
  eq([lit(w.render(), "e0-src"), w.outside], [false, 0], `on ${system}, a move without the button still ends it at once`);
  timers.splice(0).forEach((fn) => fn(cx));
}
delete globalThis.__platform;
// A move with the button down that a press in Herdr's window began is no drag from outside.
const pressed = [
  ["the window moved by a spot that is no control", () => byId(w.render(), "transfer").handlers["on_mouse_down:left"]({ button: "left", click_count: 1, position: { x: 400, y: 20 }, modifiers: {} }, cx)],
  ["a press elsewhere in Herdr's window", () => byId(w.render(), "transfer").handlers.on_mouse_down_out({ button: "left", click_count: 1, position: { x: 1400, y: 900 }, modifiers: {} }, cx)],
  ["a press on a machine's chip", () => byId(w.render(), "m0-local").handlers["on_mouse_down:left"]({}, cx)],
  ["a press on a place's tile", () => byId(w.render(), "p0-root").handlers["on_mouse_down:left"]({}, cx)],
];
for (const [what, down] of pressed) {
  down();
  glide(w.render(), "e0-src", { x: 210, y: 150 });
  eq([lit(w.render(), "e0-src"), w.outside], [false, 0], `${what}, then the pointer over a folder's row with the button down: nothing is lit`);
  release(w.render(), []);
}

// Copies under way and one that failed, in the head.
SHARED["glyph.copies"] = [
  { id: "t90", from: null, to: "alpha", dir: SHOP, name: "stock-2026-11.parquet", n: 1, one: true, at: Date.now() },
  { id: "t91", from: "alpha", to: "bravo", dir: "/home/me/kettle", name: "logs", n: 3, one: false, at: Date.now() },
  { id: "t92", from: "bravo", to: null, dir: "/Users/me/Downloads", name: "notes.txt", n: 1, one: true, at: Date.now(), failed: "scp: /home/me/notes.txt: Permission denied" },
];
w.seen = null;
ASKS.length = 0;
w.tick(cx);
await settled();
root = w.render();
eq(asked("read"), [["read", "t90", "--lines", "0"], ["read", "t91", "--lines", "0"]], "the ones under way are asked how far they are");
eq(["t90", "t91", "t92"].map((id) => text(byId(root, `copy-${id}`))), ["stock-2026-11.parquet alpha 42% 11.2MB/s 00:07 left", "logs +2 bravo 11.2MB/s", "notes.txt This Mac"], "a single file shows scp's percent, its speed and the time left; several show the speed alone");
eq(byId(root, "copy-t91").props.tooltip[0], "logs +2: alpha → bravo, through this computer, into ~/kettle. stock-2026-11.parquet 42% 59MB 11.2MB/s 00:07 ETA", "hovering says the rest, with scp's own line");
eq(["t90", "t91", "t92"].map((id) => icons(byId(root, `copy-${id}`))[0]), ["arrow-right", "laptop", "arrow-right"], "a copy between two other machines that passes through this computer wears its laptop");
eq(byId(root, "copy-t92").props.tooltip[0], "notes.txt: bravo → This Mac, into ~/Downloads. scp: /home/me/notes.txt: Permission denied. Click to dismiss", "a failed one says why");
CALLS.length = 0; ASKS.length = 0;
click(root, "copy-t90");
click(root, "copy-t92");
await settled();
eq([runs(), asked("rm"), SHARED["glyph.copies"].map((c) => c.id)], [[["terminal.peek", { terminal: "t90" }]], [["rm", "t92"]], ["t90", "t91"]], "a copy under way is peeked at; a failed one is dismissed");
// A copy that ended may have changed a folder on show: both are read again, in place.
tap(w.render(), "e0-Makefile");
ASKS.length = 0;
SHARED["glyph.copies"] = [SHARED["glyph.copies"][1]];
w.tick(cx);
await settled();
eq([reads().map((a) => [a[3].on ?? null, a[2][3]]), [...w.sides[0].picked]], [[["alpha", SHOP], [null, API]], ["Makefile"]], "after a copy ends the folders are read again, and what is picked stays");
ASKS.length = 0;
w.tick(cx);
await settled();
eq(reads().length, 0, "and not again until something changes");
// The refresh button, left of the ×: both sides read again now, in place. It turns until both
// have answered, and what is picked or found stays where its rows still are.
{
  const turning = (root) => Boolean(byId(root, "transfer-refresh").children[0].__node.props.spin);
  root = w.render();
  const head = under(byId(root, "transfer").children[0].__node);
  eq([tipOf(root, "transfer-refresh"), head.indexOf("transfer-refresh") === head.indexOf("transfer-close") - 1, icons(byId(root, "transfer-refresh"))], ["Read both sides again", true, ["refresh"]], "the refresh button: its words, left of the ×");
  eq(tipOf(root, "transfer-close"), "Close (⇧⌘T)", "the ×: its words end with the window's key, which closes it too");
  eq(turning(root), false, "at rest it does not turn");
  w.seek(1, "imp", cx);
  ASKS.length = 0; stopped = 0;
  byId(root, "transfer-refresh").handlers["on_mouse_down:left"]({ click_count: 1, modifiers: {}, position: { x: 800, y: 20 } }, cx);
  click(root, "transfer-refresh");
  eq([stopped, turning(w.render())], [1, true], "a press on it is its own, and it turns while the sides are read");
  await settled();
  root = w.render();
  eq([reads().map((a) => [a[3].on ?? null, a[2][3]]), [...w.sides[0].picked], w.sides[1].find, rows(root, 1), turning(root)], [[["alpha", SHOP], [null, API]], ["Makefile"], "imp", ["import.py"], false],
    "both sides read again: what is picked and what is found stay, and it stops turning");
  // A side that can't be read when it is read again by hand says why.
  globalThis.__nosh = "alpha";
  click(w.render(), "transfer-refresh");
  await settled();
  root = w.render();
  eq([rows(root, 0), text(byId(root, "list0")), w.sides[0].error], [[], "Folders are read with sh, which alpha lacks", "Folders are read with sh, which alpha lacks"], "read again by hand and not readable: the side says why");
  delete globalThis.__nosh;
  // F5 does the same, while the window or one of its fields has the keyboard.
  ASKS.length = 0;
  byId(w.render(), "transfer").handlers.on_key_down({ key: "f5", keystroke: "f5", modifiers: {} }, cx);
  await settled();
  eq([reads().length, rows(w.render(), 0).includes("Makefile")], [2, true], "F5 reads both sides again, and the side is back");
  ASKS.length = 0;
  byId(w.render(), "transfer").handlers.on_key_down({ key: "f5", keystroke: "cmd-f5", modifiers: { platform: true } }, cx);
  await settled();
  eq(reads().length, 0, "with Cmd held F5 is Herdr's");
  byId(w.render(), "transfer").handlers.on_key_down({ key: "f5", keystroke: "alt-f5", modifiers: { alt: true } }, cx);
  await settled();
  eq(reads().length, 2, "with Alt held it is still F5: so it came from xdotool on Linux");
  w.look(1, cx);
  ASKS.length = 0;
  byId(w.render(), "transfer").handlers.on_key_down({ key: "f5", keystroke: "f5", modifiers: {} }, cx);
  await settled();
  eq([w.keyboard?.kind, reads().length], ["find", 2], "and from a field that has the keyboard, which keeps it");
  w.clear(1, cx, true);
  w.seek(1, "", cx);
}
CALLS.length = 0;
click(w.render(), "transfer-close");
eq(CALLS, [["closeOverlay", "ov7"]], "the x closes the window");

// The first time, and a folder that is gone.
delete SHARED["glyph.side"];
w = new Transfer(cx);
await settled();
eq(at(), [[null, API], ["alpha", "/home/me"]], "first time from this computer: the first other machine's home");
spaces().forEach((s) => { s.active = s.id === "alpha/sp4"; });
delete SHARED["glyph.side"];
w = new Transfer(cx);
await settled();
eq(at(), [["alpha", SHOP], [null, "/Users/me"]], "first time from another machine: this computer's home");
SHARED["glyph.side"] = { on: "bravo", path: "/home/me/gone" };
w = new Transfer(cx);
await settled();
await settled();
eq([at()[1], w.sides[1].error], [["bravo", "/home/me"], null], "a remembered folder that is gone gives way to home");
spaces().forEach((s) => { s.active = s.id === "sp2"; });

// Picking, as in a file manager. A fresh window: this computer's project on the left,
// alpha's on the right.
SHARED["glyph.side"] = { on: "alpha", path: SHOP };
delete SHARED["glyph.copies"];
w = new Transfer(cx);
await settled();
const picked = (i = 0) => rows(w.render(), i).filter((n) => w.sides[i].picked.has(n));
tap(w.render(), "e0-import.py");
tap(w.render(), "e0-README.md");
eq(picked(), ["README.md"], "a click picks that row alone");
tap(w.render(), "e0-tests", SHIFT);
eq(picked(), ["tests", ".venv", "import.py", "README.md"], "Shift-click: every row from the last one clicked to this one");
tap(w.render(), "e0-suppliers.csv", SHIFT);
eq(picked(), ["README.md", "stock-2026-11.parquet", "suppliers.csv"], "another Shift-click counts from the same row, in place of the first range");
also(w.render(), "e0-fixtures");
also(w.render(), "e0-stock-2026-11.parquet");
eq(picked(), ["fixtures", "README.md", "suppliers.csv"], "Cmd-click: one more, or one fewer");
tap(w.render(), "e0-.env", { shift: true, platform: true });
eq(picked(), ["fixtures", "README.md", "stock-2026-11.parquet", "suppliers.csv", ".env"], "Shift and Cmd: a range from the last one clicked, added to what is picked");
tap(w.render(), "e0-src", { control: true });
eq([picked().includes("src"), text(byId(w.render(), "send-count")), planned()?.[0]], [true, "6", 6], "Ctrl counts as Cmd; the arrow wears how many are picked");
tap(w.render(), "e0-README.md");
eq([picked(), Boolean(byId(w.render(), "send-count"))], [["README.md"], false], "a click on one of several picked rows leaves that one, and one row needs no count");
tap(w.render(), "e0-README.md");
eq(picked(), [], "a click on the one picked row lets it go");
tap(w.render(), "e0-src", SHIFT);
eq(picked(), ["src"], "Shift-click with no row to count from picks that row");
also(w.render(), "e0-tests");
press(w.render(), "blank0", 1, SHIFT);
lift(w.render(), "side0");
eq(picked(), ["src", "tests"], "a press on the empty part of a list with a key held changes nothing");
press(w.render(), "blank0");
lift(w.render(), "side0");
eq([picked(), w.sides[0].anchor], [[], null], "a press on the empty part lets go of what is picked");

// A sweep: hold a row and move down or up the list.
eq(glide(w.render(), "e0-.venv", { x: 100, y: 130 }, null), false, "the pointer over the rows with no button held picks nothing");
press(w.render(), "e0-tests", 1, {}, { x: 100, y: 100 });
eq([glide(w.render(), "e0-tests", { x: 101, y: 103 }), w.hold.kind], [false, null], "a held row that barely moved is still a click");
glide(w.render(), "e0-.venv", { x: 102, y: 130 });
glide(w.render(), "e0-README.md", { x: 104, y: 190 });
eq([picked(), w.hold.kind], [["tests", ".venv", "import.py", "README.md"], "sweep"], "held and moved down: every row on the way is picked");
eq(glide(w.render(), "e0-README.md", { x: 110, y: 195 }), false, "moving within a row draws nothing again");
glide(w.render(), "e0-src", { x: 104, y: 70 });
eq(picked(), ["src", "tests"], "back up past the held row: the rows on its other side");
glide(w.render(), "transfer", { x: 440, y: 70 });
ASKS.length = 0;
lift(w.render(), "transfer");
timers.splice(0).forEach((fn) => fn(cx));
await settled();
eq([w.hold, picked(), asked("run").length], [null, ["src", "tests"], 0], "let go between the sides, a sweep is still a sweep: it copies nothing, and the rows stay picked");
tap(w.render(), "e0-.env", SHIFT);
eq(picked(), ["tests", ".venv", "import.py", "README.md", "stock-2026-11.parquet", "suppliers.csv", ".env"], "a Shift-click after a sweep counts from the row the sweep began on");
press(w.render(), "blank0", 1, {}, { x: 100, y: 400 });
glide(w.render(), "e0-suppliers.csv", { x: 100, y: 300 });
lift(w.render(), "side0");
eq(picked(), ["suppliers.csv", ".env"], "held on the empty part and moved up: the rows from the last one");
press(w.render(), "blank0", 1, {}, { x: 100, y: 400 });
glide(w.render(), "e0-.env", { x: 100, y: 330 });
glide(w.render(), "side1", { x: 600, y: 300 });
eq([w.hold.kind, picked(), Boolean(byId(w.render(), "carried"))], ["sweep", [".env"], false], "a sweep from the empty part stays a sweep over the other side: nothing is carried");
ASKS.length = 0;
lift(w.render(), "side1");
await settled();
eq([asked("run").length, picked()], [0, [".env"]], "and let go there, it copies nothing");
// A sweep that began on a row and reaches the other side carries that row, alone.
press(w.render(), "e0-tests", 1, {}, { x: 100, y: 100 });
glide(w.render(), "e0-.venv", { x: 102, y: 130 });
glide(w.render(), "e0-import.py", { x: 103, y: 160 });
eq([w.hold.kind, picked()], ["sweep", ["tests", ".venv", "import.py"]], "a row held and moved down the list sweeps");
glide(w.render(), "e1-Makefile", { x: 600, y: 240 });
root = w.render();
eq([w.hold.kind, picked(), text(byId(root, "carried")), icons(byId(root, "carried")), byId(root, "list1").props.border_color[0]], ["carry", ["tests"], "tests", ["folder"], "#cba6f7ff"],
  "over the other side, however it set out: the row it began on is carried alone, the swept ones are let go, and the other list lights up");
ASKS.length = 0;
lift(w.render(), "e1-Makefile");
await settled();
eq(asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1)), [[`${API}/tests`, `alpha:${SHOP}/`]], "let go on a file's row there: into that side's folder");

// A carry: hold a picked row, move, and let go over the other side.
tap(w.render(), "e0-import.py");
also(w.render(), "e0-fixtures");
also(w.render(), "e0-tests");
press(w.render(), "e0-fixtures", 1, {}, { x: 200, y: 100 });
eq(picked(), ["fixtures", "tests", "import.py"], "a press on a picked row leaves the others picked");
glide(w.render(), "e0-tests", { x: 201, y: 112 });
root = w.render();
eq([w.hold.kind, picked(), byId(root, "e0-tests").props.opacity?.[0], byId(root, "e0-src").props.opacity], ["carry", ["fixtures", "tests", "import.py"], 0.5, undefined],
  "moved, whichever way: the picked rows are carried, faint in their place, and no other row is picked");
glide(root, "transfer", { x: 300, y: 140 });
root = w.render();
eq([text(byId(root, "carried")), icons(byId(root, "carried")), byId(root, "carried").props.left[0], byId(root, "carried").props.top[0]], ["import.py +2", ["file"], 312, 154], "what is carried is drawn by the pointer: the first name and how many more");
eq(glide(root, "transfer", { x: 301, y: 140 }), false, "a pointer that barely moved draws nothing again");
step(root, { x: 1400, y: 900 });
root = w.render();
eq([w.hold?.kind, byId(root, "carried").props.left[0]], ["carry", 1412], "out over the rest of Herdr, with the button held, it is still carried: every move in Herdr's window is heard");
glide(root, "side1", { x: 600, y: 200 });
root = w.render();
eq([w.under.side, byId(root, "list1").props.bg[0] === byId(root, "list0").props.bg[0], byId(root, "list1").props.border_color[0]], [1, false, "#cba6f7ff"], "back over the other side: its list lights up");
glide(root, "transfer", { x: 440, y: 200 });
root = w.render();
eq([w.under.side, byId(root, "list1").props.bg[0] === byId(root, "list0").props.bg[0]], [null, true], "and no longer once the pointer has left it");
{
  // Whether the window's listener hears a move before the elements under the pointer or
  // after them, the pointer is found over the same thing.
  const seen = [];
  for (const late of [false, true]) {
    glide(w.render(), "transfer", { x: 440, y: 230 + late }, "left", late);
    glide(w.render(), "e1-src", { x: 600, y: 240 + late }, "left", late);
    seen.push(w.aim());
    glide(w.render(), "side1", { x: 600, y: 500 + late }, "left", late);
    seen.push(w.aim());
    glide(w.render(), "transfer", { x: 440, y: 500 + late }, "left", late);
    seen.push(w.aim());
  }
  eq(seen, [{ side: 1, into: "src" }, { side: 1, into: null }, null, { side: 1, into: "src" }, { side: 1, into: null }, null], "the window's listener first or last: the same row, side, or nothing under the pointer");
}
glide(root, "side1", { x: 600, y: 200 });
ASKS.length = 0; CALLS.length = 0;
lift(w.render(), "side1");
await settled();
eq(asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1)), [[`${API}/import.py`, `${API}/fixtures`, `${API}/tests`, `alpha:${SHOP}/`]], "let go there: one copy starts, as from the arrow");
timers.splice(0).forEach((fn) => fn(cx));
eq([picked(), w.hold, Boolean(byId(w.render(), "carried"))], [[], null, false], "and nothing is held or picked any more");
// A name that is already there: the carry is the first press. The window's listener hears
// the release last here: the same.
tap(w.render(), "e0-README.md");
press(w.render(), "e0-README.md", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-README.md", { x: 240, y: 101 });
glide(w.render(), "side1", { x: 600, y: 200 });
ASKS.length = 0; timers.length = 0;
lift(w.render(), "side1", true);
await settled();
root = w.render();
eq([asked("run").length, byId(root, "send").props.tooltip[0], picked()], [0, "Again to replace 1 item", ["README.md"]], "carried onto a name that is there: nothing is copied, and the arrow turns red");
click(root, "send");
await settled();
eq(asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1)), [[`${API}/README.md`, `alpha:${SHOP}/`]], "a press on the red arrow replaces");
// A row that was not picked, held and moved sideways.
press(w.render(), "e0-import.py", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-import.py", { x: 230, y: 104 });
eq([picked(), w.hold.kind], [["import.py"], "carry"], "a row that was not picked, held and moved sideways: picked alone, and carried");
glide(w.render(), "e0-src", { x: 260, y: 60 });
eq(picked(), ["import.py"], "the rows it passes are not picked");
ASKS.length = 0;
lift(w.render(), "side0");
await settled();
eq([asked("run").length, picked(), w.hold], [0, ["import.py"], null], "let go over its own side: nothing is copied, and it stays picked");
press(w.render(), "e0-import.py", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-import.py", { x: 260, y: 100 });
glide(w.render(), "side1", { x: 600, y: 100 });
glide(w.render(), "transfer", { x: 440, y: 100 });
lift(w.render(), "transfer");
await settled();
eq([asked("run").length, picked(), w.hold], [0, ["import.py"], null], "let go between the sides: the same");
// The button coming up over the rest of Herdr: only the window's listener hears it.
press(w.render(), "e0-import.py", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-import.py", { x: 260, y: 100 });
glide(w.render(), "side1", { x: 600, y: 100 });
step(w.render(), { x: 1400, y: 900 });
timers.length = 0;
release(w.render(), []);
eq([w.hold?.kind, timers.length], ["carry", 1], "the hold waits for the window's own elements to hear the release too");
timers.splice(0).forEach((fn) => fn(cx));
await settled();
eq([w.hold, asked("run").length, Boolean(byId(w.render(), "carried"))], [null, 0, false], "none of them did: the hold is over, and nothing is copied");
// A release Herdr's window never hears: the button came up outside it.
press(w.render(), "e0-import.py", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-import.py", { x: 260, y: 100 });
glide(w.render(), "side1", { x: 600, y: 100 });
eq([glide(w.render(), "side1", { x: 600, y: 110 }, null), w.hold, byId(w.render(), "list1").props.bg[0] === byId(w.render(), "list0").props.bg[0]], [true, null, true],
  "the next move says no button is down: the hold is over, and the other side is no longer lit");
lift(w.render(), "side1");
glide(w.render(), "e0-src", { x: 100, y: 60 }, null);
await settled();
eq([picked(), asked("run").length], [["import.py"], 0], "and a release after it, or the pointer back over the rows, picks and copies nothing");
press(w.render(), "e0-import.py", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-import.py", { x: 260, y: 100 });
byId(w.render(), "m0-echo").handlers["on_mouse_down:left"]({}, cx);
eq(w.hold, null, "a press on a control ends a hold");
release(w.render(), []);
// Let go on a folder's row on the other side: into that folder. The folder is read first,
// and a name already in it, or a folder that can't be read, copies nothing.
press(w.render(), "e0-import.py", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-import.py", { x: 260, y: 100 });
glide(w.render(), "e1-src", { x: 600, y: 150 });
root = w.render();
eq([byId(root, "e1-src").props.border_color?.[0], icons(byId(root, "e1-src"))[0], byId(root, "list1").props.bg[0] === byId(root, "list0").props.bg[0], byId(root, "list1").props.border_color[0]],
  ["#cba6f7", "folder", true, "#cba6f799"], "over a folder's row: that row is outlined in the accent, and the list is not filled");
ok(byId(root, "e1-src").props.bg[0] !== byId(root, "e0-import.py").props.bg[0] && !byId(root, "e1-src").props.border_dashed, "and it is lit otherwise than a picked row, or one that would be replaced");
glide(w.render(), "e1-Makefile", { x: 600, y: 230 });
root = w.render();
eq([Boolean(byId(root, "e1-src").props.border_color), byId(root, "list1").props.border_color[0]], [false, "#cba6f7ff"], "over a file's row: the list is filled, for the side's folder");
glide(w.render(), "e1-src", { x: 600, y: 150 });
ASKS.length = 0; CALLS.length = 0;
lift(w.render(), "e1-src");
await settled();
eq(reads().map((a) => [a[3].on, a[2][3]]), [["alpha", `${SHOP}/src`]], "let go there: that folder is read first");
eq([asked("run").map((a) => a.slice(a.lastIndexOf("--") + 1)), said(), picked()], [[[`${API}/import.py`, `alpha:${SHOP}/src/`]], [], []], "nothing of that name in it: the copy starts, into it");
tap(w.render(), "e0-README.md");
also(w.render(), "e0-suppliers.csv");
press(w.render(), "e0-README.md", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-README.md", { x: 240, y: 101 });
glide(w.render(), "e1-build", { x: 600, y: 60 });
eq([lit(w.render(), "e1-build"), Boolean(byId(w.render(), "e1-README.md").props.border_dashed)], [true, false],
  "a folder that holds a name that is carried is lit too, since what is in it is not known yet, and the rows of the side's own folder are no longer outlined as replaced");
glide(w.render(), "e1-Makefile", { x: 600, y: 230 });
eq(Boolean(byId(w.render(), "e1-README.md").props.border_dashed), true, "over a file's row they are again");
glide(w.render(), "e1-build", { x: 600, y: 60 });
ASKS.length = 0; CALLS.length = 0; timers.length = 0;
lift(w.render(), "e1-build");
await settled();
eq([asked("run").length, said(), picked(), tipOf(w.render(), "send")], [0, [["warning", "README.md is already in build"]], ["README.md", "suppliers.csv"], null],
  "a name that is already in that folder: nothing is copied, a notice says so, the rows stay picked, and the arrow is not armed");
press(w.render(), "e0-README.md", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-README.md", { x: 240, y: 101 });
glide(w.render(), "e1-config", { x: 600, y: 90 });
ASKS.length = 0; CALLS.length = 0;
lift(w.render(), "e1-config");
await settled();
eq([asked("run").length, said(), CALLS.find((c) => c[0] === "notify")[1].body], [0, [["warning", "config can't be read"]], `${SHOP}/config: No such file or directory. Nothing was copied.`],
  "a folder that can't be read: nothing is copied, and the notice says why");
press(w.render(), "e0-README.md", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-README.md", { x: 240, y: 101 });
glide(w.render(), "e0-fixtures", { x: 230, y: 40 });
root = w.render();
ASKS.length = 0;
eq([lit(root, "e0-fixtures"), filled(root, 0)], [false, false], "carried rows are never let go on a folder of their own side: nothing there is lit");
lift(root, "e0-fixtures");
await settled();
eq([asked("run").length, reads().length, picked()], [0, 0, ["README.md", "suppliers.csv"]], "and let go there, nothing is read or copied");
// While that folder is read, the window may move on: then nothing is copied.
press(w.render(), "e0-README.md", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-README.md", { x: 240, y: 101 });
glide(w.render(), "e1-src", { x: 600, y: 150 });
ASKS.length = 0;
lift(w.render(), "e1-src");
tap(w.render(), "e0-import.py");
await settled();
eq([reads().length, asked("run").length, picked()], [1, 0, ["import.py"]], "other rows picked meanwhile: nothing is copied");
press(w.render(), "e0-import.py", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-import.py", { x: 240, y: 101 });
glide(w.render(), "e1-src", { x: 600, y: 150 });
ASKS.length = 0;
lift(w.render(), "e1-src");
click(w.render(), "c1-0");
await settled();
eq([asked("run").length, at()[1], picked()], [0, ["alpha", "/home/me"], ["import.py"]], "the other side gone to another folder meanwhile: the same");
// Both sides on one folder: carried rows have nowhere to go.
click(w.render(), "m1-local");
await settled();
click(w.render(), "p1-sp2");
await settled();
tap(w.render(), "e0-import.py");
press(w.render(), "e0-import.py", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-import.py", { x: 260, y: 100 });
glide(w.render(), "side1", { x: 600, y: 100 });
root = w.render();
ASKS.length = 0;
lift(root, "side1");
await settled();
eq([byId(root, "list1").props.bg[0] === byId(root, "list0").props.bg[0], asked("run").length], [true, 0], "the same folder on both sides: the other list does not light up, and nothing is copied");

// The path box, the find box, and the keys of the window itself.
// A key as Herdr hands it to the window: after the field that holds the keyboard, if one
// does, has let it through. `char`: what the key types.
const key = (name, char, mods = {}) => byId(w.render(), "transfer").handlers.on_key_down({ key: name, keystroke: name, key_char: char, modifiers: mods }, cx);
const closes = () => CALLS.filter((c) => c[0] === "closeOverlay").length;
// The text field inside an element, as the state it holds, or null.
const fieldOf = (root, id) => { let f = null; walk({ __node: byId(root, id) }, (n) => { if (n.kind === "Input") f = n.arg; }); return f; };
// A row's name as it is drawn: its runs, and whether each is in the accent.
const lettersOf = (root, id) => byId(root, id).children[1].__node.children.map((c) => [c.__node.children[0], c.__node.props.text_color?.[0] === "#cba6f7"]);
const outline = (root, id) => byId(root, id).props.border_color?.[0] ?? null;
const ways = (root, i) => under(byId(root, `path${i}`)).filter((id) => id.startsWith(`c${i}-`));
// A fresh window: this computer's project on the left, alpha's on the right.
SHARED["glyph.side"] = { on: "alpha", path: SHOP };
delete SHARED["glyph.copies"];
w = new Transfer(cx);
await settled();
timers.splice(0).forEach((fn) => fn(cx));
{
  const [L, R] = w.sides;
  // The path box at rest, and clicked beside the way down.
  root = w.render();
  eq([ways(root, 1), tipOf(root, "type1"), fieldOf(root, "path1")], [["c1-0", "c1-1"], "Type a path", null], "at rest the box shows the way down, and beside it a part that takes a path");
  click(root, "type1");
  root = w.render();
  eq([R.editing, fieldOf(root, "path1") === R.address, R.address.value(), R.address.selected_range(), R.address.has(), w.keyboard, outline(root, "path1")],
    [true, true, SHOP, { start: 0, end: SHOP.length }, true, { kind: "path", side: 1 }, "#cba6f7"],
    "clicked: a field holding the folder's whole path as alpha writes it, not as ~, all of it picked, with the keyboard");
  eq(ways(root, 1), [], "the field takes the way down's place");
  // Enter: the path is read first, then gone to.
  ASKS.length = 0;
  R.address.type("/home/me", cx);
  R.address.submit(cx);
  eq([at()[1], R.editing], [["alpha", SHOP], true], "Enter: while the path is read, the side stays as it is");
  await settled();
  root = w.render();
  eq([reads().map((a) => [a[3].on, a[2][3]]), at()[1], rows(root, 1), R.editing, w.handle.is_focused()],
    [[["alpha", "/home/me"]], ["alpha", "/home/me"], ["acme-shop-backend", "acme.cpp", "data", "core.dump"], false, true],
    "read, once: the side is there, the way down is back, and the window has the keyboard again");
  eq(SHARED["glyph.side"], { on: "alpha", path: "/home/me" }, "where the right side is, is kept");
  // What can be typed: what is asked of alpha's sh, and the folder the side ends on.
  const go = async (typed) => {
    click(w.render(), "type1");
    R.address.type(typed, cx);
    ASKS.length = 0;
    R.address.submit(cx);
    await settled();
    return [reads().map((a) => a[2][3]), at()[1][1]];
  };
  eq(await go("~/acme-shop-backend/src"), [["~/acme-shop-backend/src"], `${SHOP}/src`], "~/… is asked as it is, for that machine to find its own home");
  eq(await go("~"), [["~"], "/home/me"], "~ alone is home");
  eq(await go("acme-shop-backend/build"), [["/home/me/acme-shop-backend/build"], `${SHOP}/build`], "anything else is taken from the folder on show");
  eq(await go(".."), [[`${SHOP}/build/..`], SHOP], ".. too: the side ends on the folder that machine's cd lands in");
  eq(await go(`  "src"  `), [[`${SHOP}/src`], `${SHOP}/src`], "spaces around it go, and then one pair of quotes around it");
  eq(await go(` '${SHOP}' `), [[SHOP], SHOP], "single quotes too");
  eq(await go("   "), [[], SHOP], "nothing typed: nothing is read");
  key("escape");
  // A file's path: its folder, with that file picked alone and in sight.
  tap(w.render(), "e0-import.py");
  let scrolled = R.scroll.asked.length;
  eq(await go(`${SHOP}/Makefile`), [[`${SHOP}/Makefile`], SHOP], "a file's path: the side shows its folder");
  eq([[...R.picked], R.anchor, [...L.picked], R.scroll.asked.slice(scrolled)], [["Makefile"], "Makefile", [], [4]], "with the file picked alone, the other side let go, and the file's row scrolled into sight");
  scrolled = R.scroll.asked.length;
  eq(await go("build/app.bin"), [[`${SHOP}/build/app.bin`], `${SHOP}/build`], "a file in another folder");
  eq([[...R.picked], R.scroll.asked.slice(scrolled)], [["app.bin"], [0]], "picked there, and in sight");
  // A path that can't be read: nothing moves, and a notice says why, once a try.
  click(w.render(), "type1");
  R.address.type("nope", cx);
  CALLS.length = 0;
  R.address.submit(cx);
  R.address.submit(cx);
  await settled();
  root = w.render();
  eq([at()[1], rows(root, 1), R.editing, R.address.value(), outline(root, "path1"), w.keyboard],
    [["alpha", `${SHOP}/build`], ["app.bin", "README.md"], true, "nope", "#fab387", { kind: "path", side: 1 }],
    "a path that can't be read: the side stays on its folder, and the field stays open with what was typed, in peach");
  eq([said(), CALLS.find((c) => c[0] === "notify")[1].body], [[["warning", "nope can't be read"]], `${SHOP}/build/nope: No such file or directory.`], "a notice says why: once, for the last of two tries in a row");
  CALLS.length = 0;
  R.address.submit(cx);
  await settled();
  eq(said(), [["warning", "nope can't be read"]], "a try after it is said again");
  R.address.type("nop", cx);
  eq(outline(w.render(), "path1"), "#cba6f7", "typed over: the field is no longer peach");
  // Esc in the field.
  CALLS.length = 0;
  key("escape");
  root = w.render();
  eq([R.editing, fieldOf(root, "path1"), ways(root, 1).length > 0, at()[1], w.handle.is_focused(), closes()], [false, null, true, ["alpha", `${SHOP}/build`], true, 0],
    "Esc in the field: the way down is back, the side stays, and the window keeps the keyboard and stays open");
  click(w.render(), "type1");
  R.address.type("/home/me", cx);
  R.address.submit(cx);
  key("escape");
  await settled();
  eq([at()[1], R.editing], [["alpha", `${SHOP}/build`], false], "Esc while the path is read: it goes nowhere");
  // The field losing the keyboard.
  click(w.render(), "type1");
  R.address.type("/home/me", cx);
  tap(w.render(), "e1-app.bin");
  eq([R.editing, w.keyboard, w.handle.is_focused(), at()[1]], [false, null, true, ["alpha", `${SHOP}/build`]], "a press on a row takes the keyboard from the field: the way down is back, and nothing is gone to");
  click(w.render(), "type1");
  R.address.type("/home/me", cx);
  R.address.submit(cx);
  press(w.render(), "blank1");
  lift(w.render(), "side1");
  await settled();
  eq([at()[1], R.editing, w.handle.is_focused()], [["alpha", `${SHOP}/build`], false, true], "the field losing the keyboard while the path is read: it goes nowhere");
  // Another machine for the side: the field closes, and what was typed is never tried there.
  click(w.render(), "type1");
  R.address.type("/home/me/acme-shop-backend", cx);
  ASKS.length = 0;
  click(w.render(), "m1-bravo");
  await settled();
  eq([R.editing, at()[1], reads().map((a) => [a[3].on, a[2][3]]), w.handle.is_focused()], [false, ["bravo", "/home/me"], [["bravo", ""]], true],
    "another machine: the field closes, and what was typed for alpha is not tried on bravo");
  click(w.render(), "m1-alpha");
  await settled();
  // `/` and `~` typed with the window's own keyboard start a path on the side under the pointer.
  glide(w.render(), "side1", { x: 600, y: 300 }, null);
  key("/", "/");
  eq([R.editing, R.address.value(), R.address.selected_range(), w.keyboard], [true, "/", { start: 1, end: 1 }, { kind: "path", side: 1 }], "/ typed over a side: its path field opens holding it, the caret after it");
  R.address.type(SHOP, cx);
  R.address.submit(cx);
  await settled();
  eq(at()[1], ["alpha", SHOP], "and goes where it says");
  key("~", "~");
  eq([R.editing, R.address.value(), R.address.selected_range()], [true, "~", { start: 1, end: 1 }], "~ too");
  key("escape");

  // The find box, on the left.
  root = w.render();
  eq([icons(byId(root, "find0")), tipOf(root, "find0"), fieldOf(root, "find0")], [["search"], "Find by name", null], "at rest the find box is a magnifier");
  click(root, "find0");
  root = w.render();
  eq([L.finding, fieldOf(root, "find0") === L.finder, L.finder.has(), byId(root, "find0").props.w[0], outline(root, "find0"), byId(root, "unfind0")], [true, true, true, 150, "#cba6f7", null],
    "clicked: a field 150px wide, with the keyboard, and no × while it is empty");
  const before = w.view(0);
  L.finder.type("re", cx);
  root = w.render();
  eq(rows(root, 0), ["README.md", "fixtures", "stock-2026-11.parquet"], "typed: only the names with those letters, in that order, best first");
  eq([lettersOf(root, "e0-README.md"), lettersOf(root, "e0-stock-2026-11.parquet")], [[["RE", true], ["ADME.md", false]], [["stock-2026-11.pa", false], ["r", true], ["qu", false], ["e", true], ["t", false]]],
    "the letters found are drawn in the accent");
  eq([outline(root, "e0-README.md"), byId(root, "e0-README.md").props.bg, outline(root, "e0-fixtures")], ["#45475a", undefined, null], "the first row found, the one Enter takes, has a quiet outline, and none of a picked row's fill");
  ok(Boolean(byId(root, "unfind0")), "with something typed, the field ends in an ×");
  {
    const ranked = w.view(0);
    glide(w.render(), "e0-fixtures", { x: 100, y: 130 }, null);
    w.render();
    ok(ranked !== before && w.view(0) === ranked, "the rows are ranked again when the words change, not at a draw or a move");
  }
  L.finder.submit(cx);
  eq([picked(), L.find, L.finder.has()], [["README.md"], "re", true], "Enter on a file: it is picked alone, and what was typed stays");
  click(w.render(), "unfind0");
  root = w.render();
  eq([L.find, L.finder.value(), rows(root, 0).length, L.finder.has(), Boolean(fieldOf(root, "find0")), byId(root, "unfind0")], ["", "", 9, true, true, null],
    "the × empties it and every row is back; the field keeps the keyboard, so it stays open");
  tap(w.render(), "e0-import.py");
  root = w.render();
  eq([L.finding, fieldOf(root, "find0"), icons(byId(root, "find0"))], [false, null, ["search"]], "empty and without the keyboard, it is the magnifier again");
  // Rows the find hides.
  also(w.render(), "e0-suppliers.csv");
  click(w.render(), "find0");
  L.finder.type("read", cx);
  root = w.render();
  eq([rows(root, 0), [...L.picked], text(byId(root, "send-count")), planned()?.[0]], [["README.md"], ["import.py", "suppliers.csv"], "2", 2], "rows the find hides stay picked, and the arrow still counts them");
  L.finder.type("s", cx);
  eq(rows(w.render(), 0), ["src", "suppliers.csv", "stock-2026-11.parquet", "tests", "fixtures"], "one letter: the names it starts, shortest first, then those that have it inside");
  tap(w.render(), "e0-src");
  eq([L.find, Boolean(fieldOf(w.render(), "find0")), w.handle.is_focused()], ["s", true, true], "a press on a row takes the keyboard; the field, holding something, stays");
  tap(w.render(), "e0-stock-2026-11.parquet", SHIFT);
  eq(picked(), ["src", "suppliers.csv", "stock-2026-11.parquet"], "a ⇧-click range goes by the rows on show, in the order on show");
  ok(!["tests", ".venv", "import.py", "README.md"].some((n) => L.picked.has(n)), "and takes in none of the rows between them in the list's own order");
  press(w.render(), "blank0");
  lift(w.render(), "side0");
  press(w.render(), "e0-src", 1, {}, { x: 100, y: 100 });
  glide(w.render(), "e0-suppliers.csv", { x: 101, y: 130 });
  glide(w.render(), "e0-stock-2026-11.parquet", { x: 102, y: 160 });
  eq([picked(), w.hold.kind], [["src", "suppliers.csv", "stock-2026-11.parquet"], "sweep"], "so does a sweep");
  lift(w.render(), "e0-stock-2026-11.parquet");
  press(w.render(), "blank0", 1, {}, { x: 100, y: 400 });
  glide(w.render(), "e0-tests", { x: 100, y: 200 });
  eq(picked(), ["tests", "fixtures"], "a sweep from the empty part counts from the last row on show");
  lift(w.render(), "side0");
  eq([w.folder(0, "src"), w.folder(0, ".venv")], ["src", null], "a folder's row the find hides is no place to land: only the rows on show are");
  L.finder.type("zzz", cx);
  root = w.render();
  eq([rows(root, 0), text(byId(root, "list0"))], [[], "Nothing by that name"], "nothing matches: the list says so, in one line");
  // Enter on a folder: it opens, and what was found goes with the folder.
  byId(w.render(), "find0").handlers["on_mouse_down:left"]({}, cx);
  L.finder.type("fix", cx);
  L.finder.submit(cx);
  await settled();
  root = w.render();
  eq([at()[0], L.find, L.finder.value(), L.finder.has(), Boolean(fieldOf(root, "find0")), rows(root, 0)], [[null, `${API}/fixtures`], "", "", true, true, ["contoso.xlsx", "northwind.xlsx"]],
    "Enter on a folder opens it, and what was found goes; the field keeps the keyboard for the next find");
  // Read again, it keeps what is found.
  L.finder.type("north", cx);
  click(w.render(), ways(w.render(), 0).pop());
  await settled();
  eq([L.find, rows(w.render(), 0)], ["north", ["northwind.xlsx"]], "the folder read again keeps what is found");
  SHARED["glyph.copies"] = [{ id: "t96", from: null, to: null, dir: API, name: "x", n: 1, one: true, at: Date.now() }];
  w.seen = "";
  ASKS.length = 0;
  w.tick(cx);
  await settled();
  eq([reads().length, L.find], [2, "north"], "and so does a folder read again after a copy");
  delete SHARED["glyph.copies"];
  tap(w.render(), "e0-northwind.xlsx");
  click(w.render(), "type0");
  L.address.type(`${API}/fixtures`, cx);
  L.address.submit(cx);
  await settled();
  eq([at()[0], L.find, [...L.picked]], [[null, `${API}/fixtures`], "north", ["northwind.xlsx"]], "the folder on show typed as a path is read again: what is picked and found there stays");
  click(w.render(), "type0");
  L.address.type(`${API}/fixtures/contoso.xlsx`, cx);
  L.address.submit(cx);
  await settled();
  eq([L.find, [...L.picked], rows(w.render(), 0)], ["", ["contoso.xlsx"], ["contoso.xlsx", "northwind.xlsx"]], "a file there that the find hides: the find goes, so that the file is in sight");
  // Going elsewhere empties it.
  L.finder.type("north", cx);
  click(w.render(), ways(w.render(), 0).slice(-2)[0]);
  await settled();
  eq([at()[0], L.find, L.finder.value()], [[null, API], "", ""], "another folder: what was found goes");
  L.finder.type("imp", cx);
  click(w.render(), "m0-bravo");
  await settled();
  eq([at()[0][0], L.find], ["bravo", ""], "another machine: the same");
  click(w.render(), "m0-local");
  await settled();
  click(w.render(), "p0-sp2");
  await settled();
}

// Big folders. A side draws at most 150 rows, and its list's foot says how many of how many.
// The fake fleet's `scans` has 420 entries, and its `archive` 1200, of which 1000 are read.
{
  const left = SHARED["glyph.side"];
  w = new Transfer(cx);
  await settled();
  timers.splice(0).forEach((fn) => fn(cx));
  const [L, R] = w.sides;
  // The one-line notes at a list's foot.
  const notes = (root, i) => byId(root, `rows${i}`).children.map((c) => c.__node).filter((n) => !n.id && n.children.some((x) => typeof x === "string")).map((n) => n.children.join(""));
  // The count at the end of a side's way down, and its hover words, or null.
  const cutOf = (root, i) => { const n = byId(root, `cut${i}`); return n ? [n.children.join(""), n.props.tooltip?.[0] ?? null] : null; };
  // How often a side's rows were worked out: sift() is where the matcher runs.
  let sifts = 0;
  w.sift = (...a) => { sifts += 1; return Transfer.prototype.sift.apply(w, a); };
  const typed = async (i, path) => {
    click(w.render(), `type${i}`);
    w.sides[i].address.type(path, cx);
    w.sides[i].address.submit(cx);
    await settled();
  };
  await typed(1, "/home/me/scans");
  root = w.render();
  const names = R.entries.map((e) => e.name);
  eq([R.entries.length, R.more, rows(root, 1), notes(root, 1)], [420, false, names.slice(0, 150), ["150 of 420 shown"]],
    "a folder of 420 entries: the first 150 are drawn, and the foot says 150 of 420");
  eq(cutOf(root, 1), ["150 / 420", "Find by name for the rest"], "and so does the end of the way down, where it is seen at once, with words for the rest");
  {
    const row = byId(root, "path1");
    const parent = (() => { let found = null; walk(root, (n) => { if (n.children.some((c) => c?.__node === row)) found = n; }); return found; })();
    const order = parent.children.map((c) => c.__node.id);
    const last = ways(root, 1).at(-1);
    eq([order, byId(root, "cut1").props.flex_none?.length, byId(root, last).props.min_w?.[0] > 0], [["path1", "cut1", "find1"], 0, true], "between the way down and the find box, as wide as it needs, and the folder's own name keeps its width");
    eq(cutOf(root, 0), null, "a side that draws every row has none");
  }
  // With a word: the rows found, the first 150 of them drawn.
  const withE = R.entries.filter((e) => e.name.includes("e")).length;
  click(w.render(), "find1");
  sifts = 0;
  R.finder.type("e", cx);
  root = w.render();
  eq([withE > 150, rows(root, 1).length, notes(root, 1), sifts], [true, 150, [`150 of ${withE} shown`], 1], "with a word that many names have: 150 of those found, worked out once, as the word changed");
  eq([cutOf(root, 1)?.[0], ways(root, 1).length > 0], [`150 / ${withE}`, true], "on top too, beside the open find box, with the way down still there");
  // A draw, a move of the pointer and a held row only read what was worked out.
  sifts = 0;
  w.render();
  glide(w.render(), "e1-set-01", { x: 600, y: 200 }, null);
  press(w.render(), "e1-set-01", 1, {}, { x: 600, y: 200 });
  glide(w.render(), "e1-set-02", { x: 601, y: 230 });
  w.render();
  lift(w.render(), "e1-set-02");
  w.render();
  eq(sifts, 0, "a draw never ranks: the rows are worked out where the words or the entries change");
  R.finder.type("note-04", cx);
  root = w.render();
  ok(rows(root, 1).length > 0 && rows(root, 1).length < 150 && !notes(root, 1).length, "found fewer than 150: every one is drawn, and the foot says nothing");
  eq(cutOf(root, 1), null, "nor does the top");
  // A row picked while the find showed it stays picked once it is past the 150 again.
  const late = names[400];
  R.finder.type(late, cx);
  tap(w.render(), `e1-${late}`);
  click(w.render(), "unfind1");
  root = w.render();
  eq([rows(root, 1).includes(late), [...R.picked], planned()?.[0]], [false, [late], late],
    "a row past the 150 stays picked, and the arrow takes it, as a row the find hides");
  // A ⇧ range, a sweep and Enter go by the rows drawn.
  tap(w.render(), `e1-${names[0]}`);
  tap(w.render(), `e1-${names[149]}`, SHIFT);
  eq([R.picked.size, R.picked.has(names[150])], [150, false], "a ⇧ range ends at the last row drawn");
  press(w.render(), "blank1", 1, {}, { x: 600, y: 500 });
  glide(w.render(), `e1-${names[140]}`, { x: 600, y: 300 });
  lift(w.render(), "side1");
  eq([...R.picked], names.slice(140, 150), "a sweep from the empty part counts from the last row drawn");
  w.seek(1, "fra", cx);
  key("enter");
  eq([...R.picked], [w.view(1).rows[0].name], "Enter takes the first row found and drawn");
  // A typed path to a file past the 150: its name goes in the find box, so that it is drawn.
  w.seek(1, "", cx);
  const far = names[300];
  await typed(1, `/home/me/scans/${far}`);
  root = w.render();
  eq([[...R.picked], R.find, rows(root, 1).includes(far), Boolean(fieldOf(root, "find1")), R.scroll.asked.at(-1)], [[far], far, true, true, rows(root, 1).indexOf(far)],
    "a file's path past the 150: picked alone, found by its name, drawn and scrolled to");
  await typed(1, `/home/me/scans/${names[10]}`);
  eq([[...R.picked], R.find], [[names[10]], ""], "one among the 150 needs no find: the find goes, as for a file the find hides");
  // More entries than are read: a + on the total, with a word too, and when all found are drawn.
  await typed(0, "/Users/me/archive");
  root = w.render();
  eq([L.entries.length, L.more, rows(root, 0).length, notes(root, 0)], [1000, true, 150, ["150 of 1000+ shown"]], "a folder of more than 1000: 150 of the 1000+");
  eq(cutOf(root, 0), ["150 / 1000+", "Find by name or type a path for the rest"], "on top: with the +, and a path typed for the entries that were not read");
  w.seek(0, "set-1", cx);
  root = w.render();
  const few = rows(root, 0).length;
  eq([few > 0 && few < 150, notes(root, 0)], [true, [`${few} of ${few}+ shown`]], "found fewer than 150 there: all of them, and the + says the folder has more than was searched");
  eq(cutOf(root, 0), null, "on top nothing: every row found is drawn, and the foot is in sight");
  w.seek(0, "zzz", cx);
  eq(notes(w.render(), 0), ["Nothing by that name"], "nothing found: only that");
  w.seek(0, "", cx);
  // The next window opens where the right side was before.
  SHARED["glyph.side"] = left;
}

// The window's own keys. A fresh window, where typing goes to the left side until a press says otherwise.
w = new Transfer(cx);
await settled();
key("/", "/");
timers.splice(0).forEach((fn) => fn(cx));
eq([w.sides[0].editing, w.keyboard], [true, { kind: "path", side: 0 }], "a path started as the window opens keeps the keyboard: the window's second hold on it a moment later leaves a field alone");
key("escape");
{
  const [L, R] = w.sides;
  step(w.render(), { x: 1400, y: 900 }, [], null);
  key("i", "i");
  eq([L.find, R.find, L.finding, w.keyboard, L.finder.has()], ["i", "", true, { kind: "find", side: 0 }, true], "a letter typed over neither side, before any press: the left side finds it, and its field takes the keyboard");
  key("m", "m");
  eq(L.find, "i", "the rest is typed in that field: the window adds nothing then");
  L.finder.type("im", cx);
  eq(rows(w.render(), 0), ["import.py"], "and the field narrows the rows");
  tap(w.render(), "e1-Makefile");
  eq([w.handle.is_focused(), w.keyboard, L.find, Boolean(fieldOf(w.render(), "find0"))], [true, null, "im", true], "a press on a row gives the window the keyboard back; the left side keeps its find");
  step(w.render(), { x: 1400, y: 900 }, [], null);
  key("m", "m");
  eq([R.find, L.find, w.keyboard], ["m", "im", { kind: "find", side: 1 }], "over neither side: the side last pressed on");
  press(w.render(), "blank1");
  lift(w.render(), "side1");
  eq(w.handle.is_focused(), true, "a press on the empty part of a list gives the keyboard back too");
  glide(w.render(), "e0-import.py", { x: 200, y: 200 }, null);
  key("p", "p");
  eq([L.find, R.find, rows(w.render(), 0)], ["imp", "m", ["import.py"]], "over a side: that side, whichever was last pressed on");
  // Spaces, and keys that are not the window's.
  tap(w.render(), "e0-import.py");
  key("space", " ");
  eq(L.find, "imp ", "a space parts words once there is one");
  const stillL = L.find;
  w.seek(1, "", cx);
  glide(w.render(), "side1", { x: 600, y: 300 }, null);
  tap(w.render(), "e1-Makefile");
  const stops = stopped;
  key("space", " ");
  key("v", "v", { platform: true });
  key("v", "v", { control: true });
  key("e", "é", { alt: true });
  key("tab", "\t");
  eq([R.find, L.find, R.editing, stopped - stops], ["", stillL, false, 0], "a space alone starts nothing, nor do keys with Cmd, Ctrl or Alt, or a tab: they are left alone");
  // Backspace: a character off what is found, then up a folder.
  w.seek(1, "m🎉", cx);
  key("backspace");
  eq(R.find, "m", "Backspace takes the last character off what the side finds, a whole one");
  key("backspace");
  eq([R.find, R.finding, Boolean(fieldOf(w.render(), "find1"))], ["", false, false], "the last one: the box is the magnifier again");
  key("backspace");
  await settled();
  eq(at()[1], ["alpha", "/home/me"], "with nothing found, Backspace goes up a folder");
  click(w.render(), "p1-root");
  await settled();
  ASKS.length = 0;
  key("backspace");
  await settled();
  eq([at()[1], reads().length], [["alpha", "/"], 0], "and at the top folder, nowhere");
  click(w.render(), "p1-alpha/sp4");
  await settled();
  // Enter: the first row found.
  w.seek(1, "sup", cx);
  key("enter");
  eq([[...R.picked], R.find], [["suppliers.csv"], "sup"], "Enter with something found: as Enter in its field, the first row");
  w.seek(1, "", cx);
  const enters = stopped;
  key("enter");
  eq([[...R.picked], stopped - enters], [["suppliers.csv"], 0], "with nothing found it does nothing, and is left alone");
  // Esc, one thing at a time.
  w.seek(1, "ma", cx);
  w.seek(0, "imp", cx);
  CALLS.length = 0;
  key("escape");
  eq([R.find, L.find, closes()], ["", "imp", 0], "Esc: what the side under the pointer finds goes first");
  key("escape");
  eq([L.find, closes()], ["", 0], "then what the other side finds");
  key("escape");
  eq(closes(), 1, "then, with nothing left to undo, the window closes");
  CALLS.length = 0;
  click(w.render(), "find0");
  L.finder.type("sup", cx);
  key("escape");
  eq([L.find, w.keyboard, w.handle.is_focused(), Boolean(fieldOf(w.render(), "find0")), closes()], ["", null, true, false, 0], "Esc in a find field that holds something: it is emptied, the window takes the keyboard back, and stays open");
  click(w.render(), "find0");
  key("escape");
  eq([L.finding, w.handle.is_focused(), closes()], [false, true, 0], "Esc in an empty find field: the keyboard goes back to the window");
  click(w.render(), "type0");
  key("escape");
  eq([L.editing, closes()], [false, 0], "Esc in a path field closes only the field");
  key("escape");
  eq(closes(), 1, "and the next Esc, with nothing left, closes the window");
}

// Directly between two other machines. First what copy.js learns: how this computer's ssh
// gets to a machine, and which of two machines gets to the other's password prompt.
const SEALED = (pin) => ["-F", "none", "-o", "StrictHostKeyChecking=yes", "-o", "UserKnownHostsFile=/dev/null", "-o", "GlobalKnownHostsFile=/dev/null",
  "-o", `KnownHostsCommand=/bin/echo * ${pin}`, "-o", "PubkeyAuthentication=no", "-o", "IdentityAgent=none",
  "-o", "PreferredAuthentications=password,keyboard-interactive", "-o", "ControlMaster=no", "-o", "ControlPath=none"];
const BRAVO = "ssh-ed25519 AAAAC3bravo";
const toBravo = { on: "alpha", far: "bravo", ok: true, user: "me", addr: "10.0.0.6", port: "22", pin: BRAVO };
{
  ASKS.length = 0;
  eq(await reach("bravo"), { user: "me", name: "bravo.lan", port: "22", addrs: ["bravo.lan", "10.0.0.6"], pin: BRAVO }, "a machine: its user, name and port as ssh has them, the number found for the name, and the ed25519 key on record");
  eq(await reach("me@10.0.0.7:2222"), { user: "me", name: "10.0.0.7", port: "2222", addrs: ["10.0.0.7"], pin: "ecdsa-sha2-nistp256 AAAAE2foxtrot" }, "a target with a port; a number is not looked up");
  eq(await reach("delta-2"), { user: "me", name: "delta-2", port: "22", addrs: ["delta-2"], pin: null }, "a machine with no host key on record here, and no number found for its name");
  // bravo was learned of when the window above showed it, so only the other two are asked about here.
  const execs = ASKS.filter((a) => a[0] === "exec").map((a) => [a[1], ...a[2].filter((x) => !x.includes("getent"))]);
  eq(execs, [["ssh", "-G", "-p", "2222", "--", "me@10.0.0.7"], ["ssh-keygen", "-F", "[10.0.0.7]:2222", "-f", "/Users/me/.ssh/known_hosts"],
    ["ssh", "-G", "--", "delta-2"], ...["/Users/me/.ssh/known_hosts", "/Users/me/.ssh/known_hosts2", "/etc/ssh/ssh_known_hosts"].map((f) => ["ssh-keygen", "-F", "delta-2", "-f", f]), ["sh", "-c", "glyph", "delta-2"]],
    "asked of this computer's ssh, of each of its lists of known hosts, and for the name's number");
  ASKS.length = 0;
  await reach("bravo");
  eq(ASKS.length, 0, "what was learned is kept a while");
  const fleet = globalThis.__fleet;
  ASKS.length = 0;
  eq(await hops("alpha", "bravo", fleet), [toBravo, { on: "bravo", far: "alpha", why: "connect to host 10.0.0.5 port 22: Connection timed out" }], "alpha gets to bravo's prompt, by its number; bravo does not get to alpha");
  const tries = ASKS.filter((a) => a[0] === "exec" && a[1] === "ssh" && a[3].on === "alpha" && a[2][0] !== "-V");
  eq(tries.map((a) => a[2]), ["me@bravo.lan", "me@10.0.0.6"].map((to) => [...SEALED(BRAVO), "-n", "-o", "BatchMode=yes", "-o", "ConnectTimeout=6", "-p", "22", "--", to, "true"]),
    "asked of alpha's own ssh: no settings, no key, the one host key, and nothing to log in with");
  eq(await hops("alpha", "foxtrot", fleet), [{ on: "alpha", far: "foxtrot", why: "it takes no password" }, { on: "foxtrot", far: "alpha", why: "its scp is OpenSSH 8.2, and 9 or later is needed" }], "a machine that takes no password, and one whose scp is too old");
  eq((await hops("bravo", "foxtrot", fleet))[0], { on: "bravo", far: "foxtrot", ok: true, user: "me", addr: "10.0.0.7", port: "2222", pin: "ecdsa-sha2-nistp256 AAAAE2foxtrot" }, "another port");
  eq((await hops("alpha", "charlie", fleet)).map((h) => h.why), ["charlie is not reached over ssh", "charlie is not reached over ssh"], "a machine reached by a command");
  eq((await hops("alpha", "echo", fleet))[0].why, "this computer has no host key on record for it", "a machine this computer has no host key for");
  const a = { on: "a", far: "b", ok: true }, b = { on: "b", far: "a", ok: true }, no = { on: "a", far: "b", why: "x" };
  eq([hopFor([a, b], "a"), hopFor([a, b], "b"), hopFor([no, b], "a"), hopFor([no, { ...b, ok: false }], "a"), hopFor(null, "a")], [a, b, b, null, null], "started where the files are when it can be, else where they go");
  const head = ["scp", "-r", ...SEALED(BRAVO), "-o", "ConnectTimeout=20", "-o", "NumberOfPasswordPrompts=1", "-P", "22", "--"];
  eq(directArgs({ from: "alpha", paths: ["/home/me/a b.txt", "/home/me/c [1]"], to: "bravo", dir: "/srv/in {y}" }, toBravo), [...head, "/home/me/a b.txt", "/home/me/c [1]", "me@10.0.0.6:/srv/in {y}/"],
    "started where the files are: every path as it is written");
  eq(directArgs({ from: "bravo", paths: ["/home/me/a[1] *.txt", "/home/me/b"], to: "alpha", dir: "/home/me" }, toBravo), [...head, "me@10.0.0.6:/home/me/a\\[1\\] \\*.txt", "me@10.0.0.6:/home/me/b", "/home/me/"],
    "started where they go: each one fetched from the far machine, its pattern letters escaped");
  const screen = async (out) => { globalThis.__hc = (args) => (args[0] === "read" ? { code: 0, stdout: out, stderr: "" } : null); const m = await meter("t1"); globalThis.__hc = null; return [m.ask, m.denied]; };
  eq([await screen("me@10.0.0.6's password: \n"), await screen("(me@10.0.0.6) Password:\n\n"), await screen("scp: /home/me/x: Permission denied\r\nx.txt  40%  1MB\n"), await screen("me@10.0.0.6: Permission denied (publickey,password).\r\nme@10.0.0.6's password: ")],
    [[true, false], [true, false], [false, false], [true, true]], "a screen that stands at a password prompt, and one where a login was refused (a file that may not be read is not that)");
  // scp's meter: how fast, how long is left, and its word for a copy that stopped moving.
  const read = async (out) => { globalThis.__hc = (args) => (args[0] === "read" ? { code: 0, stdout: out, stderr: "" } : null); const m = await meter("t1"); globalThis.__hc = null; return [m.pct, m.speed, m.eta, m.stalled]; };
  eq([await read("Makefile                 40%   1MB  11.2MB/s   00:07 ETA\n"), await read("big.iso    3%  512KB   0.0KB/s   --:-- ETA\n"), await read("big.iso   12%    1GB   1.2GB/s 1:02:33 ETA\n"),
    await read("big.iso   12%  100MB   0.0KB/s - stalled -\n"), await read("done.txt 100%  150MB  12.0MB/s   00:12    \n"), await read("me@10.0.0.6's password: ")],
    [[40, "11.2MB/s", "00:07", false], [3, "0.0KB/s", null, false], [12, "1.2GB/s", "1:02:33", false], [12, "0.0KB/s", null, true], [100, "12.0MB/s", null, false], [null, null, null, false]],
    "scp's meter gives the speed and the time left; a time without ETA is how long it took, and is not shown as time left");
}

// The window with two other machines on show.
spaces().forEach((s) => { s.active = s.id === "alpha/sp4"; });
SHARED["glyph.side"] = { on: "bravo", path: "/home/me" };
delete SHARED["glyph.copies"];
globalThis.__props = { role: "transfer", overlay: "ov8" };
delete SHARED["glyph.routes"];
const heldBefore = held;
timers.length = 0;
w = new Transfer(cx);
root = w.render();
eq([icons(byId(root, "direct-way")), byId(root, "direct-way").props.tooltip[0], Boolean(byId(root, "direct-key"))], [["ring"], "Checking if direct copy is available", false], "two other machines: the window asks whether one can log in to the other, and says only that it is checking");
{
  // The window takes the keyboard as it opens, so that keys stop going to the terminal behind it, and Esc closes it.
  const pending = timers.length;
  timers.forEach((fn) => fn(cx));
  timers.length = 0;
  CALLS.length = 0;
  const top = byId(w.render(), "transfer");
  top.handlers.on_key_down({ key: "a", key_char: "a", modifiers: { platform: true } }, cx);
  top.handlers.on_key_down({ key: "a", key_char: "a", modifiers: { control: true } }, cx);
  const quiet = CALLS.length + w.sides[0].find.length + w.sides[1].find.length;
  top.handlers.on_key_down({ key: "escape" }, cx);
  eq([held - heldBefore, pending > 0, Boolean(top.props.track_focus), quiet, CALLS.filter((c) => c[0] === "closeOverlay").map((c) => c[1])], [2, true, true, 0, ["ov8"]], "the window takes the keyboard as it opens and a moment later; a letter with Cmd or Ctrl does nothing, Esc with nothing to undo closes it");
  CALLS.length = 0;
}
await settled();
root = w.render();
eq([w.secret.masked, w.secret.placeholder], [true, "password"], "the password field hides what is typed");
eq([icons(byId(root, "direct-way")), text(byId(root, "direct-way")), byId(root, "direct-key").children[0].__node.kind, Boolean(byId(root, "send-way"))],
  [["bolt", "server"], "me @ bravo", "Input", false], "one can: a bolt, the user and the machine whose password a copy takes, and the field, before any row is picked");
eq(byId(root, "direct-way").props.tooltip[0], "alpha logs in to bravo. Enter me@bravo's password to enable direct copy",
  "it says which of the two logs in to the other, and what the password does");
stopped = 0;
byId(root, "direct-key").handlers["on_mouse_down:left"]({}, cx);
eq([w.secret.focused, stopped], [1, 1], "a press on the field's box gives it the keyboard, and does not move the window");
key("x", "x");
key("/", "/");
key("backspace");
key("enter");
eq([w.sides.map((s) => [s.find, s.editing]), w.keyboard, at()], [[["", false], ["", false]], { kind: "secret", side: null }, [["alpha", SHOP], ["bravo", "/home/me"]]],
  "typing in the password field is the field's: no find, no path, and Backspace there goes up no folder");
CALLS.length = 0;
key("escape");
eq(closes(), 1, "Esc there closes the window, as it did");
CALLS.length = 0;
tap(root, "e0-Makefile");
root = w.render();
eq([text(byId(root, "direct-way")), Boolean(byId(root, "direct-key"))], ["me @ bravo", true], "with a row picked: the same user, machine and field");
eq([tipOf(root, "send"), icons(byId(root, "send-way")), tipOf(root, "send-way")], [null, ["laptop"], "Through this computer"],
  "no password: the arrow wears this computer's laptop, which says the copy passes through here");
// Left empty, the copy is the one there always was.
ASKS.length = 0;
click(root, "send");
await settled();
eq(asked("run").map((a) => a.slice(0, 12)), [["run", "--bg", "--no-parent", "--no-notify", "--json", "--label", "glyph.copy=1", "--", "scp", "-3", "-r", "-o"]], "left empty: through this computer, as before");
// With a password: started on the machine the files are on, and the password typed at its prompt.
let screenNow = "";
const sent = [];
globalThis.__hc = (args) => {
  if (args[0] === "run") return { code: 0, stdout: JSON.stringify({ address: `alpha/t${7 + sent.length}`, state: "live" }), stderr: "" };
  if (args[0] === "read") return { code: 0, stdout: screenNow, stderr: "" };
  return null;
};
delete SHARED["glyph.copies"];
tap(w.render(), "e0-Makefile");
w.secret.type("pw -one", cx);
root = w.render();
eq([byId(root, "direct-key").props.border_color[0], byId(root, "direct-way").props.text_color[0]], ["#cba6f7", "#cba6f7"], "a password typed: the field's border and the bolt light up");
eq([icons(byId(root, "send-way")), byId(root, "send-way").props.tooltip[0], byId(root, "send-way").props.text_color[0]], [["bolt"], "Direct copy from alpha to bravo", "#cba6f7"], "and the arrow wears a bolt, which says the copy is direct");
ASKS.length = 0; timers.length = 0; screenNow = "";
w.secret.submit(cx);
await settled();
eq(asked("run"), [["run", "--on", "alpha", "--bg", "--no-parent", "--no-notify", "--json", "--label", "glyph.copy=1", "--", "scp", "-r", ...SEALED(BRAVO), "-o", "ConnectTimeout=20", "-o", "NumberOfPasswordPrompts=1", "-P", "22", "--", `${SHOP}/Makefile`, "me@10.0.0.6:/home/me/"]],
  "Enter in the field starts it: scp on alpha, in a terminal of hc's there");
eq(SHARED["glyph.copies"].map(({ at: _at, ...c }) => c), [{ id: "alpha/t7", from: "alpha", to: "bravo", dir: "/home/me", name: "Makefile", n: 1, one: true, direct: "bravo" }], "it is listed, with the machine it logs in to");
eq([w.secret.value(), JSON.stringify(SHARED).includes("pw -one"), w.keys.get("alpha/t7")], ["", false, { secret: "pw -one", armed: true, left: 1 }], "the field is emptied, and the password is held by the window alone, for that copy");
eq([asked("send"), timers.length], [[], 1], "no prompt yet: nothing is typed, and the screen is looked at again soon");
screenNow = "me@10.0.0.6's password: ";
timers.splice(0).forEach((fn) => fn(cx));
await settled();
eq([asked("send"), w.keys.size], [[["send", "--force", "--", "alpha/t7", "pw -one"]], 0], "at the prompt: typed once, and let go of");
timers.splice(0).forEach((fn) => fn(cx));
w.tick(cx);
await settled();
root = w.render();
eq([asked("send").length, asked("kill").length, timers.length], [1, 0, 0], "the prompt still on the screen is not typed into twice");
eq([icons(byId(root, "copy-alpha/t7")).includes("bolt"), byId(root, "copy-alpha/t7").props.tooltip[0]], [true, "Makefile: alpha → bravo, direct, into ~. me@10.0.0.6's password:"], "its pill wears the bolt");
screenNow = "Makefile                 40%   1MB  11.2MB/s   00:07 ETA\n";
w.tick(cx);
await settled();
eq(text(byId(w.render(), "copy-alpha/t7")), "Makefile bravo 40% 11.2MB/s 00:07 left", "then scp's percent, speed and time left, as for any copy");
screenNow = "Makefile                 40%   1MB   0.0KB/s - stalled -\n";
w.tick(cx);
await settled();
eq(text(byId(w.render(), "copy-alpha/t7")), "Makefile bravo 40% 0.0KB/s stalled", "a copy that stopped moving says so, in scp's word");
// A window that holds no password for a copy at its prompt says so, and the peek takes the typing.
screenNow = "me@10.0.0.6's password: ";
w.fed.clear();
w.tick(cx);
await settled();
root = w.render();
eq([asked("send").length, byId(root, "copy-alpha/t7").props.tooltip[0]], [1, "Makefile: alpha → bravo, direct, into ~. Click to type bravo's password"], "a prompt this window has no password for: the pill asks");
CALLS.length = 0;
click(root, "copy-alpha/t7");
eq(runs(), [["terminal.peek", { terminal: "alpha/t7" }]], "a click peeks at its terminal, where it can be typed");
// Files that come from the far machine are a login each: every prompt gets the password, once.
delete SHARED["glyph.copies"]; sent.push(1);
tap(w.render(), "e1-fieldnotes");
also(w.render(), "e1-kettle");
root = w.render();
eq([text(byId(root, "direct-way")), icons(byId(root, "send-way"))], ["me @ bravo", ["laptop"]], "the other way round: bravo can't log in to alpha, so alpha would fetch, with bravo's password again");
eq(byId(root, "direct-way").props.tooltip[0].split(". ")[0], "alpha logs in to bravo", "and the bolt says which of them logs in");
w.secret.type("pw two", cx);
ASKS.length = 0; timers.length = 0; screenNow = "";
click(w.render(), "send");
await settled();
eq(asked("run").map((a) => [a.slice(0, 3), a.slice(a.lastIndexOf("--") + 1)]), [[["run", "--on", "alpha"], ["me@10.0.0.6:/home/me/fieldnotes", "me@10.0.0.6:/home/me/kettle", `${SHOP}/`]]], "started on alpha, which fetches each one from bravo");
eq(w.keys.get("alpha/t8"), { secret: "pw two", armed: true, left: 2 }, "two logins to come");
const look = async (out) => { screenNow = out; w.tick(cx); await settled(); return asked("send").length; };
eq([await look("me@10.0.0.6's password: "), await look("me@10.0.0.6's password: "), await look("fieldnotes/a.md 100% 2KB\n"), w.keys.get("alpha/t8")?.left, await look("fieldnotes/a.md 100% 2KB\nme@10.0.0.6's password: "), w.keys.size],
  [1, 1, 1, 1, 2, 0], "each prompt is typed into once, and after the last the password is let go of");
// A login that was refused ends the copy: the same password is not tried again.
delete SHARED["glyph.copies"]; sent.push(1);
tap(w.render(), "e1-fieldnotes");
also(w.render(), "e1-kettle");
w.secret.type("wrong", cx);
ASKS.length = 0; timers.length = 0; screenNow = "";
click(w.render(), "send");
await settled();
eq([await look("me@10.0.0.6's password: "), await look("me@10.0.0.6: Permission denied (publickey,password).\r\nscp: Connection closed\r\nme@10.0.0.6's password: "), asked("kill"), w.keys.size],
  [1, 1, [["kill", "alpha/t9"]], 0], "refused: the copy is ended, and nothing more is typed");
// The password in the field is for one machine: it goes when the field would be for another, or for none.
tap(w.render(), "e0-Makefile");
w.secret.type("for bravo", cx);
tap(w.render(), "e0-Makefile");
eq([[...w.sides[0].picked], w.secret.value(), Boolean(byId(w.render(), "direct-key"))], [[], "for bravo", true], "nothing picked any more: the field is still for bravo, and keeps what was typed");
// Typed before any row is picked, it is the password of the copy that follows.
ASKS.length = 0; timers.length = 0; screenNow = ""; sent.push(1);
tap(w.render(), "e0-Makefile");
click(w.render(), "send");
await settled();
eq([asked("run").map((a) => a.slice(0, 3)), w.secret.value(), w.keys.get("alpha/t10")?.secret], [[["run", "--on", "alpha"]], "", "for bravo"], "a password typed first, then a row picked: the copy goes directly with it");
// Carried onto a folder's row with a password typed: the same direct copy, into that folder.
delete SHARED["glyph.copies"]; sent.push(1);
tap(w.render(), "e0-Makefile");
w.secret.type("pw three", cx);
press(w.render(), "e0-Makefile", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-Makefile", { x: 240, y: 101 });
glide(w.render(), "e1-kettle", { x: 600, y: 90 });
eq([lit(w.render(), "e1-kettle"), w.secret.value()], [true, "pw three"], "the folder's row is lit, and the field still holds the password");
ASKS.length = 0; timers.length = 0; screenNow = "";
lift(w.render(), "e1-kettle");
await settled();
eq(asked("run").map((a) => [a.slice(0, 3), a.slice(a.lastIndexOf("--") + 1)]), [[["run", "--on", "alpha"], [`${SHOP}/Makefile`, "me@10.0.0.6:/home/me/kettle/"]]],
  "let go there: that folder is read, and scp on alpha copies directly into it");
eq([w.secret.value(), w.keys.get("alpha/t11"), SHARED["glyph.copies"].map((c) => [c.dir, c.direct])], ["", { secret: "pw three", armed: true, left: 1 }, [["/home/me/kettle", "bravo"]]],
  "the field is emptied, and the password is held by the window alone, for that copy");
tap(w.render(), "e0-Makefile");
w.secret.type("pw four", cx);
press(w.render(), "e0-Makefile", 1, {}, { x: 200, y: 100 });
glide(w.render(), "e0-Makefile", { x: 240, y: 101 });
glide(w.render(), "e1-fieldnotes", { x: 600, y: 60 });
ASKS.length = 0; CALLS.length = 0;
lift(w.render(), "e1-fieldnotes");
await settled();
eq([asked("run").length, said(), w.secret.value(), [...w.sides[0].picked]], [0, [["warning", "fieldnotes can't be read"]], "pw four", ["Makefile"]],
  "a folder that can't be read: nothing is copied, and the password and the row stay for another try");
w.secret.set_value("");
tap(w.render(), "e0-Makefile");
w.keys.clear(); timers.length = 0;
delete SHARED["glyph.copies"];
// Two machines that can each log in to the other: the password is that of the machine the
// files go to, so with nothing picked the field is for the right side's.
const bothWays = [{ on: "alpha", far: "bravo", ok: true, user: "me", addr: "10.0.0.6", port: "22", pin: BRAVO }, { on: "bravo", far: "alpha", ok: true, user: "you", addr: "10.0.0.5", port: "22", pin: BRAVO }];
const oneWay = w.routes.get("alpha\nbravo");
w.routes.set("alpha\nbravo", { asking: false, at: Date.now(), hops: bothWays });
w.guard();
root = w.render();
eq([text(byId(root, "direct-way")), byId(root, "direct-way").props.tooltip[0].split(". ")[0]],
  ["me @ bravo", "alpha logs in to bravo"],
  "both can: with nothing picked, the field is for the machine on the right");
w.secret.type("for bravo", cx);
tap(w.render(), "e1-fieldnotes");
root = w.render();
eq([text(byId(root, "direct-way")), w.secret.value(), byId(root, "direct-way").props.tooltip[0].split(". ")[0]], ["you @ alpha", "", "bravo logs in to alpha"],
  "a row picked on the right: the copy would log in to alpha, and bravo's password is not left in the field");
tap(w.render(), "e1-fieldnotes");
w.routes.set("alpha\nbravo", oneWay);
w.guard();
tap(w.render(), "e0-Makefile");
w.secret.type("for bravo", cx);
click(w.render(), "m1-foxtrot");
await settled();
root = w.render();
eq([w.secret.value(), byId(root, "direct-way").props.opacity?.[0], byId(root, "direct-way").props.tooltip[0]],
  ["", 0.45, "No direct copy. alpha → foxtrot: it takes no password. foxtrot → alpha: its scp is OpenSSH 8.2, and 9 or later is needed"], "another machine on show: the field is emptied. Two of which neither can log in to the other: a faint bolt that says why");
eq([[...w.sides[0].picked], Boolean(byId(root, "direct-key")), icons(byId(root, "send-way"))], [["Makefile"], false, ["laptop"]], "and, with the row still picked, no field for them");
click(w.render(), "m1-local");
await settled();
eq(Boolean(byId(w.render(), "direct")), false, "this computer on one side: nothing about a direct way");
// What was learned of two machines is kept for the next window, which shows it at once.
{
  const kept = SHARED["glyph.routes"]["alpha\nbravo"];
  SHARED["glyph.side"] = { on: "bravo", path: "/home/me" };
  const next = new Transfer(cx);
  eq([kept.hops.map((h) => Boolean(h.ok)), icons(byId(next.render(), "direct-way")), Boolean(byId(next.render(), "direct-key")), JSON.stringify(SHARED["glyph.routes"]).includes("for bravo")],
    [[true, false], ["bolt", "server"], true, false], "a window opened again shows the bolt and the field at once, from what the last one learned; no password is kept with it");
  SHARED["glyph.routes"]["alpha\nbravo"] = { ...kept, at: 1 };
  const later = new Transfer(cx);
  const first = icons(byId(later.render(), "direct-way"));
  await settled();
  eq([first, SHARED["glyph.routes"]["alpha\nbravo"].at > 1], [["bolt", "server"], true], "an old answer is shown while the machines are asked again, and the new one is kept");
}
// The window closing takes its passwords with it.
click(w.render(), "m1-bravo");
await settled();
tap(w.render(), "e0-Makefile");
w.secret.type("held", cx);
w.keys.set("alpha/t99", { secret: "held", armed: true, left: 1 });
const repeats = tasks.splice(0);
{
  const mine = new Transfer(cx), own = tasks.splice(0);
  eq([own.map((t) => [t.ms, t.cancelled])], [[[20000, false], [1500, false]]], "a window has two timers that repeat: machines every 20 s, copies every 1.5 s");
  mine.gone();
  eq(own.map((t) => t.cancelled), [true, true], "both end when the window goes");
  eq([repeats.includes(w.ticking), w.learning.cancelled, w.ticking.cancelled], [true, false, false], "and only its own: another window's go on");
}
w.gone();
eq([w.secret.value(), w.keys.size, w.learning.cancelled, w.ticking.cancelled], ["", 0, true, true], "closing the window lets go of every password, and ends its timers");
globalThis.__hc = null;
spaces().forEach((s) => { s.active = s.id === "sp2"; });

// The bar: its button, its key, and how each copy ended.
globalThis.__props = { role: "bar" };
delete SHARED["glyph.copies"];
const bar = new Bar(cx);
await settled();
root = bar.render();
eq(byId(root, "transfer").props.tooltip[0], "Copy files between machines (⇧⌘T)", "the bar's button, with its key");
CALLS.length = 0;
click(root, "transfer");
globalThis.__deliver("transfer");
await settled();
const spec = { mod: "glyph", kind: "window", key: "glyph.transfer", width: 880, height: 560, props: { role: "transfer" } };
eq(CALLS.filter((c) => c[0] === "openOverlay"), [["openOverlay", spec], ["openOverlay", spec]], "the button and the key open the one window");
// Asked for again while the window shows, it closes.
{
  const overlays = () => CALLS.filter((c) => c[0].endsWith("Overlay"));
  globalThis.__props = { role: "transfer", overlay: "ov9" };
  let open = new Transfer(cx);
  globalThis.__props = { role: "bar" };
  CALLS.length = 0;
  globalThis.__deliver("transfer");
  await settled();
  eq(overlays(), [["closeOverlay", "ov9"]], "the key again, with the window on show: it closes");
  open.gone();
  CALLS.length = 0;
  click(bar.render(), "transfer");
  eq(overlays(), [["openOverlay", spec]], "and once more opens it");
  globalThis.__props = { role: "transfer", overlay: "ov10" };
  open = new Transfer(cx);
  globalThis.__props = { role: "bar" };
  CALLS.length = 0;
  click(bar.render(), "transfer");
  eq(overlays(), [["closeOverlay", "ov10"]], "the button closes it too");
  CALLS.length = 0;
  click(bar.render(), "transfer");
  eq(overlays(), [["openOverlay", spec]], "a window that did not go when told is not asked twice: the next press opens one");
  open.gone();
  globalThis.__props = { role: "transfer", overlay: "ov11" };
  open = new Transfer(cx);
  open.gone();
  globalThis.__props = { role: "bar" };
  CALLS.length = 0;
  globalThis.__deliver("transfer");
  await settled();
  eq(overlays(), [["openOverlay", spec]], "a window closed by its own x: the key opens it again");
  // What a copy's notice sends when clicked: it opens the window, and leaves an open one alone.
  CALLS.length = 0;
  globalThis.__deliver("transfer-show");
  await settled();
  eq(overlays(), [["openOverlay", spec]], "a clicked notice opens the window");
  globalThis.__props = { role: "transfer", overlay: "ov12" };
  open = new Transfer(cx);
  globalThis.__props = { role: "bar" };
  CALLS.length = 0;
  globalThis.__deliver("transfer-show");
  await settled();
  eq(overlays(), [], "and does nothing when it shows already");
  open.gone();
}
const copy = (id, more = {}) => ({ id, from: null, to: "alpha", dir: SHOP, name: "import.py", n: 2, one: false, at: Date.now() - 5000, ...more });
const scp = { key: "program", name: "scp", icon: null, shell: false, agent: false };
terminals().push({ address: "t70", state: "live", status: null, parent: null, program: scp, report: {} });
SHARED["glyph.copies"] = [copy("t70"), copy("t71", { at: Date.now() }), copy("t72", { failed: "scp: nope" })];
root = bar.render();
eq(byId(root, "transfer").props.tooltip[0], "Copy files between machines, 2 under way, 1 failed (⇧⌘T)", "it counts the copies, and its key ends the words");
ASKS.length = 0; CALLS.length = 0;
bar.look(cx);
await settled();
eq([asked("get"), said()], [[], []], "a live copy, one just started and one known to have failed are left alone");
// One that ended well is told and forgotten; one that failed stays, with scp's last line.
const facts = { t73: { state: "finished", exit_code: 0 }, t74: { state: "finished", exit_code: 1 }, t75: { state: "live" } };
globalThis.__hc = (args) => {
  if (args[0] === "get") return facts[args[1]] ? { code: 0, stdout: JSON.stringify(facts[args[1]]), stderr: "" } : { code: 3, stdout: "", stderr: '{"error":{"kind":"not_found"}}' };
  if (args[0] === "read") return { code: 0, stdout: "import.py   100%   18KB\r\nscp: /home/me/x: No space left on device\r\n\n", stderr: "" };
  return null;
};
SHARED["glyph.copies"] = [copy("t73"), copy("t74", { name: "x", n: 1 }), copy("t75"), copy("t76")];
ASKS.length = 0; CALLS.length = 0;
bar.render();
bar.look(cx);
await settled();
eq(asked("get").map((a) => a[1]), ["t73", "t74", "t75", "t76"], "copies whose terminals are no longer live are asked about");
eq(said(), [["success", "Copied import.py +1"], ["error", "Could not copy x"]], "the bar says how each ended");
eq(CALLS.filter((c) => c[0] === "notify").map((c) => [c[1].body, c[1].action]), [["This Mac → alpha, into ~/acme-shop-backend", { name: "glyph.transfer-show" }], ["scp: /home/me/x: No space left on device", { name: "glyph.transfer-show" }]], "where it went, or scp's last line; a click on either opens the window");
eq([asked("rm"), SHARED["glyph.copies"].map((c) => [c.id, c.failed ?? null])], [[["rm", "t73"]], [["t74", "scp: /home/me/x: No space left on device"], ["t75", null]]], "done: forgotten, its terminal removed. Failed: kept. Still live: kept. Gone from hc: forgotten");
ASKS.length = 0; CALLS.length = 0;
bar.render();
bar.look(cx);
await settled();
eq([asked("get"), said()], [[], []], "nothing is said twice, and hc is not asked again at once");
bar.settling.get("t75").at = 0;
bar.render();
bar.look(cx);
await settled();
eq(asked("get").map((a) => a[1]), ["t75"], "one hc still calls live is asked again later");
// A direct copy whose login was refused says so by the machine's name; a host key that is
// not the one on record is said as ssh says it.
globalThis.__hc = (args) => {
  if (args[0] === "get") return { code: 0, stdout: JSON.stringify({ state: "finished", exit_code: 1 }), stderr: "" };
  const screens = { "alpha/t80": "me@10.0.0.6: Permission denied (publickey,password).\r\nscp: Connection closed\r\n", "alpha/t81": "Host key verification failed.\r\nscp: Connection closed\r\n", "alpha/t82": "me@10.0.0.6's password: \r\n" };
  if (args[0] === "read") return { code: 0, stdout: screens[args[1]], stderr: "" };
  return null;
};
SHARED["glyph.copies"] = ["alpha/t80", "alpha/t81", "alpha/t82"].map((id) => copy(id, { from: "alpha", to: "bravo", direct: "bravo" }));
for (const c of SHARED["glyph.copies"]) await settle(c);
eq(SHARED["glyph.copies"].map((c) => c.failed), ["bravo did not take the password", "Host key verification failed.", "ended at bravo's password prompt"],
  "a direct copy that was refused says which machine refused; a wrong host key is told as ssh tells it; one ended at its prompt says that");
// A copy between two other machines that ended well says which way it went.
globalThis.__hc = (args) => (args[0] === "get" ? { code: 0, stdout: JSON.stringify({ state: "finished", exit_code: 0 }), stderr: "" } : null);
SHARED["glyph.copies"] = [copy("alpha/t83", { from: "alpha", to: "bravo", direct: "bravo" }), copy("t84", { from: "alpha", to: "bravo" })];
CALLS.length = 0;
for (const c of [...SHARED["glyph.copies"]]) await settle(c);
eq(CALLS.filter((c) => c[0] === "notify").map((c) => c[1].body), ["alpha → bravo, direct, into ~/acme-shop-backend", "alpha → bravo, through this computer, into ~/acme-shop-backend"], "the notice of a copy between two other machines says which way it went");
// A copy dismissed while hc was being asked how it ended is not told.
SHARED["glyph.copies"] = [];
CALLS.length = 0;
await settle(copy("alpha/t80", { direct: "bravo" }));
eq([said(), SHARED["glyph.copies"]], [[], []], "one that is no longer listed: nothing is said");
SHARED["glyph.copies"] = [copy("t74", { failed: "x" }), copy("t75")];
// settle() by itself: hc out of reach changes nothing.
globalThis.__hc = (args) => (args[0] === "get" ? { code: 1, stdout: "", stderr: "core did not answer" } : null);
await settle(copy("t75"));
eq(SHARED["glyph.copies"].map((c) => c.id), ["t74", "t75"], "hc out of reach: the copy stays listed");
globalThis.__hc = (args) => (args[0] === "get" ? { code: 3, stdout: "", stderr: '{"error":{"kind":"machine_unreachable","message":"alpha is connecting"}}' } : null);
await settle(copy("t75"));
eq(SHARED["glyph.copies"].map((c) => c.id), ["t74", "t75"], "a machine that can't be asked just now: its copy stays listed too");
globalThis.__hc = null;

// The right-click menu (filemenu.js), done on the machine of the side pressed on: a menu copy
// of the mod against the window, its popup going as Herdr has it go (its copy's close()), and
// the window's own draw and timers doing the choice. Side 0 is on a real folder, read and
// changed by the real sh; side 1 is alpha's project, of the fake fleet.
{
  const { FileMenu, LOCAL, panelOf } = await import("./filemenu.mjs");
  const { spawnSync } = await import("node:child_process");
  const { existsSync, lstatSync, readFileSync, symlinkSync } = await import("node:fs");
  const clip = [];
  cx.write_to_clipboard = (text) => clip.push(text);
  const W = { role: "transfer", overlay: "ov7" };
  globalThis.__props = W;
  SHARED["glyph.copies"] = [];
  SHARED["glyph.side"] = { on: "alpha", path: SHOP };
  Object.assign(LOCAL, { trash: null, show: "open", known: Promise.resolve(), done: true });
  const REAL = path.join(process.cwd(), "transfer-menu");
  rmSync(REAL, { recursive: true, force: true });
  const put = (rel, body = "x") => { mkdirSync(path.dirname(path.join(REAL, rel)), { recursive: true }); writeFileSync(path.join(REAL, rel), body); };
  for (const n of ["alpha.txt", "beta.txt", "gamma.md", "keep/k.txt", "-dash.txt", "it's \"q\".txt", "deep/inner/x.txt", "README.md", "zeta.txt"]) put(n);
  symlinkSync("keep", path.join(REAL, "to-keep"));
  const there = (rel) => { try { lstatSync(path.join(REAL, rel)); return true; } catch { return false; } };
  const realSh = (command, args, options) => {
    if (command === "open") return { code: 0, stdout: "", stderr: "" };
    if (command !== "sh" || options?.on || !String(args[1] ?? "").includes(REAL)) return undefined;
    const r = spawnSync("/bin/sh", args, { encoding: "utf8" });
    return { code: r.status, stdout: r.stdout, stderr: r.stderr };
  };
  globalThis.__exec = realSh;
  // Earlier checks ran timers by hand: what is left of them is no part of this.
  timers.length = 0;
  waits.length = 0;
  w = new Transfer(cx);
  const t300 = timers[waits.lastIndexOf(300)];
  await settled();
  const [L, R] = w.sides;
  w.go(0, null, REAL, cx);
  await settled();
  const R0 = () => w.render(cx);
  // A timer of no wait runs, as Herdr runs it before the next frame.
  const zero = async (n = 4) => {
    for (let r = 0; r < n; r++) {
      await settled();
      for (let k = 0; k < waits.length; k++) if (waits[k] === 0) { const fn = timers[k]; timers.splice(k, 1); waits.splice(k, 1); k -= 1; fn(cx); }
    }
  };
  const rightOn = (id) => byId(R0(), id).handlers["on_mouse_down:right"]({ button: "right", click_count: 1, position: { x: 300, y: 300 }, modifiers: {} }, cx);
  let menu = null, mp = null;
  const asMenu = (fn) => { globalThis.__props = mp; try { return fn(); } finally { globalThis.__props = W; } };
  const openMenu = () => { const spec = CALLS.filter((c) => c[0] === "openOverlay").at(-1)[1]; mp = { ...spec.props, overlay: "ov9" }; menu = asMenu(() => new FileMenu(cx)); return spec; };
  const menuRoot = () => asMenu(() => menu.render(cx));
  const menuRows = () => byId(menuRoot(), "filemenu").children.map((c) => text(c.__node.children.at(-1).__node));
  const closes = () => CALLS.filter((c) => c[0] === "closeOverlay" && c[1] === "ov9").length;
  // The popup goes, as Herdr has it go: its copy's close(); then the window is drawn, and its timer runs.
  const goes = async () => { asMenu(() => menu.gone()); await settled(); R0(); await zero(); await settled(); await settled(); };
  const tapRow = (k) => { const b = closes(); asMenu(() => byId(menuRoot(), `fm-${k}`).handlers.on_click({}, cx)); return closes() > b; };
  const choose = async (verb) => { const k = w.menu.rows.findIndex((r) => r.verb === verb); if (tapRow(k) || tapRow(k)) await goes(); };
  const look = async () => { for (let k = 0; k < 4; k++) await settled(); };
  const pane = focusHandle();
  eq(rows(R0(), 0), ["deep", "keep", "to-keep", "-dash.txt", "alpha.txt", "beta.txt", "gamma.md", "it's \"q\".txt", "README.md", "zeta.txt"], "a real folder on the left, read by the real sh");

  // A row's menu. A row that is not picked is picked alone first, and the other side lets go.
  tap(R0(), "e1-Makefile");
  CALLS.length = 0;
  rightOn("e0-alpha.txt");
  let spec = openMenu();
  eq([spec.mod, spec.kind, spec.width, spec.at, spec.props.role, spec.props.panel === w.token, panelOf(w.token) === w], ["glyph", "popup", 260, { x: 300, y: 300 }, "filemenu", true, true], "a right-click on a row opens the menu as a popup where it was pressed, which Herdr does not hear over a window, with this window as its host");
  eq([[...L.picked], [...R.picked]], [["alpha.txt"], []], "the row is picked alone first, and the other side lets go of what it had");
  await look();
  eq(menuRows(), ["Copy to acme-shop-backend on alpha", "New file", "New folder", "Rename", "Copy path", "Show in Finder", "Delete"], "a file's menu: first the copy to the other side, in words that say where to, then the panel's rows but the relative path");
  eq([w.menu.kind, w.menu.on, w.menu.top, w.menu.what, w.menu.flat], ["file", null, REAL, "f", true], "about that file, by its folder and name, looked at on its machine as the menu opens");
  eq(byId(R0(), "e0-alpha.txt").props.border_color?.[0], "#cba6f7", "the row it is about keeps an accent outline while it is open");
  // Copy path, done once the popup went; the keyboard back to the window from a timer of its own.
  pane.focus();
  await choose("copy");
  eq([clip.at(-1), w.menu, FOCUS.owner === w.handle], [path.join(REAL, "alpha.txt"), null, true], "Copy path: its whole path; and the window takes the keyboard back, which Herdr gave the pane as the popup went");
  // Esc (Herdr's overlay.close), with no press while the menu was open: the keyboard comes back.
  rightOn("e0-beta.txt");
  openMenu();
  pane.focus();
  await goes();
  eq(FOCUS.owner === w.handle, true, "closed with no choice and no press: the window takes the keyboard back");
  // A press elsewhere closed it: the keyboard stays where that press put it.
  rightOn("e0-beta.txt");
  openMenu();
  byId(R0(), "transfer").handlers.on_mouse_down_out({ button: "left" }, cx);
  pane.focus();
  await goes();
  eq(FOCUS.owner === pane, true, "a press beside the window closed it: the keyboard stays where that press put it");
  // A press on the menu itself is the menu's.
  rightOn("e0-beta.txt");
  openMenu();
  byId(R0(), "transfer").handlers.on_mouse_down_out({ button: "left" }, cx);
  asMenu(() => byId(menuRoot(), "filemenu").handlers["on_mouse_down:left"]({ button: "left" }, cx));
  pane.focus();
  await goes();
  eq(FOCUS.owner === w.handle, true, "a press on the menu, heard by the window as one beside it, is not taken for one elsewhere");
  // A press on the window while the menu is open: the window has the keyboard at once.
  rightOn("e0-beta.txt");
  openMenu();
  pane.focus();
  byId(R0(), "transfer-refresh").handlers["on_mouse_down:left"]({ button: "left", position: { x: 1, y: 1 }, modifiers: {} }, cx);
  eq([FOCUS.owner === w.handle, w.menu.pressed], [true, true], "a press on a control of the window while the menu is open: the window takes the keyboard there and then");
  byId(R0(), "find0").handlers["on_mouse_down:left"]({ button: "left", position: { x: 1, y: 1 }, modifiers: {} }, cx);
  click(R0(), "find0");
  await goes();
  eq(FOCUS.owner === w.sides[0].finder, true, "and when the popup has gone, the keyboard is left where that press put it, a field too");
  w.clear(0, cx, true);
  await settled();

  // Several picked: the menu is about all of them.
  tap(R0(), "e0-alpha.txt");
  also(R0(), "e0-beta.txt");
  also(R0(), "e0-to-keep");
  rightOn("e0-beta.txt");
  openMenu();
  await look();
  eq([[...L.picked], w.menu.kind, w.menu.items.map((x) => [x.name, x.what])], [["alpha.txt", "beta.txt", "to-keep"], "many", [["alpha.txt", "f"], ["beta.txt", "f"], ["to-keep", "l"]]], "a row that is one of several picked keeps them, and the menu is about each, looked at in one run");
  eq(menuRows(), ["Copy to acme-shop-backend on alpha", "New file", "New folder", "Copy paths", "Delete 3 items"], "several: the copy, new things, their paths, Delete that says how many");
  eq(["e0-alpha.txt", "e0-beta.txt", "e0-to-keep", "e0-gamma.md"].map((id) => byId(R0(), id).props.border_color?.[0] ?? null), ["#cba6f7", "#cba6f7", "#cba6f7", null], "each of them outlined");
  await choose("copy");
  eq(clip.at(-1), ["alpha.txt", "beta.txt", "to-keep"].map((n) => path.join(REAL, n)).join("\n"), "Copy paths: one a line");
  // Delete, for good (no trash here): words true for each, a link removed as a link.
  rightOn("e0-beta.txt");
  openMenu();
  await look();
  let del = w.menu.rows.findIndex((r) => r.twice);
  tapRow(del);
  eq(text(byId(menuRoot(), `fm-${del}`)), "Again to remove 1 link and delete 2 for good", "the red row for several: true for each of them");
  CALLS.length = 0;
  tapRow(del);
  await goes();
  await look();
  eq([there("alpha.txt"), there("beta.txt"), there("to-keep"), existsSync(path.join(REAL, "keep/k.txt")), said()], [false, false, false, true, []], "the second choice removes them, the link as a link, its folder and what is in it kept, and says nothing when all went");
  eq([rows(R0(), 0).includes("beta.txt"), [...L.picked], FOCUS.owner === w.handle], [false, [], true], "the side is read again in place, and the window has the keyboard");

  // A busy row: no second action while a script is at work on it.
  let unblock;
  globalThis.__exec = (c, a, o) => (c === "sh" && String(a[1]).includes('w=$(rm -- "$p" 2>&1)') ? new Promise((r) => { unblock = () => r(realSh(c, a, o)); }) : realSh(c, a, o));
  rightOn("e0-gamma.md");
  openMenu();
  await look();
  del = w.menu.rows.findIndex((r) => r.twice);
  tapRow(del);
  tapRow(del);
  await goes();
  let row = byId(R0(), "e0-gamma.md");
  eq([row.props.opacity?.[0], icons(row)[0], Boolean(row.handlers["on_mouse_down:right"]), Boolean(row.handlers["on_mouse_down:left"]), [...L.picked].includes("gamma.md")], [0.6, "ring", false, false, false],
    "while it is removed: faint, a turning ring, no press and no menu, and no longer picked, so the arrow does not offer it");
  CALLS.length = 0;
  w.menuAt(0, { kind: "file", name: "gamma.md" }, cx);
  eq(CALLS.filter((c) => c[0] === "openOverlay").length, 0, "no menu opens on a busy row, whoever asks");
  unblock();
  await look();
  eq([there("gamma.md"), w.busy.size, Boolean(byId(R0(), "e0-gamma.md"))], [false, 0, false], "done: removed, no longer busy, its row gone");
  globalThis.__exec = realSh;

  // What a copy under way reads from is neither removed nor renamed: said instead.
  SHARED["glyph.copies"] = [{ id: "t95", from: null, to: "alpha", dir: "/home/me", name: "zeta.txt", n: 1, one: true, at: Date.now() }];
  globalThis.__hc = (args) => (args[0] === "get" && args[1] === "t95" ? { code: 0, stdout: JSON.stringify({ address: "t95", argv: ["scp", "-3", "-r", "--", path.join(REAL, "zeta.txt"), "alpha:/home/me/"] }), stderr: "" } : null);
  rightOn("e0-zeta.txt");
  openMenu();
  await look();
  del = w.menu.rows.findIndex((r) => r.twice);
  tapRow(del);
  eq(text(byId(menuRoot(), `fm-${del}`)), "A copy under way reads from it", "Delete on what a copy reads: the red row says so");
  tapRow(del);
  await goes();
  await look();
  eq(there("zeta.txt"), true, "and the second choice removes nothing");
  rightOn("e0-zeta.txt");
  openMenu();
  await choose("rename");
  CALLS.length = 0;
  w.namer.type("eta.txt", cx);
  w.namer.submit(cx);
  await look();
  eq([there("zeta.txt"), there("eta.txt"), said()], [true, false, [["warning", "zeta.txt is not renamed"]]], "a rename of it: refused, with why");
  SHARED["glyph.copies"] = [];
  globalThis.__hc = null;

  // A right press beside the rows lets go of what is picked on that side, as a left press there
  // does; one on the way down leaves it as it is. Both open the menu of the folder on show.
  const two = w.view(0).rows.slice(0, 2).map((e) => e.name);
  tap(R0(), `e0-${two[0]}`);
  also(R0(), `e0-${two[1]}`);
  rightOn("path0");
  eq([[...L.picked], w.menu?.kind, w.menu?.from], [two, "top", "way"], "a right press on the way down: the menu of the folder on show, and what is picked stays");
  eq(byId(R0(), "type0").props.tooltip, undefined, "while a menu is open, the box beside the way down has no hover words, which Herdr would leave over the menu");
  // A part of the way down, and a folder's open button, whose right-click is its row's, open a
  // menu at a right-click too.
  const tips = () => { const root = R0(); return [...ways(root, 0), "in0-deep"].map((id) => tipOf(root, id)); };
  eq([tips().length > 2, tips().filter(Boolean)], [true, []], "nor has any part of the way down, or a folder's open button");
  w.dismiss();
  eq(byId(R0(), "type0").props.tooltip?.[0], "Type a path", "and has them again once it is closed");
  eq([tips().every(Boolean), tips().slice(-2)], [true, ["Read this folder again", "Open"]], "and so have they");
  // New file, with a folder on the way: a field on top of the list, with the keyboard.
  rightOn("list0");
  openMenu();
  eq([[...L.picked], L.anchor], [[], null], "a right press on the empty part of the list lets go of what is picked there");
  eq([menuRows(), w.menu.kind, byId(R0(), "list0").props.border_color[0]], [["New file", "New folder", "Copy path", "Show in Finder"], "top", "#cba6f7"], "the empty part of the list: the menu of the folder on show, the list's border in the accent");
  pane.focus();
  await choose("file");
  let root = R0();
  eq([Boolean(byId(root, "naming0")), byId(root, "rows0").children[0]?.__node?.id, FOCUS.owner === w.namer, w.keyboard?.kind, L.scroll.asked.at(-1)], [true, "naming0", true, "name", 0], "New file: a field in a row of its own on top of the list, scrolled to, with the keyboard");
  eq(waits.slice(-2), [120, 400], "it takes the keyboard again a moment later, should the popup's going give it away after");
  t300?.();
  eq(FOCUS.owner === w.namer, true, "the window's own second hold on the keyboard leaves the field alone");
  // The window's keys leave a name field alone, and Esc closes only it.
  for (const [k, ch] of [["a", "a"], ["/", "/"], ["backspace", ""]]) key(k, ch);
  eq([L.find, L.editing, L.path], ["", false, REAL], "letters, / and Backspace typed in the field start no find, no path, and go nowhere");
  CALLS.length = 0;
  key("escape");
  eq([w.naming, CALLS.filter((c) => c[0] === "closeOverlay").length, FOCUS.owner === w.handle], [null, 0, true], "Esc closes the field, and only it");
  rightOn("list0");
  openMenu();
  await choose("file");
  w.keyboard = null;
  CALLS.length = 0;
  key("escape");
  eq([w.naming, CALLS.filter((c) => c[0] === "closeOverlay").length], [null, 0], "also before the field has said it has the keyboard: the window stays open");
  rightOn("list0");
  openMenu();
  await choose("file");
  w.handle.focus();
  await zero();
  eq([Boolean(w.naming), FOCUS.owner === w.namer], [true, true], "losing the keyboard just after it opened, the field takes it back");
  w.naming.since = 0;
  w.handle.focus();
  eq(w.naming, null, "a click elsewhere later gives up");
  rightOn("list0");
  openMenu();
  await choose("file");
  CALLS.length = 0;
  w.namer.type("keep", cx);
  w.namer.submit(cx);
  eq([w.naming?.bad, said(), byId(R0(), "namer").props.border_color[0]], [true, [["warning", "keep is already there"]], "#fab387"], "a name already there: peach, a notice, nothing run");
  CALLS.length = 0;
  w.namer.type("x/../y", cx);
  w.namer.submit(cx);
  eq(said(), [["warning", ".. leads out of this folder"]], "a name that leads out of the folder: refused");
  w.namer.type("notes/today.md", cx);
  w.namer.submit(cx);
  eq(icons(byId(R0(), "naming0")).includes("ring"), true, "while it is made, the field turns");
  await look();
  eq([existsSync(path.join(REAL, "notes/today.md")), w.naming, [...L.picked], FOCUS.owner === w.handle], [true, null, ["notes"], true], "made, with its folder on the way: what it made here is picked alone, and the window has the keyboard");
  eq(L.scroll.asked.at(-1), rows(R0(), 0).indexOf("notes"), "and scrolled into sight");
  // New folder.
  rightOn("e0-README.md");
  openMenu();
  await choose("folder");
  w.namer.type("made dir", cx);
  w.namer.submit(cx);
  await look();
  eq([lstatSync(path.join(REAL, "made dir")).isDirectory(), [...L.picked]], [true, ["made dir"]], "New folder on a file's row: in the folder on show, picked once made");

  // Rename, in the row's own place, the part before the last dot picked.
  rightOn("e0--dash.txt");
  openMenu();
  await choose("rename");
  root = R0();
  row = byId(root, "e0--dash.txt");
  eq([Boolean(byId({ __node: row }, "namer")), w.namer.value(), w.namer.selected_range(), Boolean(row.handlers["on_mouse_down:left"]), FOCUS.owner === w.namer], [true, "-dash.txt", { start: 0, end: 5 }, false, true], "Rename: the name in a field in its row, \"-dash\" picked, the row taking no press, the field the keyboard");
  CALLS.length = 0;
  w.namer.type("README.md", cx);
  w.namer.submit(cx);
  eq([w.naming?.bad, said()], [true, [["warning", "README.md is already there"]]], "to a name already there: refused before anything runs");
  w.namer.type("-dash.txt", cx);
  w.namer.submit(cx);
  eq(w.naming, null, "Enter on the name unchanged gives up");
  rightOn("e0--dash.txt");
  openMenu();
  await choose("rename");
  w.namer.type("renamed.txt", cx);
  w.namer.submit(cx);
  await look();
  eq([there("-dash.txt"), there("renamed.txt"), [...L.picked], rows(R0(), 0).includes("renamed.txt")], [false, true, ["renamed.txt"], true], "renamed on the disk, read again, the new name picked alone");
  // The other side follows: on the same folder it is read again; inside what was renamed, it
  // goes to the new name; inside what was removed, it says it can't be read.
  w.go(1, null, REAL, cx);
  await look();
  rightOn("list0");
  openMenu();
  await choose("file");
  w.namer.type("seen.txt", cx);
  w.namer.submit(cx);
  await look();
  eq(rows(R0(), 1).includes("seen.txt"), true, "the other side, on the same folder, is read again too");
  w.go(1, null, path.join(REAL, "deep/inner"), cx);
  await look();
  rightOn("e0-deep");
  openMenu();
  await choose("rename");
  w.namer.type("deeper", cx);
  w.namer.submit(cx);
  await look();
  eq([R.path, rows(R0(), 1)], [path.join(REAL, "deeper/inner"), ["x.txt"]], "the other side, inside the folder renamed, follows it to its new name");
  rightOn("e0-deeper");
  openMenu();
  await look();
  del = w.menu.rows.findIndex((r) => r.twice);
  eq(menuRows()[0], "New file", "no copy row first when the arrow would put a folder into itself");
  tapRow(del);
  eq(text(byId(menuRoot(), `fm-${del}`)), "Again to delete it for good, and all that is in it", "a folder for good, in the panel's words");
  tapRow(del);
  await goes();
  await look();
  eq([there("deeper"), Boolean(R.error), rows(R0(), 1)], [false, true, []], "deleted: the other side, inside it, is read again and says it can't be");

  // Open, Show in Finder, and the copy to the other side, which never replaces.
  w.go(1, "alpha", SHOP, cx);
  await look();
  rightOn("e0-keep");
  openMenu();
  await choose("into");
  eq(L.path, path.join(REAL, "keep"), "Open on a folder's row: the side goes into it");
  w.go(0, null, REAL, cx);
  await look();
  rightOn("e0-zeta.txt");
  openMenu();
  ASKS.length = 0;
  await choose("show");
  eq(ASKS.filter((a) => a[0] === "exec" && a[1] === "open").map((a) => a[2]), [["-R", path.join(REAL, "zeta.txt")]], "Show in Finder: the file picked in its folder");
  rightOn("e0-zeta.txt");
  openMenu();
  ASKS.length = 0;
  await choose("send");
  eq(asked("run").map((a) => a.slice(a.indexOf("--") + 1)), [["scp", "-3", "-r", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", "--", path.join(REAL, "zeta.txt"), "alpha:/home/me/acme-shop-backend/"]], "the menu's copy: what the arrow would start");
  rightOn("e0-README.md");
  openMenu();
  ASKS.length = 0;
  await choose("send");
  eq([asked("run").length, w.armed > 0], [0, true], "a name already there: it copies nothing, and the arrow turns red for a press of its own");
  w.armed = 0;

  // The menu closes when its side goes elsewhere, when a copy or a drag starts, and when the
  // window goes. A choice whose popup was never said to go is done after two seconds.
  const dismissed = () => CALLS.filter((c) => c[0] === "closeOverlay" && c[1] === "ov1").length;
  rightOn("e0-zeta.txt");
  openMenu();
  CALLS.length = 0;
  w.go(0, null, path.join(REAL, "keep"), cx);
  eq([dismissed(), w.menu], [1, null], "the side goes elsewhere: the menu closes");
  w.go(0, null, REAL, cx);
  await look();
  rightOn("e0-zeta.txt");
  openMenu();
  CALLS.length = 0;
  w.start({ from: null, paths: [path.join(REAL, "zeta.txt")], to: "alpha", dir: SHOP }, true, cx);
  eq([dismissed(), w.menu], [1, null], "a copy starts: the menu closes");
  await settled();
  rightOn("e0-zeta.txt");
  openMenu();
  CALLS.length = 0;
  press(R0(), "e0-zeta.txt", 1, {}, { x: 100, y: 100 });
  step(R0(), { x: 300, y: 100 }, ["e0-zeta.txt", "side0"]);
  eq([dismissed(), w.menu], [1, null], "a drag starts: the menu closes");
  release(R0(), []);
  await settled();
  rightOn("e0-zeta.txt");
  openMenu();
  tapRow(w.menu.rows.findIndex((r) => r.verb === "copy"));
  w.menu.chosenAt = Date.now() - 2500;
  pane.focus();
  w.tick(cx);
  await settled();
  R0();
  await zero();
  eq([w.menu, FOCUS.owner === w.handle], [null, true], "a choice whose popup was never said to go is done anyway");
  rightOn("e0-zeta.txt");
  openMenu();
  CALLS.length = 0;
  w.gone();
  eq([dismissed(), panelOf(w.token)], [1, null], "the window goes: its menu closes, and it is no host any more");

  // A Windows side: what each thing is and its removal through PowerShell on that machine.
  {
    globalThis.__props = W;
    w = new Transfer(cx);
    await settled();
    const ps = [];
    globalThis.__exec = (command, args, options) => {
      if (command !== "powershell") return undefined;
      ps.push([options?.on, args.slice(0, 3), args[3]]);
      if (args[3].includes("$o.Append($z + [char]0)")) return { code: 0, stdout: "f\0d\0", stderr: "" };
      if (args[3].includes("SendToRecycleBin")) return { code: 0, stdout: "0\0\0" + "1\0Exception calling \"Delete\" with \"2\" argument(s): \"Access to the path is denied.\"\0", stderr: "" };
      return undefined;
    };
    w.show(1, parse("C:/work\0C:/Users/me\0\0f\0a b.txt\0d\0sub\0\0"));
    w.sides[1].on = "alpha";
    tap(w.render(cx), "e1-a b.txt");
    also(w.render(cx), "e1-sub");
    rightOn("e1-sub");
    openMenu();
    await look();
    eq([ps[0]?.[0], ps[0]?.[1], /^& \{ param\(\$t, \$a\)/.test(ps[0]?.[2]), w.menu.items.map((x) => x.what)], ["alpha", ["-NoProfile", "-NonInteractive", "-Command"], true, ["f", "d"]], "a side on a Windows disk: looked at by PowerShell on its machine");
    eq(text(byId(menuRoot(), `fm-${w.menu.rows.findIndex((r) => r.twice)}`)), "Delete 2 items", "another machine: no trash of glyph's");
    del = w.menu.rows.findIndex((r) => r.twice);
    tapRow(del);
    eq(text(byId(menuRoot(), `fm-${del}`)), "Again to delete both for good, and all that is in them", "for good, in words true for both");
    CALLS.length = 0;
    tapRow(del);
    await goes();
    await look();
    eq([/^& \{ param\(\$t, \$h, \$a\)/.test(ps.at(-1)?.[2] ?? ""), (ps.at(-1)?.[2] ?? "").endsWith("} 'C:/work' 'gone' @('a b.txt', 'f', 'sub', 'd')"), said()], [true, true, [["warning", "1 of 2 were deleted"]]], "removed by PowerShell, given what was said, and what did not go is said");
    eq(CALLS.find((c) => c[0] === "notify")?.[1].body, "sub: Access to the path is denied.", "with the system's own words for the first that did not");
    w.gone();
  }
  globalThis.__exec = undefined;
  globalThis.__props = { role: "transfer", overlay: "ov7" };
  timers.length = 0;
  waits.length = 0;
  rmSync(REAL, { recursive: true, force: true });
}

// A folder is read with the machine's own sh. A Windows computer has none unless someone
// installed one: a side there says so, where any other says what Herdr said.
{
  const said = (on) => listing(on, "/nowhere").then(() => "listed", (e) => e.message);
  globalThis.__nosh = true;
  const mac = await said(null);
  globalThis.__platform = "windows";
  const here = await said(null), there = await said("alpha");
  delete globalThis.__platform;
  delete globalThis.__nosh;
  eq([mac, here], ["could not start sh: program not found", NO_SH], "sh missing: a Mac says Herdr's words, a Windows computer that it has no sh");
  ok(there !== NO_SH && /No such file/.test(there), "another machine, shown from a Windows computer, is still read with its own sh");
  globalThis.__platform = "windows";
  const fine = await listing(null, "").then((r) => r.entries.length > 0, () => false);
  delete globalThis.__platform;
  ok(fine, "a Windows computer that has an sh is read like any other");
  // Another machine without sh, a Windows one most likely: Herdr says only that a program
  // was not found, and the side names what and where.
  globalThis.__nosh = "alpha";
  const mine = await said(null);
  eq([await said("alpha"), /No such file/.test(mine)], ["Folders are read with sh, which alpha lacks", true], "another machine without sh: said by its name, and this computer is still read with its own");
  delete globalThis.__nosh;
}

// A Windows computer with Git's sh. That sh writes its folders with their drive, as LIST
// has it print them ("C:/work"), and Herdr writes its projects' folders with "\". The window
// writes them all one way, with "/", and has the top of a drive where "/" would be.
{
  asWindows();
  globalThis.__platform = "windows";
  SHARED["glyph.side"] = { on: null, path: "C:/work/site" };
  delete SHARED["glyph.copies"];
  ASKS.length = 0;
  w = new Transfer(cx);
  await settled();
  timers.splice(0).forEach((fn) => fn(cx));
  const [L, R] = w.sides;
  const WAPI = "C:/Users/me/code/inventory-and-order-reports/services/api";
  const ink = (root, id) => byId(root, id).props.text_color?.[0];
  root = w.render();
  eq(reads().map((a) => a[2][3]), [WAPI, "C:/work/site"], "the left side asks for its project's folder, which Herdr wrote with \\, written with /");
  eq([at(), L.home, R.home], [[[null, WAPI], [null, "C:/work/site"]], "C:/Users/me", "C:/Users/me"], "each side on its folder, and home, as that sh printed them");
  eq([text(byId(root, "c0-0")), tipOf(root, "c0-0"), text(byId(root, "c0-3"))], ["…", "~/code", "api"], "the way down to a folder under home goes from home, its end on show");
  eq([ways(root, 1).map((id) => text(byId(root, id))), tipOf(root, "c1-0"), tipOf(root, "c1-1")], [["C:", "work", "site"], "C:/", "C:/work"], "any other starts at its drive, C:, and each part is a folder with its drive");
  eq([under(byId(root, "side0")).filter((i) => i.startsWith("p0-")), text(byId(root, "p0-root")), tipOf(root, "p0-root")], [["p0-home", "p0-root", "p0-sp1", "p0-sp2"], "C:", "The top of drive C:"],
    "the tiles: home, the top of the drive in place of /, and this computer's projects");
  eq([tipOf(root, "p0-sp2"), ink(root, "p0-sp2"), ink(root, "p0-sp1")], ["inventory-and-order-reports, ~/code/inventory-and-order-reports/services/api", "#11111b", "#f5c2e7"], "a project's tile says where it is, home as ~, and is filled while its folder is on show");
  click(root, "p1-root");
  await settled();
  root = w.render();
  eq([at()[1], rows(root, 1), ink(root, "p1-root"), ways(root, 1).map((id) => text(byId(root, id)))], [[null, "C:/"], ["Program Files", "Users", "Windows", "work", "pagefile.sys"], "#11111b", ["C:"]], "the top of the drive: its tile filled, and the way down only C:");
  glide(w.render(), "side1", { x: 600, y: 300 }, null);
  ASKS.length = 0;
  key("backspace");
  await settled();
  eq([at()[1], reads().length], [[null, "C:/"], 0], "Backspace at the top of a drive goes nowhere");
  click(w.render(), "in1-work");
  await settled();
  eq(at()[1], [null, "C:/work"], "a folder opens under it");
  click(w.render(), "in1-site");
  await settled();
  key("backspace");
  await settled();
  key("backspace");
  await settled();
  eq(at()[1], [null, "C:/"], "Backspace goes up a folder, and then to the top of the drive");
  // The path field holds the folder as the window writes it, and takes a path in any of the
  // forms Windows, Git's sh and a person write.
  click(w.render(), "type1");
  eq([R.address.value(), R.address.selected_range()], ["C:/", { start: 0, end: 3 }], "the path field holds the folder with its drive and /, all of it picked");
  key("escape");
  const typed = async (text) => {
    if (!R.editing) click(w.render(), "type1");
    R.address.type(text, cx);
    ASKS.length = 0;
    CALLS.length = 0;
    R.address.submit(cx);
    await settled();
    return [reads().map((a) => a[2][3])[0] ?? null, R.path, R.bad];
  };
  eq(await typed("C:\\Users\\me\\Documents"), ["C:/Users/me/Documents", "C:/Users/me/Documents", false], "C:\\… : asked with /");
  eq(await typed("c:/work"), ["c:/work", "C:/work", false], "c:/… : as it is, and shown as that sh writes it");
  eq(await typed("/c/Users/me"), ["/c/Users/me", "C:/Users/me", false], "/c/… : drive C, as Git's sh writes it");
  eq(await typed("~\\Documents"), ["~/Documents", "C:/Users/me/Documents", false], "~\\… : under home");
  eq(await typed("reports"), ["C:/Users/me/Documents/reports", "C:/Users/me/Documents/reports", false], "a name: from the folder on show");
  eq(await typed("..\\.."), ["C:/Users/me/Documents/reports/../..", "C:/Users/me", false], "..\\.. : two folders up");
  eq(await typed('"C:\\work\\site"'), ["C:/work/site", "C:/work/site", false], "in quotes, as Windows copies a path");
  eq(await typed("/"), ["C:/", "C:/", false], "/ alone: the top of the drive on show, not Git's own folder");
  eq(await typed("\\work"), ["C:/work", "C:/work", false], "\\… : from the top of the drive on show, as Windows has it");
  eq(await typed("D:\\backups"), ["D:/backups", "D:/backups", false], "another drive, typed");
  eq([text(byId(w.render(), "p1-root")), tipOf(w.render(), "p1-root")], ["D:", "The top of drive D:"], "and the top tile is that drive's");
  eq(await typed("C:\\Users\\me\\my report final.txt"), ["C:/Users/me/my report final.txt", "C:/Users/me", false], "a file's path: its folder");
  eq([...R.picked], ["my report final.txt"], "with that file picked alone");
  eq(await typed("C:\\nowhere"), ["C:/nowhere", "C:/Users/me", true], "a path that is not there: the side stays, the field in peach");
  eq(CALLS.filter((c) => c[0] === "notify").map((c) => [c[1].title, c[1].body]), [["nowhere can't be read", "C:/nowhere: No such file or directory."]], "and the notice says why");
  eq(await typed("//box/share"), ["//box/share", "C:/Users/me", true], "a folder on no drive is left to the sh");
  eq(CALLS.filter((c) => c[0] === "notify").map((c) => c[1].body), ["only folders on a drive can be read here."], "which says it can't be read");
  key("escape");
  // A folder can't go into itself, whatever the case its name is typed in.
  await typed("C:/work/site");
  w.go(0, null, "C:/work", cx);
  await settled();
  tap(w.render(), "e0-site");
  eq([w.plan().inside, tipOf(w.render(), "send")], [true, "A folder can't be copied into itself"], "a folder into itself, on a Windows computer");
  R.path = "c:/WORK/Site";
  ok(w.plan().inside, "Windows takes a name in any case: the same folder");
  R.path = "C:/work/site";
  // A copy between two folders of a Windows computer is its sh's cp.
  tap(w.render(), "e0-build.log");
  CALLS.length = 0; ASKS.length = 0;
  click(w.render(), "send");
  await settled();
  eq(asked("run").map((a) => a.slice(a.indexOf("--") + 1)), [["sh", "-c", "cp -R -- 'C:/work/build.log' 'C:/work/site/'"]], "the arrow between two folders of a Windows computer: cp, by its sh");
  // Let go on a folder's row: into that folder, read first with its drive.
  tap(w.render(), "e0-build.log");
  ASKS.length = 0;
  press(w.render(), "e0-build.log", 1, {}, { x: 200, y: 200 });
  glide(w.render(), "e0-build.log", { x: 240, y: 202 });
  glide(w.render(), "e1-assets", { x: 600, y: 200 });
  lift(w.render(), "e1-assets");
  await settled();
  eq([reads().map((a) => a[2][3]), asked("run").map((a) => a.at(-1))], [["C:/work/site/assets"], ["cp -R -- 'C:/work/build.log' 'C:/work/site/assets/'"]], "a row let go on a folder's row: that folder read, then copied into");
  // Files dropped from outside the app: Windows names them with "\".
  ASKS.length = 0; CALLS.length = 0;
  byId(w.render(), "side1").handlers.on_drop({ paths: ["C:\\Users\\me\\notes.txt"] }, cx);
  await settled();
  eq(asked("run").map((a) => a.at(-1)), ["cp -R -- 'C:/Users/me/notes.txt' 'C:/work/site/'"], "a file dropped from outside: its path with /");
  ASKS.length = 0;
  byId(w.render(), "side1").handlers.on_drop({ paths: ["C:\\work\\site\\"] }, cx);
  await settled();
  eq([asked("run").length, said()], [0, [["warning", "site can't be copied into itself"]]], "a folder dropped into itself, named with \\: refused");
  ASKS.length = 0;
  byId(w.render(), "side1").handlers.on_drop({ paths: ["C:\\Users\\me\\index.html"] }, cx);
  await settled();
  eq([asked("run").length, said().slice(-1)], [0, [["warning", "index.html is already there"]]], "a dropped name already there: told by its name, cut at \\");
  // To another machine: scp, with this computer's paths with their drive.
  click(w.render(), "m1-alpha");
  await settled();
  tap(w.render(), "e0-build.log");
  ASKS.length = 0;
  click(w.render(), "send");
  await settled();
  eq(asked("run").map((a) => a.slice(a.indexOf("--") + 1)), [["scp", "-3", "-r", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", "--", "C:/work/build.log", "alpha:/home/me/"]], "to another machine: scp, given the file with its drive");
  // Finding by name goes by names, as anywhere.
  glide(w.render(), "side0", { x: 200, y: 300 }, null);
  w.seek(0, "bld", cx);
  key("enter");
  eq([rows(w.render(), 0), [...L.picked]], [["build.log"], ["build.log"]], "the find box on a Windows side");
  delete globalThis.__platform;
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
