// Downloading (download.js): the names things land under in this computer's Downloads folder,
// the copies that bring them, how one is told of, and the ways to ask for one: the Files
// panel's button, its head as the place to let held rows go, its menu and the head of the
// file on show, and the transfer window's menu.
// Run: sh logic/run.sh download-test.mjs  (the project on show is on the machine alpha)
import { numbered, shPlace, psPlace, place, freeNames, plan, outer, download, showLanded } from "./download.mjs";
import { scpArgs, settle, landed, landedAt, copies } from "./copy.mjs";
import { rowsFor, using, RUN_SH } from "./filemenu.mjs";
import { Files } from "./files.mjs";
import { Transfer } from "./transfer.mjs";
import { Bar } from "./bar.mjs";
import { find } from "./data.mjs";
import { byId, walk, focusHandle, FOCUS as KEYBOARD } from "./kit-stub.mjs";
import { CALLS, ASKS, SHARED, layout, spaces } from "./herdr-fake.mjs";

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const timers = [];
const cx = {
  notify() {}, stop_propagation() {}, spawn(fn) { return Promise.resolve().then(() => fn(cx)); },
  timer: { every() { return { cancel() {} }; }, after(_ms, fn) { timers.push(fn); } },
  focus_handle: () => focusHandle(() => {}),
  write_to_clipboard() {},
};
KEYBOARD.cx = cx;
const settled = () => new Promise((r) => setTimeout(r, 10));
// What timers were set are run, and what they started is waited for.
const later = async () => { for (const fn of timers.splice(0)) fn(cx); await settled(); };
const notices = () => CALLS.filter((c) => c[0] === "notify").map((c) => c[1]);
const said = () => notices().map((n) => [n.level, n.title]);
// The copies hc was asked to start: what scp was given after its options.
const started = () => ASKS.filter((a) => a[0] === "hc" && a[1][0] === "run").map((a) => a[1].slice(a[1].lastIndexOf("--") + 1));
const placeAsks = () => ASKS.filter((a) => a[0] === "exec" && (String(a[2][1]).includes("xdg-user-dir") || String(a[2].at(-1)).includes("shell:Downloads")));
const fresh = () => { ASKS.length = 0; CALLS.length = 0; SHARED["glyph.copies"] = []; };
const text = (node) => { const out = []; const go = (n) => { for (const c of n.children) { if (typeof c === "string") out.push(c); else if (c?.__node) go(c.__node); } }; go(node); return out.join(" "); };
const icons = (node) => { const out = []; walk({ __node: node }, (n) => { if (n.kind === "svg") out.push(n.arg.split("/").pop().replace(".svg", "")); }); return out; };
const tipOf = (root, id) => byId(root, id)?.props.tooltip?.[0] ?? null;
const SHOP = "/home/me/acme-shop-backend", DOWN = "/Users/me/Downloads";

// ---- The name a thing lands under ---------------------------------------------------------
eq([numbered("report.md", 0), numbered("report.md", 1), numbered("report.final.md", 12), numbered("README", 2), numbered(".env", 1), numbered("v1.2", 3, true), numbered("build", 1, true)],
  ["report.md", "report (1).md", "report.final (12).md", "README (2)", ".env (1)", "v1.2 (3)", "build (1)"], "a number before a file's last dot, after a name without one, after a dot name, and after a folder's whole name");
eq([numbered("logs.tar.gz", 1), numbered("LOGS.TAR.BZ2", 2), numbered(".tar.gz", 1), numbered("x.tar", 1), numbered("a.tar.gz", 1, true)],
  ["logs (1).tar.gz", "LOGS (2).TAR.BZ2", ".tar (1).gz", "x (1).tar", "a.tar.gz (1)"], "a .tar keeps its second ending behind the number");

// ---- The scripts that find the folder and say which names are there --------------------------
{
  const sh = shPlace(["report.md", "it's here", "-rf"]);
  eq(sh.split("\n")[0], "set -- 'report.md' 'it'\"'\"'s here' '-rf'", "sh: the names are set inside the script, each in quotes");
  ok(sh.includes("xdg-user-dir DOWNLOAD") && sh.includes("d=$h/Downloads") && sh.includes('mkdir -p "$d"'), "it asks the system where Downloads is, falls back to home's, and makes it");
  ok(sh.includes('[ -e "$d/$n" ] || [ -L "$d/$n" ]'), "a name is there as a file, a folder or a link, a broken one too");
  eq(shPlace([]).split("\n")[0], "set -- ", "no names: the folder alone is asked for");
  const ps = psPlace(["report.md", "it's", "a’b"]);
  eq(ps.split("\n").pop(), "} @('report.md', 'it''s', 'a’’b')", "PowerShell: the names are an array literal at the end, a quote written twice, a curly one too");
  ok(!ps.includes("\\") && !ps.includes('"'), "neither a backslash nor a double quote is in it: Herdr hands it over in a command line");
  ok(ps.includes("NameSpace('shell:Downloads')") && ps.includes("Join-Path $HOME 'Downloads'") && ps.includes("CreateDirectory"), "it asks the shell where Downloads is, falls back to home's, and makes it");
  eq(psPlace([]).split("\n").pop(), "} @()", "no names there either");
}

// ---- The folder, and which names are taken in it -------------------------------------------
globalThis.__downloads = ["notes.txt", "build", "Report.md"];
fresh();
eq(await place(["notes.txt", "new.txt", "report.md"]), { dir: DOWN, taken: [true, false, true] }, "the folder, and for each name whether it is there, as the folder itself says (a Mac's takes any case)");
eq(placeAsks().map((a) => [a[1], a[2][0], a[3]?.on ?? null]), [["sh", "-c", null]], "asked of this computer's sh, once");
eq(await place([]), { dir: DOWN, taken: [] }, "the folder alone");
{
  // A list too long for one command line is asked in runs, and answered in its order.
  fresh();
  const long = Array.from({ length: 400 }, (_, k) => `${"x".repeat(100)}-${k}.txt`);
  globalThis.__downloads = [long[0], long[399]];
  const got = await place(long);
  eq([got.taken.length, got.taken[0], got.taken[1], got.taken[399], got.taken.filter(Boolean).length], [400, true, false, true, 2], "400 long names: each answered, in order");
  ok(placeAsks().length > 1 && placeAsks().every((a) => Buffer.byteLength(a[2][1]) <= RUN_SH), `in runs that each fit in one command line (${placeAsks().length} runs)`);
  globalThis.__downloads = ["notes.txt", "build", "Report.md"];
}
{
  globalThis.__downloads = "!/Users/me/Downloads is not a folder";
  let why = null;
  try { await place(["a"]); } catch (e) { why = e.message; }
  eq(why, "/Users/me/Downloads is not a folder", "a folder that can't be had: why, in the system's words");
  globalThis.__downloads = ["notes.txt", "build", "Report.md"];
  globalThis.__exec = (command, args) => (command === "sh" && String(args[1]).includes("xdg-user-dir") ? Promise.reject(new Error("`herdr.exec`: cannot run sh: program not found")) : undefined);
  why = null;
  try { await place(["a"]); } catch (e) { why = e.message; }
  eq(why, "`herdr.exec`: cannot run sh: program not found", "nor when its script can't start");
  globalThis.__exec = undefined;
}
{
  // On a Windows computer the same is asked of PowerShell.
  globalThis.__platform = "windows";
  fresh();
  eq(await place(["notes.txt", "x.txt"]), { dir: "C:/Users/me/Downloads", taken: [true, false] }, "Windows: the folder with its drive and /, and each name");
  eq(placeAsks().map((a) => [a[1], ...a[2].slice(0, 3)]), [["powershell", "-NoProfile", "-NonInteractive", "-Command"]], "asked of PowerShell there");
  globalThis.__platform = undefined;
}

// ---- Names that are free ---------------------------------------------------------------------
{
  const names = async (...things) => (await freeNames(things.map((t) => (typeof t === "string" ? { name: t, dir: false } : t)))).names;
  fresh();
  eq(await names("new.txt", "other.md"), ["new.txt", "other.md"], "names that are free stay as they are");
  eq(placeAsks().length, 1, "and the folder is asked once");
  fresh();
  eq(await names("notes.txt", "new.txt", { name: "build", dir: true }), ["notes (1).txt", "new.txt", "build (1)"], "a name that is there gets the first free number, a folder's after its name");
  eq(placeAsks().length, 2, "asked a second time, for the numbers");
  eq(await names("report.md"), ["report (1).md"], "a name there in another case counts as there");
  globalThis.__downloads = ["notes.txt", "notes (1).txt", "notes (2).txt", "notes (4).txt"];
  eq(await names("notes.txt"), ["notes (3).txt"], "the first number that is free, not the one after the last");
  eq(await names("notes.txt", "notes.txt", "NOTES.txt"), ["notes (3).txt", "notes (5).txt", "NOTES (6).txt"], "two things that come at once never take one name, whatever their case");
  eq(await names("a.txt", "a.txt", "A.TXT"), ["a.txt", "a (1).txt", "A (2).TXT"], "nor when the first of them keeps its own");
  eq(await names("notes (1).txt", "notes.txt"), ["notes (1) (1).txt", "notes (3).txt"], "a name that looks numbered is a name like any other");
  globalThis.__downloads = ["x.txt", ...Array.from({ length: 30 }, (_, k) => `x (${k + 1}).txt`)];
  fresh();
  eq(await names("x.txt"), ["x (31).txt"], "past the first ten numbers it asks again");
  eq(placeAsks().length, 5, "ten numbers at a time");
  globalThis.__downloads = ["x.txt", ...Array.from({ length: 250 }, (_, k) => `x (${k + 1}).txt`)];
  let why = null;
  try { await names("x.txt"); } catch (e) { why = e.message; }
  eq(why, "x.txt is in the Downloads folder 200 times already", "and gives up on a name that is there 200 times");
  globalThis.__downloads = ["notes.txt", "build", "Report.md"];
  eq(await freeNames([]), { dir: DOWN, names: [] }, "nothing asked: the folder alone");
}

// ---- The copies that bring them --------------------------------------------------------------
{
  const things = [{ path: `${SHOP}/README.md`, dir: false }, { path: `${SHOP}/build`, dir: true }, { path: `${SHOP}/notes.txt`, dir: false }];
  eq(plan("alpha", things, DOWN, ["README.md", "build (1)", "notes (1).txt"]), [
    { from: "alpha", paths: [`${SHOP}/README.md`], to: null, dir: DOWN, down: true, one: true },
    { from: "alpha", paths: [`${SHOP}/build`], to: null, dir: DOWN, as: "build (1)", down: true, one: false },
    { from: "alpha", paths: [`${SHOP}/notes.txt`], to: null, dir: DOWN, as: "notes (1).txt", down: true, one: true },
  ], "one copy for all that keep their names, and one each for those that land under another");
  eq(plan("alpha", things.slice(0, 2), DOWN, ["README.md", "build"]).map((j) => [j.paths.length, j.one, j.as ?? null]), [[2, false, null]], "all free: one copy");
  eq(outer([{ path: "/a/dir", dir: true }, { path: "/a/dir/x.txt", dir: false }, { path: "/a/dir2/y", dir: false }, { path: "/a/z", dir: false }, { path: "/a/z", dir: false }]).map((x) => x.path), ["/a/dir", "/a/dir2/y", "/a/z"],
    "a thing inside a folder that comes too comes with that folder, and a thing named twice comes once");
  const machines = [{ name: "alpha", target: "alpha", via: false }, { name: "foxtrot", target: "me@10.0.0.7:2222", via: false }];
  eq(scpArgs({ from: "alpha", paths: [`${SHOP}/notes.txt`], to: null, dir: DOWN, as: "notes (1).txt" }, machines).slice(-3), ["--", `alpha:${SHOP}/notes.txt`, `${DOWN}/notes (1).txt`], "scp is given the new name as where the one thing lands");
  eq(scpArgs({ from: "foxtrot", paths: ["/srv/a[1].log", "/srv/b c"], to: null, dir: DOWN }, machines).slice(-6), ["-P", "2222", "--", "me@10.0.0.7:/srv/a\\[1\\].log", "me@10.0.0.7:/srv/b c", `${DOWN}/`], "and the folder, with a slash, for things that keep their names");
}

// ---- A download from start to its notice -------------------------------------------------------
{
  fresh();
  let n = 0;
  globalThis.__hc = (args) => (args[0] === "run" ? { code: 0, stdout: JSON.stringify({ address: `t${(n += 1)}`, state: "live" }), stderr: "" } : undefined);
  ok(await download("alpha", [{ path: `${SHOP}/README.md`, dir: false }, { path: `${SHOP}/build`, dir: true }, { path: `${SHOP}/build/app.bin`, dir: false }, { path: `${SHOP}/suppliers.csv`, dir: false }]), "a download of three things, one of them there already, and a file inside a folder that comes too");
  eq(started(), [[`alpha:${SHOP}/README.md`, `alpha:${SHOP}/suppliers.csv`, `${DOWN}/`], [`alpha:${SHOP}/build`, `${DOWN}/build (1)`]], "two copies: the free names into the folder, and the folder that is there already under a number");
  ok(ASKS.filter((a) => a[0] === "hc" && a[1][0] === "run").every((a) => a[1].includes("glyph.copy=1") && a[1].includes("--no-parent") && a[1][a[1].indexOf("scp") + 1] === "-3"), "each a copy as any other: its own terminal, and scp");
  eq(copies().map((c) => [c.id, c.from, c.to, c.dir, c.name, c.n, c.one, c.down, c.as ?? null]), [["t1", "alpha", null, DOWN, "README.md", 2, false, true, null], ["t2", "alpha", null, DOWN, "build", 1, false, true, "build (1)"]], "listed with the copies under way, as downloads, one under its new name");
  eq(said(), [], "nothing is said while they start");
  eq(await using(null, [`${DOWN}/build (1)`, `${DOWN}/build`, `${DOWN}/README.md`, DOWN]), ["a copy under way writes it", null, "a copy under way writes it", "a copy under way writes into it"], "what a download writes is its new name, not the name it had");

  // How each ended, as the bar tells it.
  globalThis.__hc = (args) => (args[0] === "get" ? { code: 0, stdout: JSON.stringify({ state: "finished", exit_code: 0 }), stderr: "" } : undefined);
  const [a, b] = copies();
  await settle(a);
  await settle(b);
  eq(notices().map((x) => [x.level, x.title, x.body]), [["success", "Downloaded README.md +1", "alpha → This Mac, into ~/Downloads"], ["success", "Downloaded build", "alpha → This Mac, into ~/Downloads as build (1)"]], "a notice for each: what, from where, into which folder, and under which name when not its own");
  const acts = notices().map((x) => x.action.name);
  ok(acts.every((x) => /^glyph\.landed-\d+$/.test(x)) && acts[0] !== acts[1], "each with a command of its own to show what came");
  eq(acts.map((x) => landedAt(x.split("-").pop())), [`${DOWN}/README.md`, `${DOWN}/build (1)`], "which is its first thing, where it landed");
  eq(copies(), [], "and they are listed no more");

  // A click on the notice: the bar hears the command, and the file manager shows the thing.
  fresh();
  const bar = new Bar(cx);
  bar.command(acts[1].replace("glyph.", ""), cx);
  await settled();
  eq(ASKS.filter((x) => x[0] === "exec" && x[1] === "open").map((x) => x[2]), [["-R", `${DOWN}/build (1)`]], "a click on the notice: shown in Finder, picked in its folder");
  ASKS.length = 0;
  await showLanded("9999");
  eq(ASKS.filter((x) => x[0] === "exec" && x[1] === "open").length, 0, "a notice from before the mod was loaded again shows nothing");
  globalThis.__exec = (command) => (command === "open" ? { code: 1, stdout: "", stderr: "The file /Users/me/Downloads/build (1) does not exist.\n" } : undefined);
  await showLanded(acts[1].split("-").pop());
  eq(said().at(-1), ["warning", "build (1) can't be shown"], "a thing that was moved since: said so");
  globalThis.__exec = undefined;
  // Only the last twenty are kept.
  const first = landed("/x/first").name.split("-").pop();
  for (let k = 0; k < 20; k++) landed(`/x/${k}`);
  eq([landedAt(first), landedAt(Number(first) + 1), landedAt(Number(first) + 20)], [null, "/x/0", "/x/19"], "the last twenty notices are remembered");

  // One that failed says so in a download's words, and stays listed as failed.
  fresh();
  SHARED["glyph.copies"] = [{ id: "t7", from: "alpha", to: null, dir: DOWN, name: "core.dump", n: 1, one: true, at: 1, down: true }];
  globalThis.__hc = (args) => (args[0] === "get" ? { code: 0, stdout: JSON.stringify({ state: "finished", exit_code: 1 }), stderr: "" } : args[0] === "read" ? { code: 0, stdout: "scp: write local \"/Users/me/Downloads/core.dump\": No space left on device\n", stderr: "" } : undefined);
  await settle(copies()[0]);
  eq(notices().map((x) => [x.level, x.title, x.body, x.action.name]), [["error", "Could not download core.dump", 'scp: write local "/Users/me/Downloads/core.dump": No space left on device', "glyph.transfer-show"]], "a download that failed: why, in scp's words, and its notice opens the transfer window, where it stays");
  eq(copies().map((c) => Boolean(c.failed)), [true], "listed as failed");

  // What can't start.
  fresh();
  globalThis.__hc = undefined;
  ok(!(await download("charlie", [{ path: "/srv/x", dir: false }])), "a machine that is not reached over ssh");
  eq(notices().map((x) => [x.level, x.title, x.body]), [["error", "The download of x did not start", "charlie is not reached over ssh, so scp can't get there"]], "says so, and nothing starts");
  fresh();
  globalThis.__downloads = "!/Users/me/Downloads is not a folder";
  ok(!(await download("alpha", [{ path: `${SHOP}/README.md`, dir: false }, { path: `${SHOP}/Makefile`, dir: false }])), "a Downloads folder that can't be had");
  eq([said(), started()], [[["error", "The download of README.md +1 did not start"]], []], "says so, and nothing starts");
  globalThis.__downloads = ["notes.txt", "build", "Report.md"];
  fresh();
  eq([await download(null, [{ path: "/Users/me/x", dir: false }]), await download("alpha", []), started().length, said().length], [false, false, 0, 0], "nothing of this computer is downloaded, and nothing of nothing");
  fresh();
  n = 0;
  globalThis.__hc = (args) => (args[0] !== "run" ? undefined : (n += 1) === 1 ? { code: 0, stdout: JSON.stringify({ address: "t1" }), stderr: "" } : { code: 1, stdout: "", stderr: JSON.stringify({ error: { message: "alpha is unreachable" } }) });
  ok(!(await download("alpha", [{ path: `${SHOP}/README.md`, dir: false }, { path: `${SHOP}/build`, dir: true }])), "one copy of two that does not start");
  eq(notices().map((x) => [x.level, x.title, x.body]), [["error", "Not all of README.md +1 is being downloaded", "alpha is unreachable"]], "says that not all of it comes, and why");
  globalThis.__hc = undefined;
}

// ---- The menu's row ------------------------------------------------------------------------
{
  const verbs = (s) => rowsFor(s, { show: "open" }, "macos").map((r) => r.verb + (r.rule ? "|" : ""));
  eq(verbs({ kind: "file", on: "alpha" }), ["file", "folder", "rename|", "copy", "relative", "download", "delete|"], "a file of another machine: Download where this computer's has the file manager");
  eq(verbs({ kind: "dir", on: "alpha" }), ["file", "folder", "into|", "rename", "copy", "download", "delete|"], "a folder of another machine too");
  eq(verbs({ kind: "many", on: "alpha", items: [1, 2, 3] }), ["file", "folder", "copy|", "download", "delete|"], "and several picked rows");
  eq(rowsFor({ kind: "many", on: "alpha", items: [1, 2, 3] }, { show: "open" }, "macos").filter((r) => r.verb === "download").map((r) => [r.icon, r.label]), [["download", "Download 3 items"]], "which says how many");
  eq(rowsFor({ kind: "file", on: "alpha", flat: true, send: { icon: "arrow-right", label: "Copy to x" } }, { show: "open" }, "macos").map((r) => r.label), ["Copy to x", "New file", "New folder", "Rename", "Copy path", "Download", "Delete"], "in the transfer window too, after the copy to the other side");
  eq([verbs({ kind: "top", on: "alpha" }), verbs({ kind: "file", on: null }).includes("download"), verbs({ kind: "many", on: null, items: [1, 2] }).includes("download")], [["file", "folder", "copy|"], false, false], "not for the folder on show itself, and never for what is on this computer");
}

// ---- The Files panel -------------------------------------------------------------------------
find(layout(), "panel").hidden = false;
fresh();
const f = new Files(cx);
await settled();
await later();
const id = (rel) => `files-${SHOP}/${rel}`;
const PANEL = { x: 900, y: 50, width: 368, height: 760 }, HEAD = { x: 900, y: 50, width: 368, height: 40 };
const down = (rowId, keys = {}, at = { x: 980, y: 300 }) => byId(f.render(cx), rowId).handlers["on_mouse_down:left"]({ click_count: 1, modifiers: keys, position: at }, cx);
// The pointer moves with the left button held (or none): first to the two listeners of every
// move in Herdr's window, the panel's and its head's, each with `local_position` against its
// own box, then to the elements under the pointer.
const over = (ids, at, button = "left") => {
  const root = f.render(cx), ev = (box) => ({ position: at, local_position: { x: at.x - box.x, y: at.y - box.y }, bounds: box, modifiers: {}, ...(button ? { pressed_button: button } : {}) });
  byId(root, "files").handlers.on_window_mouse_move(ev(PANEL), cx);
  byId(root, "files-head").handlers.on_window_mouse_move(ev(HEAD), cx);
  for (const i of ids) byId(root, i).handlers.on_mouse_move(ev(PANEL), cx);
};
const up = (on = null) => {
  byId(f.render(cx), "files").handlers["on_window_mouse_up:left"]({ button: "left", click_count: 1, position: { x: 0, y: 0 }, modifiers: {} }, cx);
  if (on) byId(f.render(cx), on).handlers.on_click({ click_count: 1, modifiers: {} }, cx);
};
const tap = (rel, keys = {}) => { down(id(rel), keys); up(id(rel)); };
const picked = () => [...f.picked].map((p) => p.slice(SHOP.length + 1));
{
  eq([f.top?.on, f.top?.path], ["alpha", SHOP], "the panel shows a folder of the machine alpha");
  let root = f.render(cx);
  const head = () => byId(f.render(cx), "files-head").children.map((c) => c?.__node?.id ?? c?.__node?.children?.[0]?.__node?.id).filter(Boolean);
  ok(Boolean(byId(root, "files-down")), "another machine's folder: a download button in the head");
  eq(icons(byId(root, "files-down")), ["download"], "an arrow into a tray");
  eq([tipOf(root, "files-down"), byId(root, "files-down").props.text_color[0], Boolean(byId(root, "files-down").props.cursor_pointer)], ["Pick rows to download them", "#7f849c", false], "with nothing picked it is dim, takes no press, and says what to do");
  fresh();
  byId(root, "files-down").handlers.on_click({}, cx);
  await settled();
  eq(started(), [], "a press then downloads nothing");

  // One row picked, then three: the button says what a press takes, and takes it.
  tap("README.md");
  root = f.render(cx);
  eq([tipOf(root, "files-down"), byId(root, "files-down").props.text_color[0], Boolean(byId(root, "files-down").props.cursor_pointer)], ["Download README.md to this Mac", "#cba6f7", true], "a row picked: in the accent, and it names the file and where it goes");
  tap("build", { platform: true });
  tap("Makefile", { platform: true });
  root = f.render(cx);
  eq(tipOf(root, "files-down"), "Download 3 items to this Mac", "several: how many");
  fresh();
  byId(root, "files-down").handlers.on_click({}, cx);
  root = f.render(cx);
  ok(icons(byId(root, "files-head")).includes("ring"), "a press: a ring turns around the button while the download starts");
  await settled();
  eq(started(), [[`alpha:${SHOP}/Makefile`, `alpha:${SHOP}/README.md`, `${DOWN}/`], [`alpha:${SHOP}/build`, `${DOWN}/build (1)`]], "the picked rows are downloaded, in the order on show, the folder under a free name");
  eq(picked(), [], "and are let go once their copies have started");
  root = f.render(cx);
  eq([icons(byId(root, "files-head")).includes("ring"), tipOf(root, "files-down")], [true, "Pick rows to download them, 2 under way"], "the ring turns on while they are under way, and the button says how many");
  SHARED["glyph.copies"] = [{ id: "t5", from: "bravo", to: null, dir: DOWN, name: "x", n: 1, one: true, at: 1, down: true }, { id: "t6", from: "alpha", to: "bravo", dir: "/tmp", name: "y", n: 1, one: true, at: 1 }, { id: "t7", from: "alpha", to: null, dir: DOWN, name: "z", n: 1, one: true, at: 1, down: true, failed: "no" }];
  root = f.render(cx);
  eq([icons(byId(root, "files-head")).includes("ring"), tipOf(root, "files-down")], [false, "Pick rows to download them"], "not for another machine's download, a copy that is no download, or one that failed");
  SHARED["glyph.copies"] = [];

  // A download that does not start keeps what is picked.
  tap("README.md");
  fresh();
  globalThis.__downloads = "!/Users/me/Downloads is not a folder";
  byId(f.render(cx), "files-down").handlers.on_click({}, cx);
  await settled();
  eq([picked(), said(), f.getting], [["README.md"], [["error", "The download of README.md did not start"]], 0], "one that does not start: said so, the row stays picked, and no ring is left turning");
  globalThis.__downloads = ["notes.txt", "build", "Report.md"];

  // ---- Held rows let go on the head ----
  // A row moved sideways is carried: the head becomes the place to let go.
  fresh();
  down(id("suppliers.csv"));
  ok(!byId(f.render(cx), "files-land"), "a row only pressed: the head is as it was");
  over([id("suppliers.csv")], { x: 995, y: 300 });
  root = f.render(cx);
  ok(Boolean(byId(root, "files-land")) && !byId(root, "files-down") && !byId(root, "files-way"), "a row carried: the head is the place to let go, in place of its path and buttons");
  eq([text(byId(root, "files-land")), icons(byId(root, "files-land")), Boolean(byId(root, "files-land").props.border_dashed), byId(root, "files-land").props.bg], ["Drop here to download", ["download"], true, undefined], "dashed, with the arrow and what a drop does");
  eq(byId(root, id("suppliers.csv")).props.drag_paths, [[`${SHOP}/suppliers.csv`], { on: "alpha" }], "the row is still a source of its path, for a terminal of its machine");
  over([], { x: 1000, y: 70 });
  root = f.render(cx);
  eq([Boolean(byId(root, "files-land").props.border_dashed), byId(root, "files-land").props.border_color[0], Boolean(byId(root, "files-land").props.bg)], [false, "#cba6f7", true], "the pointer over the head: filled, with a solid edge");
  over([], { x: 1000, y: 200 });
  ok(Boolean(byId(f.render(cx), "files-land").props.border_dashed), "off it again: dashed again");
  over([], { x: 1000, y: 70 });
  up();
  await settled();
  eq(started(), [[`alpha:${SHOP}/suppliers.csv`, `${DOWN}/`]], "let go on the head: downloaded");
  ok(!byId(f.render(cx), "files-land") && Boolean(byId(f.render(cx), "files-down")), "and the head is as it was");
  eq(picked(), [], "what was carried is let go");

  // Let go anywhere else: nothing is downloaded.
  fresh();
  down(id("suppliers.csv"));
  over([id("suppliers.csv")], { x: 995, y: 300 });
  over([], { x: 400, y: 300 });
  up();
  await settled();
  eq([started(), picked()], [[], ["suppliers.csv"]], "let go off the head, over the panes: nothing is downloaded, and the row stays picked");

  // Several picked rows, carried by one of them, whichever way it moves.
  tap("README.md");
  tap("Makefile", { platform: true });
  fresh();
  down(id("Makefile"));
  over([id("Makefile")], { x: 980, y: 280 });
  ok(Boolean(byId(f.render(cx), "files-land")), "a picked row held and moved up: carried, and the head shows");
  over([], { x: 1000, y: 60 });
  up();
  await settled();
  eq(started(), [[`alpha:${SHOP}/Makefile`, `alpha:${SHOP}/README.md`, `${DOWN}/`]], "both are downloaded");

  // A row that was not picked, moved up: a sweep, which shows the head too, and becomes a carry
  // of that row alone once the pointer is on the head.
  fresh();
  f.letGo();
  down(id("suppliers.csv"));
  over([id("README.md")], { x: 980, y: 270 });
  eq([picked().sort(), f.hold.kind, Boolean(byId(f.render(cx), "files-land"))], [["README.md", "suppliers.csv"], "sweep", true], "a row moved up sweeps the rows on the way, and the head shows where it could be let go");
  over([], { x: 1000, y: 70 });
  eq([picked(), f.hold.kind], [["suppliers.csv"], "carry"], "on the head the sweep is a carry of the held row alone: the rows swept are let go");
  up();
  await settled();
  eq(started(), [[`alpha:${SHOP}/suppliers.csv`, `${DOWN}/`]], "and it is downloaded");
  // A sweep from the tree's empty part stays a sweep.
  fresh();
  byId(f.render(cx), "files-blank").handlers["on_mouse_down:left"]({ click_count: 1, modifiers: {}, position: { x: 980, y: 600 } }, cx);
  over([id("suppliers.csv")], { x: 980, y: 300 });
  ok(!byId(f.render(cx), "files-land"), "a sweep from the empty part: the head stays as it is");
  over([], { x: 1000, y: 70 });
  up();
  await settled();
  eq([started(), f.hold], [[], null], "and nothing is downloaded when it ends on the head");
  // A release that was not heard: the next move without the button ends the hold.
  f.letGo();
  down(id("suppliers.csv"));
  over([id("suppliers.csv")], { x: 995, y: 300 });
  over([], { x: 1000, y: 70 }, null);
  await settled();
  eq([started(), f.hold, Boolean(byId(f.render(cx), "files-land"))], [[], null, false], "a hold whose release was not heard ends at the next move, with nothing downloaded");

  // ---- The file on show ----
  f.letGo();
  tap("README.md");
  await settled();
  root = f.render(cx);
  eq([Boolean(byId(root, "files-get")), tipOf(root, "files-get"), icons(byId(root, "files-get"))], [true, "Download to this Mac", ["download"]], "the head of the file on show has a download button of its own");
  f.letGo();
  fresh();
  byId(f.render(cx), "files-get").handlers.on_click({}, cx);
  await settled();
  eq(started(), [[`alpha:${SHOP}/README.md`, `${DOWN}/`]], "which downloads that file, with nothing picked");
  f.show(null, cx);

  // ---- The menu ----
  fresh();
  tap("build");
  f.menuAt({ kind: "dir", path: `${SHOP}/build`, name: "build", from: "tree" }, cx);
  ok(f.menu.rows.some((r) => r.verb === "download" && r.label === "Download"), "the menu of a folder's row there has Download");
  f.chose(f.menu.n, { verb: "download" });
  f.menuGone(f.menus);
  await settled();
  f.render(cx);
  await later();
  eq([started(), picked()], [[[`alpha:${SHOP}/build`, `${DOWN}/build (1)`]], []], "chosen: the folder is downloaded under a free name, and let go");
  fresh();
  tap("README.md");
  tap("Makefile", { platform: true });
  f.menuAt({ kind: "file", path: `${SHOP}/Makefile`, name: "Makefile", from: "tree" }, cx);
  eq(f.menu.rows.filter((r) => r.verb === "download").map((r) => r.label), ["Download 2 items"], "on one of two picked rows it says how many");
  f.chose(f.menu.n, { verb: "download" });
  f.menuGone(f.menus);
  await settled();
  f.render(cx);
  await later();
  eq(started(), [[`alpha:${SHOP}/Makefile`, `alpha:${SHOP}/README.md`, `${DOWN}/`]], "and downloads both");
}

// ---- The transfer window's menu ------------------------------------------------------------
{
  const w = new Transfer(cx);
  await settled();
  await later();
  eq([w.sides[0].on, w.sides[0].path], ["alpha", SHOP], "the transfer window's left side shows the same folder of alpha");
  fresh();
  w.menuAt(0, { kind: "file", name: "README.md" }, cx);
  ok(w.menu.rows.some((r) => r.verb === "download" && r.label === "Download"), "its menu has Download on a row of another machine");
  w.chose(w.menu.n, { verb: "download" });
  w.menuGone(w.menus);
  await settled();
  w.render(cx);
  await later();
  eq(started(), [[`alpha:${SHOP}/README.md`, `${DOWN}/`]], "chosen: downloaded, whatever the other side shows");
  eq([...w.sides[0].picked], [], "and the row is let go, as after the arrow");
  w.gone();
}
f.gone();

// ---- A folder of this computer: nothing to download ------------------------------------------
{
  const all = spaces();
  all.find((x) => x.active).active = false;
  all.find((x) => x.id === "sp2").active = true;
  const g = new Files(cx);
  await settled();
  await later();
  const API = "/Users/me/code/inventory-and-order-reports/services/api";
  eq([g.top?.on, g.top?.path], [null, API], "a panel on a folder of this computer");
  g.alone(`${API}/README.md`);
  g.show(`${API}/README.md`, cx);
  await settled();
  let root = g.render(cx);
  ok(!byId(root, "files-down") && !byId(root, "files-get"), "has no download button, in its head or in the head of the file on show");
  // Its rows carried, and let go on the head: nothing happens there.
  fresh();
  g.hold = { path: `${API}/README.md`, was: true, x: 0, y: 0, kind: "carry", to: null };
  g.over = true;
  root = g.render(cx);
  ok(!byId(root, "files-land") && Boolean(byId(root, "files-way")), "and its head is no place to let rows go");
  byId(root, "files").handlers["on_window_mouse_up:left"]({ button: "left", click_count: 1, position: { x: 0, y: 0 }, modifiers: {} }, cx);
  await settled();
  eq([started(), placeAsks().length, said()], [[], 0, []], "rows let go there are not downloaded");
  g.menuAt({ kind: "file", path: `${API}/README.md`, name: "README.md", from: "tree" }, cx);
  ok(!g.menu.rows.some((r) => r.verb === "download"), "and its menu has no Download");
  g.gone();
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
