// A stand-in for the "herdr" module in `herdr-app check`, which has no live data:
// a fixed sample flock, with every state on show.
const ROLE = "__ROLE__";
const ACTIVE = "__ACTIVE__";
// Copies under way and one that failed, as the transfer window started them: false, true,
// or "direct" for one that goes directly between two other machines, which are then the
// two the window shows.
const COPYING = __COPIES__;
const THEME = __THEME__;
const LAYOUT = __LAYOUT__;
const now = Date.now();
const P = {
  claude: { key: "claude", name: "Claude Code", icon: "icons/claude.svg", tint: false, tile: "#1c1d21", color: "#ffffff", shell: false, agent: true },
  codex: { key: "codex", name: "Codex", icon: "icons/codex.svg", tint: false, tile: "#1c1d21", color: "#ffffff", shell: false, agent: true },
  opencode: { key: "opencode", name: "OpenCode", icon: "icons/opencode.svg", tint: true, tile: "#1c1d21", color: "#ffffff", shell: false, agent: true },
  shell: { key: "shell", name: "zsh", icon: "icons/shell.svg", tint: true, tile: "#16241a", color: "#4ec95f", shell: true, agent: false },
  python: { key: "python", name: "Python", icon: "icons/python.svg", tint: true, tile: "#3776ab", color: "#ffffff", shell: false, agent: false },
};
let n = 0;
const PANES = [], TERMS = [];
// herdr-core's count of the times a terminal stopped working, and the last of them someone
// saw (the `herdr.seen` label): a finished agent is one turn past what was seen.
const seen = (status) => (status === "done" ? { turn: 3, labels: { "herdr.seen": "2" } } : status ? { turn: 1, labels: { "herdr.seen": "1" } } : { turn: 0, labels: {} });
// What a terminal started with `hc run`, and what those started: { prog, status, name, title,
// gone, kids }. Each is addressed after its parent ("t6-1", "t6-1-1").
function kids(parent, cwd, list = []) {
  list.forEach((k, i) => {
    const address = `${parent}-${i + 1}`, status = k.status ?? null;
    TERMS.push({ address, state: k.gone ? "exited" : "live", status, parent, name: k.name ?? null, template: null, cwd, program: P[k.prog ?? "codex"], report: { state: status, title: k.title ?? null }, ...seen(status) });
    kids(address, cwd, k.kids);
  });
}
function tab(space, name, prog, status, title, ago, extra = {}) {
  n += 1;
  const id = `${space.machine ? space.machine + "/" : ""}tb${n}`, pane = `p${n}`, term = `${space.machine ? space.machine + "/" : ""}t${n}`;
  PANES.push({ pane, terminal: term, tab: id, title: extra.untitled ? term : title ? `✳ ${title}` : P[prog].name, cwd: space.cwd, branch: space.branch, status, app: prog, program: P[prog], focused: Boolean(extra.active) && space.active, zoomed: false, movable: false });
  TERMS.push({ address: term, state: "live", status, parent: null, program: P[prog], report: { state: status, title: title ?? null }, ...seen(status) });
  kids(term, space.cwd, extra.kids);
  return { id, index: space.tabs.length + 1, name: name ?? String(space.tabs.length + 1), named: Boolean(name), active: Boolean(extra.active), status, panes: 1, zoomed: false, settled: false, settled_at: null,
    changed_at: ago == null ? null : now - ago * 60000, working_since: status === "working" && ago != null ? now - ago * 60000 : null };
}
function space(id, name, machine, branch, cwd, active, make) {
  const s = { id, index: SPACES.length + 1, name, named: false, folder: cwd.replace(/\/services\/api$/, ""), machine, branch, active, status: null, tabs: [], cwd };
  for (const args of make) s.tabs.push(tab(s, ...args));
  SPACES.push(s);
}
const SPACES = [];
space("sp1", "notes-app", null, "main", "/Users/me/code/notes-app", ACTIVE === "sp1", [
  [null, "claude", "idle", "Sync design notes", 780, { active: true }],
  [null, "codex", "working", "Action review of the diff | notes-app", 3],
]);
space("sp2", "inventory-and-order-reports", null, "main", "/Users/me/code/inventory-and-order-reports/services/api", ACTIVE === "sp2", [
  [null, "claude", "blocked", "Stock importer: supplier detection", 1, { active: true }],
  ["notes", "shell", null, null, null],
  [null, "python", null, null, null],
]);
// Its agent started three helpers: one named, at work, with a program of its own; one that
// goes by its title and hit an error; and one that has ended, which gets no row.
space("sp3", "~", null, null, "/Users/me", ACTIVE === "sp3", [[null, "claude", "working", "Tidy the shell config", 12, { active: true, kids: [
  { status: "working", name: "lint-pass", title: "Lint the zshrc", kids: [{ prog: "python", name: "fixtures" }] },
  { prog: "claude", status: "error", title: "✳ Port the aliases" },
  { status: "idle", name: "old-run", gone: true },
] }]]);
space("alpha/sp4", "acme-shop-backend", "alpha", "order-queue", "/home/me/acme-shop-backend", ACTIVE === "alpha/sp4", [
  [null, "claude", "idle", "Design overview", 800],
  ["acme.cpp", "codex", "working", "Fuzz the config loader", 2],
  ["relay", "codex", "working", "Trace the retry path", 2, { active: true }],
  ["gateway", "codex", "done", "Review PR 12", 6],
  [null, "claude", "idle", "Notes", 70],
  ["first results review", "claude", "idle", "Old run", 1100],
  ["pricing rules proposal", "claude", "idle", "Pricing", 900],
  ["open-questions", "opencode", "idle", "Second opinion", 30],
  ["Codex", "codex", "idle", "Codex", 300],
]);
space("alpha/sp5", "acme.cpp-codex-rework", "alpha", null, "/home/me/acme.cpp", ACTIVE === "alpha/sp5", [
  [null, "claude", "idle", null, 1380, { active: true }],
  // A terminal nobody titled is called by its address; an agent's " | <folder>" is not the project's name here.
  [null, "shell", null, null, null, { untitled: true }],
  [null, "codex", "idle", "Check current progress | acme.cpp", 40],
]);
space("bravo/sp6", "fieldnotes", "bravo", "main", "/home/me/fieldnotes", ACTIVE === "bravo/sp6", [[null, "claude", "idle", "Smoke test the release build", 1140, { active: true }]]);
space("bravo/sp7", "kettle", "bravo", "refactor", "/home/me/kettle", ACTIVE === "bravo/sp7", [[null, "claude", "idle", "Review refactor impl", 1380, { active: true }]]);
space("foxtrot/sp8", "lantern", "foxtrot", null, "/home/me/lantern", ACTIVE === "foxtrot/sp8", [[null, "claude", "idle", "PR 7", 300, { active: true }]]);
// ACTIVE "golf/sp10": golf, a Windows machine, with its home project on show. Nobody named it,
// and Herdr on another system calls another system's home by its folder's last part, "dana".
const GOLF = ACTIVE === "golf/sp10";
if (GOLF) space("golf/sp10", "dana", "golf", null, "C:\\Users\\dana", true, [
  [null, "claude", "working", "Port the build script", 4, { active: true }],
  [null, "shell", null, null, null],
]);
// ACTIVE "bravo/sp7": a project on show with one tab has, behind that tab, the empty page the
// bar keeps standing by: a tab whose only pane is the mod, put away, which the lists don't count.
if (ACTIVE === "bravo/sp7") {
  SPACES.find((s) => s.id === "bravo/sp7").tabs.push({ id: "bravo/tb-standby", index: 2, name: "2", named: false, active: false, status: null, panes: 1, zoomed: false, settled: true, settled_at: now, changed_at: null, working_since: null });
  PANES.push({ pane: "bravo/p-standby", terminal: null, mod: "glyph", tab: "bravo/tb-standby", title: "Glyph", focused: false, zoomed: false });
}
// ACTIVE "sp9": a project whose last tab was closed, showing its empty page: a tab whose only
// pane is the mod. With no terminal left the app calls it after the folder it was made in;
// shared "glyph.blank" (below) remembers what it went by and where its tabs were.
if (ACTIVE === "sp9") {
  SPACES.push({ id: "sp9", index: SPACES.length + 1, name: "code", named: false, folder: "/Users/me/code", machine: null, branch: null, active: true, status: null,
    tabs: [{ id: "tb-page", index: 1, name: "1", named: false, active: true, status: null, panes: 1, zoomed: false, settled: false, settled_at: null, changed_at: null, working_since: null }] });
  PANES.push({ pane: "p-page", terminal: null, mod: "glyph", tab: "tb-page", title: "Glyph", focused: true, zoomed: false });
}

// What the transfer window lists: a few folders on a few machines. [name, size] is a file,
// [name] a folder; a folder that is not here can't be read (config and logs on alpha).
const HOMES = { "": "/Users/me", alpha: "/home/me", bravo: "/home/me", charlie: "/home/me", foxtrot: "/home/me" };
const FILES = {
  ":/Users/me": [["Desktop"], ["Downloads"], ["code"], [".config"], ["notes.txt", 2210], [".zshrc", 1432]],
  ":/Users/me/code/inventory-and-order-reports/services/api": [["fixtures"], ["src"], ["tests"], [".venv"], ["README.md", 4312], ["import.py", 18734], ["stock-2026-11.parquet", 148229120], ["suppliers.csv", 912400], [".env", 211]],
  ":/Users/me/code/inventory-and-order-reports/services/api/fixtures": [["northwind.xlsx", 88120], ["contoso.xlsx", 20480]],
  ":/Users/me/code/inventory-and-order-reports/services/api/src": [["importer.py", 5120]],
  ":/Users/me/Downloads": [["invoice-0412.pdf", 301992]],
  "alpha:/home/me": [["acme-shop-backend"], ["acme.cpp"], ["data"], ["core.dump", 2473901162]],
  "alpha:/home/me/acme-shop-backend": [["build"], ["config"], ["logs"], ["src"], ["Makefile", 3120], ["README.md", 2801], ["suppliers.csv", 90210], ["trace-retry.log", 5881023]],
  "alpha:/home/me/acme-shop-backend/build": [["app.bin", 1048576], ["README.md", 1200]],
  "alpha:/home/me/acme-shop-backend/src": [["main.c", 2210]],
  // For the Files panel: the folders above the api folder, a folder with a folder in it, and a
  // file git has lost (STATUS below).
  ":/Users/me/code": [["inventory-and-order-reports"]],
  ":/Users/me/code/inventory-and-order-reports": [["services"], [".git"], ["README.md", 1880]],
  ":/Users/me/code/inventory-and-order-reports/services": [["api"]],
  ":/Users/me/code/inventory-and-order-reports/services/api/tests": [["fixtures"], ["test_import.py", 4100]],
  ":/Users/me/code/inventory-and-order-reports/services/api/tests/fixtures": [["sample.csv", 812]],
  "alpha:/": [["etc"], ["home"], ["tmp"], ["var"]],
  "bravo:/home/me": [["fieldnotes"], ["kettle"], ["notes.txt", 120]],
  "bravo:/home/me/kettle": [],
  "charlie:/home/me": [["scratch"]],
  "foxtrot:/home/me": [["lantern"]],
};
// Two big folders under every home, which no listing names: `scans`, with more entries than
// a side of the transfer window draws, and `archive`, with more than a folder's listing
// reads (MOST in copy.js). One entry in fifty is a folder.
const many = (n) => Array.from({ length: n }, (_, i) => (i % 50 === 0 ? [`set-${String(i / 50 + 1).padStart(2, "0")}`] : [`${["scan", "frame", "note"][i % 3]}-${String(i).padStart(4, "0")}.${["tif", "png", "txt"][i % 3]}`, 1000 + i * 37]));
for (const [on, home] of Object.entries(HOMES)) {
  FILES[`${on}:${home}/scans`] = many(420);
  FILES[`${on}:${home}/archive`] = many(1200);
}
// A path as that machine's sh takes it in LIST: "" and `~` are home, `~/…` is under it.
const expand = (on, path) => {
  const home = HOMES[on ?? ""] ?? "";
  return !path || path === "~" ? home : path.startsWith("~/") ? home + path.slice(1) : path;
};
// The folder cd lands in, as $PWD has it: "." and ".." taken away.
const tidy = (path) => {
  const parts = [];
  for (const seg of path.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg && seg !== ".") parts.push(seg);
  }
  return "/" + parts.join("/");
};
// A folder as that machine's sh would print it for copy.js (LIST there, read by parse), or
// null. A file's path lists its folder, with the file's name after home.
const listed = (on, path) => {
  const home = HOMES[on ?? ""];
  if (!home) return null;
  let at = tidy(expand(on, path)), file = "";
  if (!FILES[`${on ?? ""}:${at}`]) {
    const up = at.replace(/\/[^/]*$/, "") || "/", name = at.slice(at.lastIndexOf("/") + 1);
    if (!(FILES[`${on ?? ""}:${up}`] ?? []).some((e) => e[0] === name && e[1] !== undefined)) return null;
    at = up;
    file = name;
  }
  const dir = FILES[`${on ?? ""}:${at}`];
  return said(at, home, file, dir);
};
// What LIST prints: the folder, home and the file's name, the entries, and `ls -l`.
const said = (at, home, file, dir) => {
  const long = dir.map(([name, size]) => (size === undefined ? `drwxr-xr-x  3 501  20  96 Nov 14 02:38 ${name}` : `-rw-r--r--  1 501  20  ${size} Nov 14 02:38 ${name}`));
  return `${at}\0${home}\0${file}\0${dir.map(([name, size]) => `${size === undefined ? "d" : "f"}\0${name}\0`).join("")}\0total 8\n${long.join("\n")}\n`;
};
// This computer as a Windows computer with Git's sh, once a test pretends Windows
// (globalThis.__platform). That sh lists a folder as LIST has it: with its drive and "/"
// ("C:/Users/me"), and takes a path with either slash, `/c/…` for drive C and `/` for Git's
// own folder. A folder on no drive (`//box/share`) ends it with 3.
const WIN_HOME = "C:/Users/me";
const WIN_FILES = {
  "C:/Users/me": [["Desktop"], ["Documents"], ["code"], [".gitconfig", 312], ["notes.txt", 2210], ["my report final.txt", 5120]],
  "C:/Users/me/Documents": [["reports"], ["budget 2026.xlsx", 48211]],
  "C:/Users/me/Documents/reports": [],
  "C:/Users/me/code/inventory-and-order-reports/services/api": FILES[":/Users/me/code/inventory-and-order-reports/services/api"],
  "C:/Users/me/code/inventory-and-order-reports/services/api/src": FILES[":/Users/me/code/inventory-and-order-reports/services/api/src"],
  "C:/": [["Program Files"], ["Users"], ["Windows"], ["work"], ["pagefile.sys", 9663676416]],
  "C:/work": [["site"], ["build.log", 8812]],
  "C:/work/site": [["assets"], ["index.html", 1200]],
  "C:/work/site/assets": [],
  "C:/Program Files/Git": [["bin"], ["usr"], ["git-bash.exe", 138624]],
  "D:/": [["backups"]],
  "D:/backups": [["2026-11.zip", 5242880]],
  "C:/Users/me/scans": many(420),
  "C:/Users/me/archive": many(1200),
};
const winExpand = (path) => {
  let p = String(path ?? "").replace(/\\/g, "/"), m;
  if (!p || p === "~") return WIN_HOME;
  if (p.startsWith("~/")) p = WIN_HOME + p.slice(1);
  if ((m = /^\/([A-Za-z])(\/.*)?$/.exec(p))) p = `${m[1]}:${m[2] ?? "/"}`;
  else if (p.startsWith("//")) return p;
  else if (p.startsWith("/")) p = `C:/Program Files/Git${p}`;
  return p;
};
const winTidy = (path) => {
  const m = /^([A-Za-z]):(.*)$/.exec(path);
  return m ? `${m[1].toUpperCase()}:${tidy(m[2])}` : path;
};
const winListed = (path) => {
  const asked = winExpand(path);
  if (asked.startsWith("//")) return { code: 3, stdout: "", stderr: "only folders on a drive can be read here\n" };
  let at = winTidy(asked), file = "";
  if (!WIN_FILES[at]) {
    const up = at.replace(/\/[^/]*$/, "") || at, name = at.slice(at.lastIndexOf("/") + 1);
    if (!(WIN_FILES[up.length < 3 ? up.slice(0, 2) + "/" : up] ?? []).some((e) => e[0] === name && e[1] !== undefined)) {
      return { code: 2, stdout: "", stderr: `/usr/bin/bash: line 15: cd: ${asked}: No such file or directory\n` };
    }
    at = up.length < 3 ? up.slice(0, 2) + "/" : up;
    file = name;
  }
  return { code: 0, stdout: said(at, WIN_HOME, file, WIN_FILES[at]), stderr: "" };
};
// Herdr reports this computer's folders as Windows writes them: for check.sh's
// PLATFORM=windows, and for a test that pretends Windows, which calls this.
const winPath = (p) => (p?.startsWith("/Users/me") ? `C:\\Users\\me${p.slice("/Users/me".length).replace(/\//g, "\\")}` : p);
export function asWindows() {
  for (const s of SPACES) if (s.machine === null) Object.assign(s, { cwd: winPath(s.cwd), folder: winPath(s.folder) });
  for (const p of PANES) if (p.terminal && !p.terminal.includes("/")) p.cwd = winPath(p.cwd);
}
if (globalThis.__platform === "windows") asWindows();

// The Files panel's sample repo: inventory-and-order-reports on this computer, whose api
// folder is where sp2's tab is. What `git status --porcelain=v1 -z` prints there, from the
// repo's top: a file changed, one in conflict, one new, one added and one deleted, a new
// one two folders down, and a change outside the api folder.
const REPO = "/Users/me/code/inventory-and-order-reports";
export const STATUS = [" M services/api/import.py", "UU services/api/suppliers.csv", "?? services/api/fixtures/contoso.xlsx", "A  services/api/src/importer.py",
  " D services/api/tests/test_legacy.py", "?? services/api/tests/fixtures/sample.csv", " M services/web/app.js"];
// The files a walk finds under a folder of a machine, by their way down from it.
const walked = (on, path) => {
  const out = [];
  const go = (at, rel) => {
    for (const [name, size] of FILES[`${on ?? ""}:${at}`] ?? []) {
      const r = rel ? `${rel}/${name}` : name;
      if (size === undefined) go(`${at}/${name}`, r);
      else out.push(r);
    }
  };
  go(path, "");
  return out;
};
// git, as the Files panel asks it: where a folder is in its repo, its state, and the files it
// knows or would add (its deleted one too, which `--cached` lists). A test may answer for git
// itself: globalThis.__git = (args, options) => a result, or nothing.
export const git = (args, options = {}) => {
  const own = globalThis.__git?.(args, options);
  if (own) return own;
  const cwd = options.cwd ?? "", on = options.on ?? null;
  const inside = on === null && (cwd === REPO || cwd.startsWith(`${REPO}/`));
  if (!inside) return { code: 128, stdout: "", stderr: "fatal: not a git repository (or any of the parent directories): .git\n" };
  const prefix = cwd === REPO ? "" : `${cwd.slice(REPO.length + 1)}/`;
  // The command after git's own options (`-c name=value` among them).
  const sub = args.find((a, i) => !a.startsWith("-") && args[i - 1] !== "-c");
  if (sub === "rev-parse") return { code: 0, stdout: `${prefix}\n`, stderr: "" };
  if (sub === "status") return { code: 0, stdout: STATUS.filter((l) => l.slice(3).startsWith(prefix)).map((l) => `${l}\0`).join(""), stderr: "" };
  if (sub === "ls-files") {
    const gone = STATUS.filter((l) => l[1] === "D" && l.slice(3).startsWith(prefix)).map((l) => l.slice(3 + prefix.length));
    return { code: 0, stdout: [...walked(null, cwd), ...gone].map((p) => `${p}\0`).join(""), stderr: "" };
  }
  return { code: 1, stdout: "", stderr: `git: '${sub}' is not a git command\n` };
};
// What Herdr's readTextFile gives for a file of this computer: its text, null for one that is
// not there. A binary file has a NUL in it.
const API = `${REPO}/services/api`;
export const TEXTS = {
  [`${API}/import.py`]: 'import csv\n\n# Reads a supplier\'s feed and the prices in it.\ndef read(path):\n    with open(path) as f:\n        return list(csv.DictReader(f))\n',
  [`${API}/README.md`]: "# api\n\nThe importer for the supplier feeds.\n",
  [`${API}/suppliers.csv`]: "name,feed\nnorthwind,nested\ncontoso,sheet\n",
  [`${API}/tests/fixtures/sample.csv`]: "sku,price\nA-1,3.50\n",
  [`${API}/stock-2026-11.parquet`]: "PAR1\0\0\u0015\u0004",
  // A file of the big folder, for tools/speed.sh: the panel with a file on show.
  "/Users/me/archive/note-0002.txt": Array.from({ length: 80 }, (_, i) => `line ${i + 1} of the notes`).join("\n"),
};
globalThis.__fileText = (on, path) => (on === null && path in TEXTS ? TEXTS[path] : null);
export const readTextFile = async (path, options = {}) => {
  ASKS.push(["readTextFile", path, options]);
  if (globalThis.__unreadable?.(path)) throw new Error("`herdr.readTextFile`: stream did not contain valid UTF-8");
  return globalThis.__fileText(options?.on ?? null, path);
};
// A watch on a folder: the folder and the call, which a test settles with the paths that
// changed (`resolve`) and sees cancelled (`cancelled`).
export const WATCHES = [];
export const watchFolder = (path) => {
  let resolve;
  const p = new Promise((r) => { resolve = r; });
  const w = { path, cancelled: false, resolve: (paths) => resolve(paths) };
  p.cancel = () => { w.cancelled = true; resolve([]); };
  WATCHES.push(w);
  return p;
};
// For check.sh's Files hooks: git, what a walk finds and a file's text, without waiting.
globalThis.__fileGit = git;
globalThis.__fileWalk = walked;
const MACHINES = [
  { name: "alpha", state: "connected", target: "alpha", via: false }, { name: "bravo", state: "connected", target: "bravo", via: false },
  { name: "charlie", state: "connected", target: "fly ssh console -a charlie -C", via: true }, { name: "delta-2", state: "needs_login", target: "delta-2", via: false },
  { name: "echo", state: "unreachable", target: "echo", via: false }, { name: "foxtrot", state: "connected", target: "me@10.0.0.7:2222", via: false },
  ...(GOLF ? [{ name: "golf", state: "connected", target: "dana@golf", via: false }] : [])];
// How this computer's ssh gets to three of them, the host keys it has on record, and the
// OpenSSH each one runs.
const NET = {
  alpha: { target: "alpha", user: "me", host: "alpha.lan", port: "22", ip: "10.0.0.5", keys: ["ssh-ed25519 AAAAC3alpha"], ssh: "OpenSSH_9.6p1" },
  bravo: { target: "bravo", user: "me", host: "bravo.lan", port: "22", ip: "10.0.0.6", keys: ["ssh-rsa AAAAB3bravo", "ssh-ed25519 AAAAC3bravo"], ssh: "OpenSSH_10.2p1" },
  foxtrot: { target: "me@10.0.0.7", user: "me", host: "10.0.0.7", port: "2222", ip: null, keys: ["ecdsa-sha2-nistp256 AAAAE2foxtrot"], ssh: "OpenSSH_8.2p1" },
};
// What a machine's ssh says when it tries another's address with nothing to show. Any other
// try times out: alpha gets to bravo by its number only, bravo gets to foxtrot, and nothing
// gets to alpha.
const SAYS = {
  "alpha>bravo.lan": "ssh: Could not resolve hostname bravo.lan: Name or service not known",
  "alpha>10.0.0.6": "me@10.0.0.6: Permission denied (publickey,password).",
  "alpha>10.0.0.7": "me@10.0.0.7: Permission denied (publickey).",
  "bravo>10.0.0.7": "me@10.0.0.7: Permission denied (publickey,password).",
};
// ssh, ssh-keygen and the name lookup, as copy.js asks them (reach and probe there).
const net = (command, args, on) => {
  const good = (stdout, stderr = "") => ({ code: 0, stdout, stderr });
  if (command === "ssh" && args[0] === "-V") return good("", `${NET[on]?.ssh ?? "OpenSSH_9.6p1"} Ubuntu-3ubuntu13, OpenSSL 3.0.13\n`);
  if (command === "ssh" && args[0] === "-G") {
    const target = args[args.length - 1], k = Object.values(NET).find((x) => x.target === target);
    return good(`user ${k?.user ?? "me"}\nhostname ${k?.host ?? target}\nport ${k?.port ?? "22"}\nuserknownhostsfile /Users/me/.ssh/known_hosts /Users/me/.ssh/known_hosts2\nglobalknownhostsfile /etc/ssh/ssh_known_hosts\n`);
  }
  if (command === "ssh-keygen") {
    const k = Object.values(NET).find((x) => (x.port === "22" ? x.host : `[${x.host}]:${x.port}`) === args[1]);
    return k && args[3] === "/Users/me/.ssh/known_hosts" ? good(`# Host ${args[1]} found: line 3\n${k.keys.map((key) => `${args[1]} ${key}`).join("\n")}\n`) : { code: 1, stdout: "", stderr: "" };
  }
  if (command === "sh") {
    const k = Object.values(NET).find((x) => x.host === args[3]);
    return good(k?.ip ? `${k.ip}       ${k.host}\n` : "");
  }
  const to = args[args.length - 2], addr = to.split("@")[1], port = args[args.indexOf("-p") + 1];
  return { code: 255, stdout: "", stderr: `${SAYS[`${on}>${addr}`] ?? `ssh: connect to host ${addr} port ${port}: Connection timed out`}\n` };
};
// For check.sh's LISTED hook: the transfer window as it is once its folders have been read,
// and for its DIRECT hook, what it has learned of the way between alpha and bravo.
globalThis.__list = (on, path) => (on === null && globalThis.__platform === "windows" ? winListed(path).stdout : listed(on, path));
// For its BIG hook: the big folder of a machine, with more entries than are read.
globalThis.__big = (on) => (on === null && globalThis.__platform === "windows" ? WIN_HOME : HOMES[on ?? ""]) + "/archive";
globalThis.__fleet = MACHINES.map((k) => ({ ...k, temporary: false }));
globalThis.__hops = [
  { on: "alpha", far: "bravo", ok: true, user: "me", addr: "10.0.0.6", port: "22", pin: "ssh-ed25519 AAAAC3bravo" },
  { on: "bravo", far: "alpha", why: "connect to host 10.0.0.5 port 22: Connection timed out" },
];
if (COPYING) for (const address of ["t90", "t91"]) TERMS.push({ address, state: "live", status: null, parent: null, name: null, program: { key: "program", name: "scp", icon: null, tint: true, tile: null, color: null, shell: false, agent: false }, report: { state: null, title: null } });
const noop = () => null;
export const spaces = () => SPACES;
export const panes = () => PANES;
export const terminals = () => TERMS;
export const agents = () => PANES.filter((p) => p.status).map((p) => ({ address: p.terminal, pane: p.pane, tab: p.tab, status: p.status, program: p.program }));
// echo is out of reach, unless a test brings it back with globalThis.__ready. A test may say this
// computer is the only machine: globalThis.__alone = true.
export const machines = () => (globalThis.__alone ? [null] : [null, "alpha", "bravo", "charlie", "delta-2", "echo", "foxtrot", ...(GOLF ? ["golf"] : [])]).map((name) => ({ name, layout: name === "echo" && !globalThis.__ready ? "unavailable" : "ready" }));
// An agent as the list of closed projects keeps it: what draws its logo, and how many tabs ran it.
const ran = (p, n) => ({ key: p.key, name: p.name, icon: p.icon, tint: p.tint, tile: p.tile, color: p.color, n });
// Shared values: what a test or the mod set, over what the app would hold.
export const SHARED = {
  // The projects that were closed, the last one first: one here that ran two agents, one on
  // another machine that someone named, a home that ran only shells, and one on the machine
  // that is out of reach. Unless a check starts with none (check.sh's PAST=none).
  ...(globalThis.__nopast ? {} : { "glyph.history": [
    { name: "paper-kites", named: false, machine: null, folder: "/Users/me/code/paper-kites", hue: "ansi3", ran: [ran(P.claude, 3), ran(P.codex, 1)], at: now - 9 * 60000 },
    { name: "tide tables", named: true, machine: "alpha", folder: "/home/me/surveys/tide-tables", hue: "ansi5", ran: [ran(P.codex, 2)], at: now - 3 * 3600000 },
    { name: "~", named: false, machine: "bravo", folder: "/home/me", hue: null, ran: [], at: now - 26 * 3600000 },
    { name: "old-lab", named: false, machine: "echo", folder: "/srv/old-lab", hue: "ansi2", ran: [ran(P.claude, 1)], at: now - 6 * 86400000 },
    // With golf: alpha's home as this computer's Herdr noted it, by the folder's last part.
    ...(GOLF ? [{ name: "me", named: false, machine: "alpha", folder: "/home/me", hue: null, ran: [ran(P.codex, 1)], at: now - 2 * 3600000 }] : []),
  ] }),
  "glyph.blank": { sp9: { name: "garden-planner", folder: "/Users/me/code/garden-planner" } },
  // How this computer is kept awake: unset (off), unless a check says (check.sh's AWAKE).
  ...(globalThis.__awake ? { "glyph.awake": globalThis.__awake } : {}),
  // Where the transfer window's right side was left.
  // As on a Windows computer (check.sh's PLATFORM=windows): one of this computer's folders that
  // is not under home.
  "glyph.side": COPYING === "direct" ? { on: "bravo", path: "/home/me" } : globalThis.__platform === "windows" ? { on: null, path: "C:/work/site" } : { on: "alpha", path: "/home/me/acme-shop-backend" },
  ...(COPYING === "direct" ? { "glyph.copies": [
    { id: "alpha/t93", from: "alpha", to: "bravo", dir: "/home/me", name: "trace-retry.log", n: 1, one: true, at: now - 8000, direct: "bravo" },
  ] } : COPYING ? { "glyph.copies": [
    { id: "t90", from: null, to: "alpha", dir: "/home/me/acme-shop-backend", name: "stock-2026-11.parquet", n: 1, one: true, at: now - 20000 },
    { id: "t91", from: "alpha", to: "bravo", dir: "/home/me/kettle", name: "logs", n: 3, one: false, at: now - 50000 },
    { id: "t92", from: "bravo", to: null, dir: "/Users/me/Downloads", name: "notes.txt", n: 1, one: true, at: now - 90000, failed: "scp: /home/me/notes.txt: Permission denied" },
  ] } : {}),
};
export const setShared = (k, v) => { if (k !== "space.colors") SHARED[k] = v; return null; };
export const shared = (k) => (k in SHARED ? SHARED[k] : k === "new-menu.agents" ? { "": [{ ...P.claude, run: ["claude"], installed: true }, { ...P.codex, run: ["codex"], installed: true }, { ...P.opencode, run: ["opencode"], installed: false }] } : k === "space.colors" ? { sp1: "ansi1", sp2: "ansi6", "alpha/sp4": "ansi6", "alpha/sp5": "ansi5", "bravo/sp6": "ansi3", "bravo/sp7": "ansi4", "foxtrot/sp8": "ansi2", sp9: "ansi4" } : undefined);
// What the mod asked the app to do, for tests that drive it by hand.
export const CALLS = [];
export const run = (name, args) => { CALLS.push(["run", name, args]); return null; };
export const openOverlay = (spec) => { CALLS.push(["openOverlay", spec]); return "ov1"; };
// The order agent.next and agent.prev were last given (rail-test).
export const AGENT_ORDER = [];
export const setAgentOrder = (list) => { AGENT_ORDER.splice(0, AGENT_ORDER.length, ...list); return null; };
export const closeOverlay = (id) => { CALLS.push(["closeOverlay", id]); return null; };
export const notify = (n) => { CALLS.push(["notify", n]); return "n1"; };
// What the mod told the Dock icon to wear, in order (null: nothing).
export const BADGES = [];
export const setBadge = (text) => { BADGES.push(text); return null; };
// The pane with the keyboard: the shown tab's first one, unless a test says otherwise.
// FOCUS.peek: the terminal Herdr's peek shows, which then has the keyboard, and no pane does.
export const FOCUS = { pane: undefined, peek: null };
export const focused = () => {
  const s = SPACES.find((x) => x.active), c = s?.tabs.find((x) => x.active);
  const pane = FOCUS.peek ? null : FOCUS.pane !== undefined ? FOCUS.pane : PANES.find((p) => p.tab === c?.id)?.pane ?? null;
  return s && c ? { space: s.id, tab: c.id, pane, terminal: FOCUS.peek ?? PANES.find((p) => p.pane === pane)?.terminal ?? null, shown: null, agent: null, cwd: null } : null;
};
// A test delivers a key command by calling globalThis.__deliver(name).
export const nextCommand = () => new Promise((resolve) => { globalThis.__deliver = resolve; });
// The bindings in the order Herdr lists them, by section and then by key. The layout:glyph
// ones are glyph/keys.json's, which keys-test.mjs checks. The global ones are a few of
// Herdr's own on a Mac, for the commands glyph's controls run: four of them
// the layout gives to its own commands. A test may give others in globalThis.__keys.
const KEYS = [
  ["global", "cmd-,", "app.settings"], ["global", "cmd-d", "pane.split:right"], ["global", "cmd-shift-d", "pane.split:down"], ["global", "cmd-shift-enter", "pane.zoom"],
  ["global", "cmd-shift-n", "space.new"], ["global", "cmd-shift-w", "pane.close"], ["global", "cmd-t", "tab.new"], ["global", "cmd-w", "tab.close"], ["global", "f2", "tab.rename"],
  ["layout:glyph", "cmd-,", "glyph.settings"], ["layout:glyph", "cmd-p", "glyph.goto"], ["layout:glyph", "cmd-shift-c", "glyph.new-claude"], ["layout:glyph", "cmd-shift-m", "glyph.usage"], ["layout:glyph", "cmd-shift-o", "glyph.new-codex"],
  ["layout:glyph", "cmd-shift-s", "glyph.awake"], ["layout:glyph", "cmd-shift-t", "glyph.transfer"], ["layout:glyph", "cmd-shift-w", "glyph.close-pane"], ["layout:glyph", "cmd-t", "glyph.new"],
  ["layout:glyph", "cmd-w", "glyph.close"], ["layout:glyph", "cmd-y", "glyph.history"], ["layout:glyph", "ctrl-,", "glyph.settings"], ["layout:glyph", "ctrl-shift-a", "glyph.new-claude"], ["layout:glyph", "ctrl-shift-d", "glyph.new-codex"],
  ["layout:glyph", "ctrl-shift-h", "glyph.history"], ["layout:glyph", "ctrl-shift-k", "glyph.goto"], ["layout:glyph", "ctrl-shift-m", "glyph.usage"], ["layout:glyph", "ctrl-shift-r", "glyph.transfer"], ["layout:glyph", "ctrl-shift-s", "glyph.awake"], ["layout:glyph", "ctrl-shift-t", "glyph.new"],
  ["layout:glyph", "ctrl-shift-w", "glyph.close"], ["layout:glyph", "ctrl-shift-x", "glyph.close-pane"], ["layout:glyph", "f2", "glyph.rename"],
].map(([section, keys, action]) => ({ section, keys, action }));
export const keys = () => globalThis.__keys ?? KEYS;
export const theme = () => THEME;
export const layout = () => LAYOUT;
// A test may pretend another system with globalThis.__platform ("linux", "windows"), a
// window whose buttons the system does not draw with globalThis.__buttons, a maximized
// one with globalThis.__maximized, and a window that is not in front with
// globalThis.__inactive.
export const window = () => ({ platform: globalThis.__platform ?? "macos", titlebar: "none", buttons: Boolean(globalThis.__buttons), maximized: Boolean(globalThis.__maximized), fullscreen: true, active: !globalThis.__inactive, visible: true });
// A test may pretend Herdr's zoom with globalThis.__zoom.
export const settings = () => ({ zoom: globalThis.__zoom ?? 1 });
export const updates = () => ({ app: { version: "0.1.15", ready: "0.1.16", updates: true }, core: { version: "0.1.23" } });
export const home = () => "/Users/me";
export const appHome = () => "/Users/me/.config/herdr-app";
// A test may say the mod is only being checked: globalThis.__checking = true.
export const checking = () => Boolean(globalThis.__checking);
// A test may set globalThis.__props to stand for another copy of the mod.
export const props = () => (globalThis.__props ? globalThis.__props : ROLE === "pane" ? { pane: "__PANE__", terminal: "t3" } : ROLE === "menu" ? { role: "menu", tab: "__PANE__", overlay: "ov1" } : ROLE === "wants" ? { role: "wants", status: "__PANE__", overlay: "ov1" } : { role: ROLE });
// What the mod asked of hc and of the machines' own programs, apart from CALLS.
export const ASKS = [];
// hc: the machines, and for the transfer window a copy that starts (t90) and its meter.
// A test may answer for hc itself: globalThis.__hc = (args) => a result, or nothing.
export const hc = async (args = []) => {
  ASKS.push(["hc", args]);
  const own = globalThis.__hc?.(args);
  if (own) return own;
  if (args[0] === "run") return { code: 0, stdout: JSON.stringify({ address: "t90", state: "live" }), stderr: "" };
  if (args[0] === "read") return { code: 0, stdout: "stock-2026-11.parquet                 42%   59MB  11.2MB/s   00:07 ETA\n", stderr: "" };
  if (args[0] !== "machine") return { code: 0, stdout: "{}", stderr: "" };
  return { code: 0, stdout: JSON.stringify({ machines: MACHINES }), stderr: "" };
};
// The path a folder is asked for at, which copy.js sets at the top of the script (readerArgs).
export const pathOf = (script) => {
  const m = /^set -- '((?:[^']|'"'"')*)'\n/.exec(script ?? "");
  return m ? m[1].replace(/'"'"'/g, "'") : "";
};
// A machine's sh listing a folder, in the form copy.js asks for and reads (LIST, parse), or
// what ssh has to say about getting from one machine to another (net above).
// `whoami` is the rail asking a machine how quick it is to answer. It gets no answer, so a
// check draws the answers it was given (check.sh's PING), unless a test answers for the
// machine: globalThis.__ping = (machine) => true for an answer at once, false for none.
export const exec = async (command, args = [], options = {}) => {
  ASKS.push(["exec", command, args, options]);
  // A test may answer for any program itself: globalThis.__exec = (command, args, options) => a result, a promise of one, or nothing.
  const own = await globalThis.__exec?.(command, args, options);
  if (own) return own;
  if (command === "whoami") {
    const answer = globalThis.__ping?.(options?.on ?? null);
    if (answer === undefined) return new Promise(() => {});
    if (!answer) throw new Error(`${options?.on} is unreachable`);
    return { code: 0, stdout: "", stderr: "" };
  }
  if (command === "git") {
    if (globalThis.__nogit) throw new Error("cannot run git: program not found");
    return git(args, options);
  }
  // This computer's Downloads folder, as download.js asks for it: the folder, then for each
  // name asked whether it is there, whatever its case. A test says what is there with
  // globalThis.__downloads = [names], and that the folder can't be had with "!why".
  if ((command === "sh" && String(args[1]).includes("xdg-user-dir")) || (command === "powershell" && String(args[args.length - 1]).includes("shell:Downloads"))) {
    const there = globalThis.__downloads ?? ["notes.txt", "build"];
    if (typeof there === "string") return { code: 2, stdout: "", stderr: `${there.slice(1)}\n` };
    const ps = command === "powershell";
    const line = ps ? String(args[args.length - 1]).split("\n").pop() : String(args[1]).split("\n")[0];
    const names = [...line.matchAll(ps ? /'((?:[^']|'')*)'/g : /'((?:[^']|'"'"')*)'/g)].map((m) => (ps ? m[1].replace(/''/g, "'") : m[1].replace(/'"'"'/g, "'")));
    const have = new Set(there.map((n) => n.toLowerCase()));
    return { code: 0, stdout: [ps ? "C:/Users/me/Downloads" : "/Users/me/Downloads", ...names.map((n) => (have.has(n.toLowerCase()) ? "1" : "0")), ""].join("\0"), stderr: "" };
  }
  // PowerShell, which reads a folder of a Windows computer without sh for the Files panel: as
  // its script prints one, the path being the literal at its end. A test answers for it with
  // globalThis.__powershell = (path) => a result.
  if (command === "powershell") {
    const path = /'((?:[^']|'')*)'$/.exec(args[args.length - 1] ?? "")?.[1].replace(/''/g, "'") ?? "";
    return globalThis.__powershell?.(path) ?? { code: 1, stdout: "", stderr: "Get-Item : Cannot find path because it does not exist." };
  }
  if (command !== "sh" || String(args[1]).includes("getent")) return net(command, args, options?.on ?? null);
  // A test may take sh away from this computer (globalThis.__nosh = true) or from a machine
  // (its name).
  const on = options?.on ?? null;
  if (globalThis.__nosh && on === (globalThis.__nosh === true ? null : globalThis.__nosh)) throw new Error("could not start sh: program not found");
  const path = pathOf(args[1]);
  // The Files panel's walk of a folder for its find: every file under it, one a line.
  if (String(args[1]).includes("-prune")) {
    const at = tidy(expand(on, path));
    return FILES[`${on ?? ""}:${at}`] ? { code: 0, stdout: walked(on, at).map((p) => `./${p}\n`).join(""), stderr: "" } : { code: 2, stdout: "", stderr: "" };
  }
  if (on === null && globalThis.__platform === "windows") return winListed(path);
  const out = listed(on, path);
  return out === null ? { code: 2, stdout: "", stderr: `sh: line 0: cd: ${expand(on, path)}: No such file or directory\n` } : { code: 0, stdout: out, stderr: "" };
};
// What a machine can start. A test may answer for it: globalThis.__agents = (machine) => a list.
export const knownAgents = async (o) => globalThis.__agents?.(o?.on ?? null) ?? [{ ...P.claude, run: ["claude"], installed: true }, { ...P.codex, run: ["codex", "--no-daemon"], installed: true }, { ...P.opencode, run: ["opencode"], installed: true }];
