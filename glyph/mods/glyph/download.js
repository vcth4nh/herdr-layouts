// Downloading: files and folders of another machine, copied into this computer's Downloads
// folder. The Files panel asks for it (the button in its head, rows let go on its head, its
// menu, the head of the file on show), and so does the transfer window's menu.
// A download is a copy as any other (copy.js): one scp in a terminal of herdr-core's, which
// goes on when the window closes, is listed with the copies under way, and is told of when it
// ends. The notice of one that went well shows what came in the system's file manager when it
// is clicked (showLanded()).
// Nothing in the Downloads folder is ever replaced. A name that is already there gets a
// number, as a browser gives one: "report (1).md", "build (1)". The folder itself is asked
// which names are there, so its own rules for case and accents decide, and two things that
// come at once never take one name.
// The folder is the one the system calls Downloads: `xdg-user-dir DOWNLOAD` on Linux, where
// someone may have moved it, the shell's own `shell:Downloads` on Windows, and "Downloads" in
// home wherever neither answers. It is made when it is not there.

import { exec, notify, window as win } from "herdr";
import { fleet } from "./data.js";
import { startCopy, landedAt, quote, base, plain, within } from "./copy.js";
import { stem, inRuns, reason, lookAround, LOCAL, psShow, shShow, fileUri } from "./filemenu.js";

// How many numbers a name is tried with before the download gives up on it, and how many of
// them the folder is asked about at once.
const MOST = 200, SPAN = 10;

const why = (e) => String(e?.message ?? e).split("\n").map((l) => l.trim()).filter(Boolean).pop() ?? "";
const fold = (name) => (typeof name.normalize === "function" ? name.normalize("NFC") : name).toLowerCase();

// The name a thing lands under when its own is taken: its number before the last dot of a
// file's name, and of ".tar" before that ("logs (1).tar.gz"), or after a folder's whole name.
export function numbered(name, k, dir = false) {
  if (!k) return name;
  let at = stem(name, dir);
  if (!dir && at > 4 && /\.tar$/i.test(name.slice(0, at))) at -= 4;
  return `${name.slice(0, at)} (${k})${name.slice(at)}`;
}

// Finds the Downloads folder, makes it when it is not there, and says for each name given
// whether something by that name is in it. It prints the folder, then 1 or 0 for each name,
// each ending in a NUL. The names are set inside the script, as copy.js sets the reader's path.
const SH_PLACE = [
  "d=",
  "if command -v xdg-user-dir >/dev/null 2>&1; then d=$(xdg-user-dir DOWNLOAD 2>/dev/null); fi",
  "case $d in /*) ;; *) d= ;; esac",
  "h=${HOME%/}",
  // xdg-user-dir answers with home itself where no Downloads folder was ever set.
  'if [ -z "$d" ] || [ "${d%/}" = "$h" ]; then d=$h/Downloads; fi',
  'mkdir -p "$d" 2>/dev/null',
  'if [ ! -d "$d" ]; then echo "$d is not a folder" >&2; exit 2; fi',
  "d=${d%/}",
  'printf "%s\\0" "$d"',
  "for n do",
  '  if [ -e "$d/$n" ] || [ -L "$d/$n" ]; then printf "1\\0"; else printf "0\\0"; fi',
  "done",
].join("\n");
export const shPlace = (names) => `set -- ${names.map(quote).join(" ")}\n${SH_PLACE}`;
// The same on Windows, in PowerShell, written as filemenu.js writes its scripts: the names are
// an array literal at the end, a quote in one written twice, and neither a "\" nor a double
// quote is in the script, which Herdr hands over in a command line.
const lit = (s) => `'${String(s ?? "").replace(/['‘’‚‛]/g, "$&$&")}'`;
export const psPlace = (names) => [
  "& { param($a)",
  "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
  "$ErrorActionPreference = 'Stop'",
  "$a = @($a)",
  "$d = ''",
  "try { $d = [string](New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path } catch { $d = '' }",
  "if (-not $d) { $d = Join-Path $HOME 'Downloads' }",
  "$d = $d.TrimEnd([char]92)",
  "if (-not [IO.Directory]::Exists($d)) { [void][IO.Directory]::CreateDirectory($d) }",
  "$z = [string][char]0",
  "$o = [Text.StringBuilder]::new()",
  "[void]$o.Append($d.Replace([char]92, '/') + $z)",
  "foreach ($n in $a) {",
  "  $p = $d + [char]92 + $n",
  "  if ([IO.File]::Exists($p) -or [IO.Directory]::Exists($p)) { [void]$o.Append('1' + $z) } else { [void]$o.Append('0' + $z) }",
  "}",
  "[Console]::Out.Write($o.ToString())",
  `} @(${names.map(lit).join(", ")})`,
].join("\n");

// This computer's Downloads folder, as copy.js writes a path, and for each of `names` whether
// it is taken there. A long list is asked in runs that each fit in one command line. Rejects
// with why the folder can't be had.
export async function place(names) {
  const windows = win()?.platform === "windows";
  const build = (part) => (windows ? psPlace(part) : shPlace(part));
  // A name's room in the script: its letters in quotes, at most three bytes each for sh.
  const runs = names.length ? inRuns(names, build, (n) => (windows ? lit(n).length + 2 : quote(n).length * 3 + 1), windows) : [[]];
  let dir = null;
  const taken = [];
  for (const run of runs) {
    let r;
    try {
      r = windows ? await exec("powershell", ["-NoProfile", "-NonInteractive", "-Command", build(run)]) : await exec("sh", ["-c", build(run), "glyph"]);
    } catch (e) {
      throw new Error(why(e) || "The Downloads folder can't be looked at");
    }
    const f = String(r.stdout ?? "").split("\0");
    if (r.code !== 0 || !f[0] || f.length < run.length + 2) throw new Error(reason(r.stderr) || "The Downloads folder can't be looked at");
    dir = plain(f[0]);
    run.forEach((_, k) => taken.push(f[k + 1] === "1"));
  }
  return { dir, taken };
}

// The names `things` ({ name, dir }) land under in the Downloads folder, each one free there
// and no two alike, whatever their case: a thing's own name, else that name with the first
// number that is free. { dir, names }. Rejects when a name is there under every number tried.
export async function freeNames(things) {
  const names = things.map(() => null), used = new Set();
  let dir = null;
  let waiting = things.map((_, i) => ({ i, k: 0 }));
  while (waiting.length) {
    // First each thing's own name alone, then SPAN numbers at a time for those that need one.
    const span = (w) => (w.k === 0 ? 1 : SPAN);
    const asked = waiting.flatMap((w) => Array.from({ length: span(w) }, (_, j) => numbered(things[w.i].name, w.k + j, things[w.i].dir)));
    const got = await place(asked);
    dir = got.dir;
    const next = [];
    let at = 0;
    for (const w of waiting) {
      const n = span(w);
      for (let j = 0; j < n && names[w.i] === null; j++) {
        if (got.taken[at + j] || used.has(fold(asked[at + j]))) continue;
        names[w.i] = asked[at + j];
        used.add(fold(asked[at + j]));
      }
      at += n;
      if (names[w.i] !== null) continue;
      if (w.k + n > MOST) throw new Error(`${things[w.i].name} is in the Downloads folder ${MOST} times already`);
      next.push({ i: w.i, k: w.k + n });
    }
    waiting = next;
  }
  if (dir === null) dir = (await place([])).dir;
  return { dir, names };
}

// The copies that bring `things` ({ path, dir }) of machine `on` into folder `dir` under
// `names`: one for all that keep their names, and one each for those that land under another,
// since one scp gives a new name to one thing only. outer(): a thing inside a folder that
// comes too comes with that folder, and a thing named twice comes once.
export function plan(on, things, dir, names) {
  const same = things.filter((x, k) => names[k] === base(x.path));
  const jobs = same.length ? [{ from: on, paths: same.map((x) => x.path), to: null, dir, down: true, one: same.length === 1 && !same[0].dir }] : [];
  things.forEach((x, k) => {
    if (names[k] !== base(x.path)) jobs.push({ from: on, paths: [x.path], to: null, dir, as: names[k], down: true, one: !x.dir });
  });
  return jobs;
}
export function outer(things) {
  const seen = new Set(), dirs = things.filter((x) => x.dir).map((x) => x.path);
  return things.filter((x) => {
    if (seen.has(x.path) || dirs.some((d) => d !== x.path && within(x.path, d))) return false;
    seen.add(x.path);
    return true;
  });
}

// Downloads `things` ({ path, dir }) of machine `on`. True when every copy started. One that
// did not is told of in a notice, here: how a copy that started ends is the bar's to tell.
export async function download(on, things) {
  const list = outer(things ?? []);
  if (on === null || !list.length) return false;
  const first = base(list[0].path) + (list.length > 1 ? ` +${list.length - 1}` : "");
  let failed = null, started = 0;
  try {
    const { dir, names } = await freeNames(list.map((x) => ({ name: base(x.path), dir: Boolean(x.dir) })));
    const machines = (await fleet()) ?? [];
    for (const job of plan(on, list, dir, names)) {
      try {
        await startCopy(job, machines, job.one);
        started += 1;
      } catch (e) {
        failed = failed ?? e;
      }
    }
  } catch (e) {
    failed = e;
  }
  if (failed) notify({ title: started ? `Not all of ${first} is being downloaded` : `The download of ${first} did not start`, body: why(failed), level: "error" });
  return !failed;
}

// A click on the notice of a download that went well: what came is shown in the system's file
// manager, picked in the Downloads folder. `n` is the number its notice was given (copy.js).
// On a computer with no way to show a file, nothing is done.
export async function showLanded(n) {
  const path = landedAt(n);
  if (!path) return;
  await (lookAround() ?? null);
  if (!LOCAL.show) return;
  let r;
  try {
    r = LOCAL.show === "open" ? await exec("open", ["-R", path])
      : LOCAL.show === "explorer" ? await exec("powershell", ["-NoProfile", "-NonInteractive", "-Command", psShow(path, true)])
      : await exec("sh", ["-c", shShow(fileUri(path), path.replace(/\/[^/]*$/, "") || "/", true), "glyph"]);
  } catch (e) {
    r = { code: -1, stderr: why(e) };
  }
  if (r.code !== 0) notify({ title: `${base(path)} can't be shown`, body: reason(r.stderr) || "The file manager did not take it.", level: "warning" });
}
