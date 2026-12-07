// What claude-swap (cswap, github.com/realiti4/claude-swap) knows on each machine, and the one
// thing this mod asks it to do there. cswap keeps several Claude Code logins on a machine and
// makes one of them the login Claude Code uses. Two commands are run, on a machine through
// Herdr's exec:
//   cswap list --json            every account it keeps there: which is in use, its plan, how
//                                much of each limit is used and when the limit starts over
//   cswap switch <account> --json  makes that account the one in use there
// Nothing else is run, no file is read, and no login is looked at: the numbers are cswap's own.
//
// cswap reads an account's usage from Anthropic, which answers about 28 to 30 such requests an
// hour for one account, however many machines ask (cswap's poll_policy.py). cswap keeps what it
// read and asks again only every few minutes, so one machine may be asked for its list as often
// as wanted. Several machines that each ask for themselves are that many times as many, so this
// mod asks the machine on show every EVERY, and any other machine only for the view of all
// machines (and this computer beside the machine on show), and then no more often than every
// REST, unless someone asks for it (refresh()).

import { exec, machines, spaces, notify, checking, window as win } from "herdr";

export const HOT = 80;        // the percent from which a meter and its number are in the blocked color
export const EVERY = 60000;   // ms from one read of the machine on show to the next, in its own view
export const REST = 900000;   // ms a read of a machine stands, in the view of all machines
export const SOON = 10000;    // ms after a machine was asked that refresh() does not ask it again
export const WAIT = 60000;    // ms a list is given before it has failed: cswap may wait on Anthropic
export const SWITCH_WAIT = 60000; // ms a switch is given
const STUCK = 2 * WAIT;       // ms after which a read that never answered no longer holds the next one back
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Finds cswap and runs it with what follows: the one on the PATH, else the first of the places
// uv, pipx and Homebrew put it, since herdr-core's PATH on a machine reached by ssh often lacks
// ~/.local/bin. "@@none" where it is nowhere. No double quote is left to Windows' command line
// unescaped: Git's sh, which this runs in there, takes a script given as one argument.
export const SH = [
  "c=$(command -v cswap 2>/dev/null)",
  '[ -n "$c" ] || for x in "$HOME/.local/bin/cswap" /opt/homebrew/bin/cswap /usr/local/bin/cswap; do [ -x "$x" ] && { c=$x; break; }; done',
  '[ -n "$c" ] || { echo "@@none"; exit 0; }',
  'exec "$c" "$@"',
].join("\n");

// ---- What cswap prints ----------------------------------------------------------------------

const json = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/, ID = /^[\w.:-]{1,80}$/;
const word = (v, shape) => (typeof v === "string" && shape.test(v.trim()) ? v.trim() : null);
// A short text of cswap's as it is shown: one line, cut at `most`.
const line = (v, most) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, most) : "");
const pct = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : null);
const time = (v) => {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
};
// The statuses cswap gives an account's usage (usage_fields in its json_output.py).
const STATUSES = ["ok", "token_expired", "api_key", "keychain_unavailable", "relogin_required", "foreign_credential", "no_credentials", "unavailable"];

// An account's limits from cswap's `usage`: the 5 hour window, the week, a week of one model
// for each it names, and what was spent of the extra usage. Each is { key, name, span (minutes,
// null for spend), used (percent), resets (ms, or null), model }. One without a percent is left
// out.
export function limits(u) {
  const out = [];
  if (!u || typeof u !== "object") return out;
  const add = (key, name, span, w, model = null) => {
    const used = pct(w?.pct);
    if (used !== null) out.push({ key, name, span, used, resets: time(w.resetsAt), model });
  };
  add("5h", "5 hours", 300, u.fiveHour);
  add("week", "Week", 10080, u.sevenDay);
  for (const w of Array.isArray(u.scoped) ? u.scoped : []) {
    const name = line(w?.name, 24);
    if (name) add(`week:${name}`, name, 10080, w, name);
  }
  add("spend", "Extra", null, u.spend);
  return out;
}

// One row of the list, read at `at`: null without a slot number and an email. `limits` are its
// usage as cswap read it, or as it last read it well (`old`) where it could not now, and `read`
// when that was, by how old cswap says it is, so the two machines' clocks need not agree.
function account(a, at) {
  const email = word(a?.email, EMAIL);
  if (!email || !Number.isInteger(a.number)) return null;
  const ok = a.usageStatus === "ok";
  const age = ok ? a.usageAgeSeconds : a.lastGoodAgeSeconds;
  const kept = limits(ok ? a.usage : a.lastGoodUsage);
  return {
    number: a.number, email, org: word(a.organizationUuid, ID) ?? "",
    alias: line(a.alias, 40), plan: line(a.plan?.label, 24),
    active: a.active === true, disabled: a.disabled === true,
    status: STATUSES.includes(a.usageStatus) ? a.usageStatus : "unavailable",
    limits: kept, old: !ok && kept.length > 0,
    read: typeof age === "number" && Number.isFinite(age) && age >= 0 ? at - age * 1000 : null,
  };
}

// What a `cswap list --json` printed, which came at `at`: { accounts }, { none: true } where
// the machine has no cswap, or { error } with cswap's own words.
export function parse(out, at = Date.now()) {
  const text = String(out ?? "");
  if (/^@@none\s*$/m.test(text)) return { none: true };
  const d = json(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  if (!d || typeof d !== "object") return { error: "cswap printed no list" };
  if (d.error) return { error: line(d.error.message, 200) || "cswap failed" };
  if (!Array.isArray(d.accounts)) return { error: "cswap printed no list" };
  return { accounts: d.accounts.map((a) => account(a, at)).filter(Boolean) };
}

// What a `cswap switch … --json` printed: { to (the email now in use, or null), message } or
// { error }.
export function switched(out) {
  const text = String(out ?? "");
  if (/^@@none\s*$/m.test(text)) return { error: "cswap is not installed there" };
  const d = json(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  if (!d || typeof d !== "object") return { error: "cswap printed no answer" };
  if (d.error) return { error: line(d.error.message, 200) || "cswap failed" };
  return { to: word(d.to?.email, EMAIL), message: line(d.message, 200) };
}

// ---- What is known of each machine ----------------------------------------------------------

// A machine by its name, "" for this computer: { asked, busy, seq, how, at, accounts, none,
// failed, switching, owner }. `accounts` is what its cswap last listed (null until it did),
// `at` when, `failed` why the last asking brought nothing, `switching` the account a switch
// there is under way to (same()'s key), and `owner` the popup whose task is asking. It is the
// module's, so a popup opened again shows at once what the last one read.
export const reads = new Map();
export const state = (on) => {
  if (!reads.has(on)) reads.set(on, { asked: 0, busy: false, seq: 0, how: null, at: null, accounts: null, none: false, failed: null, switching: null, owner: null });
  return reads.get(on);
};

// The machine whose project is on show, and every machine Herdr lists, this computer first.
export const shownOn = () => spaces().find((x) => x.active)?.machine ?? "";
export const places = () => ["", ...machines().map((k) => k.name ?? "").filter(Boolean)];
export const here = () => (win()?.platform === "macos" ? "This Mac" : "This computer");
export const named = (on) => on || here();

// Whether two accounts are one: by their email, whatever its case, and their organization.
export const key = (a) => `${a.email.toLowerCase()} ${a.org}`;

// Runs cswap on a machine: through sh, which finds it (SH), and where no sh can be started (a
// Windows computer without Git's), by its name alone. The way that worked there is the one
// tried the next time.
async function cswap(on, s, args, timeout) {
  const where = { on: on || null, timeout };
  if (s.how !== "plain") {
    try {
      const r = await exec("sh", ["-c", SH, "cswap", ...args], where);
      s.how = "sh";
      return r;
    } catch (e) {
      if (s.how === "sh") throw e;
    }
  }
  const r = await exec("cswap", args, where);
  s.how = "plain";
  return r;
}
const said = (e) => line(String(e?.message ?? e).replace(/^`herdr\.exec`:\s*/, ""), 200) || "no answer";
// Why an exec could not start, as a read's result: where neither sh nor cswap is a program of
// the machine (Windows says "program not found", the others "No such file or directory"), it
// has no cswap.
const failed = (e) => (/program not found|no such file or directory/i.test(String(e?.message ?? e)) ? { none: true } : { error: said(e) });

// Whether a machine is to be asked at `now`: `quick`, it is asked every EVERY, else every REST.
// Not while a switch is under way there, nor while an asking is, unless that never answered.
function due(s, now, quick) {
  if (s.switching !== null) return false;
  if (s.busy) return now - s.asked > STUCK;
  return !s.asked || now - s.asked >= (quick ? EVERY : REST);
}

// Asks the machines that are due: for the view "here" the machine on show, quickly, and this
// computer, slowly, since an account's usage is the same wherever it is read and another
// machine's cswap may not be able to read it (best()). For "all" every machine, slowly.
// `owner`: the popup that asks (gone()). Nothing under a check.
export function look(cx, view, owner, now = Date.now()) {
  if (checking()) return;
  const on = shownOn();
  for (const m of view === "all" ? places() : [...new Set([on, ""])]) {
    const s = state(m);
    if (due(s, now, view !== "all" && m === on)) read(m, s, now, cx, owner);
  }
}

// Has every machine of a view asked again at the next look(), but one asked a moment ago.
export function refresh(view, now = Date.now()) {
  for (const m of view === "all" ? places() : [shownOn()]) {
    const s = state(m);
    if (!s.busy && now - s.asked >= SOON) s.asked = 0;
  }
}

function read(on, s, now, cx, owner) {
  const seq = (s.seq += 1);
  s.asked = now;
  s.busy = true;
  s.owner = owner;
  cx.spawn(async () => {
    let got;
    try {
      got = parse((await cswap(on, s, ["list", "--json"], WAIT)).stdout, Date.now());
    } catch (e) {
      got = failed(e);
    }
    if (s.seq !== seq || reads.get(on) !== s) return;
    s.busy = false;
    take(s, got, Date.now());
  });
}

// Keeps what a read brought. One that failed keeps what was known, with why.
export function take(s, got, at) {
  if (got.error) {
    s.failed = got.error;
    return;
  }
  s.accounts = got.none ? [] : got.accounts;
  s.none = Boolean(got.none);
  s.failed = null;
  s.at = at;
}

// Whether cswap on a machine can be told to use an account: it keeps a login for it that still
// works, and the machine is not already on it.
const GONE = ["relogin_required", "no_credentials"];
export const usable = (a) => !a.active && !GONE.includes(a.status);

// Has a machine use another of its accounts. cswap is given the account's email, and its slot
// number only where two accounts there share that email, since a slot may have been moved since
// the list was read. While it runs the machine is not asked for its list, and one already
// asked is not heard. Then: the account is marked as in use at once and the machine is asked
// again, or a notice says why not. `id`: the account, as key() names it. False when it did not
// start: a switch is under way there, or the account cannot be used.
export function switchTo(on, id, cx, owner) {
  const s = state(on);
  const to = (s.accounts ?? []).find((a) => key(a) === id);
  if (s.switching !== null || !to || !usable(to)) return false;
  const twice = s.accounts.filter((a) => a.email.toLowerCase() === to.email.toLowerCase()).length > 1;
  s.switching = key(to);
  s.seq += 1;
  s.busy = false;
  s.owner = owner;
  cx.spawn(async () => {
    let got;
    try {
      got = switched((await cswap(on, s, ["switch", twice ? String(to.number) : to.email, "--json"], SWITCH_WAIT)).stdout);
    } catch (e) {
      got = { error: said(e) };
    }
    if (reads.get(on) !== s) return;
    s.switching = null;
    s.asked = 0;
    if (got.error) notify({ title: `cswap could not switch ${named(on)}`, body: got.error, level: "error" });
    else if (got.to && got.to.toLowerCase() !== to.email.toLowerCase()) notify({ title: `cswap put ${named(on)} on ${got.to}`, body: got.message, level: "warning" });
    else for (const a of s.accounts ?? []) a.active = key(a) === key(to);
  });
  return true;
}

// A popup is gone: what its tasks were doing ended with it. A machine it was asking is asked
// again by the next popup, and a switch it started runs on at the machine with nobody to hear
// of it, so that machine is asked again too.
export function gone(owner) {
  for (const s of reads.values()) {
    if (s.owner !== owner) continue;
    if (s.busy || s.switching !== null) s.asked = 0;
    s.busy = false;
    s.switching = null;
    s.owner = null;
  }
}

// ---- What the popup shows -------------------------------------------------------------------

const shown = (used) => Math.round(used);
export const hot = (used) => shown(used) >= HOT;
// A limit whose window has started over since it was read is unused, and its next start unknown.
const current = (l, now) => (l.resets !== null && l.resets <= now ? { ...l, used: 0, resets: null } : l);
// What a reading still says at `now`. One cswap read well says all of it. One it kept from an
// earlier read, which may be weeks old, says only what is still running: a limit whose window
// has started over since, or may have (no reset time, and read longer ago than the window
// lasts), is left out, since the account may have been used elsewhere meanwhile.
const running = (a, l, now) => (l.resets !== null ? l.resets > now : l.span !== null && a.read !== null && now - a.read < l.span * 60000);
export const live = (a, now) => a.limits.filter((l) => !a.old || running(a, l, now)).map((l) => current(l, now));
// Which of two readings of one account says more at `now`: one with numbers, then one read
// well rather than kept from an earlier read, then the newer.
const rank = (a, now) => [live(a, now).length > 0 ? 1 : 0, a.old ? 0 : 1, a.read ?? -Infinity];
function better(x, y, now) {
  const p = rank(x, now), q = rank(y, now), i = p.findIndex((v, n) => v !== q[n]);
  return i >= 0 && p[i] > q[i];
}
// The reading of an account that says most, among those of every machine read: an account's
// usage is the account's, whichever machine's cswap read it. Null when no machine lists it.
export function best(id, now) {
  let top = null;
  for (const s of reads.values()) for (const a of s.accounts ?? []) if (key(a) === id && (!top || better(a, top, now))) top = a;
  return top;
}

// When a limit starts over: "57m" under an hour, "2h 57m" under a day, else the weekday and
// the local time, "Mon 16:00". "" when not known.
export function until(resets, now) {
  if (resets === null || resets <= now) return "";
  const m = Math.ceil((resets - now) / 60000);
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h ${m % 60}m`;
  const d = new Date(resets), two = (x) => String(x).padStart(2, "0");
  return `${DAYS[d.getDay()]} ${two(d.getHours())}:${two(d.getMinutes())}`;
}
// How much of a limit's window has passed, 0 to 1 to a thousandth, or null when that is not known.
export function pace(l, now) {
  if (!l.span || l.resets === null || l.resets <= now) return null;
  const span = l.span * 60000, k = (now - (l.resets - span)) / span;
  return k < 0 ? null : Math.round(k * 1000) / 1000;
}
// How long ago: "now" under a minute, then "5m", "3h", "2d".
export function ago(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

// An account's numbers as they are shown: { old, age, limits }, from its best reading.
function numbers(id, now) {
  const b = best(id, now), kept = b ? live(b, now) : [];
  return {
    old: Boolean(b?.old) && kept.length > 0, age: !b || !kept.length || b.read === null ? "" : ago(now - b.read),
    limits: kept.map((l) => ({ key: l.key, name: l.name, model: l.model, used: l.used, text: `${shown(l.used)}%`, hot: hot(l.used), left: until(l.resets, now), pace: pace(l, now) })),
  };
}
// What is wrong with an account's login on a machine, in a word or two: "" when nothing is.
const NOTES = { relogin_required: "log in again", no_credentials: "no login", keychain_unavailable: "keychain locked", foreign_credential: "another login", api_key: "API key" };
const note = (a) => NOTES[a.status] ?? "";
// What a click on an account of a machine would do, or why it does nothing, in a line.
function hint(a, on, s) {
  const where = named(on);
  if (a.active) return `${where} uses ${a.email}`;
  if (a.status === "relogin_required") return `cswap on ${where} needs ${a.email} logged in again: log in with it in Claude Code there, then run cswap add`;
  if (a.status === "no_credentials") return `cswap on ${where} has no login for ${a.email}`;
  if (s.switching !== null) return `${where} is switching`;
  return `Switch ${where} to ${a.email}`;
}

// How a machine stands: "reading" (asked, nothing known yet), "none" (no cswap there),
// "failed" (never answered, with why), "empty" (cswap keeps no account there) or "listed".
export function standing(on) {
  const s = state(on);
  if (s.accounts === null) return s.failed ? "failed" : "reading";
  if (s.none) return "none";
  return s.accounts.length ? "listed" : "empty";
}

// The view of one machine, at `now`: its accounts in cswap's order, each { id, number, email,
// alias, plan, active, can, switching, note, tip, age, old, limits }. `can`: a click switches
// the machine to it. Its numbers are the best any machine read (numbers()), `age` how old they
// are, and `old` that cswap could not read them now and kept them from before.
export function accountsOn(on, now = Date.now()) {
  const s = state(on);
  return (s.accounts ?? []).map((a) => ({
    id: key(a), number: a.number, email: a.email, alias: a.alias, plan: a.plan, active: a.active,
    can: usable(a) && s.switching === null, switching: s.switching === key(a),
    note: note(a), tip: hint(a, on, s), ...numbers(key(a), now),
  }));
}

// The view of every machine, at `now`: each account once, in the order the machines list them,
// this computer's first: { id, email, alias, plan, age, old, limits, places }, its numbers as
// in the view of one machine. `places` are the machines whose cswap keeps it, in Herdr's order:
// { on, name, active, can, switching, note, tip }.
export function everyone(now = Date.now()) {
  const found = new Map();
  for (const on of places()) {
    const s = state(on);
    for (const a of s.accounts ?? []) {
      const k = key(a);
      if (!found.has(k)) found.set(k, { id: k, email: a.email, alias: "", plan: "", places: [] });
      const f = found.get(k);
      f.alias ||= a.alias;
      f.plan ||= a.plan;
      f.places.push({ on, name: named(on), active: a.active, can: usable(a) && s.switching === null, switching: s.switching === k, note: note(a), tip: hint(a, on, s) });
    }
  }
  return [...found.values()].map((f) => ({ id: f.id, email: f.email, alias: f.alias, plan: f.plan, ...numbers(f.id, now), places: f.places }));
}

// The machines the view of every machine has no account of: { on, name, how, why }, `how` as
// standing() says, never "listed", and `why` cswap's or Herdr's words where it failed.
export function missing() {
  return places().map((on) => ({ on, name: named(on), how: standing(on), why: state(on).failed ?? "" })).filter((m) => m.how !== "listed");
}
// Whether any machine of a view is being asked or switched.
export const working = (view) => (view === "all" ? places() : [shownOn()]).some((m) => state(m).busy || state(m).switching !== null);
