// Copying files from one machine to another: what the transfer window (transfer.js) asks
// for, and what the bar watches over once it is under way.
// A copy is one `scp`, run on this computer in a terminal of herdr-core's that has no pane:
// it goes on when the window or the app closes, has no time limit, and can be peeked at.
// Between two folders of a Windows computer it is that computer's `cp` instead (scpArgs).
// scp reaches a machine the way hc does (its ssh target), and a copy between two other
// machines passes through this computer, so those two need not reach each other.
// Shared COPIES lists the copies under way and the ones that failed. The bar says how each
// one ended (settle): one that went well is forgotten, one that failed stays until dismissed.
// Two other machines can also copy directly to each other, given a password: see hops().
// A download (download.js) is a copy into this computer's Downloads folder: `down` on its
// job, and `as` when the thing lands there under another name than its own.

import { hc, exec, shared, setShared, notify, openOverlay, closeOverlay, window as win } from "herdr";
import { tilde, here } from "./data.js";

export const COPIES = "glyph.copies";
// ms a new copy is given to show up among the terminals before it can count as ended.
export const STARTING = 2000;

const text = (e) => String(e?.message ?? e);
// A Windows path ("C:\Users\me", "C:/Users/me") as the window writes it throughout: with
// "/", which Windows takes as it takes "\". Any other path is left as it is: on a Unix
// machine "\" can be part of a name.
export const plain = (path) => (/^[A-Za-z]:(?:[\\/]|$)/.test(path ?? "") ? path.replace(/\\/g, "/") : path);
// The top of the drive a Windows path is on ("C:/"), or null for any other path.
export const drive = (path) => /^([A-Za-z]:)(?:\/|$)/.exec(plain(path) ?? "")?.[1].toUpperCase().concat("/") ?? null;
export const base = (path) => plain(path).replace(/\/+$/, "").split("/").pop() ?? "";
export const join = (dir, name) => (dir.endsWith("/") ? dir : dir + "/") + name;
export const nameOf = (machine) => machine ?? here();
// Whether `path` is the folder `dir` or lies inside it. Windows takes a name in any case.
export const within = (path, dir) => {
  const [p, d] = drive(dir) ? [plain(path).toLowerCase(), plain(dir).toLowerCase()] : [path, dir];
  return p === d || p.startsWith(d.endsWith("/") ? d : `${d}/`);
};
// What a path typed in a path field stands for, as that machine's sh takes it (LIST below).
// Spaces around it go, and then one pair of quotes around it: pasted paths often have them.
// An absolute path stays as it is, `~` and `~/…` are left for that machine to find its
// home in, and anything else is taken from `from`, the folder on show. Null: nothing typed.
// On a Windows machine (`from` is on a drive) a path is written with either slash, and starts
// with a drive ("C:\…"), with `~`, or with a slash for the top of the drive on show, as
// Windows has it. `/c/…` is drive C as Git's sh writes it, and `//…` is left to that sh.
// The transfer window's sides and the Files panel both take paths this way.
export function typedPath(text, from) {
  let p = String(text ?? "").trim();
  if (p.length >= 2 && (p[0] === '"' || p[0] === "'") && p[p.length - 1] === p[0]) p = p.slice(1, -1);
  if (!p) return null;
  const top = drive(from);
  if (top) {
    p = p.replace(/\\/g, "/");
    if (/^[A-Za-z]:/.test(p) || /^\/[A-Za-z](?:\/|$)/.test(p) || p.startsWith("//") || p === "~" || p.startsWith("~/")) return p;
    return p.startsWith("/") ? top + p.replace(/^\/+/, "") : join(from, p);
  }
  return p.startsWith("/") || p === "~" || p.startsWith("~/") || !from ? p : join(from, p);
}
// ms files dragged in from outside the app are taken to be over a part with nothing heard of
// them: a drag that leaves the window says nothing. On a Mac the system tells the app where
// such a drag is again and again while the pointer rests, and on Windows at each move. On
// Linux (X11, and Wayland too) it says so only when the pointer moves, so a drag held still
// over a row is heard of no more: there the light waits longer. The transfer window and the
// Files panel light where such files would land.
export const QUIET = 1500, STILL = 5000;
export const quietFor = () => (win()?.platform === "linux" ? STILL : QUIET);
// What a copy carries, in a few words: its first name, and how many more.
export const what = (c) => c.name + (c.n > 1 ? ` +${c.n - 1}` : "");
// Whether a copy goes from one other machine to another through this computer.
export const through = (c) => c.from !== null && c.to !== null && !c.direct;
// Where a copy goes from and to, and by which way when both are other machines.
export const wayOf = (c) => `${nameOf(c.from)} → ${nameOf(c.to)}${c.direct ? ", direct" : through(c) ? ", through this computer" : ""}`;
const lines = (out) => (out ?? "").split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean);
const lastLine = (out) => lines(out).pop() ?? "";
// The letters a source on another machine is matched by, as a pattern, over there. scp on a
// Mac or on Linux takes each one after a "\". Windows' scp takes a "\" for a "/", so there a
// letter is put in brackets instead, and only those it matches by (scpArgs).
const PATTERN = /[\\*?[\]{}]/g;

// A file's size as a list shows it.
export function bytes(n) {
  const units = ["B", "K", "M", "G", "T"];
  let i = 0, v = n;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return (i === 0 || v >= 10 ? String(Math.round(v)) : v.toFixed(1)) + units[i];
}

// The transfer window: one, floating over the layout. It opens where it was left, with its
// left side where you are now. Asked for again while it shows, it closes, as the Go-to
// list does. `shown` is the overlay of the window on show: the window says when it comes
// and goes (shownTransfer, goneTransfer), and the bar asks. It is forgotten as the window
// is told to close, so a window that did not hear is opened afresh by the next press.
let shown = null;
export function openTransfer() {
  const id = shown;
  shown = null;
  if (id) closeOverlay(id);
  else openOverlay({ mod: "glyph", kind: "window", key: "glyph.transfer", width: 880, height: 560, props: { role: "transfer" } });
}
// For a notice that was clicked: the window, opened unless it shows already.
export function showTransfer() {
  if (!shown) openTransfer();
}
export function shownTransfer(id) {
  shown = id ?? null;
}
export function goneTransfer(id) {
  if (shown === id) shown = null;
}

// What a folder holds, asked of its machine's own sh: the folder and home as that machine
// writes them, then each entry's kind and name. Fields end in a NUL, so any name gets
// through. After an empty field comes `ls -l`, read only for the files' sizes.
// The folder asked for is a path of that machine: "" is home, and so is `~`, and `~/…` is
// under it, as that machine has it. A file's path lists its folder, and says the file's
// name in the third field (empty for a folder).
// On Windows the sh is one someone installed, Git's most often, which writes this
// computer's folders its own way ("/c/Users/me") and takes "/" as its own folder. scp and
// every other Windows program want the drive ("C:/Users/me"), which Git's sh prints with
// `pwd -W`. So there a "\" in the path asked for parts folders as "/" does, and the folder
// and home are printed with their drive. An sh that can't print them so, or a folder that
// is on no drive, ends the listing with 3 and says why. A Unix machine runs none of this.
// Herdr hands the script to a Windows sh in a command line, where Git's sh reads two
// backslashes in a row as one, so the script writes none: the "\" is printf's \134.
export const MOST = 1000;
export const LIST = [
  "w=",
  "case $OS$OSTYPE in Windows_NT*|msys*|cygwin*) w=1 ;; esac",
  'p=${1:-$HOME}',
  'if [ -n "$w" ]; then',
  "  b=$(printf '\\134') q=",
  '  while :; do case $p in *"$b"*) q=$q${p%%"$b"*}/; p=${p#*"$b"} ;; *) break ;; esac; done',
  "  p=$q$p",
  "fi",
  'case $p in "~") p=$HOME ;; "~/"*) p=$HOME/${p#??} ;; esac',
  'f=',
  'if [ -e "$p" ] && [ ! -d "$p" ]; then',
  '  f=${p##*/}',
  '  case $p in */*) p=${p%/*}; p=${p:-/} ;; *) p=. ;; esac',
  'fi',
  'cd "$p" || exit 2',
  "d=$PWD h=$HOME",
  'if [ -n "$w" ]; then',
  "  d=$(pwd -W 2>/dev/null) || d=$PWD",
  '  h=$(cd "$HOME" 2>/dev/null && { pwd -W 2>/dev/null || pwd; })',
  "  case $d in",
  "    [A-Za-z]:/*) ;;",
  '    //*) echo "only folders on a drive can be read here" >&2; exit 3 ;;',
  '    *) echo "this sh does not write paths as Windows does, which scp needs" >&2; exit 3 ;;',
  "  esac",
  "fi",
  'printf "%s\\0%s\\0%s\\0" "$d" "$h" "$f"',
  "n=0",
  "for p in * .[!.]* ..?*; do",
  '  [ -e "$p" ] || [ -L "$p" ] || continue',
  '  if [ -d "$p" ]; then k=d; else k=f; fi',
  '  printf "%s\\0%s\\0" "$k" "$p"',
  `  n=$((n+1)); [ "$n" -gt ${MOST} ] && break`,
  "done",
  'printf "\\0"',
  `LC_ALL=C ls -lnA 2>/dev/null | head -n ${MOST + 100}`,
].join("\n");

// Names in the order a person reads them: whatever their case, and numbers by their value.
// (The app's own compare goes by letter codes: every capital before every small letter.)
// What a name is sorted by is worked out once for each name, not at each of the 10000 or so
// comparisons 1000 names take: those took 300 ms in Herdr's engine, where a task has 500.
// A name's key: its parts in small letters, the runs of digits apart from the rest, and the
// value of each run of digits (null for the rest).
function sortKey(name) {
  const parts = name.toLowerCase().match(/\d+|\D+/g) ?? [];
  return { name, parts, values: parts.map((p) => (/^\d/.test(p) ? Number(p) : null)) };
}
function byName(a, b) {
  const x = a.parts, y = b.parts;
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    if (x[i] === y[i]) continue;
    const both = a.values[i] !== null && b.values[i] !== null;
    return (both ? a.values[i] - b.values[i] : 0) || (x[i] < y[i] ? -1 : 1);
  }
  return x.length - y.length || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}

// Folders first, then files; in each, names that start with a dot come last. `file`: the
// name of the file whose path was asked for, else null.
export function parse(out) {
  const f = out.split("\0");
  const entries = [];
  let i = 3;
  for (; i + 1 < f.length && f[i] !== ""; i += 2) entries.push({ name: f[i + 1], dir: f[i] === "d", size: null });
  const sizes = new Map();
  for (const line of f.slice(i + 1).join("\0").split("\n")) {
    const m = /^-\S*\s+\d+\s+\d+\s+\d+\s+(\d+)\s+\S+\s+\S+\s+\S+\s(.*)$/.exec(line);
    if (m) sizes.set(m[2], Number(m[1]));
  }
  for (const e of entries) if (!e.dir && sizes.has(e.name)) e.size = sizes.get(e.name);
  const more = entries.length > MOST;
  entries.length = Math.min(entries.length, MOST);
  const keys = entries.map((e) => ({ e, dir: Number(e.dir), dot: Number(e.name.startsWith(".")), key: sortKey(e.name) }));
  keys.sort((a, b) => b.dir - a.dir || a.dot - b.dot || byName(a.key, b.key));
  return { path: f[0] ?? "", home: f[1] ?? "", file: f[2] || null, entries: keys.map((k) => k.e), more };
}

// A text as one word of sh, in single quotes.
export const quote = (s) => `'${String(s).replace(/'/g, `'"'"'`)}'`;
// How sh is given LIST and the path. On Windows, Git's sh takes a word of its command line
// that has no space as a pattern ("c[1].txt" was read as the file "c1.txt", and "d{e}" as
// "de"), so the path is set inside the script, which has spaces and so reaches it in quotes.
export const readerArgs = (path) => ["-c", `set -- ${quote(path ?? "")}\n${LIST}`, "glyph"];

// Reads a folder of a machine (null: this computer), or the folder of a file there. Rejects
// with why it can't be read.
export const NO_SH = "Folders are read with sh, which this Windows computer lacks";
export async function listing(on, path) {
  let r;
  try {
    r = await exec("sh", readerArgs(path), { on });
  } catch (e) {
    // A Windows computer has no sh unless someone installed one: say that, not Herdr's
    // words for a program that could not start. Of another machine Herdr says only that a
    // program was not found, so it is named here.
    const why = text(e);
    throw new Error(on === null && win()?.platform === "windows" ? NO_SH : on !== null && /program not found/i.test(why) ? `Folders are read with sh, which ${on} lacks` : why);
  }
  if (r.code !== 0) throw new Error(lastLine(r.stderr).replace(/^.*\bcd: /, "") || "This folder can't be read");
  return parse(r.stdout);
}

// The scp that does a job: { from, paths, to, dir } copies `paths` of machine `from` into
// folder `dir` of machine `to` (null: this computer). `machines` is fleet(). With `as`, its one
// path lands in that folder under that name, which is free there: scp makes it.
// A source on another machine is matched as a pattern there, so its special letters are
// escaped. scp of OpenSSH 9 or later takes every other path as it is written.
// Not so on a Windows computer: its scp (9.5 and 10.4 alike) matches a path of its own as a
// pattern too, source or target, and takes a "\" for a "/". There each "[" of a path of this
// computer is written "[[]", and each "[", "*" and "?" of a source on another machine "[[]",
// "[*]" and "[?]": it takes "]", "{" and "}" as they are. A source whose path holds a "\"
// can't be written for it at all, so the job is refused. The folder on another machine that
// the files go to is written as it is, there too.
// A path on a Windows computer or machine is written with its drive ("C:/Users/me"), which
// Windows' scp does not take for a machine's name. From one folder of a Windows computer to
// another, scp hands the copy to cmd's `copy` and `xcopy` without quotes, so a name with a
// space fails there. That copy is the `cp` of the sh its folders were read with, as scp's
// own is on a Mac or Linux, with the paths inside the script for the same reason as the
// reader's (readerArgs).
export function scpArgs(job, machines) {
  if (job.from === null && job.to === null && drive(job.dir)) return ["sh", "-c", `cp -R -- ${[...job.paths, join(job.dir, "")].map(quote).join(" ")}`];
  const host = {}, ports = new Set();
  for (const k of [job.from, job.to]) {
    if (k === null) continue;
    const info = (machines ?? []).find((x) => x.name === k);
    if (!info?.target || info.via) throw new Error(`${k} is not reached over ssh, so scp can't get there`);
    const m = /^(.*):(\d+)$/.exec(info.target);
    host[k] = m ? m[1] : info.target;
    ports.add(m ? m[2] : "");
  }
  if (ports.size > 1) throw new Error("The two machines listen for ssh on different ports");
  const port = [...ports][0];
  const windows = win()?.platform === "windows";
  const bad = windows && job.from !== null ? job.paths.find((p) => p.includes("\\")) : null;
  if (bad) throw new Error(`scp on Windows takes a \\ in a path for a /, so it can't copy ${base(bad)}`);
  const far = (path) => (windows ? path.replace(/[[*?]/g, "[$&]") : path.replace(PATTERN, "\\$&"));
  const at = (k, path, source) => (k === null ? (windows ? path.replace(/\[/g, "[[]") : path) : `${host[k]}:${source ? far(path) : path}`);
  return [
    "scp", "-3", "-r", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", ...(port ? ["-P", port] : []), "--",
    ...job.paths.map((p) => at(job.from, p, true)),
    at(job.to, join(job.dir, job.as ?? ""), false),
  ];
}

// Directly from one machine to another, not through this computer. No machine is given a
// standing way into another: the copy is one scp started on one of the two (`hc run --on`),
// which asks for the other's password on its terminal, where the window types the one it
// was given for that copy. That scp reads none of its machine's ssh settings, tries no key
// and no agent, shares no connection, and takes the other machine for itself only by the
// host key this computer has on record for it.
const sealed = (pin) => [
  "-F", "none", "-o", "StrictHostKeyChecking=yes", "-o", "UserKnownHostsFile=/dev/null", "-o", "GlobalKnownHostsFile=/dev/null",
  "-o", `KnownHostsCommand=/bin/echo * ${pin}`, "-o", "PubkeyAuthentication=no", "-o", "IdentityAgent=none",
  "-o", "PreferredAuthentications=password,keyboard-interactive", "-o", "ControlMaster=no", "-o", "ControlPath=none",
];
// The number this computer finds for a name, asked of whichever of the two is there.
const FIND = 'getent hosts "$1" 2>/dev/null || dscacheutil -q host -a name "$1" 2>/dev/null';
// ms what was learned about a target is kept.
const FRESH = 600000;
const REACHED = new Map();

// How this computer's ssh gets to a machine, from its target as hc has it: the user, the
// name and the port ssh ends up with, the addresses another machine could try for it (that
// name, and the number this computer finds for it), and its host key on record here.
export async function reach(target) {
  const was = REACHED.get(target);
  if (was && Date.now() - was.at < FRESH) return was.fact;
  const m = /^(.*):(\d+)$/.exec(target);
  const g = await exec("ssh", ["-G", ...(m ? ["-p", m[2]] : []), "--", m ? m[1] : target]);
  const conf = {};
  for (const line of g.stdout.split("\n")) {
    const i = line.indexOf(" ");
    if (i > 0 && !(line.slice(0, i) in conf)) conf[line.slice(0, i)] = line.slice(i + 1).trim();
  }
  if (g.code !== 0 || !conf.hostname) throw new Error(lastLine(g.stderr) || "ssh did not say how it gets there");
  const name = conf.hostname, port = conf.port ?? "22";
  const known = conf.hostkeyalias ?? (port === "22" ? name : `[${name}]:${port}`);
  let pin = null;
  for (const file of `${conf.userknownhostsfile ?? ""} ${conf.globalknownhostsfile ?? ""}`.split(/\s+/).filter(Boolean)) {
    const k = await exec("ssh-keygen", ["-F", known, "-f", file]).catch(() => null);
    // A line of known_hosts: the names, the kind of key, the key.
    const keys = (k?.stdout ?? "").split("\n").filter((l) => l && !/^[#@]/.test(l)).map((l) => l.trim().split(/\s+/)).filter((f) => f.length >= 3).map((f) => `${f[1]} ${f[2]}`);
    pin = keys.find((x) => x.startsWith("ssh-ed25519 ")) ?? keys[0] ?? null;
    if (pin) break;
  }
  const addrs = [name];
  if (!/^[\d.]+$/.test(name) && !name.includes(":")) {
    const r = await exec("sh", ["-c", FIND, "glyph", name]).catch(() => null);
    const ip = /\b\d{1,3}(?:\.\d{1,3}){3}\b/.exec(r?.stdout ?? "");
    if (ip) addrs.push(ip[0]);
  }
  const fact = { user: conf.user ?? "", name, port, addrs, pin };
  REACHED.set(target, { at: Date.now(), fact });
  return fact;
}

// Whether scp started on machine `on` would get as far as the other's password prompt.
// That machine's ssh is asked to log in there with nothing to show, and says why it is
// refused: "Permission denied (…password…)" is as far as it can get, and means yes.
async function probe(on, f) {
  if (!f.pin) return { why: "this computer has no host key on record for it" };
  try {
    const v = await exec("ssh", ["-V"], { on, timeout: 15000 });
    const ver = /OpenSSH_(\d+)\.(\d+)/.exec(`${v.stderr}${v.stdout}`);
    if (!ver || Number(ver[1]) < 9) return { why: `its scp is ${ver ? `OpenSSH ${ver[1]}.${ver[2]}` : "not OpenSSH"}, and 9 or later is needed` };
    let last = "";
    for (const addr of f.addrs) {
      const r = await exec("ssh", [...sealed(f.pin), "-n", "-o", "BatchMode=yes", "-o", "ConnectTimeout=6", "-p", f.port, "--", `${f.user}@${addr}`, "true"], { on, timeout: 20000 });
      last = lastLine(r.stderr) || lastLine(r.stdout);
      const m = /Permission denied \(([^)]*)\)/.exec(last);
      if (m) return /password|keyboard-interactive/.test(m[1]) ? { ok: true, addr } : { why: "it takes no password" };
      // Let in with nothing to show: there is nothing to ask a password for.
      if (r.code === 0) return { ok: true, addr };
    }
    return { why: last.replace(/^ssh: /, "") || "no answer" };
  } catch (e) {
    return { why: text(e) };
  }
}

// The two ways files could go directly between machines a and b: scp started on a, logging
// in to b, and the other way round. Each is { on, far } and, when that works, ok with the
// far machine's user, address, port and host key (pin); else `why` it does not.
export async function hops(a, b, machines) {
  const fact = {};
  for (const k of [a, b]) {
    const info = (machines ?? []).find((x) => x.name === k);
    if (!info?.target || info.via) return [a, b].map((on) => ({ on, far: on === a ? b : a, why: `${k} is not reached over ssh` }));
    try {
      fact[k] = await reach(info.target);
    } catch (e) {
      return [a, b].map((on) => ({ on, far: on === a ? b : a, why: text(e) }));
    }
  }
  return Promise.all([[a, b], [b, a]].map(async ([on, far]) => {
    const r = await probe(on, fact[far]);
    return r.ok ? { on, far, ok: true, user: fact[far].user, addr: r.addr, port: fact[far].port, pin: fact[far].pin } : { on, far, why: r.why };
  }));
}

// The way a copy out of machine `from` takes: started where the files are when that machine
// gets to the other (one login, whatever is picked), else on the machine they go to.
export const hopFor = (list, from) => list?.find((h) => h.ok && h.on === from) ?? list?.find((h) => h.ok) ?? null;

// The scp of a direct copy, as it is started on hop.on. The files are there, or come
// from the far machine, where each one is a login of its own.
export function directArgs(job, hop) {
  const far = (path, source) => `${hop.user}@${hop.addr.includes(":") ? `[${hop.addr}]` : hop.addr}:${source ? path.replace(PATTERN, "\\$&") : path}`;
  return [
    "scp", "-r", ...sealed(hop.pin), "-o", "ConnectTimeout=20", "-o", "NumberOfPasswordPrompts=1", "-P", hop.port, "--",
    ...(hop.on === job.from ? [...job.paths, far(join(job.dir, ""), false)] : [...job.paths.map((p) => far(p, true)), join(job.dir, "")]),
  ];
}

export const copies = () => shared(COPIES) ?? [];
const keep = (list) => setShared(COPIES, list);

// Starts a job and lists it. `one`: it is a single plain file, so scp's percent is its own.
// `hop`: directly between the two machines, that way (a copy lists the far machine as
// `direct`); without it, through this computer. Rejects when it can't start.
export async function startCopy(job, machines, one = false, hop = null) {
  const argv = hop ? directArgs(job, hop) : scpArgs(job, machines);
  const r = await hc(["run", ...(hop ? ["--on", hop.on] : []), "--bg", "--no-parent", "--no-notify", "--json", "--label", "glyph.copy=1", "--", ...argv]);
  let id = null;
  try {
    id = JSON.parse(r.stdout).address;
  } catch {}
  if (r.code !== 0 || !id) {
    let why = lastLine(r.stderr);
    try {
      why = JSON.parse(r.stderr).error.message;
    } catch {}
    throw new Error(why || "hc could not start scp");
  }
  keep([...copies(), {
    id, from: job.from, to: job.to, dir: job.dir, name: base(job.paths[0]), n: job.paths.length, one, at: Date.now(),
    ...(hop ? { direct: hop.far } : {}), ...(job.as ? { as: job.as } : {}), ...(job.down ? { down: true } : {}),
  }]);
  return id;
}

// What downloads brought, for the notices that told of them: a click on one shows what came
// in the system's file manager (showLanded() in download.js). A notice's action is a command
// of the mod's, which carries a name and nothing else, so each gets a number, and the last
// LANDS are kept. They are forgotten when the mod is loaded again: such a click then does
// nothing.
const LANDS = 20, LANDED = new Map();
let lands = 0;
export function landed(path) {
  LANDED.set((lands += 1), path);
  LANDED.delete(lands - LANDS);
  return { name: `glyph.landed-${lands}` };
}
export const landedAt = (n) => LANDED.get(Number(n)) ?? null;

// Types a direct copy's password into scp's prompt, and Enter. It goes to that terminal,
// which does not show it, and nowhere else.
export const feed = (id, secret) => hc(["send", "--force", "--", id, secret]);
// Ends a copy under way: the bar then tells it as failed.
export const endCopy = (id) => hc(["kill", id]);

// Forgets a copy and removes what is left of its terminal: a failed one is dismissed.
export function dropCopy(id) {
  keep(copies().filter((c) => c.id !== id));
  hc(["rm", id]).catch(() => {});
}

// How far a copy under way says it is: scp's meter, as its terminal shows it. `speed` and
// `eta` are scp's own words ("11.2MB/s", and "00:07" before its "ETA"), and `stalled` is
// its "- stalled -", for when nothing has moved in a while. `ask`: it stands at a password
// prompt. `denied`: a login was refused (a file that may not be read says "Permission
// denied" too, without the ways to log in after it).
export async function meter(id) {
  const r = await hc(["read", id, "--lines", "0"]);
  const line = lastLine(r.stdout).replace(/\s+/g, " ");
  const m = /(\d{1,3})%/.exec(line);
  const speed = /(\d+(?:\.\d+)?) ?([KMGT]?B\/s)/.exec(line);
  const eta = /(\d+:\d\d(?::\d\d)?) ETA/.exec(line);
  return {
    line, pct: m ? Number(m[1]) : null, speed: speed ? speed[1] + speed[2] : null, eta: eta ? eta[1] : null, stalled: /- stalled -/.test(line),
    ask: /password[^:]*:$/i.test(line), denied: /Permission denied \(/.test(r.stdout),
  };
}

// A copy whose terminal is no longer live has ended: says how, once. Asked too early (hc
// still has it live), or when hc can't be asked, it does nothing and can be asked again.
export async function settle(c) {
  const r = await hc(["get", c.id, "--json"]);
  let fact = null;
  try {
    fact = JSON.parse(r.stdout);
  } catch {}
  if (!fact?.state) {
    // 3: hc has no such terminal (removed by hand), so there is nothing to tell. A machine
    // that can't be asked just now is another matter: its copy stays listed.
    let kind = null;
    try {
      kind = JSON.parse(r.stderr || r.stdout).error.kind;
    } catch {}
    if (r.code === 3 && (kind === null || kind === "not_found")) keep(copies().filter((x) => x.id !== c.id));
    return;
  }
  if (fact.state === "live") return;
  // Dismissed while hc was being asked: there is nothing left to tell.
  const listed = () => copies().some((x) => x.id === c.id);
  const open = { name: "glyph.transfer-show" };
  if (fact.exit_code === 0) {
    if (!listed()) return;
    keep(copies().filter((x) => x.id !== c.id));
    // A download says so, and under which name it landed when not under its own. A click on
    // its notice shows the first thing it brought.
    if (c.down) notify({ title: `Downloaded ${what(c)}`, body: `${wayOf(c)}, into ${tilde(c.dir)}${c.as ? ` as ${c.as}` : ""}`, level: "success", action: landed(join(c.dir, c.as ?? c.name)) });
    else notify({ title: `Copied ${what(c)}`, body: `${wayOf(c)}, into ${tilde(c.dir)}`, level: "success", action: open });
    await hc(["rm", c.id]);
    return;
  }
  const out = await hc(["read", c.id, "--lines", "30"]);
  if (!listed()) return;
  // A login that was refused is why, whatever scp said after it.
  const refused = lines(out.stdout).find((l) => /Permission denied \(|Host key verification failed/.test(l));
  const last = lastLine(out.stdout);
  const why = (c.direct && /Permission denied \(/.test(refused ?? "") ? `${c.direct} did not take the password`
    // Ended while it stood at its prompt: the prompt itself says nothing.
    : !refused && /password[^:]*:$/i.test(last) ? `ended at ${c.direct ? `${c.direct}'s` : "a"} password prompt`
    : (refused ?? last).slice(0, 240))
    || `scp ended with ${fact.exit_code === null ? "a signal" : `code ${fact.exit_code}`}`;
  keep(copies().map((x) => (x.id === c.id ? { ...x, failed: why } : x)));
  notify({ title: `Could not ${c.down ? "download" : "copy"} ${what(c)}`, body: why, level: "error", action: open });
}
