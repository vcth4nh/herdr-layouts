// Plan usage: how much of their plans' limits the coding agents have
// used, and when each limit starts over. A plan has a short window (5 hours) and a weekly one,
// and sometimes a weekly one for a single model. Each is a percent used and a time.
// The numbers come only from records the agents' own tools leave or give, and glyph never
// uses a login. Five records:
//   statusline    Claude Code's status line data, where someone has their status line write it
//                 to ~/.cache/glyph/claude-status.json: the JSON Claude Code pipes to a status
//                 line command, whose `rate_limits` holds `five_hour` and `seven_day`
//   ccstatusline  the cache of ccstatusline, a status line tool, ~/.cache/ccstatusline/usage.json
//   codex         the last `rate_limits` lines Codex appended to a session file of its own,
//                 under ${CODEX_HOME:-~/.codex}/sessions, after a turn: the plan's, and a
//                 single model's
//   claude        Claude Code's own answer to its /usage, asked in print mode on a machine that
//                 has no fresh record of Claude's in a file: it answers without a model turn,
//                 so no token is spent, and reads its own login, which glyph never sees
//   agy           Antigravity's own usage command, one set of windows per model group
// The status line data is a capture: an idle session writes what it last heard, so it may be
// older than its file. The other records are true at their own time.
// Whose the numbers are comes from three more places, read on the machine itself, of which only
// an email and an id are printed:
//   Claude Code's   the `oauthAccount` its own settings file names, ${CLAUDE_CONFIG_DIR:-~}/.claude.json:
//                   its `emailAddress` and its `organizationUuid`
//   Codex's         the claims of the ID token in its login file, ${CODEX_HOME:-~/.codex}/auth.json:
//                   their `email` and `chatgpt_account_id`. The token's middle part is cut out
//                   and decoded there, and nothing else of that file is printed
//   a Codex record  the `creator_account_id` in the first line of its own session file
// Those say which account a machine is logged in to now, and a Codex record which one made it.
// One program for each machine and each look reads the files and prints them, each after a
// marker line, then asks Claude Code when it is told to (SH, else PS where a machine has no sh,
// which never asks), and glyph reads what it printed (scan). Antigravity runs separately so
// waiting for it never holds up those records.
// The bar looks once a second (look(), from meter() in bar.js): it reads this computer and every
// other machine in reach once a minute, and at once after hurry(). Copies of a mod share its
// modules, so what was read is kept here, at module level, for the bar and the popup alike.
// The bar shows one pill, however many agents have a reading (gauge(), pill()): for the account
// of the agent in the tab on show, on the machine whose project is on show (shownOn()), with a
// dot when another account on that machine is running low. Where that machine has no account
// at all, it is faint, for the fullest account anywhere. A click on the timer changes the time
// format. The rest of the pill opens the popup under it (Usage), and its key opens the same
// under the window's top edge. The popup lists each account
// of every agent, by its email where that is known, brought together over its machines
// (details()), in one of two views: the accounts of the machine whose project is on show, which
// it opens on when there are any, and those of every machine. Opened as a popup with props
// { role: "usage" } (openUsage, which closes it instead when it is there).
// Nothing here says when a read fails: the pills keep what was read before.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, shared, setShared, machines, spaces, exec, checking, openOverlay, closeOverlay, settings, readTextFile, appHome } from "herdr";
import { here, keyFor, withKey, duration, ask, unasked } from "./data.js";
import { ICON, logo, inkOf } from "./ui.js";

export const AGENTS = ["claude", "codex", "antigravity"]; // the agents with a plan, in the bar's order
const NAMES = { claude: "Claude Code", codex: "Codex", antigravity: "Antigravity" };
export const HOT = 80;      // the percent from which a meter and its number are peach
export const EVERY = 60000; // ms from one read of a machine to the next
export const SOON = 10000;  // ms after a machine was read that hurry() does not read it again
export const WAIT = 15000;  // ms a read is given before it has failed
export const ASK_WAIT = 30000;   // ms a read that asks an agent is given before it has failed
export const ASK_EVERY = 300000; // ms between calls to the same agent on a machine
export const ASK_SOON = 60000;   // ms after an asking that hurry() may ask again there
export const ASK_REST = 1800000; // ms an asking that brought nothing, or failed, is not repeated there
export const FRESH = 300000;     // ms a live Claude record from a file spares its machine the asking
const STUCK = 2 * ASK_WAIT;      // ms after which a read that never answered no longer holds the next one back
const SAME = 120000;        // ms within which two reset times are one window's
const W = 340;              // how wide the popup is
const SWAP = "cswap";       // the mod that switches Claude Code accounts (this repo's cswap/): glyph offers a way into it where it is installed, and needs it for nothing
const SWAP_W = 360;         // how wide its popup is
const MOST = 520;           // the tallest the popup's list gets before it scrolls
const LOOK = 500;           // ms between the popup's looks at whether what it shows changed
export const FIGURE = 11.5; // the size a pill's number is set in
const AWAY = 0.45;          // how faint a pill is whose account is of another machine than the one on show
const NOT = 1000;           // a "percent" above this is no percent: Claude Code once put a time there
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TIME_FORMAT = "glyph.usage.timeFormat"; // one preference for the bar and every popup
const NEXT_FORMAT = { left: "local", local: "utc", utc: "left" };
export const TIMER_PAD = 3; // horizontal padding on either side of a timer label
export const TIMER_WIDTH = 112; // space for a full UTC date in the popup
const TIME_COLUMN = { left: 64, local: 88, utc: TIMER_WIDTH };

// The program each machine runs, with sh, in its home folder. It prints, for each record it
// finds, a marker line, "@@<kind> <age>", and then the record: <age> is how many seconds ago its
// file was written, empty where `date -r` can't tell. Claude Code's two are printed whole.
// Codex's marker has a third word, the account its session file says made it (val() of the
// file's first line), or none.
// Codex's are the last 40 lines holding "rate_limits":{ in the last 4 MB of the most recently
// written of its session files from the last 8 days that has one, the 5 newest looked at: a line
// can be a single model's, and the plan's may be a few lines before it (fromCodex). find(1) is
// asked for by its whole path, as files.js does, since on Windows a `find` on the way could be
// Windows' own. A folder of sessions given as `$d/` is gone into, a link too. With no file
// found, `ls` is not run (it would list the home folder), and only a session file's path is
// read. Given more files than one command line holds, find hands them to `ls -t` in parts, each
// in its own order: 8 days of sessions are far fewer.
// Then whose each agent's login is, each after "@@who <agent>": an email on one line and an id
// on the next, and nothing where no email is found. val() cuts the first value of a key out of
// JSON text, by its quotes. Claude Code's are looked for in the 40 lines from "oauthAccount" on
// in its settings file. Codex's are in its ID token, a JWT: the part between its two dots is
// base64url, which becomes base64 with `tr` and its padding, and is decoded by base64(1), asked
// both ways it is spelled. The token itself, and the file's other two, are never printed.
// Given the word `ask` after its name (sh -c SH glyph ask), and only then, it then asks Claude
// Code, after the files' records are out: the one on the PATH, else the first of the places its
// installers use that can be run. It prints the last line of the answer that holds
// "usage_report", after "@@claude 0": the answer is true as it is read. No Claude Code, or no
// such line: nothing. /usage in print mode is answered by Claude Code itself, with no model turn.
// The flags keep it from doing anything else: no hooks, no MCP servers, no session file, nothing
// read from stdin (without </dev/null it waits 3 s for it), and the cheapest model named, should
// a version ever take the words for a prompt. It ends well whatever it found.
export const SH = [
  'age() { a=$(date -r "$1" +%s 2>/dev/null) && echo $(( $(date +%s) - a )); }',
  "say() { [ -f \"$2\" ] && { printf '\\n@@%s %s\\n' \"$1\" \"$(age \"$2\")\"; cat \"$2\"; }; }",
  'val() { grep -o "\\"$1\\" *: *\\"[^\\"]*\\"" | head -n 1 | sed \'s/^[^:]*: *"//; s/"$//\'; }',
  "who() { [ -n \"$2\" ] && printf '\\n@@who %s\\n%s\\n%s\\n' \"$1\" \"$2\" \"$3\"; }",
  'say statusline "$HOME/.cache/glyph/claude-status.json"',
  'say ccstatusline "$HOME/.cache/ccstatusline/usage.json"',
  'd="${CODEX_HOME:-$HOME/.codex}/sessions"',
  "f=/usr/bin/find",
  '[ -x "$f" ] || f=find',
  "[ -d \"$d\" ] && \"$f\" \"$d/\" -type f -name 'rollout-*.jsonl' -mtime -8 -exec ls -t {} + 2>/dev/null | head -n 5 | while IFS= read -r p; do",
  "  case $p in */rollout-*.jsonl) ;; *) continue ;; esac",
  "  l=$(tail -c 4000000 \"$p\" | grep -F '\"rate_limits\":{' | tail -n 40)",
  "  [ -n \"$l\" ] && { printf '\\n@@codex %s %s\\n%s\\n' \"$(age \"$p\")\" \"$(head -n 1 \"$p\" | val creator_account_id)\" \"$l\"; break; }",
  "done",
  'o=$(sed -n \'/"oauthAccount"/,$ { s/.*"oauthAccount"//; p; }\' "${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json" 2>/dev/null | head -n 40)',
  'who claude "$(printf %s "$o" | val emailAddress)" "$(printf %s "$o" | val organizationUuid)"',
  't=$(sed -n \'s/.*"id_token" *: *"[^".]*\\.\\([^".]*\\)\\..*/\\1/p\' "${CODEX_HOME:-$HOME/.codex}/auth.json" 2>/dev/null | head -n 1)',
  'case $(( ${#t} % 4 )) in 2) t="$t==" ;; 3) t="$t=" ;; esac',
  "t=$(printf %s \"$t\" | tr '_-' '/+')",
  'o=$(printf %s "$t" | base64 -d 2>/dev/null) || o=$(printf %s "$t" | base64 --decode 2>/dev/null)',
  'who codex "$(printf %s "$o" | val email)" "$(printf %s "$o" | val chatgpt_account_id)"',
  '[ "$1" = ask ] || exit 0',
  "c=$(command -v claude 2>/dev/null)",
  '[ -n "$c" ] || for x in "$HOME/.local/bin/claude" "$HOME/.claude/local/claude" /opt/homebrew/bin/claude /usr/local/bin/claude; do [ -x "$x" ] && { c=$x; break; }; done',
  '[ -n "$c" ] || exit 0',
  "l=$(\"$c\" -p /usage --output-format stream-json --verbose --model haiku --settings '{\"disableAllHooks\":true}' --strict-mcp-config --no-session-persistence < /dev/null 2>/dev/null | grep -F '\"usage_report\"' | tail -n 1)",
  "[ -n \"$l\" ] && printf '\\n@@claude 0\\n%s\\n' \"$l\"",
  "exit 0",
].join("\n");

// The same for Windows PowerShell, where a machine has no sh (a Windows computer without Git):
// home is USERPROFILE, a file is read whatever else holds it open, of a session file only its
// last 4 MB, of whose lines that hold the mark the last 40, and a folder of sessions that
// can't be read is passed over. Whose each login is it prints as sh does: Val is val(), First a
// file's first line, and a settings file or a login file is read whole. It does not ask Claude
// Code. Like the other
// PowerShell scripts glyph gives Herdr (files.js, filemenu.js), it holds no double quote and no
// backslash: Herdr hands it over in a command line.
export const PS = [
  "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
  "$ErrorActionPreference = 'Stop'",
  "$n = [string][char]10",
  "$q = [string][char]34",
  "$now = [DateTime]::UtcNow",
  "$h = $env:USERPROFILE",
  "function Tail($p, $all) {",
  "  $s = [IO.File]::Open($p, 'Open', 'Read', 'ReadWrite')",
  "  try {",
  "    if (-not $all -and $s.Length -gt 4000000) { [void]$s.Seek(-4000000, 'End') }",
  "    return [IO.StreamReader]::new($s, [Text.UTF8Encoding]::new($false)).ReadToEnd()",
  "  } finally { $s.Dispose() }",
  "}",
  "function First($p) {",
  "  $s = [IO.File]::Open($p, 'Open', 'Read', 'ReadWrite')",
  "  try { return [IO.StreamReader]::new($s, [Text.UTF8Encoding]::new($false)).ReadLine() } finally { $s.Dispose() }",
  "}",
  "function Val($t, $k) {",
  "  $m = [regex]::Match([string]$t, $q + $k + $q + ' *: *' + $q + '([^' + $q + ']*)' + $q)",
  "  if ($m.Success) { return $m.Groups[1].Value }",
  "  return ''",
  "}",
  "function Say($k, $i, $t, $w) {",
  "  $a = [Math]::Floor(($now - $i.LastWriteTimeUtc).TotalSeconds)",
  "  [Console]::Out.Write($n + '@@' + $k + ' ' + $a + $w + $n + $t + $n)",
  "}",
  "function Who($a, $e, $i) {",
  "  if ($e) { [Console]::Out.Write($n + '@@who ' + $a + $n + $e + $n + $i + $n) }",
  "}",
  "function Whole($k, $f) {",
  "  try {",
  "    $i = Get-Item -LiteralPath (Join-Path $h $f) -Force",
  "    if (-not $i.PSIsContainer) { Say $k $i (Tail $i.FullName) }",
  "  } catch {}",
  "}",
  "Whole 'statusline' '.cache/glyph/claude-status.json'",
  "Whole 'ccstatusline' '.cache/ccstatusline/usage.json'",
  "try {",
  "  $c = $env:CODEX_HOME",
  "  if (-not $c) { $c = Join-Path $h '.codex' }",
  "  $m = [string][char]34 + 'rate_limits' + [string][char]34 + ':{'",
  "  $since = $now.AddDays(-8)",
  "  $fs = Get-ChildItem -LiteralPath (Join-Path $c 'sessions') -Recurse -Force -Filter 'rollout-*.jsonl' -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer -and $_.LastWriteTimeUtc -gt $since } | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 5",
  "  foreach ($i in $fs) {",
  "    $t = (Tail $i.FullName).Replace([string][char]13, '')",
  "    $l = @($t.Split([char]10) | Where-Object { $_.Contains($m) } | Select-Object -Last 40)",
  "    if (-not $l.Count) { continue }",
  "    Say 'codex' $i ($l -join $n) (' ' + (Val (First $i.FullName) 'creator_account_id'))",
  "    break",
  "  }",
  "} catch {}",
  "try {",
  "  $c = $env:CLAUDE_CONFIG_DIR",
  "  if (-not $c) { $c = $h }",
  "  $t = Tail (Join-Path $c '.claude.json') $true",
  "  $i = $t.IndexOf($q + 'oauthAccount' + $q)",
  "  if ($i -ge 0) {",
  "    $t = $t.Substring($i, [Math]::Min(4000, $t.Length - $i))",
  "    Who 'claude' (Val $t 'emailAddress') (Val $t 'organizationUuid')",
  "  }",
  "} catch {}",
  "try {",
  "  $c = $env:CODEX_HOME",
  "  if (-not $c) { $c = Join-Path $h '.codex' }",
  "  $m = [regex]::Match((Tail (Join-Path $c 'auth.json') $true), $q + 'id_token' + $q + ' *: *' + $q + '[^.' + $q + ']*[.]([^.' + $q + ']*)[.]')",
  "  if ($m.Success) {",
  "    $p = $m.Groups[1].Value.Replace('-', '+').Replace('_', '/')",
  "    $p = $p + ('=' * ((4 - $p.Length % 4) % 4))",
  "    $t = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p))",
  "    Who 'codex' (Val $t 'email') (Val $t 'chatgpt_account_id')",
  "  }",
  "} catch {}",
  "exit 0",
].join("\n");

// The CLI can live outside the PATH Herdr inherited, even where the shell can run it.
// Use the quota subcommand only. It takes no prompt and needs no session.
export const AGY_SH = [
  'if command -v agy >/dev/null 2>&1; then exec agy usage --json </dev/null; fi',
  'if [ -x "$HOME/.local/bin/agy" ]; then exec "$HOME/.local/bin/agy" usage --json </dev/null; fi',
  'if [ -n "$LOCALAPPDATA" ]; then exec "$LOCALAPPDATA/agy/bin/agy.exe" usage --json </dev/null; fi',
  "exit 127",
].join("\n");
export const AGY_PS = [
  "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
  "$a = Get-Command agy -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1",
  "if (-not $a) { $a = Join-Path $env:LOCALAPPDATA 'agy/bin/agy.exe' }",
  "& $a usage --json",
  "exit $LASTEXITCODE",
].join("\n");

// ---- Reading the records --------------------------------------------------------------------
// A limit: { key, name, span, used, resets, model }. `key` is "5h", "week", "week:<model>" or
// "<minutes>m", and for a single model's "<that>:<model>" ("week:Fable", "5h:Spark"), `span`
// its length in minutes (null when not known), `used` a percent, `resets` when it starts over
// (ms, null when not known), `model` the model or group it is for, else null. A limit of Codex's
// also has `at`, the time of its own line.
// A reading: { agent, limits, at }, `at` when it was true (ms, null when not known).

const json = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
// A percent as a meter takes it, 0 to 100, or null for what is no number, or none: above NOT.
// Codex says its percent can go past 100.
const pct = (v) => (typeof v === "number" && Number.isFinite(v) && v <= NOT ? Math.min(100, Math.max(0, v)) : null);
// A time in seconds since 1970 as ms, or null.
const secs = (v) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v * 1000 : null);
// A time written out (ISO, with an offset), as ms, or null. Herdr's engine takes the six
// digits of a fraction that ccstatusline writes.
const iso = (v) => {
  const ms = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(ms) ? ms : null;
};
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// A window by its length in minutes: its key and its name.
const KEYS = { 300: "5h", 10080: "week" };
export function spanName(min) {
  if (min === 300) return "5 hours";
  if (min === 10080) return "Week";
  const [n, unit] = min % 1440 === 0 ? [min / 1440, "day"] : min % 60 === 0 ? [min / 60, "hour"] : [min, "minute"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}
// A window by its length in a few letters, after a model's name: "5h", "2d".
const short = (min) => (min % 1440 === 0 ? `${min / 1440}d` : min % 60 === 0 ? `${min / 60}h` : `${min}m`);
// A model's week is called by the model's name ("Fable"), its other windows with their length
// after it ("Spark 5h").
const limit = (span, used, resets, model = null) => ({
  key: model ? `${KEYS[span] ?? `${span}m`}:${model}` : KEYS[span] ?? `${span}m`,
  name: !model ? spanName(span) : span === 10080 ? model : `${model} ${short(span)}`, span, used, resets, model,
});

// Claude Code's status line data, whole or only its `rate_limits`.
export function fromStatusline(text, at = null) {
  const o = json(text);
  if (!o || typeof o !== "object") return null;
  const r = "rate_limits" in o ? o.rate_limits : "five_hour" in o || "seven_day" in o ? o : null;
  if (!r || typeof r !== "object") return null;
  const limits = [];
  for (const [w, span] of [[r.five_hour, 300], [r.seven_day, 10080]]) {
    const used = pct(w?.used_percentage);
    if (used !== null) limits.push(limit(span, used, secs(w.resets_at)));
  }
  return limits.length ? { agent: "claude", limits, at } : null;
}

// ccstatusline's cache. `sessionUsage` is the 5 hours, `weeklyUsage` the week, and any other
// `<x>Usage` number one model's week, called <x> ("weeklyOpusUsage": Opus, "fableUsage": Fable).
// One of those that is 0 and has no reset time of its own is left out, and one with no reset
// time of its own takes the week's. `extra…` is about money, not a model, and is left out.
export function fromCcstatusline(text, at = null) {
  const o = json(text);
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const week = iso(o.weeklyResetAt);
  const limits = [];
  const session = pct(o.sessionUsage), weekly = pct(o.weeklyUsage);
  if (session !== null) limits.push(limit(300, session, iso(o.sessionResetAt)));
  if (weekly !== null) limits.push(limit(10080, weekly, week));
  for (const [k, v] of Object.entries(o)) {
    const x = /^(.+)Usage$/.exec(k)?.[1];
    const used = pct(v);
    if (!x || x === "session" || x === "weekly" || /^extra/i.test(x) || used === null) continue;
    const own = iso(o[`${x}ResetAt`]);
    if (used === 0 && own === null) continue;
    const model = capital(x.replace(/^weekly(?=[A-Z])/, ""));
    limits.push(limit(10080, used, own ?? week, model));
  }
  return limits.length ? { agent: "claude", limits: limits.sort(order), at } : null;
}

// Lines of a Codex session file, oldest first. A line's `primary` and `secondary` are each a
// window or null, named by its length, and a window that does not say how long it is is left
// out: a line whose windows give none says nothing. A line is about the plan when its
// `limit_id` is "codex" (or missing, before Codex 0.100), else about one model, called by its
// `limit_name`, else by its id. The plan's windows are its newest line's that says something,
// and each model's are its own newest line's. Each line is true at its own `timestamp`, and a
// window written the older way, with `resets_in_seconds`, starts over that long after it. The
// reading is as new as its newest line, and each limit says how new its own line is (`at`).
export function fromCodex(text, at = null) {
  const lines = String(text ?? "").split("\n").map((l) => json(l)).filter((o) => o?.payload?.rate_limits && typeof o.payload.rate_limits === "object");
  const found = new Map(); // limit id ("codex" for the plan) -> its limits
  for (const o of lines.reverse()) {
    const r = o.payload.rate_limits, id = String(r.limit_id ?? "codex"), when = iso(o.timestamp) ?? at;
    if (found.has(id)) continue;
    const model = id === "codex" ? null : (typeof r.limit_name === "string" && r.limit_name) || id;
    const limits = [];
    for (const w of [r.primary, r.secondary]) {
      const used = pct(w?.used_percent), span = w?.window_minutes;
      if (used === null || typeof span !== "number" || span <= 0) continue;
      const late = typeof w.resets_in_seconds === "number" && when !== null ? when + w.resets_in_seconds * 1000 : null;
      limits.push({ ...limit(span, used, secs(w.resets_at) ?? late, model), at: when });
    }
    if (limits.length) found.set(id, limits);
  }
  const limits = [...found.values()].flat().sort(order);
  if (!limits.length) return null;
  const newest = Math.max(...limits.map((l) => l.at ?? -Infinity));
  return { agent: "codex", limits, at: Number.isFinite(newest) ? newest : at };
}

// Claude Code's answer to its own /usage: the last line of `text` that holds its `usage_report`,
// as Claude Code prints it with stream-json. Its rows are told apart by `kind`, never by their
// words: "session" is the 5 hours, "weekly_all" the week, "weekly_scoped" one model's week,
// called by `scope.model.display_name` and left out without one. Any other kind is left out.
// Without `rate_limits` it is no reading. It is true at `at`, when it was asked.
export function fromClaude(text, at = null) {
  const o = String(text ?? "").split("\n").map((l) => json(l)).filter((x) => x && typeof x === "object" && "usage_report" in x).pop();
  const rows = o?.usage_report?.rate_limits?.limits;
  if (!Array.isArray(rows)) return null;
  const limits = [];
  for (const x of rows) {
    const used = pct(x?.percent), resets = iso(x?.resets_at), model = x?.scope?.model?.display_name;
    if (used === null) continue;
    if (x.kind === "session") limits.push(limit(300, used, resets));
    else if (x.kind === "weekly_all") limits.push(limit(10080, used, resets));
    else if (x.kind === "weekly_scoped" && typeof model === "string" && model) limits.push(limit(10080, used, resets, model));
  }
  return limits.length ? { agent: "claude", limits: limits.sort(order), at } : null;
}

// agy usage --json reports the fraction left in each bucket. Its top-level usage counts
// tokens. Keep the full group name in the key and label both windows explicitly.
export function fromAgy(text, at = null) {
  const o = json(text), groups = o?.command?.data?.groups;
  if (!Array.isArray(groups) || (o.status && o.status !== "SUCCESS") || (o.command.name && o.command.name !== "usage")) return null;
  const limits = [];
  for (const group of groups) {
    const model = typeof group?.name === "string" && group.name.trim();
    if (!model || !Array.isArray(group.buckets)) continue;
    const label = model.replace(/\s+models$/i, "").replace(/ and /gi, "/");
    for (const b of group.buckets) {
      const left = b?.remaining_fraction;
      if (!Number.isFinite(left) || left < 0 || left > 1) continue;
      const span = b.window === "5h" ? 300 : b.window === "weekly" ? 10080 : null;
      const used = 100 - 100 * left, resets = iso(b.reset_time) || null;
      if (span) {
        limits.push({ ...limit(span, used, resets, model), name: `${label} ${short(span)}` });
      } else if (typeof b.name === "string" && b.name.trim()) {
        // Some plans name individual models without giving a window length.
        const name = b.name.trim();
        limits.push({ key: `agy:${model}:${name}`, name, span, used, resets, model });
      }
    }
  }
  return limits.length ? { agent: "antigravity", limits: limits.sort(order), at } : null;
}

// An account as a record tells it: { email, id }, either of them null when not known, and null
// itself when neither is. An email is taken as one only if it looks like one, and an id only
// if it is a short word: both come out of files.
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/, ID = /^[\w.:-]{1,80}$/;
const word = (v, shape) => (typeof v === "string" && shape.test(v.trim()) ? v.trim() : null);
// The login the program printed after "@@who": an email, and an id on the next line. Without
// an email it is none.
function login(lines) {
  const email = word(lines[0], EMAIL);
  return email ? { email, id: word(lines[1], ID) } : null;
}
// Whose a reading is: `made` is the account its own record says made it (Codex's), `now` the
// login of its agent on its machine. A record made by another account than the one logged in
// now has no email: nothing there says whose that account is. Otherwise the login's email
// stands for it.
export function whose(made, now) {
  if (made && now?.id && made !== now.id) return { email: null, id: made };
  if (now) return { email: now.email, id: made ?? now.id };
  return made ? { email: null, id: made } : null;
}
// Whether two accounts so told are one: by their ids when both have one, else by their emails,
// whatever their capitals. Two that share nothing known are not.
const one = (a, b) => (a.id && b.id ? a.id === b.id : Boolean(a.email && b.email) && a.email.toLowerCase() === b.email.toLowerCase());

// What the program printed: { readings, logins }. Each marker line starts a record, which goes
// on to the next one. A record that does not parse (a file caught half-written) is none. Each
// reading says which record it came from (`from`), and its `at` is `now` less the age of its
// file, unless the record says when it was true. Each also says whose it is (`who`, see
// whose()), from the third word of its marker and what came after "@@who" for its agent,
// wherever in the output that stood: null when neither says. `logins` has, by agent, the login
// printed for it, where one was.
export function scan(out, now = Date.now()) {
  const found = [], logins = {};
  let head = null, body = [];
  const close = () => {
    if (!head) return;
    if (head.who) {
      logins[head.who] = login(body.filter((l) => l.trim()));
      return;
    }
    const at = head.age === "" || head.age === "-" ? null : now - Number(head.age) * 1000;
    const text = body.join("\n").trim();
    const r = { statusline: fromStatusline, ccstatusline: fromCcstatusline, codex: fromCodex, claude: fromClaude }[head.from](text, at);
    if (r) found.push({ ...r, from: head.from, made: word(head.made, ID) });
  };
  for (const line of String(out ?? "").split("\n")) {
    const m = /^@@(?:(statusline|ccstatusline|codex|claude) ?(-?\d*) ?(\S*)|who (claude|codex))\r?$/.exec(line);
    if (!m) {
      if (head) body.push(line);
      continue;
    }
    close();
    head = m[4] ? { who: m[4] } : { from: m[1], age: m[2], made: m[3] };
    body = [];
  }
  close();
  for (const agent of Object.keys(logins)) if (!logins[agent]) delete logins[agent];
  return { readings: found.map(({ made, ...r }) => ({ ...r, who: whose(made, logins[r.agent] ?? null) })), logins };
}
// Its readings alone.
export const parse = (out, now = Date.now()) => scan(out, now).readings;

// ---- Folding them together -----------------------------------------------------------------

// A limit as it reads at `now`: one whose window has started over is at 0, with no reset time.
export const current = (l, now) => (l.resets !== null && l.resets <= now ? { ...l, used: 0, resets: null } : l);
// Whether two reset times are one window's: both unknown, or within SAME of each other.
const sameWindow = (a, b) => (a === null && b === null) || (a !== null && b !== null && Math.abs(a - b) <= SAME);
// Whether limit `a` was true later than `b`: one whose time is not known is the oldest.
const newer = (a, b) => (a.at ?? -Infinity) > (b.at ?? -Infinity);
// One limit seen twice, as one. A window whose reset time is known replaces one whose is not.
// Of two windows, two records true at their own time give the newer record's: the account's
// window is the one it had last, which a provider that started everyone's limits over, or a
// machine logged in to another account since, makes the earlier of the two. Otherwise the
// window that starts over later replaces the one before. Within one window:
//   two records true at their own time (Codex's, ccstatusline's): the newer is right, higher
//     or lower, since a plan's usage can be reset before its window ends, which lowers a percent
//   two captures (Claude Code's status line): the higher, as a percent only rises otherwise
//   a capture and a record: the capture only when it is newer and higher. It can raise a
//     number, never lower it.
// Two of a kind equally new: the higher.
function pick(a, b) {
  if (!sameWindow(a.resets, b.resets)) {
    if (a.resets === null || b.resets === null) return a.resets === null ? b : a;
    if (!a.capture && !b.capture && (newer(a, b) || newer(b, a))) return newer(b, a) ? b : a;
    return b.resets > a.resets ? b : a;
  }
  const higher = b.used > a.used ? b : a;
  if (a.capture === b.capture) return a.capture ? higher : newer(b, a) ? b : newer(a, b) ? a : higher;
  const [c, r] = a.capture ? [a, b] : [b, a];
  return newer(c, r) && c.used > r.used ? c : r;
}
// A reading's limits as they are folded: each with the time it was true (its own, or its
// reading's) and whether it is a capture.
const stamped = (r) => r.limits.map((l) => ({ ...l, at: "at" in l ? l.at : r.at ?? null, capture: r.from === "statusline" }));
// The order limits are listed in: those for all models, then each model's, each by length.
const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
const order = (a, b) => Number(Boolean(a.model)) - Number(Boolean(b.model)) || cmp(a.model ?? "", b.model ?? "") || (a.span ?? Infinity) - (b.span ?? Infinity) || cmp(a.name, b.name);
// Lists of one account's limits as one, each key once.
export function foldLimits(...lists) {
  const by = new Map();
  for (const l of lists.flat()) by.set(l.key, by.has(l.key) ? pick(by.get(l.key), l) : l);
  return [...by.values()].sort(order);
}
// Whether a reading is still live at `now`: one of its windows with a reset time is still
// running. Windows without one tell nothing beside those, so a cache whose dated windows have
// all started over is dead though its 5 hours has no time. A reading with no dated window at
// all may be live.
const running = (r, now) => {
  const dated = r.limits.filter((l) => l.resets !== null);
  return !dated.length || dated.some((l) => l.resets > now);
};
// What tells a reading's account: when its week starts over, or, with no week, its longest
// window that is still running. A week that has started over tells nothing, and nor does a
// reading whose windows have no reset time: null.
function anchor(r, now) {
  const week = r.limits.find((l) => l.key === "week");
  if (week) return week.resets !== null && week.resets > now ? week.resets : null;
  const live = r.limits.filter((l) => l.resets !== null && l.resets > now).sort((a, b) => (b.span ?? 0) - (a.span ?? 0));
  return live[0]?.resets ?? null;
}

// A record read again on the same machine, with what was read there before. Codex's lines and
// ccstatusline's cache are true at their time: the new read replaces the old one whole. Claude
// Code's status line data is a capture: of one account and one week, each limit keeps its
// highest percent, so an idle session that writes an older snapshot over a newer one changes
// nothing. Of another account (another login than before, or another week), or the next week,
// what was read last stands.
export function keep(old, fresh, now) {
  if (!old || fresh.from !== "statusline") return fresh;
  if (old.who && fresh.who && !one(old.who, fresh.who)) return fresh;
  const a = anchor(old, now), b = anchor(fresh, now);
  if (a !== null && b !== null && Math.abs(a - b) > SAME) return fresh;
  const at = Math.max(old.at ?? -Infinity, fresh.at ?? -Infinity);
  return { ...fresh, limits: foldLimits(stamped(old), stamped(fresh)), at: Number.isFinite(at) ? at : null };
}

// The accounts the readings come to, at `now`, by agent in AGENTS' order and, within one, the
// one with the newest record first: { agent, who, limits, at, machines }. Readings of one agent
// that say whose they are (`who`) are one account when that is one (one()), whenever their
// weeks start over: a record from before a provider started an account's week over is still
// that account's. An account's `who` is its email, null when no reading of it has one: an id
// one reading knows and an email another knows are brought together.
// A reading that does not say joins the account one of whose readings has its week (or, with
// none, its longest live window) start over within SAME of its own: one account read on five
// machines is one. One that tells nothing of its account at all (no window with a time still
// to come) joins no other: those of one machine are an account of their own.
// A dead reading (running) is left out when the agent has a live one anywhere, and otherwise
// read at 0. An account's limits are its readings' folded (pick), as they read at `now`
// (current), its `at` the newest of its readings', and its `machines` those it was read on
// ("" for this computer), that one first, with those that are logged in to it (`logins`, as
// everywhere() gives them): a machine with a login and no record of its own still shows its
// account, as read elsewhere. A login can also put an email to an account known by its id.
export function accounts(readings, now, logins = []) {
  const out = [];
  for (const agent of AGENTS) {
    let mine = readings.filter((r) => r.agent === agent);
    if (mine.some((r) => running(r, now))) mine = mine.filter((r) => running(r, now));
    mine.sort((a, b) => (b.at ?? -Infinity) - (a.at ?? -Infinity));
    const groups = []; // { who, on, list }: `who` as whose() gives it, `on` for readings that tell nothing
    for (const r of mine.filter((x) => x.who)) {
      const g = groups.find((x) => one(x.who, r.who));
      if (!g) groups.push({ who: { ...r.who }, list: [r] });
      else {
        g.list.push(r);
        g.who = { email: g.who.email ?? r.who.email, id: g.who.id ?? r.who.id };
      }
    }
    for (const r of mine.filter((x) => !x.who)) {
      const k = anchor(r, now), on = r.on ?? "";
      const near = (y) => { const a = anchor(y, now); return a !== null && Math.abs(a - k) <= SAME; };
      const g = k === null ? groups.find((x) => x.on === on) : groups.find((x) => x.on === undefined && x.list.some(near));
      if (g) g.list.push(r);
      else groups.push(k === null ? { who: null, on, list: [r] } : { who: null, list: [r] });
    }
    for (const g of groups) {
      const at = Math.max(...g.list.map((r) => r.at ?? -Infinity));
      const mates = g.who ? logins.filter((k) => k.agent === agent && one(g.who, k.who)) : [];
      const ons = [...new Set([...g.list.map((r) => r.on ?? ""), ...mates.map((k) => k.on)])].sort((a, b) => (a === "" ? -1 : b === "" ? 1 : a < b ? -1 : a > b ? 1 : 0));
      out.push({ agent, who: g.who?.email ?? mates.find((k) => k.who.email)?.who.email ?? null, limits: foldLimits(...g.list.map(stamped)).map((l) => current(l, now)), at: Number.isFinite(at) ? at : null, machines: ons });
    }
  }
  // Within an agent the newest account first: a reading that joined one late may be newer.
  return out.sort((a, b) => AGENTS.indexOf(a.agent) - AGENTS.indexOf(b.agent) || (b.at ?? -Infinity) - (a.at ?? -Infinity));
}

// ---- Reading the machines -------------------------------------------------------------------

// What was read on each machine ("" for this computer), kept here for every copy: { asked,
// busy, how, seq, kept, logins, asking, bare }. `asked`: when it was last asked to read. `busy`: a read
// is under way. `how`: the program that answered there, "sh" or "powershell", null before one
// has. `seq`: counts its reads, so that one overtaken by the next goes nowhere. `kept`: by
// record, the reading it gave there, folded over time (keep()), with `on` its machine.
// `logins`: by agent, the account it is logged in to there, as last read (scan()).
// `asking`: when Claude Code was last asked there, and `bare`: that asking brought nothing.
// `agy` keeps the same two facts for Antigravity, independent of the file reader.
export const reads = new Map();
let rushed = false; // hurry() was called: see look()

const state = (on) => {
  if (!reads.has(on)) reads.set(on, { asked: 0, busy: false, how: null, seq: 0, kept: {}, logins: {}, asking: 0, bare: false });
  return reads.get(on);
};
// Every reading kept, of every machine.
export const everything = () => [...reads.values()].flatMap((s) => Object.values(s.kept));
// Every login known, of every machine: { on, agent, who }.
export const everywhere = () => [...reads].flatMap(([on, s]) => Object.entries(s.logins ?? {}).map(([agent, who]) => ({ on, agent, who })));
// The machine whose project is on show, "" for this computer: the one a person is at.
export const shownOn = () => spaces().find((x) => x.active)?.machine ?? "";

// A look, which the bar takes once a second. This computer and every other machine that is in
// reach now are read once every EVERY, and at once after hurry() unless one was read less than
// SOON ago. A read that has not answered holds the next back, until STUCK. What was read on a
// machine that Herdr no longer lists is forgotten; one out of reach keeps what it gave. Under
// `herdr-app check` nothing is read. `cx`: the bar's call, which the reads belong to.
export function look(cx, now = Date.now()) {
  if (checking()) return;
  const listed = machines();
  const named = new Set(listed.map((k) => k.name ?? ""));
  for (const on of [...reads.keys()]) if (on !== "" && !named.has(on)) reads.delete(on);
  const rush = rushed;
  rushed = false;
  for (const on of ["", ...listed.filter((k) => k.name && k.layout === "ready").map((k) => k.name)]) {
    const s = state(on);
    if (due(s.agy, now, rush)) readAgy(on, s, now, cx);
    if (s.busy && now - s.asked < STUCK) continue;
    const ago = now - s.asked;
    if (s.asked && ago < EVERY && !(rush && ago >= SOON)) continue;
    read(on, s, now, cx, asks(s, now, rush));
  }
}

const due = (last, now, rush) => !last?.asking || now - last.asking >= (last.bare ? ASK_REST : rush ? ASK_SOON : ASK_EVERY);

// Whether a read of a machine asks Claude Code too. Not where a file there holds a live Claude
// record younger than FRESH: a status line that keeps one fresh spares it, and Claude Code's
// usage service is never asked twice for one machine's numbers. Not where there is no sh
// (PowerShell does not ask). Otherwise once every ASK_EVERY, after hurry() once ASK_SOON has
// passed, and after an asking that brought nothing not for ASK_REST, hurried or not.
function asks(s, now, rush) {
  if (s.how === "powershell") return false;
  const fresh = ["statusline", "ccstatusline"].map((k) => s.kept[k]).some((r) => r && r.at !== null && now - r.at < FRESH && running(r, now));
  return !fresh && due(s, now, rush);
}

// Reads every machine at the next look: the popup asks it as it opens. Only the bar's timer
// starts a read: a task belongs to the copy whose call started it, and ends with that copy.
export function hurry() {
  rushed = true;
}

// Reads one machine, and keeps what came, its logins as they are now. A read that fails or runs
// out of time keeps what was known, and the machine is read again at the next round. One that asks Claude Code (`ask`) and
// brings no answer of its, failed or not, leaves the machine bare (asks()).
function read(on, s, now, cx, ask) {
  const seq = (s.seq += 1);
  s.asked = now;
  s.busy = true;
  if (ask) s.asking = now;
  cx.spawn(async () => {
    let out = null;
    try {
      out = (await answer(on, s, { sh: SH, ps: PS, ask })).stdout;
    } catch {}
    if (s.seq !== seq || reads.get(on) !== s) return;
    s.busy = false;
    const at = Date.now(), said = out === null ? null : scan(out, at), got = said?.readings ?? [];
    if (said) s.logins = said.logins;
    if (ask) s.bare = !got.some((r) => r.from === "claude");
    for (const r of got) s.kept[r.from] = keep(s.kept[r.from], { ...r, on }, at);
  });
}

// Even the shortest interval between calls exceeds the timeout. Ignore a late reply if
// a new call has started or Herdr has forgotten the machine. A failure keeps the last reading.
function readAgy(on, s, now, cx) {
  const call = { asking: now, bare: false };
  s.agy = call;
  cx.spawn(async () => {
    let got = null;
    try {
      const r = await answer(on, s, { sh: AGY_SH, ps: AGY_PS, timeout: ASK_WAIT });
      if (r.code === 0) got = fromAgy(r.stdout, Date.now());
    } catch {}
    if (s.agy !== call || reads.get(on) !== s) return;
    call.bare = !got;
    if (got) s.kept.agy = { ...got, from: "agy", on, who: null };
  });
}

const missing = (e) => /program not found/i.test(String(e?.message ?? e));
// Use sh, else PowerShell where there is no sh. Remember which shell answered there.
async function answer(on, s, { sh, ps, ask = false, timeout = WAIT }) {
  const where = { on: on || null, timeout };
  if (s.how !== "powershell") {
    try {
      const args = ["-c", sh, "glyph", ...(ask ? ["ask"] : [])];
      const r = await exec("sh", args, ask ? { ...where, timeout: ASK_WAIT } : where);
      s.how = "sh";
      return r;
    } catch (e) {
      if (!missing(e)) throw e;
    }
  }
  try {
    const r = await exec("powershell", ["-NoProfile", "-NonInteractive", "-Command", ps], where);
    s.how = "powershell";
    return r;
  } catch (e) {
    if (missing(e)) s.how = null;
    throw e;
  }
}

// ---- What the parts show --------------------------------------------------------------------

// An agent's program as Herdr's table has it (its logo, its name): the first of `lists`
// (lists of knownAgents(), as the bar's launchers have them) that has it, else its icon by its
// key and its name here.
export function programOf(key, lists = []) {
  for (const list of lists) {
    const p = Array.isArray(list) ? list.find((x) => x?.key === key) : null;
    if (p) return p;
  }
  return { key, name: NAMES[key] ?? key, icon: `icons/${key}.svg`, tint: false };
}
// A percent as it is written, and whether it is peach: by the percent written, so "80%" is.
const shown = (used) => Math.round(used);
export const hot = (used) => shown(used) >= HOT;
// A limit in a line of words: a window in small letters ("week"), a model by its name.
const named = (l) => (l.model ? l.name : l.name.charAt(0).toLowerCase() + l.name.slice(1));

// Antigravity has no plan-wide meter. For each window show the group closest to its
// limit, even when different groups lead the five hours and the week.
function barsFor(a) {
  const plain = a.limits.filter((l) => !l.model);
  if (plain.length) return [...new Set([plain[0], plain[plain.length - 1]])];
  if (a.agent !== "antigravity") return [a.limits[0]];
  const bySpan = new Map();
  for (const l of a.limits) {
    if (!bySpan.has(l.span) || l.used > bySpan.get(l.span).used) bySpan.set(l.span, l);
  }
  return [...bySpan.values()].sort((a, b) => a.span - b.span);
}

// The bar's pill for `readings`, at `now`, or null with nothing read: one, however many agents
// there are. With `on`, a machine ("" for this computer), it is for an account of that machine:
// that of `lead`, the agent of the tab on show, and where that agent has none there (a shell, an
// agent nothing is read of), the fullest there: the one whose most used limit is the most used
// (of two alike, the first in AGENTS' order, then the one with the newest record). Where that
// machine has none at all it is for the fullest account anywhere, and `away`. Without `on` it
// is for the fullest anywhere. `logins`: as accounts() takes them.
// `also` is the fullest other account of that machine that is running low (hot()), which the
// pill shows as a dot: { name, text }, else null.
// `bars` are its meters, the shortest window over the longest (barsFor): one, when
// it has one. `text` is its most used limit's percent, a single model's included, and once
// that is at 100 when it starts over ("100%" when that is not known). `tip` is its words on
// hover, which say that it is of other machines when it is, how many accounts of its agent it
// is the fullest of when there are several, whose it then is where its email is known, and
// what the dot is for, with `key` after them.
export function gauge(readings, now = Date.now(), lists = [], key = "", on = null, logins = [], lead = null) {
  const all = accounts(readings, now, logins).filter((x) => x.limits.length);
  if (!all.length) return null;
  const top = (x) => Math.max(...x.limits.map((l) => l.used));
  const fullest = (list) => list.reduce((best, x) => (top(x) > top(best) ? x : best));
  const near = on === null ? all : all.filter((x) => x.machines.includes(on));
  const away = !near.length, among = away ? all : near;
  const mine = among.filter((x) => x.agent === lead);
  const a = fullest(!away && mine.length ? mine : among);
  const p = programOf(a.agent, lists);
  const most = top(a), full = a.limits.filter((l) => shown(l.used) >= 100);
  const timer = full.length && full.every((l) => l.resets !== null)
    ? resetTime(Math.max(...full.map((l) => l.resets)), now, timeFormat()) : null;
  const peers = among.filter((x) => x.agent === a.agent), several = peers.length > 1;
  const low = away ? [] : near.filter((x) => x !== a && hot(top(x)));
  const also = low.length ? { name: programOf(fullest(low).agent, lists).name, text: `${shown(top(fullest(low)))}%` } : null;
  const words = `${p.name}${away ? " on other machines" : ""}${several && a.who ? `, ${a.who}` : ""}: ${a.limits.map((l) => `${named(l)} ${shown(l.used)}%`).join(", ")}${several ? `, fullest of ${peers.length} accounts` : ""}${also ? `, and ${also.name} at ${also.text}` : ""}`;
  return {
    agent: a.agent, program: p, away, also,
    bars: barsFor(a).map((l) => ({ key: l.key, span: l.span, used: l.used, hot: hot(l.used) })),
    text: timer?.text ?? `${shown(most)}%`, timerTip: timer?.tip, hot: hot(most), tip: withKey(words, key),
  };
}
// The bar's pill, in a list, empty with nothing read: from what was read everywhere, for the
// machine whose project is on show and `lead`, the agent of the tab on show there (its key in
// Herdr's program table, or null), with the key that opens the popup.
export function meters(now = Date.now(), lists = [], lead = null) {
  const g = gauge(everything(), now, lists, keyFor("glyph.usage"), shownOn(), everywhere(), lead);
  return g ? [g] : [];
}

// Time left in a quota window, down to minutes under a day and hours beyond it.
export function until(resets, now) {
  if (!Number.isFinite(resets) || resets <= now || !Number.isFinite(new Date(resets).getTime())) return "";
  const m = Math.ceil((resets - now) / 60000);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  const days = Math.floor(h / 24);
  return h % 24 ? `${days}d ${h % 24}h` : `${days}d`;
}

function timeFormat() {
  const saved = shared(TIME_FORMAT);
  return saved === "local" || saved === "utc" ? saved : "left";
}

function cycleTime() {
  setShared(TIME_FORMAT, NEXT_FORMAT[timeFormat()]);
}

// Use the date in the same zone as the clock. A UTC reset can fall on a different day here.
function resetTime(resets, now, format) {
  const left = until(resets, now);
  if (!left) return null;
  const d = new Date(resets), two = (n) => String(n).padStart(2, "0");
  const local = `${d.getDate()} ${MONTHS[d.getMonth()]} ${two(d.getHours())}:${two(d.getMinutes())}`;
  const utc = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
  return { text: { left, local, utc }[format], tip: `${left} left. ${local} local, ${utc}.` };
}

function timeButton(t, id, tip) {
  return h_flex().id(id).h(18).px(TIMER_PAD).flex_none().items_center().rounded(4)
    .text_size(FIGURE).cursor_pointer().hover((el) => el.bg(t.selected))
    .when(Boolean(tip), (el) => el.tooltip(tip))
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click((_e, cx) => {
      cx.stop_propagation();
      cycleTime();
    });
}

// How much of a limit's window has passed at `now`, 0 to 1 to a thousandth, or null when its
// length or its reset time is not known, or it is not running.
export function pace(l, now) {
  if (!l.span || l.resets === null || l.resets <= now) return null;
  const span = l.span * 60000, k = (now - (l.resets - span)) / span;
  return k < 0 ? null : Math.round(k * 1000) / 1000;
}

// What the popup shows, at `now`: each account of each agent with a reading (with `on`, a
// machine, only those of that machine), as a head and a row for each limit. `who` is the
// account's email, "" when not known, `where` names its machines (this computer by here()'s
// name), which is then all that tells two accounts of one agent apart, `tip` says all of the
// head in a line, `age` is how old its newest record is, and each limit's `pace` how much of
// its window has passed.
export function details(now = Date.now(), lists = [], on = null) {
  const all = accounts(everything(), now, everywhere());
  const format = timeFormat();
  return AGENTS.flatMap((agent) => {
    const mine = all.filter((a) => a.agent === agent && a.limits.length && (on === null || a.machines.includes(on)));
    const p = programOf(agent, lists);
    const where = (a) => a.machines.map((on) => on || here()).join(", ");
    return mine.map((a, n) => ({
      agent, n, program: p, name: p.name, who: a.who ?? "",
      where: where(a), tip: `${p.name}${a.who ? `, ${a.who}` : ""}, on ${where(a)}`,
      age: a.at === null ? "" : duration(now - a.at),
      limits: a.limits.map((l) => ({ key: l.key, name: l.name, model: l.model, used: l.used, text: `${shown(l.used)}%`, hot: hot(l.used), timer: resetTime(l.resets, now, format), pace: pace(l, now) })),
    }));
  });
}

// A meter: a track `h` px tall in the theme's border color, and a fill as wide as the percent,
// at least 2px once anything is used: quiet below HOT (the grey of the rail's signal bars while
// a machine answers well), peach from it on. It is as wide as what holds it. With `at` (pace()),
// a tick says how much of the window has passed: a 1px line, 8px tall, in the muted color. A
// fill past it is being used up sooner than the window lasts.
export function meter(t, used, h, at = null) {
  return div().relative().w_full().h(h).flex_none().rounded_full().bg(t.border)
    .child(div().h_full().w(`${Math.round(used * 10) / 10}%`).rounded_full().bg(hot(used) ? t.blocked : t.muted)
      .when(used > 0, (el) => el.min_w(2)))
    .when(at !== null, (el) => el.child(div().absolute().top((h - 8) / 2).left(`${Math.round(at * 1000) / 10}%`).w(1).h(8).bg(t.muted)));
}

// The pill, as the bar draws it: `p` is gauge()'s. Its account's agent's logo, its meters (a
// window shorter than a day 4px tall, a longer one 2px, 2px apart, so the two read apart without
// words), and its number, unless `o.terse`. One that is `away`, of another machine than the one
// on show, is faint. With `also`, a peach dot at its top right corner, as the cup's: another
// account there is running low. o: { id, terse, tip, onPress, onClick }: with onClick it is a
// control, with a pointer and a fill under it. A known reset time has its own click target.
export function pill(t, p, o = {}) {
  return h_flex().id(o.id ?? "usage-pill").relative().h(26).flex_none().pl(7).pr(8).gap(6).items_center().rounded_full()
    .when(Boolean(o.onClick), (el) => el.cursor_pointer().hover((x) => x.bg(t.hover))
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        o.onPress?.(e, cx);
      })
      .on_click(o.onClick))
    .when(Boolean(o.tip), (el) => el.tooltip(o.tip))
    .when(Boolean(p.away), (el) => el.opacity(AWAY))
    .child(logo(p.program, 14, inkOf(t, p.program)))
    .child(v_flex().w(22).flex_none().gap(2).children(p.bars.map((b) => meter(t, b.used, b.span !== null && b.span < 1440 ? 4 : 2))))
    .when(!o.terse, (el) => el.child((p.timerTip
      ? timeButton(t, "usage-pill-time", o.tip && `${p.timerTip} Click to cycle time formats.`)
      : div().flex_none().text_size(FIGURE)).text_color(p.hot ? t.blocked : t.muted).child(p.text)))
    .when(Boolean(p.also), (el) => el.child(div().absolute().top(2).right(1).size(6).rounded_full().bg(t.blocked)));
}

// The popup hangs under the bar, centered on `x`, where the pill was pressed (the window's
// pixels), as the bell's list does (openWants in data.js), and Herdr moves it to fit the window.
// The key, with no `x`, opens it under the window's top edge, as the Go-to list opens. Asked
// again while it is on show, it closes instead. `gauging` is the popup on show, by its id, which
// it tells of itself as it comes and goes, and `gauged` when one last went: see usageShown().
// `cx`: the call of the pill's click, which the popup opens under (ask() in data.js), whose pill
// has no hover words meanwhile. `placed` is where a popup SWAP_W wide would hang in its place:
// the cswap mod's, which a Claude Code account's head opens (swapTo()).
let gauging = null, gauged = 0, placed = { at: "top", offset: 40 };
export function openUsage(x = null, cx = null) {
  if (gauging) return closeOverlay(gauging);
  const zoom = settings()?.zoom || 1;
  const at = (w) => (x == null ? { at: "top", offset: 40 } : { at: { x: Math.max(0, x - (w / 2) * zoom), y: 40 * zoom } });
  placed = at(SWAP_W);
  const id = openOverlay({ mod: "glyph", kind: "popup", ...at(W), width: W, props: { role: "usage" } });
  if (cx) ask("usage", id, cx);
}
export function closeUsage() {
  if (gauging) closeOverlay(gauging);
}
// Whether the popup is on show, or was until a moment ago: Herdr closes a popup at a press
// beside it, the press on the pill too, before or after the pill hears it.
export function usageShown() {
  return Boolean(gauging) || Date.now() - gauged < 400;
}
export function shownUsage(id) {
  gauging = id || null;
}
// `self`: the popup closed itself (Esc), which no press on the pill did.
export function goneUsage(id, self) {
  unasked(id);
  if (gauging !== id) return;
  if (!self) gauged = Date.now();
  gauging = null;
}

// The popup: for each agent, each account: a head with its logo, its email (the
// agent's name where no email is known), its machines, in what room the email leaves, and how
// old its newest record is, then a row for each limit, with a meter that ticks how much of its
// window has passed, the percent and when it starts over. A hairline between agents. It
// scrolls past MOST.
// Two views, where Herdr lists another machine than this computer: the accounts of the machine
// whose project is on show ("here"), and those of every machine ("all"). A row of two parts
// over the list picks one: a click on a part, or Left, Right or Tab. Until someone picks, it
// shows the first, and the second when that machine has no account and another machine has.
// Esc leaves.
// Where the cswap mod is installed (a mods/cswap/ folder in the app's home), a Claude Code
// account's head ends in a chevron, and a click on it closes this popup and opens that mod's
// in its place: the accounts cswap keeps on each machine, to switch between. Without the mod
// nothing of this shows.
export class Usage {
  constructor(cx) {
    this.done = false; // it left
    this.drawn = "";   // what it drew last
    this.chosen = null; // the view someone picked, "here" or "all": null until then
    this.swap = false; // the cswap mod is installed
    if (!checking()) cx.spawn(async () => {
      try {
        this.swap = (await readTextFile(`${appHome()}/mods/${SWAP}/mod.json`)) !== null;
      } catch {}
    });
    shownUsage(props()?.overlay);
    hurry();
    this.handle = cx.focus_handle();
    this.handle.focus();
    // Its timers, which it ends as it goes (gone()).
    this.tasks = [
      // A popup takes the keyboard a moment after it opens.
      cx.timer.after(600, () => this.handle.focus()),
      // It follows what was read, the project on show, and the times left, which change by the minute.
      cx.timer.every(LOOK, (cx) => {
        if (JSON.stringify(this.shown(Date.now())) !== this.drawn) cx.notify();
      }),
    ];
  }

  // Where the logos come from: what the bar's launchers were told each machine can start.
  programs() {
    const said = shared("new-menu.agents") ?? {};
    return [said[""], ...Object.values(said)];
  }

  // What it shows at `now`: { two, on, view, any, rows, swap }. `two`: there are two views to
  // pick from. `on`: the machine whose project is on show. `view`: the one on show, and `rows`
  // its accounts. `any`: some machine has an account. `swap`: the cswap mod is installed.
  shown(now) {
    const lists = this.programs(), on = shownOn();
    const two = machines().some((k) => k.name);
    const all = details(now, lists);
    const near = two ? details(now, lists, on) : all;
    const view = !two ? "all" : this.chosen ?? (near.length || !all.length ? "here" : "all");
    return { two, on, view, any: all.length > 0, rows: view === "here" ? near : all, swap: this.swap };
  }

  // Leaves, and opens the cswap mod's popup where this one hung.
  swapTo() {
    const at = placed;
    this.leave();
    openOverlay({ mod: SWAP, kind: "popup", ...at, width: SWAP_W });
  }

  leave() {
    if (this.done) return;
    this.done = true;
    goneUsage(props()?.overlay, true);
    closeOverlay(props()?.overlay);
  }

  // It is closed, by itself or from outside (a press beside it, Esc, a pill or the key again).
  gone() {
    goneUsage(props()?.overlay);
    for (const task of this.tasks) task?.cancel?.();
  }

  render() {
    const t = theme();
    const s = this.shown(Date.now());
    this.drawn = JSON.stringify(s);
    const rows = s.rows;
    const place = s.on || here();
    const timeWidth = TIME_COLUMN[timeFormat()];
    // Keep the meters aligned while making room for both a group and a window.
    const nameWidth = rows.some((a) => a.agent === "antigravity") ? 100 : 64;

    // The two views: the machine on show as the rail draws a machine, a laptop for this
    // computer and a server for another, with its name, and every machine. The one on show is
    // filled.
    const part = (k, label, icon) => {
      const on = s.view === k, ink = on ? t.foreground : t.muted;
      return h_flex().id(`usage-view-${k}`).h(24).flex_1().min_w(0).px(8).gap(6).justify_center().items_center().rounded(8).cursor_pointer()
        .when(on, (el) => el.bg(t.selected))
        .when(!on, (el) => el.hover((x) => x.bg(t.hover)))
        .on_click((_e, cx) => {
          this.chosen = k;
          cx.notify();
        })
        .when(Boolean(icon), (el) => el.child(svg(ICON(icon)).size(13).flex_none().text_color(ink)))
        .child(div().min_w(0).truncate().text_size(12).text_color(ink).child(label));
    };
    const views = h_flex().id("usage-views").h(28).flex_none().mb(2).gap(4).items_center()
      .child(part("here", place, s.on ? "server" : "laptop"))
      .child(part("all", "All machines", null));

    // The logo says which agent, so an account known by its email is called by that alone. The
    // head's hover says all of it, the machines too, which are cut short where there are many.
    // With the cswap mod installed, a Claude Code account's head is a control that opens it.
    const swaps = (a) => s.swap && a.agent === "claude";
    const head = (a) => h_flex().id(`usage-head-${a.agent}-${a.n}`).h(28).flex_none().px(8).gap(7).items_center()
      .when(a.n > 0, (el) => el.mt(4))
      .tooltip(swaps(a) ? withKey(`${a.tip}. Click to switch accounts with cswap`, keyFor(`mod.open:${SWAP}`)) : a.tip)
      .when(swaps(a), (el) => el.rounded(8).cursor_pointer().hover((x) => x.bg(t.hover)).on_click(() => this.swapTo()))
      .child(logo(a.program, 16, inkOf(t, a.program)))
      .child(div().flex_shrink(1).min_w(0).truncate().text_size(13).text_color(t.foreground).child(a.who || a.name))
      .child(div().flex_1().min_w(40).truncate().text_size(11.5).text_color(t.muted).child(a.where))
      .child(div().flex_none().text_size(11.5).text_color(t.muted).child(a.age))
      .when(swaps(a), (el) => el.child(svg(ICON("chevron-right")).size(12).flex_none().text_color(t.muted)));
    const row = (a, l) => h_flex().id(`usage-${a.agent}-${a.n}-${l.key}`).h(24).flex_none().px(8).items_center()
      .child(div().w(nameWidth).flex_none().truncate().text_size(12).text_color(t.muted).when(Boolean(l.model), (el) => el.tooltip(l.name)).child(l.name))
      .child(div().flex_1().min_w(0).child(meter(t, l.used, 4, l.pace)))
      .child(h_flex().w(38).flex_none().justify_end().text_size(12).text_color(l.hot ? t.blocked : t.foreground).child(l.text))
      .child(h_flex().min_w(timeWidth).flex_none().justify_end()
        .when(Boolean(l.timer), (cell) => cell.child(timeButton(t, `usage-time-${a.agent}-${a.n}-${l.key}`,
          `${l.timer.tip} Click or press T to cycle time formats.`).text_color(t.muted).child(l.timer.text))));

    // The rows, and how tall they are together: a scrolling column adds no height of its own.
    const parts = [];
    let tall = 0;
    rows.forEach((a, i) => {
      if (i > 0 && a.n === 0) {
        parts.push(div().flex_none().mx(8).my(4).h(1).bg(t.border));
        tall += 9;
      }
      parts.push(head(a), ...a.limits.map((l) => row(a, l)));
      tall += (a.n > 0 ? 32 : 28) + 24 * a.limits.length;
    });

    return v_flex().id("usage").track_focus(this.handle).w_full().p(6).bg(t.popover)
      .on_key_down((e, cx) => {
        if (e.key === "escape") this.leave();
        else if (s.two && ["left", "right", "tab"].includes(e.key)) this.chosen = s.view === "here" ? "all" : "here";
        else if (e.keystroke === "t" && !e.is_held && rows.some((a) => a.limits.some((l) => l.timer))) cycleTime();
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .when(s.two, (el) => el.child(views))
      .when(!rows.length, (el) => el.child(h_flex().id("usage-none").h(28).flex_none().px(8).items_center().text_size(12).text_color(t.muted).child(s.view === "here" && s.any ? `No usage found on ${place}` : "No usage found yet")))
      .when(rows.length > 0, (el) => el.child(v_flex().id("usage-list").h(Math.min(MOST, tall)).flex_shrink(1).min_h(0).overflow_y_scrollbar().children(parts)));
  }
}
