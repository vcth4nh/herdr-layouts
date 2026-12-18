// The agents' plan usage (usage.js): reading the five records and whose they are, the program
// that prints them on each machine (its sh and its PowerShell held word for word, the sh one run
// for real under dash and /bin/sh against a home of its own), folding what was read into
// accounts, the bar's looks, its one pill, and the popup of the details.
// Every email and id here is made up.
// Run: ACTIVE=sp2 sh logic/run.sh usage-test.mjs
// The clock is the test's own, a Sunday at noon (UTC), and the local time zone is UTC unless a
// check says otherwise. The test answers for every program started (globalThis.__exec).
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync, utimesSync, chmodSync, readFileSync } from "node:fs";
import path from "node:path";
import { Usage, AGENTS, HOT, EVERY, SOON, WAIT, ASK_WAIT, ASK_EVERY, ASK_SOON, ASK_REST, FRESH, SH, PS, AGY_SH, AGY_PS, fromAgy, fromClaude, reads, parse, whose, fromStatusline, fromCcstatusline, fromCodex, foldLimits, keep, accounts, current, look, hurry, meters, gauge, details, pace, until, spanName, programOf, everything } from "./usage.mjs";
import { Bar } from "./bar.mjs";
import { textWidth } from "./ui.mjs";
import { byId, walk } from "./kit-stub.mjs";
import { CALLS, SHARED, TEXTS, ASKS, theme, spaces, panes } from "./herdr-fake.mjs";

process.env.TZ = "UTC";
let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
const real = Date.now;
const S = 1000, M = 60 * S, H = 60 * M, D = 24 * H;
const NOON = Date.UTC(2026, 11, 6, 12, 0, 0); // a Sunday
let clock = NOON;
Date.now = () => clock;
const timers = [];
const task = (o) => { const x = { ...o, cancelled: false, cancel() { x.cancelled = true; } }; timers.push(x); return x; };
let stopped = 0, notified = 0;
const cx = {
  notify() { notified += 1; }, stop_propagation() { stopped += 1; }, spawn(fn) { return Promise.resolve().then(() => fn(cx)); },
  timer: { every(ms, fn) { return task({ ms, fn, every: true }); }, after(ms, fn) { return task({ ms, fn }); } }, focus_handle: () => ({ focus() {} }),
};
const fire = (ms) => { for (const t of [...timers]) if (t.ms === ms && !t.cancelled) t.fn(cx); };
const tick = () => new Promise((r) => setTimeout(r, 5));
const t = theme();
const text = (node) => { const out = []; const go = (n) => { for (const c of n.children) { if (typeof c === "string") out.push(c); else if (c?.__node) go(c.__node); } }; go(node); return out.join(" | "); };

// Records as the agents' tools write them, with times from the test's clock.
const secs = (ms) => Math.round((clock + ms) / 1000);
const isoIn = (ms) => new Date(clock + ms).toISOString().replace(/\.(\d{3})Z$/, ".$1123+00:00"); // six digits of a fraction, as ccstatusline writes
const statusline = (five, week, fiveIn = 57 * M, weekIn = 28 * H) => JSON.stringify({ session_id: "s-1", model: { id: "m" }, rate_limits: { five_hour: { used_percentage: five, resets_at: secs(fiveIn) }, seven_day: { used_percentage: week, resets_at: secs(weekIn) } } });
const ccstatus = (o = {}) => JSON.stringify({ sessionUsage: 9, sessionResetAt: isoIn(57 * M), weeklyUsage: 92, weeklyResetAt: isoIn(28 * H), extraUsageEnabled: false, weeklySonnetUsage: 0, weeklyOpusUsage: 0, fableUsage: 81, fableResetAt: isoIn(28 * H), tokenHash: "0f0f", ...o });
const codexLine = (primary, secondary = null, ago = 0) => JSON.stringify({ timestamp: new Date(clock - ago).toISOString(), type: "event_msg", payload: { type: "token_count", info: { total: 1 }, rate_limits: { limit_id: "codex", limit_name: null, primary, secondary, credits: { has_credits: false, unlimited: false, balance: "0" }, individual_limit: null, spend_control_reached: null, plan_type: "pro", rate_limit_reached_type: null } } });
const win = (used, minutes, resetsIn) => ({ used_percent: used, window_minutes: minutes, ...(resetsIn === undefined ? {} : { resets_at: secs(resetsIn) }) });
// A line about one model's bucket, or with another limit_id, as newer Codex writes them.
const bucket = (id, name, primary, secondary = null, ago = 0) => JSON.stringify({ timestamp: new Date(clock - ago).toISOString(), type: "event_msg", payload: { type: "token_count", rate_limits: { limit_id: id, limit_name: name, primary, secondary } } });
// What the program prints: a marker line and the record, for each [kind, age in seconds, record,
// the account the record says made it]. A Codex marker always has its third word, though empty.
const printed = (...records) => records.map(([kind, age, body, made]) => `\n@@${kind} ${age}${kind === "codex" || made ? ` ${made ?? ""}` : ""}\n${body}\n`).join("");
// And whose an agent's login is: its email and its id, each on a line.
const login = (agent, email, id = "") => `\n@@who ${agent}\n${email}\n${id}\n`;
const DANA = "dana@example.com", LEE = "lee@example.org", SAM = "sam@example.net";
// Puts a project of `machine` on show ("" for this computer), as a click in the rail does. The
// tab on show is then Claude Code's on this computer, bravo and foxtrot, and Codex's on alpha.
const HOME = spaces().find((x) => x.active);
// The fake app has projects on this computer, alpha, bravo and foxtrot.
const showOn = (machine) => {
  const to = machine === "" ? HOME : spaces().find((x) => x.machine === machine);
  if (!to) throw new Error(`no project on ${machine}`);
  for (const x of spaces()) x.active = x === to;
};
const L = (key, name, span, used, resets, model = null, extra = {}) => ({ key, name, span, used, resets, model, ...extra });
// Claude Code's answer to its own /usage, the line of its stream-json output that holds the
// usage_report, as Claude Code 2.1.337 printed it.
const CLAUDE_LINE = '{"type":"assistant","local_command_run":true,"usage_report":{"session":{},"rate_limits":{"limits":[{"kind":"session","group":"session","percent":43,"resets_at":"2026-12-07T01:09:59.633963+00:00","scope":null,"severity":"normal","is_active":false},{"kind":"weekly_all","group":"weekly","percent":97,"resets_at":"2026-12-07T15:59:59.633978+00:00","scope":null,"severity":"critical","is_active":true},{"kind":"weekly_scoped","group":"weekly","percent":83,"resets_at":"2026-12-07T15:59:59.634080+00:00","scope":{"model":{"display_name":"Fable"},"surface":null},"severity":"warning","is_active":false}],"extra_usage":{"is_enabled":false}}}}';
const claudeAsked = (o) => JSON.stringify({ type: "assistant", local_command_run: true, usage_report: { session: {}, rate_limits: o } });
const agyReport = (groups) => JSON.stringify({ status: "SUCCESS", usage: { total_tokens: 0 }, command: { name: "usage", data: { groups } } });
const agySays = (left = 0.15) => agyReport([
  { name: "Gemini Models", buckets: [
    { id: "gemini-weekly", window: "weekly", remaining_fraction: left, reset_time: isoIn(3 * D) },
    { id: "gemini-5h", window: "5h", remaining_fraction: 1 },
  ] },
  { name: "Claude and GPT models", buckets: [
    { id: "3p-weekly", window: "weekly", remaining_fraction: 0.75, reset_time: isoIn(4 * D) },
    { id: "3p-5h", window: "5h", remaining_fraction: 0.625, reset_time: isoIn(H) },
  ] },
]);
const brief = (r) => r && [r.agent, r.limits.map((l) => [l.key, l.used, l.resets === null ? null : (l.resets - clock) / M]), r.at === null ? null : (r.at - clock) / S];

// ---- The records -----------------------------------------------------------------------------
{
  // Claude Code's status line data, whole or only its rate_limits, as the docs show it.
  const doc = '{ "rate_limits": { "five_hour": { "used_percentage": 9, "resets_at": 1796605800 }, "seven_day": { "used_percentage": 92, "resets_at": 1796659200 } } }';
  eq(fromStatusline(doc, 5), { agent: "claude", limits: [L("5h", "5 hours", 300, 9, 1796605800000), L("week", "Week", 10080, 92, 1796659200000)], at: 5 }, "the status line data: the 5 hours and the week, each a percent and when it starts over, in ms");
  eq(fromStatusline(JSON.stringify(JSON.parse(doc).rate_limits), 5), fromStatusline(doc, 5), "only its rate_limits reads the same");
  eq(brief(fromStatusline(statusline(9, 92))), ["claude", [["5h", 9, 57], ["week", 92, 28 * 60]], null], "the whole record, with its other keys, and no time when none is given");
  eq(brief(fromStatusline('{"rate_limits":{"seven_day":{"used_percentage":40}}}')), ["claude", [["week", 40, null]], null], "one window only, and no reset time: none");
  eq(brief(fromStatusline('{"rate_limits":{"five_hour":{"used_percentage":130,"resets_at":1},"seven_day":{"used_percentage":-4}}}')), ["claude", [["5h", 100, (1000 - clock) / M], ["week", 0, null]], null], "a percent is kept within 0 and 100");
  eq(brief(fromStatusline('{"rate_limits":{"five_hour":{"used_percentage":"9"},"seven_day":{"used_percentage":12.5}}}')), ["claude", [["week", 12.5, null]], null], "a percent that is no number is dropped");
  eq(brief(fromStatusline('{"rate_limits":{"five_hour":{"used_percentage":1796605800},"seven_day":{"used_percentage":1000}}}')), ["claude", [["week", 100, null]], null], "a time in place of a percent (above 1000) is no percent and is dropped; 1000 is still kept, at 100");
  eq(fromStatusline('{"rate_limits":{"five_hour":{"used_percentage":1000.5}}}'), null, "a reading whose only percent is none is none");
  for (const [said, what] of [['{"session_id":"s","model":{}}', "no rate_limits"], ['{"rate_limits":null}', "rate_limits null"], ['{"rate_limits":{}}', "no window in it"], ['{"rate_limits":{"five_hour":{"used_percentage":9', "caught half-written"], ["", "empty"], ["[1,2]", "a list"], ["42", "a number"]]) {
    eq(fromStatusline(said, 5), null, `the status line data: ${what} is no reading`);
  }

  // ccstatusline's cache, as ccstatusline 2.2.29 writes it.
  const cc = '{"sessionUsage":9,"sessionResetAt":"2026-12-07T01:10:00.070496+00:00","weeklyUsage":92,"weeklyResetAt":"2026-12-07T16:00:00.070517+00:00","extraUsageEnabled":false,"weeklySonnetUsage":0,"weeklyOpusUsage":0,"fableUsage":81,"fableResetAt":"2026-12-07T16:00:00.070660+00:00","tokenHash":"abc"}';
  eq(fromCcstatusline(cc, 7), { agent: "claude", limits: [
    L("5h", "5 hours", 300, 9, Date.UTC(2026, 11, 7, 1, 10, 0, 70)), L("week", "Week", 10080, 92, Date.UTC(2026, 11, 7, 16, 0, 0, 70)), L("week:Fable", "Fable", 10080, 81, Date.UTC(2026, 11, 7, 16, 0, 0, 70), "Fable"),
  ], at: 7 }, "ccstatusline: the session is the 5 hours, the weekly the week, and Fable a model's own week; Opus and Sonnet at 0 with no time of their own are left out, and the times keep their milliseconds");
  eq(brief(fromCcstatusline(ccstatus({ weeklyOpusUsage: 12, weeklySonnetUsage: 0, sonnetResetAt: isoIn(D) }))), ["claude", [["5h", 9, 57], ["week", 92, 28 * 60], ["week:Fable", 81, 28 * 60], ["week:Opus", 12, 28 * 60]], null],
    "a model's week without a time of its own takes the week's, and one at 0 is still left out with a time that is not its own");
  eq(fromCcstatusline(ccstatus({ weeklyOpusUsage: 3 })).limits.find((l) => l.model === "Opus").name, "Opus", "weeklyOpusUsage is Opus");
  eq(fromCcstatusline(ccstatus({ weeklySonnetUsage: 0, weeklySonnetResetAt: isoIn(3 * D) })).limits.find((l) => l.model === "Sonnet")?.used, 0, "a model at 0 with a time of its own is kept");
  eq(fromCcstatusline(ccstatus({ extraUsage: 55, extraUsageSpent: 3 })).limits.map((l) => l.key), ["5h", "week", "week:Fable"], "extra… is not a model");
  eq(brief(fromCcstatusline('{"weeklyUsage":33}')), ["claude", [["week", 33, null]], null], "only the week, with no time");
  eq(brief(fromCcstatusline('{"sessionUsage":"9","weeklyUsage":null,"fableUsage":7,"fableResetAt":"not a time"}')), ["claude", [["week:Fable", 7, null]], null], "what is no number is dropped, and a time that is none is no time");
  for (const [said, what] of [['{"sessionUsage":9,"weeklyUs', "caught half-written"], ["[]", "a list"], ['{"tokenHash":"x"}', "no usage in it"], ["", "empty"]]) eq(fromCcstatusline(said), null, `ccstatusline: ${what} is no reading`);

  // Codex's session line, as codex-cli 0.174.0 writes it.
  const cl = '{"timestamp":"2026-12-06T15:50:19.475Z","type":"event_msg","payload":{"type":"token_count","info":{},"rate_limits":{"limit_id":"codex","limit_name":null,"primary":{"used_percent":4.0,"window_minutes":10080,"resets_at":1796889659},"secondary":null,"credits":{"has_credits":false,"unlimited":false,"balance":"0"},"individual_limit":null,"spend_control_reached":null,"plan_type":"pro","rate_limit_reached_type":null}}}';
  eq(fromCodex(cl, 9), { agent: "codex", limits: [L("week", "Week", 10080, 4, 1796889659000, null, { at: Date.UTC(2026, 11, 6, 15, 50, 19, 475) })], at: Date.UTC(2026, 11, 6, 15, 50, 19, 475) }, "Codex: a week, true at the line's own time, which its limit carries");
  eq(brief(fromCodex(codexLine(win(140, 300, H), win(1796605800, 10080, D)))), ["codex", [["5h", 100, 60]], 0], "a percent past 100 (Codex says one can be) is 100, and a time in its place is none");
  eq(brief(fromCodex(codexLine(win(31, 300, 2 * H), win(12, 10080, 3 * D), 0))), ["codex", [["5h", 31, 120], ["week", 12, 3 * 1440]], 0], "a primary of 5 hours and a secondary of a week");
  eq(fromCodex(codexLine(win(5, 180, H), win(6, 2880))).limits.map((l) => [l.key, l.name, l.span, l.resets === null]), [["180m", "3 hours", 180, false], ["2880m", "2 days", 2880, true]], "other windows are named by their length, and one without a time has none");
  eq(brief(fromCodex(codexLine({ used_percent: 50 }, win(6, 10080, D)))), ["codex", [["week", 6, 1440]], 0], "a window that does not say how long it is is left out");
  const noStamp = JSON.parse(codexLine(win(7, 10080, D)));
  delete noStamp.timestamp;
  eq(fromCodex(JSON.stringify(noStamp), 11)?.at, 11, "a line without a time of its own takes its file's");
  // Its lines are about the plan (limit_id codex, or none before Codex 0.100) or one model.
  const plan = codexLine(win(31, 300, 2 * H), win(12, 10080, 3 * D), 10 * M);
  const spark = bucket("codex_bengalfox", "GPT-5.3-Codex-Spark", win(40, 300, H), win(8, 10080, 2 * D), 2 * M);
  let r = fromCodex([plan, spark].join("\n"), 5);
  eq(r.limits.map((l) => [l.key, l.name, l.model, l.used, (l.at - clock) / M]), [["5h", "5 hours", null, 31, -10], ["week", "Week", null, 12, -10], ["5h:GPT-5.3-Codex-Spark", "GPT-5.3-Codex-Spark 5h", "GPT-5.3-Codex-Spark", 40, -2], ["week:GPT-5.3-Codex-Spark", "GPT-5.3-Codex-Spark", "GPT-5.3-Codex-Spark", 8, -2]],
    "a model's bucket as the last line: the plan's windows from the line before it, the model's as limits of its own, its 5 hours told from its week, each as new as its own line");
  eq((r.at - clock) / M, -2, "the reading is as new as its newest line");
  r = fromCodex([codexLine(win(20, 300, H), null, 30 * M), plan, bucket("codex", null, null, null, 5 * M), bucket("x_other", null, win(3, 10080, D), null, 4 * M), bucket("x_other", "Other", win(9, 10080, D), null, 1 * M)].join("\n"));
  eq(r.limits.map((l) => [l.key, l.used]), [["5h", 31], ["week", 12], ["week:Other", 9]], "the plan's newest line that says something (both windows null says nothing), and each model's own newest line");
  eq(fromCodex(bucket("x_other", null, win(3, 10080, D))).limits.map((l) => [l.key, l.name]), [["week:x_other", "x_other"]], "a model with no name of its own is called by its id");
  eq(fromCodex([plan, bucket(null, null, win(77, 300, H))].join("\n")).limits.map((l) => l.used), [77], "a line with no limit_id (Codex before 0.100) is the plan's");
  eq(brief(fromCodex(["not a line", spark].join("\n"))), ["codex", [["5h:GPT-5.3-Codex-Spark", 40, 60], ["week:GPT-5.3-Codex-Spark", 8, 2 * 1440]], -120], "only a model's lines: its limits, and a line that is no JSON is passed over");
  // The older way of saying when a window starts over: in so many seconds from the line's time.
  const older = JSON.stringify({ timestamp: new Date(clock - 10 * M).toISOString(), type: "event_msg", payload: { type: "token_count", rate_limits: { primary: { used_percent: 15, window_minutes: 300, resets_in_seconds: 3600 }, secondary: { used_percent: 3, window_minutes: 10080, resets_in_seconds: 86400, resets_at: secs(2 * D) } } } });
  eq(brief(fromCodex(older)), ["codex", [["5h", 15, 50], ["week", 3, 2 * 1440]], -600], "resets_in_seconds counts from the line's own time; resets_at is taken first");
  for (const [said, what] of [[codexLine(null, null), "no window"], ['{"type":"event_msg","payload":{"type":"token_count","rate_limits":null}}', "rate_limits null"], ['{"type":"event_msg","payload":{"type":"token_count","info":{}}}', "no rate_limits"], [cl.slice(0, 120), "cut off"], ["", "empty"]]) eq(fromCodex(said, 1), null, `Codex: ${what} is no reading`);

  // Claude Code's own answer: rows by their kind, never by their words.
  eq(fromClaude(CLAUDE_LINE, 13), { agent: "claude", limits: [L("5h", "5 hours", 300, 43, Date.UTC(2026, 11, 7, 1, 9, 59, 633)), L("week", "Week", 10080, 97, Date.UTC(2026, 11, 7, 15, 59, 59, 633)), L("week:Fable", "Fable", 10080, 83, Date.UTC(2026, 11, 7, 15, 59, 59, 634), "Fable")], at: 13 },
    "Claude Code's answer: session is the 5 hours, weekly_all the week, weekly_scoped its model's week, true when it was asked");
  eq(fromClaude(['{"type":"system","subtype":"init"}', CLAUDE_LINE, '{"type":"result","num_turns":0,"total_cost_usd":0}'].join("\n"), 1)?.limits.length, 3, "its line among the others it prints");
  eq(fromClaude(claudeAsked(null), 1), null, "rate_limits null: no reading");
  eq(fromClaude(JSON.stringify({ type: "assistant", usage_report: { session: {} } }), 1), null, "rate_limits missing: none");
  eq(fromClaude(claudeAsked({ limits: [{ kind: "monthly_credits", group: "x", percent: 50, resets_at: null }, { kind: "session", percent: 7, resets_at: null }] }), 1)?.limits.map((l) => [l.key, l.used, l.resets]), [["5h", 7, null]], "a kind it does not know is left out, and a row without a time has none");
  eq(fromClaude(claudeAsked({ limits: [{ kind: "weekly_scoped", percent: 50, resets_at: null, scope: { model: null } }, { kind: "weekly_scoped", percent: 60, resets_at: null, scope: null }, { kind: "weekly_all", percent: 1796605800, resets_at: null }] }), 1), null, "a scoped row without a model's name is left out, and so is a percent that is a time");
  eq([fromClaude("", 1), fromClaude(CLAUDE_LINE.slice(0, 90), 1)], [null, null], "nothing, or a line cut off: none");
  eq(parse(printed(["claude", 0, CLAUDE_LINE]), clock).map((r) => [r.from, r.agent, r.at === clock]), [["claude", "claude", true]], "after its marker it is the claude record, as new as the read");
  eq(brief(fromAgy(agySays(), clock)), ["antigravity", [
    ["5h:Claude and GPT models", 37.5, 60], ["week:Claude and GPT models", 25, 4 * 1440],
    ["5h:Gemini Models", 0, null], ["week:Gemini Models", 85, 3 * 1440],
  ], 0], "Antigravity reports fractions left, with each group's own five hours and week");
  eq(fromAgy(agySays(0)).limits.at(-1).used, 100, "zero left is a full meter");
  const partial = agyReport([null, { name: "No limits" }, { name: "All Models", buckets: [
    null, { window: "weekly", remaining_fraction: -1 }, { window: "5h", remaining_fraction: "0" },
    { window: "5h", remaining_fraction: 1.1 }, { window: "5h", remaining_count: 1 },
    { name: "Model A", remaining_fraction: 1, reset_time: "1970-01-01T00:00:00Z" },
    { name: "Model B", remaining_fraction: 0.5, reset_time: "invalid" },
  ] }]);
  eq(fromAgy(partial).limits.map((l) => [l.name, l.span, l.used, l.resets]),
    [["Model A", null, 0, null], ["Model B", null, 50, null]], "named limits without a span, no reset for epoch or nonsense, invalid fractions and counts skipped");
  for (const bad of ["", "{", "null", '{"usage":{"total_tokens":0}}', agyReport([]), agySays().replace("SUCCESS", "ERROR")]) {
    eq(fromAgy(bad), null, "no reading from a failed or empty agy report");
  }
  eq([300, 10080, 180, 60, 2880, 1440, 90, 1].map(spanName), ["5 hours", "Week", "3 hours", "1 hour", "2 days", "1 day", "90 minutes", "1 minute"], "windows named by their length");
}

// ---- What the program prints, read -------------------------------------------------------------
{
  const out = printed(["statusline", 120, statusline(9, 92)], ["ccstatusline", 300, ccstatus()], ["codex", 60, codexLine(win(4, 10080, 3 * D), null, 45 * S)]);
  const got = parse(out, clock);
  eq(got.map((r) => [r.from, r.agent, (r.at - clock) / S]), [["statusline", "claude", -120], ["ccstatusline", "claude", -300], ["codex", "codex", -45]], "each marker's record, its time its file's age before now, or Codex's line's own");
  eq(parse("", clock), [], "nothing printed: nothing read");
  eq(parse("\n@@statusline \n" + statusline(9, 92) + "\n", clock)[0].at, null, "a file whose age can't be told: no time");
  eq(parse(printed(["statusline", 5, '{"rate_limits":{"five_hour":{"used_perc'], ["codex", 6, codexLine(win(4, 10080, D))]), clock).map((r) => r.from), ["codex"], "a record caught half-written is none, and the next one still counts");
  eq(parse("junk before\n@@nonsense 4\n{}\n@@codex 6\n" + codexLine(win(4, 10080, D)) + "\n", clock).map((r) => r.from), ["codex"], "lines before the first marker, and a marker of no known kind, are nothing");
  eq(parse(out.replace(/\n/g, "\r\n"), clock).length, 3, "lines that end in CR LF read the same");
  eq(parse("\n@@ccstatusline 2\n{\n  \"weeklyUsage\": 50\n}\n", clock)[0].limits[0].used, 50, "a record over several lines");
  // Whose each reading is: the login printed after "@@who" for its agent, and for a Codex record
  // the account its session file says made it, the third word of its marker.
  const who = (said) => parse(said, clock).map((r) => [r.from, r.who]);
  const cx7 = (made) => printed(["codex", 60, codexLine(win(4, 10080, D)), made]);
  eq(who(out), [["statusline", null], ["ccstatusline", null], ["codex", null]], "nothing says whose: no reading has a who");
  eq(who(login("codex", LEE, "acct-7") + out + login("claude", DANA, "org-1")), [["statusline", { email: DANA, id: "org-1" }], ["ccstatusline", { email: DANA, id: "org-1" }], ["codex", { email: LEE, id: "acct-7" }]],
    "each reading is its agent's login's, wherever in the output that was printed");
  eq(who(cx7("acct-7") + login("codex", LEE, "acct-7")), [["codex", { email: LEE, id: "acct-7" }]], "a Codex record made by the account logged in: its email");
  eq(who(cx7("acct-9") + login("codex", LEE, "acct-7")), [["codex", { email: null, id: "acct-9" }]], "one made by another account than the one logged in now: that account, with no email");
  eq(who(cx7("acct-9")), [["codex", { email: null, id: "acct-9" }]], "no login read: the account that made it");
  eq(who(cx7("acct-9") + login("codex", LEE)), [["codex", { email: LEE, id: "acct-9" }]], "a login with no id: its email stands for the record's account");
  eq(who(cx7("acct-9") + login("claude", DANA, "org-1")), [["codex", { email: null, id: "acct-9" }]], "the other agent's login says nothing of it");
  eq(who(login("claude", "not an email", "org-1") + login("codex", "", "acct-7") + out).map((x) => x[1]), [null, null, null], "what is no email is no login");
  eq(who(login("claude", DANA, "an id with spaces") + printed(["statusline", 5, statusline(9, 92)])), [["statusline", { email: DANA, id: null }]], "an id that is no word is none");
  eq(who((login("claude", DANA, "org-1") + printed(["statusline", 5, statusline(9, 92)])).replace(/\n/g, "\r\n")), [["statusline", { email: DANA, id: "org-1" }]], "lines that end in CR LF read the same");
  const noAge = parse(printed(["codex", "", codexLine(win(4, 10080, D), null, 45 * S), "acct-9"]), clock)[0];
  eq([noAge.who, (noAge.at - clock) / S], [{ email: null, id: "acct-9" }, -45], "a Codex marker with no age still has its account");
  ok(!("made" in parse(cx7("acct-9"), clock)[0]), "(a reading keeps only whose it is)");
  eq([whose(null, null), whose("a", null), whose(null, { email: DANA, id: "b" }), whose("a", { email: DANA, id: "b" }), whose("b", { email: DANA, id: "b" }), whose("a", { email: DANA, id: null })],
    [null, { email: null, id: "a" }, { email: DANA, id: "b" }, { email: null, id: "a" }, { email: DANA, id: "b" }, { email: DANA, id: "a" }], "whose(): the record's own account before the login's, and the login's email only for its own account");
}

// ---- A window that has started over ------------------------------------------------------------
{
  const l = L("5h", "5 hours", 300, 70, clock + M);
  eq([current(l, clock), current(l, clock + M), current(L("week", "Week", 10080, 7, null), clock)], [l, { ...l, used: 0, resets: null }, L("week", "Week", 10080, 7, null)], "a window whose time has come reads 0 with no time; one without a time stays as it was");
  const r = { agent: "claude", from: "statusline", on: "", at: clock, limits: [L("5h", "5 hours", 300, 70, clock + M), L("week", "Week", 10080, 40, clock + 3 * D)] };
  eq(accounts([r], clock)[0].limits.map((x) => x.used), [70, 40], "as read");
  eq(accounts([r], clock + 2 * M)[0].limits.map((x) => [x.used, x.resets]), [[0, null], [40, clock + 3 * D]], "drawn two minutes later, from the time then: the 5 hours has started over");
  eq(r.limits[0].used, 70, "what was read is left as it was");
}

// ---- Folding readings together -----------------------------------------------------------------
{
  const W = clock + 28 * H, F = clock + 57 * M;
  const rd = (on, from, at, limits, agent = "claude") => ({ agent, from, on, at, limits });
  // One account on two machines, from two records: one meter, each limit at its highest.
  const here1 = rd("", "ccstatusline", clock - 2 * M, [L("5h", "5 hours", 300, 9, F), L("week", "Week", 10080, 92, W), L("week:Fable", "Fable", 10080, 81, W, "Fable")]);
  const there1 = rd("alpha", "statusline", clock - 5 * M, [L("5h", "5 hours", 300, 12, F + 30 * S), L("week", "Week", 10080, 90, W + 50 * S)]);
  let a = accounts([there1, here1], clock);
  eq(a.map((x) => [x.agent, x.machines, x.limits.map((l) => [l.key, l.used]), (x.at - clock) / M]), [["claude", ["", "alpha"], [["5h", 9], ["week", 92], ["week:Fable", 81]], -2]],
    "the same account read on two machines (its times a few seconds apart) is one, this computer first, as new as its newest record: a capture older than ccstatusline's record does not count, though higher");
  // Which of two readings is right.
  const two = (x, y) => accounts([x, y], clock)[0].limits.find((l) => l.key === "5h").used;
  const cap = (at, used) => rd("alpha", "statusline", at, [L("5h", "5 hours", 300, used, F), L("week", "Week", 10080, 50, W)]);
  const rec = (on, from, at, used) => rd(on, from, at, [L("5h", "5 hours", 300, used, F), L("week", "Week", 10080, 50, W)]);
  eq([two(rec("", "ccstatusline", clock - 2 * M, 30), cap(clock - M, 40)), two(rec("", "ccstatusline", clock - 2 * M, 30), cap(clock - M, 20)), two(rec("", "ccstatusline", clock - 2 * M, 30), cap(clock - 3 * M, 40))], [40, 30, 30],
    "a capture against a record true at its time: it counts when it is newer and higher, never to lower one, and not when it is older");
  eq([two(rec("", "ccstatusline", clock - H, 60), rec("bravo", "ccstatusline", clock - M, 25)), two(rec("", "ccstatusline", clock - M, 25), rec("bravo", "ccstatusline", clock - H, 60))], [25, 25],
    "two records true at their time: the newer is right, lower too (usage reset in the middle of the week)");
  eq([two(rec("", "ccstatusline", null, 60), rec("bravo", "ccstatusline", clock - H, 25)), two(rec("", "ccstatusline", null, 60), cap(clock - H, 70))], [25, 70], "a record whose time is not known is the oldest");
  eq([two(cap(clock - H, 60), cap(clock - M, 25)), two(cap(clock - M, 25), cap(clock - H, 60))], [60, 60], "two captures: the higher, whichever is newer");
  const cx1 = rd("", "codex", clock - H, [L("week", "Week", 10080, 70, W, null, { at: clock - H })], "codex"), cx2 = rd("bravo", "codex", clock - 9 * M, [L("week", "Week", 10080, 40, W, null, { at: clock - 9 * M })], "codex");
  eq(accounts([cx1, cx2], clock)[0].limits.map((l) => l.used), [40], "Codex's lines, the same: the newer");
  // On one machine a new read of a record true at its time replaces the old one whole.
  const ccOld = rd("", "ccstatusline", clock - H, [L("5h", "5 hours", 300, 60, F), L("week", "Week", 10080, 70, W), L("week:Fable", "Fable", 10080, 50, W, "Fable")]);
  const ccNew = rd("", "ccstatusline", clock, [L("5h", "5 hours", 300, 20, F), L("week", "Week", 10080, 71, W)]);
  eq(keep(ccOld, ccNew, clock), ccNew, "on one machine, ccstatusline read again: the new read replaces the old one whole, lower and with fewer limits");
  eq(keep(cx1, cx2, clock), cx2, "and Codex's");
  // An older snapshot after a newer one, on one machine: what an idle session writes changes nothing.
  const newer = rd("", "statusline", clock - M, [L("5h", "5 hours", 300, 30, F), L("week", "Week", 10080, 50, W)]);
  const older = rd("", "statusline", clock, [L("5h", "5 hours", 300, 25, F), L("week", "Week", 10080, 48, W)]);
  const kept = keep(newer, older, clock);
  eq([kept.limits.map((l) => l.used), kept.at], [[30, 50], clock], "an older snapshot read after a newer one: the percents stay, the record is as new as the last");
  eq(keep(null, older, clock), older, "the first read is kept as it is");
  // A new week replaces the old one.
  const lastWeek = rd("", "statusline", clock - 3 * H, [L("5h", "5 hours", 300, 80, clock - 2 * H), L("week", "Week", 10080, 97, clock - H)]);
  const thisWeek = rd("", "statusline", clock, [L("5h", "5 hours", 300, 4, clock + 4 * H), L("week", "Week", 10080, 3, clock - H + 7 * D)]);
  eq(keep(lastWeek, thisWeek, clock).limits.map((l) => l.used), [4, 3], "on one machine, a new week replaces the old one");
  const busyWeek = rd("", "statusline", clock - H, [L("5h", "5 hours", 300, 60, clock + 2 * H), L("week", "Week", 10080, 70, W)]);
  const nextWeek = rd("", "statusline", clock, [L("5h", "5 hours", 300, 2, clock + 4 * H), L("week", "Week", 10080, 1, W + 7 * D)]);
  eq(keep(busyWeek, nextWeek, clock).limits.map((l) => l.used), [2, 1], "even before the old one's time has come: another week is what was read last");
  eq(accounts([lastWeek, thisWeek], clock).map((x) => x.limits.map((l) => l.used)), [[4, 3]], "across machines too: one whose week has started over is left out beside one still running");
  eq(foldLimits([L("5h", "5 hours", 300, 80, clock + H)], [L("5h", "5 hours", 300, 5, clock + 6 * H)]).map((l) => l.used), [5], "a later window replaces the one kept, whatever its percent");
  eq(foldLimits([L("5h", "5 hours", 300, 5, clock + 6 * H)], [L("5h", "5 hours", 300, 80, clock + H)]).map((l) => l.used), [5], "an earlier one does not");
  eq(foldLimits([L("week", "Week", 10080, 50, null)], [L("week", "Week", 10080, 40, null)]).map((l) => l.used), [50], "two without a time are one window");
  eq(foldLimits([L("week", "Week", 10080, 60, null)], [L("week", "Week", 10080, 40, W)]).map((l) => [l.used, l.resets]), [[40, W]], "a known time replaces none");
  eq(foldLimits([L("week:Fable", "Fable", 10080, 1, W, "Fable"), L("week", "Week", 10080, 2, W), L("5h", "5 hours", 300, 3, F), L("180m", "3 hours", 180, 4, F)]).map((l) => l.key), ["180m", "5h", "week", "week:Fable"], "listed by length, a model after the week for all");
  // Two accounts: their weeks start over days apart.
  const other = rd("bravo", "statusline", clock - 40 * M, [L("5h", "5 hours", 300, 30, clock + 3 * H), L("week", "Week", 10080, 15, clock + 4 * D)]);
  a = accounts([other, here1], clock);
  eq(a.map((x) => [x.machines, x.limits.find((l) => l.key === "week").used]), [[[""], 92], [["bravo"], 15]], "two accounts, the one with the newest record first");
  a = accounts([other, rd("", "codex", clock - H, [L("week", "Week", 10080, 4, clock + 5 * D)], "codex"), here1], clock);
  eq(a.map((x) => x.agent), ["claude", "claude", "codex"], "by agent, Claude Code first");
  // A reading left out, and one shown at 0.
  const gone = rd("charlie", "statusline", clock - 2 * D, [L("5h", "5 hours", 300, 99, clock - D), L("week", "Week", 10080, 99, clock - H)]);
  eq(accounts([gone, here1], clock).map((x) => x.machines), [[""]], "a reading none of whose windows still runs is left out beside one that does");
  eq(accounts([gone], clock).map((x) => [x.machines, x.limits.map((l) => [l.used, l.resets])]), [[["charlie"], [[0, null], [0, null]]]], "alone, it is shown at 0");
  // A reading that tells nothing of its account (no time known) joins the newest one.
  const blind = rd("foxtrot", "statusline", clock - 9 * M, [L("5h", "5 hours", 300, 44, null)]);
  eq(accounts([other, here1, blind], clock).map((x) => [x.machines, x.limits.find((l) => l.key === "5h").used]), [[[""], 9], [["foxtrot"], 44], [["bravo"], 30]], "a live reading with no time tells nothing of its account and joins no other: an account of its own, for its machine");
  eq(accounts([blind], clock).map((x) => x.limits.map((l) => l.used)), [[44]], "alone, the same");
  const blind2 = rd("charlie", "statusline", clock - 8 * M, [L("5h", "5 hours", 300, 21, null)]), blind3 = rd("foxtrot", "ccstatusline", clock - 7 * M, [L("week", "Week", 10080, 3, null)]);
  eq(accounts([blind, blind2, blind3], clock).map((x) => [x.machines, x.limits.map((l) => l.used)]), [[["foxtrot"], [44, 3]], [["charlie"], [21]]], "two machines' readings with no time: two accounts; one machine's are one");
  // A cache a month old, as has been seen: no sessionResetAt, and its week and Fable started over five weeks ago.
  const month = (on) => rd(on, "ccstatusline", clock - 40 * D, fromCcstatusline(JSON.stringify({ sessionUsage: 0, weeklyUsage: 14, weeklyResetAt: isoIn(-35 * D), extraUsageEnabled: false, weeklySonnetUsage: 0, weeklyOpusUsage: 0, fableUsage: 21, fableResetAt: isoIn(-35 * D) })).limits);
  eq(month("alpha").limits.map((l) => [l.key, l.resets === null]), [["5h", true], ["week", false], ["week:Fable", false]], "(its 5 hours has no time, its week and Fable have one, long past)");
  eq(accounts([month("alpha"), month("bravo"), here1], clock).map((x) => [x.machines, x.limits.find((l) => l.key === "week").used]), [[[""], 92]], "dead beside a live reading elsewhere: left out, not joined to it, though its 5 hours has no time");
  eq(accounts([month("alpha"), month("bravo")], clock).map((x) => [x.machines, x.limits.map((l) => [l.key, l.used])]), [[["alpha"], [["5h", 0], ["week", 0], ["week:Fable", 0]]], [["bravo"], [["5h", 0], ["week", 0], ["week:Fable", 0]]]], "only dead readings: shown, at 0, each machine's by itself, as nothing tells they are one account");
  eq(accounts([], clock), [], "nothing read: no account");
  // Accounts told by whose their readings are.
  const W1 = { email: DANA, id: "org-1" }, W2 = { email: LEE, id: "org-2" }, C7 = { email: LEE, id: "acct-7" };
  const by = (r, who) => ({ ...r, who });
  const wk = (on, from, at, used, resets, who, agent = "claude") => by(rd(on, from, at, [L("week", "Week", 10080, used, resets, null, agent === "codex" ? { at } : {})], agent), who);
  const told = (list, now = clock) => accounts(list, now).map((x) => [x.who, x.machines, x.limits.map((l) => l.used)]);
  // Codex, as it was seen: one account's record from before its week was started over, kept on
  // another machine, beside its newest.
  const c1 = wk("", "codex", clock - 7 * H, 4, clock + 81 * H, C7, "codex"), c2 = wk("alpha", "codex", clock - 5 * D, 25, clock + 39 * H, C7, "codex");
  eq(told([c1, c2].map((r) => by(r, null))), [[null, [""], [4]], [null, ["alpha"], [25]]], "nothing says whose: two weeks that start over days apart read as two accounts");
  eq(told([c2, c1]), [[LEE, ["", "alpha"], [4]]], "both made by one account: one account, called by its email, with its newest record's week");
  eq(accounts([c2, c1], clock)[0].limits.map((l) => (l.resets - clock) / H), [81], "(the week that record gives)");
  const c3 = wk("bravo", "codex", clock - M, 2, clock + 20 * H, C7, "codex");
  eq(accounts([c1, c2, c3], clock)[0].limits.map((l) => [l.used, (l.resets - clock) / H]), [[2, 20]], "of two records true at their own time the newer one's week stands, though it starts over sooner");
  const lim = (used, resets, at, capture) => [{ ...L("week", "Week", 10080, used, resets), at, capture }];
  eq(foldLimits(lim(50, clock + 3 * D, clock - H, false), lim(9, clock + D, clock, true)).map((l) => l.used), [50], "a capture newer than a record does not bring an earlier week back: an idle session wrote it");
  eq(foldLimits(lim(50, clock + 3 * D, clock - H, true), lim(9, clock + D, clock, true)).map((l) => l.used), [50], "nor one capture over another");
  eq(foldLimits(lim(50, clock + 3 * D, null, false), lim(9, clock + D, null, false)).map((l) => l.used), [50], "two records whose times are not known: the week that starts over later");
  eq(foldLimits(lim(9, clock + D, clock, false), lim(50, clock + 3 * D, clock - H, false)).map((l) => l.used), [9], "the newer record, whichever is folded first");
  // An id only one machine can put an email to.
  const c4 = wk("charlie", "codex", clock - 2 * H, 6, clock + 81 * H, { email: null, id: "acct-7" }, "codex");
  eq(told([c4]), [[null, ["charlie"], [6]]], "an account known only by its id has no email");
  eq(told([c4, c1]), [[LEE, ["", "charlie"], [6]]], "and takes the email another machine has for that id");
  eq(told([c4, wk("", "codex", clock - H, 9, clock + 81 * H, { email: SAM, id: "acct-8" }, "codex")]), [[SAM, [""], [9]], [null, ["charlie"], [6]]], "another id is another account, whenever its week starts over");
  // Claude Code: a login is all that says whose a reading is.
  const t1 = wk("", "ccstatusline", clock - M, 30, W, W1), t2 = wk("alpha", "ccstatusline", clock - 2 * M, 60, W + 20 * S, W2);
  eq(told([t1, t2]), [[DANA, [""], [30]], [LEE, ["alpha"], [60]]], "two logins whose weeks start over together: two accounts");
  eq(told([t1, by(t2, null)]), [[DANA, ["", "alpha"], [30]]], "a reading that does not say whose it is joins the account whose week starts over with its own");
  eq(told([by(t2, null), by(t1, null)]), [[null, ["", "alpha"], [30]]], "as two that do not say are one");
  eq(told([t1, wk("alpha", "ccstatusline", clock - 2 * M, 60, W + D, null)]), [[DANA, [""], [30]], [null, ["alpha"], [60]]], "and one whose week starts over another day is an account of its own");
  eq(told([t1, by(t2, { email: "Dana@Example.COM", id: null })]), [[DANA, ["", "alpha"], [30]]], "one email, whatever its capitals, where only one reading knows an id: one account");
  eq(told([t1, by(t2, { email: DANA, id: "org-9" })]), [[DANA, [""], [30]], [DANA, ["alpha"], [60]]], "one email under two ids (a person in two organizations): two accounts");
  eq(told([by(t2, { email: DANA, id: null }), t1, wk("bravo", "ccstatusline", clock - 3 * M, 70, W, { email: DANA, id: "org-9" })]), [[DANA, ["", "alpha"], [30]], [DANA, ["bravo"], [70]]], "a reading with the email alone joins the newest account of that email");
  eq(told([t1, by(blind, W1)]).map((x) => x.slice(0, 2)), [[DANA, ["", "foxtrot"]]], "a reading with no time that says whose it is joins its account");
  eq(told([t1, blind]).map((x) => x.slice(0, 2)), [[DANA, [""]], [null, ["foxtrot"]]], "one that says nothing at all stays an account of its own");
  eq(told([by(gone, W1), t1]), [[DANA, [""], [30]]], "a dead reading is still left out beside a live one");
  // A status line capture read again under another login.
  const k1 = by(rd("", "statusline", clock - M, [L("5h", "5 hours", 300, 30, F), L("week", "Week", 10080, 50, W)]), W1);
  const k2 = rd("", "statusline", clock, [L("5h", "5 hours", 300, 25, F), L("week", "Week", 10080, 48, W)]);
  eq(keep(k1, by(k2, W2), clock), by(k2, W2), "a capture read again after its machine was logged in to another account: what was read last stands, though the weeks start over together");
  eq([keep(k1, by(k2, W1), clock).limits.map((l) => l.used), keep(k1, by(k2, W1), clock).who], [[30, 50], W1], "under one login each percent still keeps its highest");
  eq(keep(k1, by(k2, null), clock).limits.map((l) => l.used), [30, 50], "and where the new read does not say whose it is");
}

// ---- The program, word for word, and run for real ---------------------------------------------
const SH_TEXT = [
  `age() { a=$(date -r "$1" +%s 2>/dev/null) && echo $(( $(date +%s) - a )); }`,
  `say() { [ -f "$2" ] && { printf '\\n@@%s %s\\n' "$1" "$(age "$2")"; cat "$2"; }; }`,
  `val() { grep -o "\\"$1\\" *: *\\"[^\\"]*\\"" | head -n 1 | sed 's/^[^:]*: *"//; s/"$//'; }`,
  `who() { [ -n "$2" ] && printf '\\n@@who %s\\n%s\\n%s\\n' "$1" "$2" "$3"; }`,
  `say statusline "$HOME/.cache/glyph/claude-status.json"`,
  `say ccstatusline "$HOME/.cache/ccstatusline/usage.json"`,
  `d="\${CODEX_HOME:-$HOME/.codex}/sessions"`,
  `f=/usr/bin/find`,
  `[ -x "$f" ] || f=find`,
  `[ -d "$d" ] && "$f" "$d/" -type f -name 'rollout-*.jsonl' -mtime -8 -exec ls -t {} + 2>/dev/null | head -n 5 | while IFS= read -r p; do`,
  `  case $p in */rollout-*.jsonl) ;; *) continue ;; esac`,
  `  l=$(tail -c 4000000 "$p" | grep -F '"rate_limits":{' | tail -n 40)`,
  `  [ -n "$l" ] && { printf '\\n@@codex %s %s\\n%s\\n' "$(age "$p")" "$(head -n 1 "$p" | val creator_account_id)" "$l"; break; }`,
  `done`,
  `o=$(sed -n '/"oauthAccount"/,$ { s/.*"oauthAccount"//; p; }' "\${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json" 2>/dev/null | head -n 40)`,
  `who claude "$(printf %s "$o" | val emailAddress)" "$(printf %s "$o" | val organizationUuid)"`,
  `t=$(sed -n 's/.*"id_token" *: *"[^".]*\\.\\([^".]*\\)\\..*/\\1/p' "\${CODEX_HOME:-$HOME/.codex}/auth.json" 2>/dev/null | head -n 1)`,
  `case $(( \${#t} % 4 )) in 2) t="$t==" ;; 3) t="$t=" ;; esac`,
  `t=$(printf %s "$t" | tr '_-' '/+')`,
  `o=$(printf %s "$t" | base64 -d 2>/dev/null) || o=$(printf %s "$t" | base64 --decode 2>/dev/null)`,
  `who codex "$(printf %s "$o" | val email)" "$(printf %s "$o" | val chatgpt_account_id)"`,
  `[ "$1" = ask ] || exit 0`,
  `c=$(command -v claude 2>/dev/null)`,
  `[ -n "$c" ] || for x in "$HOME/.local/bin/claude" "$HOME/.claude/local/claude" /opt/homebrew/bin/claude /usr/local/bin/claude; do [ -x "$x" ] && { c=$x; break; }; done`,
  `[ -n "$c" ] || exit 0`,
  `l=$("$c" -p /usage --output-format stream-json --verbose --model haiku --settings '{"disableAllHooks":true}' --strict-mcp-config --no-session-persistence < /dev/null 2>/dev/null | grep -F '"usage_report"' | tail -n 1)`,
  `[ -n "$l" ] && printf '\\n@@claude 0\\n%s\\n' "$l"`,
  `exit 0`,
].join("\n");
eq(SH, SH_TEXT, "the sh program, word for word");

const PS_TEXT = [
  `[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)`,
  `$ErrorActionPreference = 'Stop'`,
  `$n = [string][char]10`,
  `$q = [string][char]34`,
  `$now = [DateTime]::UtcNow`,
  `$h = $env:USERPROFILE`,
  `function Tail($p, $all) {`,
  `  $s = [IO.File]::Open($p, 'Open', 'Read', 'ReadWrite')`,
  `  try {`,
  `    if (-not $all -and $s.Length -gt 4000000) { [void]$s.Seek(-4000000, 'End') }`,
  `    return [IO.StreamReader]::new($s, [Text.UTF8Encoding]::new($false)).ReadToEnd()`,
  `  } finally { $s.Dispose() }`,
  `}`,
  `function First($p) {`,
  `  $s = [IO.File]::Open($p, 'Open', 'Read', 'ReadWrite')`,
  `  try { return [IO.StreamReader]::new($s, [Text.UTF8Encoding]::new($false)).ReadLine() } finally { $s.Dispose() }`,
  `}`,
  `function Val($t, $k) {`,
  `  $m = [regex]::Match([string]$t, $q + $k + $q + ' *: *' + $q + '([^' + $q + ']*)' + $q)`,
  `  if ($m.Success) { return $m.Groups[1].Value }`,
  `  return ''`,
  `}`,
  `function Say($k, $i, $t, $w) {`,
  `  $a = [Math]::Floor(($now - $i.LastWriteTimeUtc).TotalSeconds)`,
  `  [Console]::Out.Write($n + '@@' + $k + ' ' + $a + $w + $n + $t + $n)`,
  `}`,
  `function Who($a, $e, $i) {`,
  `  if ($e) { [Console]::Out.Write($n + '@@who ' + $a + $n + $e + $n + $i + $n) }`,
  `}`,
  `function Whole($k, $f) {`,
  `  try {`,
  `    $i = Get-Item -LiteralPath (Join-Path $h $f) -Force`,
  `    if (-not $i.PSIsContainer) { Say $k $i (Tail $i.FullName) }`,
  `  } catch {}`,
  `}`,
  `Whole 'statusline' '.cache/glyph/claude-status.json'`,
  `Whole 'ccstatusline' '.cache/ccstatusline/usage.json'`,
  `try {`,
  `  $c = $env:CODEX_HOME`,
  `  if (-not $c) { $c = Join-Path $h '.codex' }`,
  `  $m = [string][char]34 + 'rate_limits' + [string][char]34 + ':{'`,
  `  $since = $now.AddDays(-8)`,
  `  $fs = Get-ChildItem -LiteralPath (Join-Path $c 'sessions') -Recurse -Force -Filter 'rollout-*.jsonl' -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer -and $_.LastWriteTimeUtc -gt $since } | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 5`,
  `  foreach ($i in $fs) {`,
  `    $t = (Tail $i.FullName).Replace([string][char]13, '')`,
  `    $l = @($t.Split([char]10) | Where-Object { $_.Contains($m) } | Select-Object -Last 40)`,
  `    if (-not $l.Count) { continue }`,
  `    Say 'codex' $i ($l -join $n) (' ' + (Val (First $i.FullName) 'creator_account_id'))`,
  `    break`,
  `  }`,
  `} catch {}`,
  `try {`,
  `  $c = $env:CLAUDE_CONFIG_DIR`,
  `  if (-not $c) { $c = $h }`,
  `  $t = Tail (Join-Path $c '.claude.json') $true`,
  `  $i = $t.IndexOf($q + 'oauthAccount' + $q)`,
  `  if ($i -ge 0) {`,
  `    $t = $t.Substring($i, [Math]::Min(4000, $t.Length - $i))`,
  `    Who 'claude' (Val $t 'emailAddress') (Val $t 'organizationUuid')`,
  `  }`,
  `} catch {}`,
  `try {`,
  `  $c = $env:CODEX_HOME`,
  `  if (-not $c) { $c = Join-Path $h '.codex' }`,
  `  $m = [regex]::Match((Tail (Join-Path $c 'auth.json') $true), $q + 'id_token' + $q + ' *: *' + $q + '[^.' + $q + ']*[.]([^.' + $q + ']*)[.]')`,
  `  if ($m.Success) {`,
  `    $p = $m.Groups[1].Value.Replace('-', '+').Replace('_', '/')`,
  `    $p = $p + ('=' * ((4 - $p.Length % 4) % 4))`,
  `    $t = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p))`,
  `    Who 'codex' (Val $t 'email') (Val $t 'chatgpt_account_id')`,
  `  }`,
  `} catch {}`,
  `exit 0`,
].join("\n");
eq(PS, PS_TEXT, "the PowerShell program, word for word");
eq(AGY_PS.split("\n"), [
  "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)",
  "$a = Get-Command agy -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1",
  "if (-not $a) { $a = Join-Path $env:LOCALAPPDATA 'agy/bin/agy.exe' }",
  "& $a usage --json",
  "exit $LASTEXITCODE",
], "PowerShell uses the installed CLI's usage subcommand");
ok(!PS.includes('"') && !PS.includes("\\"), "it holds no double quote and no backslash: Herdr hands it over in a command line");

{
  const ROOT = path.join(process.cwd(), "usage-real");
  rmSync(ROOT, { recursive: true, force: true });
  const SHELLS = [["dash", "/bin/dash"], ["bash as sh", "/bin/sh"]].filter(([, p]) => existsSync(p));
  ok(SHELLS.length > 0, "a shell to run the program with");
  for (const [name, shell] of SHELLS) {
    const now = real() / 1000;
    // A home with a space in its path, and nothing in it yet.
    const home = path.join(ROOT, name.replace(/ /g, "-"), "home of mine");
    const put = (rel, body, agoSecs) => {
      const p = path.join(home, rel);
      mkdirSync(path.dirname(p), { recursive: true });
      writeFileSync(p, body);
      utimesSync(p, now - agoSecs, now - agoSecs);
      return p;
    };
    const env = { ...process.env, HOME: home };
    delete env.CODEX_HOME;
    const run = (extra = {}, words = []) => {
      mkdirSync(home, { recursive: true });
      const r = spawnSync(shell, ["-c", SH, "glyph", ...words], { env: { ...env, ...extra }, cwd: home, encoding: "utf8" });
      const marks = [...r.stdout.matchAll(/^@@(statusline|ccstatusline|codex|claude) (\d*) ?(\S*)$/gm)].map((m) => [m[1], m[2] === "" ? null : Number(m[2]), m[3]]);
      const whos = [...r.stdout.matchAll(/^@@who (\w+)\n(.*)\n(.*)$/gm)].map((m) => [m[1], m[2], m[3]]);
      return { code: r.status, out: r.stdout, err: r.stderr, marks, whos, read: parse(r.stdout, real()) };
    };
    // Ages are the real clock's: within a few seconds of the planted ones.
    const near = (marks, want) => marks.length === want.length && marks.every(([k, age], i) => k === want[i][0] && age !== null && Math.abs(age - want[i][1]) <= 5);
    let r = run();
    eq([r.code, r.out.trim(), r.read], [0, "", []], `${name}: a home with no record: nothing printed, and it ends well`);
    // All three.
    put(".cache/glyph/claude-status.json", statusline(9, 92), 120);
    put(".cache/ccstatusline/usage.json", ccstatus(), 300);
    const day = ".codex/sessions/2026/12/06";
    put(`${day}/rollout-2026-12-06T10-00-00-a.jsonl`, ['{"type":"session_meta","payload":{}}', codexLine(win(2, 10080, 3 * D)), '{"type":"response_item","payload":{"text":"the \\"rate_limits\\":{ of a quote"}}', codexLine(win(4, 10080, 3 * D)), '{"type":"event_msg","payload":{"type":"agent_message"}}'].join("\n") + "\n", 60);
    r = run();
    ok(r.code === 0 && near(r.marks, [["statusline", 120], ["ccstatusline", 300], ["codex", 60]]), `${name}: all three, each with its file's age (${JSON.stringify(r.marks)})`);
    eq(r.read.map((x) => [x.from, x.agent, x.limits.map((l) => l.used)]), [["statusline", "claude", [9, 92]], ["ccstatusline", "claude", [9, 92, 81]], ["codex", "codex", [4]]], `${name}: and they read as records: of Codex's, the last line with rate_limits, not a quote of it`);
    // CODEX_HOME is where Codex keeps its files when it is set.
    r = run({ CODEX_HOME: path.join(home, "elsewhere") });
    eq(r.marks.map((m) => m[0]), ["statusline", "ccstatusline"], `${name}: CODEX_HOME elsewhere: Codex's are looked for there`);
    put("elsewhere/sessions/2026/12/05/rollout-b.jsonl", codexLine(win(9, 300, H)) + "\n", 30);
    r = run({ CODEX_HOME: path.join(home, "elsewhere") });
    eq(r.read.find((x) => x.from === "codex")?.limits.map((l) => l.used), [9], `${name}: and found there`);
    // The newest session file has no record: the one before it is read.
    put(`${day}/rollout-c.jsonl`, '{"type":"session_meta","payload":{}}\n{"type":"event_msg","payload":{"type":"token_count","rate_limits":null}}\n', 10);
    r = run();
    ok(near(r.marks.filter((m) => m[0] === "codex"), [["codex", 60]]) && r.read.find((x) => x.from === "codex")?.limits[0].used === 4, `${name}: the newest session file has no record: the one before it is read (${JSON.stringify(r.marks)})`);
    // A model's bucket as the last line: the lines before it are printed too, the last 40.
    const lines = Array.from({ length: 45 }, (_, i) => codexLine(win(i, 10080, 3 * D)));
    put(`${day}/rollout-d.jsonl`, [...lines, bucket("codex_bengalfox", "GPT-5.3-Codex-Spark", win(33, 300, H))].join("\n") + "\n", 5);
    r = run();
    const body = r.out.split("@@codex")[1]?.trim().split("\n").slice(1) ?? [];
    eq([body.length, r.read.find((x) => x.from === "codex")?.limits.map((l) => [l.key, l.used])], [40, [["week", 44], ["5h:GPT-5.3-Codex-Spark", 33]]],
      `${name}: a model's bucket as a file's last line: the last 40 lines with rate_limits are printed, the plan's newest among them read as the plan's, the bucket as its model's`);
    put(`${day}/rollout-e.jsonl`, bucket("codex_bengalfox", "Spark", win(12, 10080, D)) + "\n", 2);
    r = run();
    eq(r.read.find((x) => x.from === "codex")?.limits.map((l) => [l.key, l.used]), [["week:Spark", 12]], `${name}: the newest file holds only a model's line: its model's limits, and the file before it is not looked at for the plan`);
    // Older than 8 days: not looked at.
    rmSync(path.join(home, ".codex"), { recursive: true });
    put(".codex/sessions/2026/11/27/rollout-old.jsonl", codexLine(win(50, 10080, D)) + "\n", 9 * 86400);
    r = run();
    eq(r.marks.map((m) => m[0]), ["statusline", "ccstatusline"], `${name}: a session file written 9 days ago is not looked at`);
    put(".codex/sessions/2026/11/29/rollout-week.jsonl", codexLine(win(51, 10080, D)) + "\n", 7 * 86400);
    r = run();
    eq(r.read.find((x) => x.from === "codex")?.limits[0].used, 51, `${name}: one written 7 days ago is`);
    // Only the 5 newest are looked at.
    for (let i = 0; i < 5; i++) put(`${day}/rollout-empty-${i}.jsonl`, '{"type":"session_meta","payload":{}}\n', 100 + i);
    r = run();
    eq(r.marks.map((m) => m[0]), ["statusline", "ccstatusline"], `${name}: five newer files without a record: the sixth is not looked at`);
    rmSync(path.join(home, ".codex"), { recursive: true });
    // Only the last 4 MB of a file.
    const filler = ('{"type":"response_item","payload":{"text":"' + "x".repeat(990) + '"}}\n').repeat(4200);
    put(`${day}/rollout-long.jsonl`, codexLine(win(70, 10080, D)) + "\n" + filler, 20);
    r = run();
    eq(r.marks.map((m) => m[0]), ["statusline", "ccstatusline"], `${name}: a record more than 4 MB from a file's end is not read`);
    put(`${day}/rollout-long.jsonl`, codexLine(win(70, 10080, D)) + "\n" + filler + codexLine(win(71, 10080, D)) + "\n", 20);
    r = run();
    eq(r.read.find((x) => x.from === "codex")?.limits[0].used, 71, `${name}: one at its end is`);
    // Claude Code's files caught half-written: printed, and read as no record.
    put(".cache/glyph/claude-status.json", '{"rate_limits":{"five_hour":{"used_perc', 3);
    r = run();
    eq([r.marks.map((m) => m[0]), r.read.map((x) => x.from)], [["statusline", "ccstatusline", "codex"], ["ccstatusline", "codex"]], `${name}: a file caught half-written is printed, and is no record`);
    ok(!existsSync(path.join(home, ".codex", "sessions", "x")), `${name}: (nothing written in the home)`);
    // Whose the logins are: Claude Code's settings file and Codex's login file, as each writes its own.
    eq([r.whos, r.read.map((x) => x.who)], [[], [null, null]], `${name}: no settings file and no login file: no login is printed`);
    const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
    // An ID token whose middle part, in base64url, holds - and _ and is `rest` more than a multiple of 4 long.
    const idToken = (claims, rest) => {
      for (let i = 0; i < 400; i++) {
        const part = b64({ ...claims, name: "?>".repeat(i % 20) + "x".repeat(Math.floor(i / 20)) });
        if (part.length % 4 === rest && part.includes("-") && part.includes("_")) return `${b64({ alg: "RS256", typ: "JWT" })}.${part}.SIGNATURE-not_printed`;
      }
      throw new Error("no such token");
    };
    const settings = (account, indent = 2) => JSON.stringify({ numStartups: 7, cachedAccounts: [{ emailAddress: "old@example.com", organizationUuid: "org-old" }], projects: { "/w": { history: [] } }, oauthAccount: account, tipsHistory: { emailAddress: "tip@example.com" } }, null, indent);
    const mine1 = { accountUuid: "acc-1", emailAddress: DANA, organizationUuid: "org-1", ccOnboardingFlags: {}, organizationName: "Dana's Organization", displayName: "Dana" };
    const ACCESS = "ACCESS-TOKEN-not-printed", REFRESH = "REFRESH-TOKEN-not-printed";
    const auth = (idt, indent = 2) => JSON.stringify({ auth_mode: "chatgpt", OPENAI_API_KEY: null, tokens: { id_token: idt, access_token: ACCESS, refresh_token: REFRESH, account_id: "acct-7" }, last_refresh: "2026-12-06T10:00:00Z" }, null, indent);
    const claims = { email: LEE, email_verified: true, "https://api.openai.com/auth": { chatgpt_account_id: "acct-7", chatgpt_plan_type: "pro", chatgpt_user_id: "user-1" }, sub: "auth0|1" };
    const SECRET = [ACCESS, REFRESH, "SIGNATURE", "eyJ", "Dana's", "old@example.com", "tip@example.com", "user-1", "acc-1"];
    put(".claude.json", settings(mine1), 50);
    for (const rest of [0, 2, 3]) {
      put(".codex/auth.json", auth(idToken(claims, rest)), 40);
      r = run();
      eq([r.code, r.whos], [0, [["claude", DANA, "org-1"], ["codex", LEE, "acct-7"]]], `${name}: each login's email and id: Claude Code's from the oauthAccount of its settings file, not an email before or after it, Codex's from its ID token's middle part, ${rest} over a multiple of 4 long`);
      ok(!SECRET.some((x) => r.out.includes(x)), `${name}: and nothing else of either file is printed: no token, no part of one, no name`);
    }
    eq(r.read.map((x) => [x.from, x.who]), [["ccstatusline", { email: DANA, id: "org-1" }], ["codex", { email: LEE, id: "acct-7" }]], `${name}: and each reading is its agent's login's`);
    put(".claude.json", settings(mine1, 0), 50);
    put(".codex/auth.json", auth(idToken(claims, 0), 0), 40);
    r = run();
    eq(r.whos, [["claude", DANA, "org-1"], ["codex", LEE, "acct-7"]], `${name}: both files on one line: the same`);
    put(".codex/auth.json", auth(`${b64({ alg: "RS256" })}.${b64(JSON.stringify(claims, null, 1))}.SIGNATURE-not_printed`), 40);
    eq(run().whos[1], ["codex", LEE, "acct-7"], `${name}: claims written over several lines, with a space after each colon: the same`);
    // A session file says which account made it, in its first line.
    const meta = (acct) => JSON.stringify({ timestamp: "2026-12-06T10:00:00.000Z", type: "session_meta", payload: { id: "s-1", cwd: "/w", cli_version: "0.174.0", creator_account_id: acct, creator_user_id: "user-1", base_instructions: { text: "x".repeat(20000) } } });
    eq(r.marks.find((m) => m[0] === "codex")?.[2], "", `${name}: (a session file whose first line names no account: its marker has none)`);
    put(`${day}/rollout-who.jsonl`, [meta("acct-7"), codexLine(win(5, 10080, D))].join("\n") + "\n", 4);
    r = run();
    eq([r.marks.find((m) => m[0] === "codex")?.[2], r.read.find((x) => x.from === "codex")?.who], ["acct-7", { email: LEE, id: "acct-7" }], `${name}: a session file's first line names the account that made it: the one logged in, by its email`);
    put(`${day}/rollout-who.jsonl`, [meta("acct-9"), codexLine(win(5, 10080, D))].join("\n") + "\n", 4);
    r = run();
    eq([r.marks.find((m) => m[0] === "codex")?.[2], r.read.find((x) => x.from === "codex")?.who], ["acct-9", { email: null, id: "acct-9" }], `${name}: one another account made: that account's, with no email`);
    rmSync(path.join(home, day, "rollout-who.jsonl"));
    // What has no login gives none.
    put(".claude.json", settings(undefined), 50);
    put(".codex/auth.json", JSON.stringify({ auth_mode: "apikey", OPENAI_API_KEY: "sk-KEY-not-printed", tokens: null }, null, 2), 40);
    r = run();
    eq([r.code, r.whos, r.out.includes("sk-KEY")], [0, [], false], `${name}: a settings file with no oauthAccount, though with other emails, and a login file with a key and no token: no login`);
    put(".claude.json", settings({ accountUuid: "acc-1", emailAddress: DANA }), 50);
    put(".codex/auth.json", auth(idToken({ sub: "auth0|1", "https://api.openai.com/auth": { chatgpt_account_id: "acct-7" } }, 0)), 40);
    r = run();
    eq([r.whos, r.read.find((x) => x.from === "ccstatusline")?.who], [[["claude", DANA, ""]], { email: DANA, id: null }], `${name}: an oauthAccount with no organization: its email alone; a token with no email: nothing`);
    put(".codex/auth.json", '{"tokens":{"id_token":"not-a-token"', 40);
    eq(run().whos, [["claude", DANA, ""]], `${name}: a login file caught half-written: nothing of it`);
    // CLAUDE_CONFIG_DIR is where Claude Code keeps its settings file when it is set.
    r = run({ CLAUDE_CONFIG_DIR: path.join(home, "cfg dir") });
    eq(r.whos, [], `${name}: CLAUDE_CONFIG_DIR elsewhere: the settings file is looked for there`);
    put("cfg dir/.claude.json", settings({ emailAddress: SAM, organizationUuid: "org-3" }), 9);
    eq(run({ CLAUDE_CONFIG_DIR: path.join(home, "cfg dir") }).whos, [["claude", SAM, "org-3"]], `${name}: and found there`);
    rmSync(path.join(home, ".claude.json"));
    rmSync(path.join(home, ".codex", "auth.json"));
    // Asking Claude Code: a fake one, which notes what it was given, on the PATH of the home.
    // The PATH is always the test's own when asked, so that no real one is ever run.
    const bin = path.join(home, "bin"), bare = "/usr/bin:/bin:/usr/sbin:/sbin", said = path.join(home, "claude-args");
    const fake = (dir, lines) => {
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, "claude"), `#!/bin/sh\nprintf '%s\\n' "$@" > "$HOME/claude-args"\ncat <<'EOF'\n${lines.join("\n")}\nEOF\n`);
      chmodSync(path.join(dir, "claude"), 0o755);
    };
    const kinds = (x) => x.marks.map((m) => m[0]);
    fake(bin, ['{"type":"system","subtype":"init"}', CLAUDE_LINE, '{"type":"result","num_turns":0,"total_cost_usd":0}']);
    r = run({ PATH: `${bin}:${bare}` });
    eq([kinds(r), existsSync(said)], [["statusline", "ccstatusline", "codex"], false], `${name}: without ask, Claude Code is not run`);
    r = run({ PATH: `${bin}:${bare}` }, ["ask"]);
    eq([r.code, kinds(r), r.marks.at(-1)?.[1], r.read.find((x) => x.from === "claude")?.limits.map((l) => [l.key, l.used])], [0, ["statusline", "ccstatusline", "codex", "claude"], 0, [["5h", 43], ["week", 97], ["week:Fable", 83]]],
      `${name}: with ask, after the files' records, the line of its answer that holds the usage_report, as new as the read`);
    eq(readFileSync(said, "utf8").trim().split("\n"), ["-p", "/usage", "--output-format", "stream-json", "--verbose", "--model", "haiku", "--settings", '{"disableAllHooks":true}', "--strict-mcp-config", "--no-session-persistence"], `${name}: given exactly /usage in print mode, with no hooks, no MCP servers, no session file and the cheapest model`);
    rmSync(said);
    fake(bin, ['{"type":"system","subtype":"init"}', '{"type":"result","is_error":true,"result":"Not logged in"}']);
    r = run({ PATH: `${bin}:${bare}` }, ["ask"]);
    eq([r.code, kinds(r)], [0, ["statusline", "ccstatusline", "codex"]], `${name}: an answer with no usage_report: nothing printed for it`);
    rmSync(bin, { recursive: true });
    fake(path.join(home, ".local", "bin"), [CLAUDE_LINE]);
    r = run({ PATH: bare }, ["ask"]);
    eq(kinds(r).at(-1), "claude", `${name}: not on the PATH: found where its installer puts it under home`);
    rmSync(path.join(home, ".local"), { recursive: true });
    rmSync(said, { force: true });
    if (["/opt/homebrew/bin/claude", "/usr/local/bin/claude"].some((x) => existsSync(x))) ok(true, `${name}: (a Claude Code is installed where the program looks: no run without a fake one)`);
    else {
      r = run({ PATH: bare }, ["ask"]);
      eq([r.code, kinds(r), existsSync(said)], [0, ["statusline", "ccstatusline", "codex"], false], `${name}: no Claude Code anywhere: nothing more, and it ends well`);
    }
    // No directory of the real PATH is searched here.
    const agy = () => spawnSync(shell, ["-c", AGY_SH, "glyph"], {
      cwd: home, encoding: "utf8", env: { HOME: home, PATH: bin, LOCALAPPDATA: path.join(home, "local data") },
    });
    ok(agy().status !== 0, `${name}: no installed agy`);
    for (const rel of ["local data/agy/bin/agy.exe", ".local/bin/agy", "bin/agy"]) {
      const f = put(rel, '#!/bin/sh\nprintf "%s\\n" "$0" "$@"\n', 0);
      chmodSync(f, 0o755);
      const a = agy();
      eq([a.status, a.stdout.trim().split("\n")], [0, [f, "usage", "--json"]], `${name}: agy found at ${rel}, quota only`);
    }
  }
  rmSync(ROOT, { recursive: true, force: true });
}

// ---- The looks ---------------------------------------------------------------------------------
// What each machine's program prints ("" for this computer): a text, an Error it fails with, a
// function of the program that gives one of those, or HANG for no answer at all.
const HANG = Symbol("hang");
let answers = {};
const calls = [];
const isAgy = (args) => args.includes(AGY_SH) || args.includes(AGY_PS);
let agyAnswers = {};
const agyCalls = [];
const pending = [];
globalThis.__exec = (command, args, options) => {
  if (command !== "sh" && command !== "powershell") return undefined;
  const on = options?.on ?? "";
  const agy = isAgy(args);
  if (agy) agyCalls.push([command, on, args, options.timeout]);
  else calls.push([command, on]);
  let a = (agy ? agyAnswers : answers)[on];
  if (typeof a === "function") a = a(command);
  if (a instanceof Error) return Promise.reject(a);
  if (a === HANG) return new Promise((resolve) => pending.push({ on, resolve }));
  if (a?.code !== undefined) return a;
  return { code: 0, stdout: a ?? "", stderr: "" };
};
const NOSH = new Error("`herdr.exec`: cannot run sh: program not found");
const THERE = ["", "alpha", "bravo", "charlie", "delta-2", "foxtrot"]; // in reach in the fake app; echo is not
const claudeSays = (five, week, fable = 81) => printed(["ccstatusline", 120, ccstatus({ sessionUsage: five, weeklyUsage: week, fableUsage: fable })]);
const codexSays = (week, ago = 3 * H) => printed(["codex", Math.round(ago / 1000), codexLine(win(week, 10080, 5 * D), null, ago)]);
const shown = (now = clock) => accounts(everything(), now).map((a) => [a.agent, `${Math.round(Math.max(...a.limits.map((l) => l.used)))}%`, a.limits.filter((l) => !l.model).map((l) => Math.round(l.used))]);
const start = async (o = {}, agy = {}) => {
  reads.clear();
  calls.length = 0;
  agyCalls.length = 0;
  answers = o;
  agyAnswers = agy;
  look(cx, clock);
  await tick();
};
{
  calls.length = 0;
  answers = { "": claudeSays(9, 92) + codexSays(4) };
  look(cx, clock);
  await tick();
  eq(calls.map((c) => c[1]), THERE, "the first look reads this computer and every machine in reach, at once");
  ok(calls.every((c) => c[0] === "sh"), "with sh");
  eq(shown(), [["claude", "92%", [9, 92]], ["codex", "4%", [4]]], "and what came is what was read");
  calls.length = 0;
  for (const ms of [1000, 30 * S, EVERY - 1]) {
    look(cx, clock + ms);
    await tick();
  }
  eq(calls, [], "no machine is read again within a minute");
  look(cx, clock + EVERY);
  await tick();
  eq(calls.map((c) => c[1]), THERE, "a minute later each is read again");
  // hurry(): every machine at the next look, unless it was read less than SOON ago.
  calls.length = 0;
  clock += EVERY + 5 * S;
  hurry();
  look(cx, clock);
  await tick();
  eq(calls, [], "hurried five seconds after a read: none is read again");
  clock += SOON - 5 * S;
  look(cx, clock);
  await tick();
  eq(calls, [], "and the hurry was for one look only");
  hurry();
  look(cx, clock);
  await tick();
  eq(calls.map((c) => c[1]), THERE, `hurried ${SOON / 1000} seconds after: all are read at once`);
  calls.length = 0;
  look(cx, clock + 1000);
  await tick();
  eq(calls, [], "and then not again before their minute is up");
  // A read that fails keeps what was known, and is tried again at the next round.
  answers = { "": new Error("`herdr.exec`: the machine did not answer") };
  clock += EVERY;
  look(cx, clock);
  await tick();
  eq(shown(), [["claude", "92%", [9, 92]], ["codex", "4%", [4]]], "a read that fails changes nothing");
  answers = { "": claudeSays(15, 93) };
  calls.length = 0;
  look(cx, clock + 1000);
  await tick();
  eq(calls, [], "it is not tried at every look");
  look(cx, clock + EVERY);
  await tick();
  eq(shown(clock + EVERY), [["claude", "93%", [15, 93]], ["codex", "4%", [4]]], "the next round reads it again, and Codex's record kept from before stays");
  clock += EVERY;
  // A read that never answers holds the next back, for a while.
  answers = { alpha: HANG };
  calls.length = 0;
  clock += EVERY;
  look(cx, clock);
  await tick();
  const one = pending.length;
  eq(one, 1, "(alpha does not answer)");
  calls.length = 0;
  look(cx, clock + 25 * S);
  await tick();
  eq(calls.filter((c) => c[1] === "alpha"), [], "it is not asked again while its read may still come");
  answers = { alpha: claudeSays(1, 5) };
  look(cx, clock + EVERY);
  await tick();
  eq(calls.filter((c) => c[1] === "alpha").length, 1, "a minute later it is asked again");
  pending[0].resolve({ code: 0, stdout: claudeSays(99, 99), stderr: "" });
  await tick();
  ok(!everything().some((r) => r.on === "alpha" && r.limits.some((l) => l.used === 99)), "the first read's late answer goes nowhere");
  ok(everything().some((r) => r.on === "alpha" && r.limits.some((l) => l.used === 5)), "the second one's is kept");
  pending.length = 0;
  clock += EVERY;
  // Where there is no sh: PowerShell, from then on.
  await start({ foxtrot: (command) => (command === "sh" ? NOSH : codexSays(8)) });
  eq(calls.filter((c) => c[1] === "foxtrot"), [["sh", "foxtrot"], ["powershell", "foxtrot"]], "a machine without sh is read with PowerShell");
  eq(reads.get("foxtrot").kept.codex?.limits[0].used, 8, "which is read like sh's");
  calls.length = 0;
  look(cx, clock + EVERY);
  await tick();
  eq(calls.filter((c) => c[1] === "foxtrot"), [["powershell", "foxtrot"]], "the next time PowerShell is asked first");
  eq(calls.filter((c) => c[1] === "alpha"), [["sh", "alpha"]], "and elsewhere sh still");
  answers = { foxtrot: (command) => (command === "powershell" ? NOSH : codexSays(9)) };
  calls.length = 0;
  look(cx, clock + 2 * EVERY);
  await tick();
  look(cx, clock + 3 * EVERY);
  await tick();
  eq(calls.filter((c) => c[1] === "foxtrot"), [["powershell", "foxtrot"], ["sh", "foxtrot"]], "PowerShell gone from it too: sh is tried first again");
  clock += 3 * EVERY;
  // What each program is given.
  const asked = [];
  const was = globalThis.__exec;
  globalThis.__exec = (command, args, options) => { asked.push([command, args, options]); return was(command, args, options); };
  await start({ golf: NOSH });
  reads.clear();
  answers = { "": NOSH };
  asked.length = 0;
  look(cx, clock);
  await tick();
  const mine = asked.filter((x) => !isAgy(x[1]) && (x[2].on ?? null) === null);
  eq(mine, [["sh", ["-c", SH, "glyph", "ask"], { on: null, timeout: ASK_WAIT }], ["powershell", ["-NoProfile", "-NonInteractive", "-Command", PS], { on: null, timeout: WAIT }]], "sh is given the program as -c, here at first with ask and 30 s to answer, PowerShell as -Command with 15 s, on this computer");
  globalThis.__exec = was;
  // Under `herdr-app check` nothing is read.
  reads.clear();
  calls.length = 0;
  agyCalls.length = 0;
  globalThis.__checking = true;
  hurry();
  look(cx, clock);
  await tick();
  delete globalThis.__checking;
  eq([calls, agyCalls, reads.size], [[], [], 0], "under herdr-app check nothing is read");
  look(cx, clock);
  await tick();
  // A machine out of reach is not read and keeps what it gave; one Herdr no longer lists is forgotten.
  reads.set("echo", { asked: clock - 9 * EVERY, busy: false, how: "sh", seq: 1, kept: { codex: { agent: "codex", from: "codex", on: "echo", at: clock - H, limits: [L("week", "Week", 10080, 66, clock + 2 * D)] } } });
  reads.set("zulu", { asked: 0, busy: false, how: "sh", seq: 1, kept: {} });
  calls.length = 0;
  look(cx, clock + EVERY);
  await tick();
  eq([calls.some((c) => c[1] === "echo"), reads.has("echo"), reads.has("zulu")], [false, true, false], "echo, out of reach, is not read and keeps what it gave; a machine Herdr no longer lists is forgotten");
  globalThis.__ready = true;
  look(cx, clock + 2 * EVERY);
  await tick();
  ok(calls.some((c) => c[1] === "echo"), "back in reach, it is read");
  delete globalThis.__ready;
  clock += 2 * EVERY;
}

// Asking Claude Code itself, machine by machine, with the test's clock.
{
  const told = [];
  const was = globalThis.__exec;
  globalThis.__exec = (command, args, options) => { if (!isAgy(args) && (options?.on ?? "") === "") told.push([command, args[3] ?? null, options.timeout]); return was(command, args, options); };
  const step = async (ms, rush = false) => { clock += ms; if (rush) hurry(); look(cx, clock); await tick(); return told.splice(0); };
  const ASKED = [["sh", "ask", ASK_WAIT]], PLAIN = [["sh", null, WAIT]];
  const CL = printed(["claude", 0, CLAUDE_LINE]);
  // Nothing in files here: asked at the first read, every 5 minutes after.
  told.length = 0;
  await start({ "": CL });
  eq([told.splice(0), reads.get("").kept.claude?.limits.length], [ASKED, 3], "nothing of Claude's in a file: the first read asks it, and is given 30 s");
  const each = [];
  for (let i = 1; i <= 5; i++) each.push((await step(EVERY)).map((x) => x[1]));
  eq(each, [[null], [null], [null], [null], ["ask"]], "read every minute, asked every 5 minutes");
  // hurry(): asked again once a minute has passed since.
  eq([await step(30 * S, true), await step(30 * S, true)], [PLAIN, ASKED], "hurried half a minute after asking: read, not asked; a minute after: asked");
  eq(await step(SOON, true), PLAIN, "hurried again at once: not asked");
  // An asking that brings nothing is not repeated for 30 minutes, hurried or not.
  answers = { "": "" };
  await step(ASK_EVERY);
  ok(reads.get("").bare && Boolean(reads.get("").kept.claude), "it brought nothing: what was kept stays");
  answers = { "": CL };
  let got = [];
  for (let t = EVERY; t < ASK_REST; t += EVERY) got.push(...(await step(EVERY, true)).map((x) => x[1]));
  eq([got.length, got.includes("ask")], [29, false], "for 30 minutes after, read every minute, hurried too, and never asked");
  eq((await step(EVERY)).map((x) => x[1]), ["ask"], "then asked again");
  // A failed asking counts as one that brought nothing.
  answers = { "": new Error("`herdr.exec`: the program timed out") };
  await step(ASK_EVERY);
  answers = { "": CL };
  got = [];
  for (let t = EVERY; t < ASK_REST; t += EVERY) got.push(...(await step(EVERY)).map((x) => x[1]));
  eq([got.includes("ask"), (await step(EVERY)).map((x) => x[1])], [false, ["ask"]], "an asking that failed: not asked for 30 minutes either");
  // A live Claude record from a file, younger than 5 minutes, spares the machine.
  await start({ "": printed(["statusline", 20, statusline(30, 40, 2 * H, 3 * D)]) + CL });
  eq(told.splice(0).map((x) => x[1]), ["ask"], "(the first read asked: nothing was kept yet)");
  got = [];
  for (let i = 0; i < 12; i++) got.push(...(await step(EVERY, i % 2 === 0)).map((x) => x[1]));
  eq([got.length, got.includes("ask")], [12, false], "a status line keeps a record fresh: never asked after, hurried or not");
  await start({ "": printed(["ccstatusline", 30, ccstatus()]) + CL });
  told.length = 0;
  got = [];
  for (let i = 0; i < 6; i++) got.push(...(await step(EVERY)).map((x) => x[1]));
  eq(got, [null, null, null, null, null, null], "ccstatusline's cache kept fresh spares it too");
  await start({ "": printed(["statusline", 400, statusline(30, 40, 2 * H, 3 * D)]) + CL });
  told.length = 0;
  eq((await step(ASK_EVERY)).map((x) => x[1]), ["ask"], "a record whose file is older than 5 minutes spares nothing");
  await start({ "": printed(["statusline", 20, statusline(30, 40, -H, -M)]) + CL });
  told.length = 0;
  eq((await step(ASK_EVERY)).map((x) => x[1]), ["ask"], "nor a dead one, however fresh its file");
  eq([FRESH, ASK_EVERY, ASK_SOON, ASK_REST, ASK_WAIT], [300000, 300000, 60000, 1800000, 30000], "fresh for 5 minutes, asked every 5, after hurry() every 1, rested 30 after nothing, given 30 s");
  // Where there is no sh, PowerShell reads, which never asks.
  await start({ foxtrot: (command) => (command === "sh" ? NOSH : "") });
  calls.length = 0;
  for (let i = 0; i < 40; i++) { clock += EVERY; look(cx, clock); await tick(); }
  ok(calls.filter((c) => c[1] === "foxtrot").every((c) => c[0] === "powershell"), "a machine without sh: PowerShell, and Claude Code is never asked there");
  globalThis.__exec = was;
  // A claude record replaces that machine's older one whole, and folds with the others by the same rules.
  const q1 = { agent: "claude", from: "claude", on: "", at: clock - H, limits: [L("5h", "5 hours", 300, 60, clock + H), L("week", "Week", 10080, 70, clock + D), L("week:Fable", "Fable", 10080, 50, clock + D, "Fable")] };
  const q2 = { agent: "claude", from: "claude", on: "", at: clock, limits: [L("5h", "5 hours", 300, 10, clock + H), L("week", "Week", 10080, 71, clock + D)] };
  eq(keep(q1, q2, clock), q2, "a claude record read again on a machine replaces the old one whole");
  const cap = { agent: "claude", from: "statusline", on: "alpha", at: clock + 0, limits: [L("5h", "5 hours", 300, 12, clock + H), L("week", "Week", 10080, 90, clock + D)] };
  eq(accounts([q2, cap], clock)[0].limits.map((l) => l.used), [10, 71], "a capture as new does not raise a claude record (only a newer and higher one would)");
  eq(accounts([q2, { ...cap, at: clock + S }], clock)[0].limits.map((l) => l.used), [12, 90], "a newer, higher capture does");
}

// Antigravity has its own schedule. A missing installation, a timeout or a late answer
// never holds up the files or changes when Claude Code is asked.
{
  const step = async (ms, rush = false) => {
    agyCalls.length = 0;
    clock += ms;
    if (rush) hurry();
    look(cx, clock);
    await tick();
    return agyCalls.map((c) => c[1]);
  };
  const windows = (command) => command === "sh" ? NOSH : agySays();
  await start({ "": claudeSays(5, 8), alpha: codexSays(3), foxtrot: (cmd) => cmd === "sh" ? NOSH : "" },
    { "": agySays(), alpha: HANG, foxtrot: windows });
  eq(agyCalls.slice(0, THERE.length).map((c) => c[1]), THERE, "agy is asked on each reachable machine");
  eq(agyCalls[0], ["sh", "", ["-c", AGY_SH, "glyph"], ASK_WAIT], "Antigravity gets its own timeout");
  eq(agyCalls.at(-1), ["powershell", "foxtrot", ["-NoProfile", "-NonInteractive", "-Command", AGY_PS], ASK_WAIT], "PowerShell fallback for agy");
  eq(reads.get("alpha").kept.codex.limits[0].used, 3, "Codex already read while agy is still running");
  eq(details(clock).at(-1).where, "This Mac, foxtrot", "the same Antigravity windows on two machines give one account");
  eq(await step(ASK_SOON - 1, true), [], "opening the popup too soon does not ask agy again");
  agyAnswers.alpha = agySays(0.5);
  eq(await step(1, true), ["", "alpha", "foxtrot"], "a minute later, opened again, it skips machines with no agy report");
  pending.pop().resolve({ code: 0, stdout: agySays(0) });
  await tick();
  const week = (on) => reads.get(on).kept.agy.limits.find((l) => l.key === "week:Gemini Models").used;
  eq(week("alpha"), 50, "a late reply cannot replace a newer one");
  eq(await step(ASK_EVERY - 1), [], "no regular refresh before five minutes");
  agyAnswers = { "": agySays(0.75), alpha: new Error("timed out"), foxtrot: { code: 1, stdout: agySays(0) } };
  eq(await step(1), ["", "alpha", "foxtrot"], "a fresh Claude cache does not delay the next agy report");
  eq([week(""), week("alpha"), week("foxtrot")], [25, 50, 85], "a new snapshot replaces the old one and both failures leave the last good reading");
  eq(await step(ASK_SOON, true), [""], "failed calls rest even when hurried");
  agyAnswers = { "": "{", alpha: agySays() };
  await step(ASK_REST - ASK_SOON);
  eq([week(""), week("alpha")], [25, 85], "a broken report keeps the old one, and a machine that failed is tried again after half an hour");
}

// A capture that parses but has no rate_limits (a session that has not heard from the API
// yet) leaves what was kept as it was.
{
  await start({ "": printed(["statusline", 30, statusline(33, 44)]) });
  const before = JSON.stringify(reads.get("").kept);
  answers = { "": printed(["statusline", 1, JSON.stringify({ session_id: "s-2", model: { id: "m" }, cwd: "/w" })]) };
  look(cx, clock + EVERY);
  await tick();
  eq([calls.filter((c) => c[1] === "").length, JSON.stringify(reads.get("").kept)], [2, before], "a status line capture without rate_limits, read again: what was kept stays as it was");
  clock += EVERY;
}

// ---- The pill in the bar -----------------------------------------------------------------------
await start({ "": claudeSays(9, 92) + codexSays(4) });
const bar = new Bar(cx);
await tick();
const pillOf = (root) => byId(root, "usage-pill");
// The pill's logo, its meters (each: its fill's width and color), and its number with its color.
const pillLook = (root) => {
  const p = pillOf(root);
  if (!p) return null;
  const [logo, column, number] = p.children.map((c) => c.__node).filter((n) => n.props.absolute === undefined);
  const bars = column.children.map((c) => c.__node.children[0].__node).map((f) => [f.props.w[0], f.props.bg[0] === t.blocked ? "peach" : f.props.bg[0] === t.muted ? "quiet" : f.props.bg[0]]);
  return [logo.arg, bars, number ? [text(number), number.props.text_color[0] === t.blocked ? "peach" : number.props.text_color[0] === t.muted ? "quiet" : "?"] : null];
};
// Its dot, when it has one, and its hover words.
const dotOf = (root) => pillOf(root).children.map((c) => c.__node).find((n) => n.props.absolute !== undefined) ?? null;
const tipOf = (root) => pillOf(root).props.tooltip?.[0] ?? null;
const faint = (root) => pillOf(root).props.opacity?.[0] ?? 1;
// The tab on show in this computer's project: the first is Claude Code's, the second a shell.
const onTab = (n) => HOME.tabs.forEach((c, k) => { c.active = k === n; });
{
  await start({ "": claudeSays(5, 92, 0) }, { "": agySays() });
  const pane = panes().find((p) => p.tab === HOME.tabs[0].id), saved = pane.program;
  ok(tipOf(bar.render()).includes("and Antigravity at 85%"), "a low Antigravity quota lights the dot on another agent's pill");
  pane.program = { ...programOf("antigravity"), agent: true };
  const root = bar.render();
  eq(pillLook(root), ["icons/antigravity.svg", [["37.5%", "quiet"], ["85%", "peach"]], ["85%", "peach"]],
    "the Antigravity tab shows the fullest group for each span, even with a fuller Claude account");
  eq(tipOf(root), "Antigravity: Claude/GPT 5h 38%, Claude/GPT 7d 25%, Gemini 5h 0%, Gemini 7d 85%, and Claude Code at 92% (⇧⌘M)", "each group and span has a distinct name on hover");
  await start({}, { "": agySays(0) });
  eq(pillLook(bar.render())[2], ["3d", "peach"], "an exhausted group gives the pill its reset timer");
  eq(gauge(everything(), clock + 3 * D).text, "25%", "the next live window leads once that group resets");
  pane.program = saved;
  await start({ "": claudeSays(9, 92) + codexSays(4) });
}
{
  ok(timers.filter((x) => x.ms === 1000 && x.every).length >= 2, "the bar has a timer of its own for the usage, every second");
  let root = bar.render();
  let count = 0;
  walk(root, (n) => { if (n.id?.startsWith("usage-")) count += 1; });
  eq([count, pillLook(root)], [1, ["icons/claude.svg", [["9%", "quiet"], ["92%", "peach"]], ["92%", "peach"]]], "one pill, though two agents were read: the tab on show is Claude Code's, so its logo, the 5 hours over the week, and its most used limit's percent, peach from 80");
  const p = pillOf(root);
  eq([p.props.h[0], p.props.rounded_full !== undefined, p.props.flex_none !== undefined, p.props.cursor_pointer !== undefined], [26, true, true, true], "26px tall, round ends, its own width, a pointer");
  const column = p.children[1].__node;
  eq([column.props.w[0], column.props.gap[0], column.children.map((c) => [c.__node.props.h[0], c.__node.props.bg[0]])], [22, 2, [[4, t.border], [2, t.border]]], "its meters: 22px wide, the 5 hours 4px tall over the week 2px, 2px apart, on the border's color");
  eq(p.children[0].__node.props.w[0], 14, "its logo at 14px");
  eq([tipOf(root), dotOf(root)], ["Claude Code: 5 hours 9%, week 92%, Fable 81% (⇧⌘M)", null], "its hover words: each limit, and the key; no dot while the other account is not running low");
  // Where it stands: after the bell and the tick, before the Files button.
  const strip = byId(root, "strip");
  const has = (n, id) => { let found = false; walk({ __node: n }, (x) => { if (x.id === id) found = true; }); return found; };
  const at = (id) => strip.children.findIndex((c) => c?.__node && has(c.__node, id));
  eq([at("wants-done") < at("usage-pill"), at("panel-files") - at("usage-pill")], [true, 1], "after the bell and the tick, and before the Files button");
  // Colors at 79 and 80, each meter by its own, the number by the most used.
  await start({ "": claudeSays(79, 80, 0) });
  root = bar.render();
  eq(pillLook(root).slice(1), [[["79%", "quiet"], ["80%", "peach"]], ["80%", "peach"]], "79 is quiet, 80 is peach");
  await start({ "": claudeSays(79, 12, 0) });
  eq(pillLook(bar.render()).slice(1), [[["79%", "quiet"], ["12%", "quiet"]], ["79%", "quiet"]], "79 at most: all quiet");
  await start({ "": claudeSays(3, 12, 79.6) });
  eq(pillLook(bar.render()).slice(1), [[["3%", "quiet"], ["12%", "quiet"]], ["80%", "peach"]], "a model's limit counts for the number: 79.6 is written 80%, and is peach as written");
  await start({ "": claudeSays(0, 12, 0) });
  const empty = pillOf(bar.render()).children[1].__node.children[0].__node.children[0].__node;
  eq([empty.props.w[0], empty.props.min_w], ["0%", undefined], "nothing used: no fill");
  await start({ "": claudeSays(0.4, 12, 0) });
  eq(pillOf(bar.render()).children[1].__node.children[0].__node.children[0].__node.props.min_w[0], 2, "anything used: at least 2px");
  // With nothing read nothing is drawn.
  await start({});
  eq(pillOf(bar.render()), null, "nothing read: nothing drawn");
  // Short of room the number goes, and the logo and the meters stay.
  await start({ "": claudeSays(9, 92) + codexSays(4) });
  bar.room = 2000;
  root = bar.render();
  ok(Boolean(pillLook(root)[2]), "(with room: the number)");
  bar.room = 250;
  root = bar.render();
  eq([pillLook(root), Boolean(byId(root, "start-one"))], [["icons/claude.svg", [["9%", "quiet"], ["92%", "peach"]], null], true], "short of room, as the launchers become one button: no number, the logo and meters stay");
  // The room it gives the tabs is not taken back: measured with the number gone, it is taken as
  // it would be with it on show.
  const number = 6 + textWidth("92%", 11.5);
  const edge = (() => { for (let r = 250; r < 1000; r++) { bar.terse = false; bar.room = r; if (!byId(bar.render(), "start-one")) return r; } return null; })();
  ok(edge !== null, `(the number comes back at ${edge}px)`);
  bar.terse = false;
  bar.room = edge - 1;
  bar.render();
  bar.room = edge - 1 + Math.floor(number);
  ok(!pillLook(bar.render())[2], "just short of room, the room the number gave does not bring it back");
  bar.room = edge + Math.ceil(number);
  ok(Boolean(pillLook(bar.render())[2]), "more room than that does");
  bar.room = null;
  // Drawn again when what the pill shows changes, and no more often.
  bar.render();
  notified = 0;
  bar.meter(cx);
  await tick();
  eq(notified, 0, "nothing new: not drawn again");
  answers = { "": claudeSays(9, 95) };
  clock += EVERY;
  bar.meter(cx);
  await tick();
  bar.meter(cx);
  eq(notified, 1, "a read that changed a number: drawn again, once");
  bar.render();
  clock += 57 * M;
  bar.meter(cx);
  await tick();
  eq([notified, shown()[0]], [2, ["claude", "95%", [0, 95]]], "a window that started over: drawn again, its meter empty");
  bar.render();
  globalThis.__platform = "linux";
  eq(tipOf(bar.render()), "Claude Code: 5 hours 0%, week 95%, Fable 81% (Ctrl+Shift+M)", "Linux: its key there");
  globalThis.__platform = "macos";
  // A name and a logo from Herdr's table when it has the agent, else by its key.
  eq(programOf("codex", [[{ key: "codex", name: "Codex CLI", icon: "icons/codex.svg", tint: true }]]).name, "Codex CLI", "Herdr's own name for it");
  eq(programOf("claude", [null, []]), { key: "claude", name: "Claude Code", icon: "icons/claude.svg", tint: false }, "without the table: its icon by its key");
  await start({ "": printed(["statusline", 60, statusline(100, 40, 2 * H + 13 * M)]) });
  bar.terse = true;
  bar.room = edge + Math.ceil(6 + textWidth("2h 13m", 11.5) + 6);
  ok(Boolean(byId(bar.render(), "usage-pill-time")), "the countdown fits as soon as there is room for its text, padding and gap");
  SHARED["glyph.usage.timeFormat"] = "utc";
  bar.terse = true;
  eq(byId(bar.render(), "usage-pill-time"), null, "the longer UTC label needs more room at the same width");
  delete SHARED["glyph.usage.timeFormat"];
  bar.room = null;
}

// Whose account the one pill is for: the agent's of the tab on show, on the machine whose
// project is on show, with a dot when another account there is running low. Where that agent
// has none there, the fullest there, and where the machine has none at all, the fullest
// anywhere, faint.
{
  const sl = (age, five, week, fiveIn, weekIn) => printed(["statusline", age, statusline(five, week, fiveIn, weekIn)]);
  // The agent of the tab on show.
  await start({ "": claudeSays(9, 42, 0) + codexSays(4), alpha: claudeSays(9, 42, 0) + codexSays(4) });
  let root = bar.render();
  eq([pillLook(root)[0], pillLook(root)[2], tipOf(root)], ["icons/claude.svg", ["42%", "quiet"], "Claude Code: 5 hours 9%, week 42%, Fable 0% (⇧⌘M)"], "a tab of Claude Code's on show: Claude Code's account");
  showOn("alpha");
  root = bar.render();
  eq([pillLook(root), tipOf(root), dotOf(root)], [["icons/codex.svg", [["4%", "quiet"]], ["4%", "quiet"]], "Codex: week 4% (⇧⌘M)", null], "a tab of Codex's on show: Codex's, a week only, one meter");
  showOn("");
  // A dot: another account of that machine is running low.
  await start({ "": claudeSays(9, 42, 0) + codexSays(85) });
  root = bar.render();
  eq([pillLook(root)[2], tipOf(root)], [["42%", "quiet"], "Claude Code: 5 hours 9%, week 42%, Fable 0%, and Codex at 85% (⇧⌘M)"], "Codex at 85 beside the tab's Claude Code at 42: the pill stays Claude Code's, and its words name the other");
  const dot = dotOf(root);
  eq([dot.props.absolute !== undefined, dot.props.top[0], dot.props.right[0], dot.props.size[0], dot.props.rounded_full !== undefined, dot.props.bg[0], pillOf(root).props.relative !== undefined], [true, 2, 1, 6, true, t.blocked, true], "and a peach dot, 6px, at the pill's top right corner");
  await start({ alpha: claudeSays(9, 92) + codexSays(4) });
  showOn("alpha");
  root = bar.render();
  eq([pillLook(root)[2], Boolean(dotOf(root)), tipOf(root)], [["4%", "quiet"], true, "Codex: week 4%, and Claude Code at 92% (⇧⌘M)"], "a Codex tab while Claude Code's account there is at 92: Codex's, with the dot");
  showOn("");
  await start({ "": claudeSays(9, 92) + codexSays(85) });
  root = bar.render();
  eq([pillLook(root)[2], tipOf(root)], [["92%", "peach"], "Claude Code: 5 hours 9%, week 92%, Fable 81%, and Codex at 85% (⇧⌘M)"], "both running low: the tab's own in peach, and the dot for the other");
  await start({ "": claudeSays(9, 92) + codexSays(85), bravo: sl(60, 30, 99, 3 * H, 4 * D) });
  eq(tipOf(bar.render()), "Claude Code: 5 hours 9%, week 92%, Fable 81%, and Codex at 85% (⇧⌘M)", "an account running low on another machine is not this one's: the dot is for this machine's");
  // A tab whose agent has no account there: the fullest of that machine.
  await start({ "": claudeSays(9, 42, 0) + codexSays(85) });
  onTab(1);
  root = bar.render();
  eq([pillLook(root)[0], pillLook(root)[2], dotOf(root), faint(root)], ["icons/codex.svg", ["85%", "peach"], null, 1], "a shell's tab on show: the fullest account of this computer, Codex's, and no dot for one that is not running low");
  onTab(0);
  await start({ "": codexSays(4) });
  eq([pillLook(bar.render())[0], faint(bar.render())], ["icons/codex.svg", 1], "a tab of Claude Code's and nothing read of Claude Code: the fullest there is, Codex's");
  // The machine whose project is on show.
  await start({ "": claudeSays(9, 42, 0), bravo: sl(2400, 30, 97, 3 * H, 4 * D), alpha: sl(60, 5, 20, 2 * H, 5 * D) });
  root = bar.render();
  eq([pillLook(root).slice(1), faint(root), dotOf(root)], [[[["9%", "quiet"], ["42%", "quiet"]], ["42%", "quiet"]], 1, null], "three accounts, a project of this computer on show: the pill is this computer's account, though another machine's is fuller, and no dot for that one");
  showOn("bravo");
  root = bar.render();
  eq([pillLook(root).slice(1), faint(root), tipOf(root)], [[[["30%", "quiet"], ["97%", "peach"]], ["97%", "peach"]], 1, "Claude Code: 5 hours 30%, week 97% (⇧⌘M)"], "a project of bravo on show: bravo's account");
  notified = 0;
  showOn("alpha");
  bar.meter(cx);
  eq([notified, pillLook(bar.render())[2]], [1, ["20%", "quiet"]], "another machine's project shown: the bar is drawn again, with that machine's account, Claude Code's though its tab is Codex's, of which alpha has none");
  showOn("foxtrot");
  root = bar.render();
  eq([pillLook(root).slice(1), faint(root), dotOf(root)], [[[["30%", "quiet"], ["97%", "peach"]], ["97%", "peach"]], 0.45, null], "a project of foxtrot, which has no account: the fullest account anywhere, faint, with no dot");
  eq(tipOf(root), "Claude Code on other machines: 5 hours 30%, week 97%, fullest of 3 accounts (⇧⌘M)", "its words say it is of other machines, and the fullest of how many");
  showOn("");
  eq([gauge(everything(), clock).text, gauge(everything(), clock).away, gauge(everything(), clock, [], "", "bravo", [], "claude").text, gauge([], clock)], ["97%", false, "97%", null], "gauge() with no machine named: the fullest anywhere; with one: that machine's, as the bar's meters() asks for the one on show; nothing read: none");
  eq(meters(clock).length, 1, "(meters() is the bar's: that pill in a list)");
  // A machine that is logged in to an account and has no record of its own shows that account,
  // as it was read elsewhere.
  await start({ "": claudeSays(9, 42, 0) + login("claude", DANA, "org-1"), bravo: login("claude", DANA, "org-1"), alpha: sl(2400, 30, 97, 3 * H, 4 * D) + login("claude", LEE, "org-2"), foxtrot: login("claude", SAM, "org-3") });
  showOn("bravo");
  root = bar.render();
  eq([pillLook(root)[2], faint(root), tipOf(root)], [["42%", "quiet"], 1, "Claude Code: 5 hours 9%, week 42%, Fable 0% (⇧⌘M)"], "bravo has no record and the login this computer has: the account as read here, not faint");
  showOn("foxtrot");
  root = bar.render();
  eq([pillLook(root)[2], faint(root), tipOf(root)], [["97%", "peach"], 0.45, `Claude Code on other machines, ${LEE}: 5 hours 30%, week 97%, fullest of 2 accounts (⇧⌘M)`], "foxtrot's login was read nowhere: the fullest elsewhere, faint, and its words say whose that is");
  showOn("");
  // Two accounts of one agent on one machine: the fullest of them, and whose it is.
  await start({ "": printed(["codex", 60, codexLine(win(6, 10080, 3 * D), null, M), "acct-9"]) + login("codex", LEE, "acct-7"), alpha: printed(["codex", 90, codexLine(win(25, 10080, 2 * D), null, 2 * M), "acct-7"]) + login("codex", LEE, "acct-7") });
  root = bar.render();
  eq([pillLook(root)[2], tipOf(root), dotOf(root)], [["25%", "quiet"], `Codex, ${LEE}: week 25%, fullest of 2 accounts (⇧⌘M)`, null], "this computer has a record another account made, and is logged in to the one alpha read: the fullest of its two, and whose");
  await start({ "": claudeSays(9, 50, 0), bravo: sl(2400, 30, 50, 3 * H, 4 * D) });
  eq(gauge(everything(), clock).bars[0].used, 9, "two accounts as full: the one with the newer record");
  // Bars: a window shorter than a day 4px tall, a longer one 2px.
  await start({ "": printed(["codex", 60, codexLine(win(5, 180, H), win(6, 2880, D))]) });
  eq(pillOf(bar.render()).children[1].__node.children.map((c) => c.__node.props.h[0]), [4, 2], "3 hours is under a day: 4px; 2 days: 2px");
  // Used up: the number is when it starts over.
  await start({ "": sl(60, 100, 40, 2 * H + 13 * M, 3 * D) });
  root = bar.render();
  eq([pillLook(root)[2], tipOf(root)], [["2h 13m", "peach"], "Claude Code: 5 hours 100%, week 40% (⇧⌘M)"], "a limit at 100: the number is when it starts over, in peach, and the words still give the percents");
  await start({ "": sl(60, 99.6, 100, 40 * M, 3 * D + 2 * H) });
  eq(pillLook(bar.render())[2], ["3d 2h", "peach"], "two at 100 (99.6 is written so): time left until the later reset");
  await start({ "": printed(["statusline", 60, '{"rate_limits":{"five_hour":{"used_percentage":100},"seven_day":{"used_percentage":20,"resets_at":' + secs(D) + "}}}"]) });
  eq(pillLook(bar.render())[2], ["100%", "peach"], "its time not known: 100%");
  eq(byId(bar.render(), "usage-pill-time"), null, "100% without a known reset has no timer to click");
}

// A click on the pill opens the popup under it, and a click on it while that shows closes it,
// as the bell's and the tick's.
{
  await start({ "": claudeSays(9, 92) + codexSays(4) });
  const click = (x = 900) => {
    const c = pillOf(bar.render());
    CALLS.length = 0; stopped = 0;
    c.handlers["on_mouse_down:left"]({ position: { x, y: 20 } }, cx);
    c.handlers.on_click({}, cx);
    return CALLS.map((k) => (k[0] === "closeOverlay" ? `close ${k[1]}` : `open ${JSON.stringify(k[1].at)}`));
  };
  // The popup, as Herdr makes it: its copy, told its overlay.
  // The fake app gives every overlay the id ov1: a popup that must stay apart from the next one gets another.
  const shown = (overlay = "ov1") => { globalThis.__props = { role: "usage", overlay }; return new Usage(cx); };
  const words = () => tipOf(bar.render());
  click();
  eq([CALLS, stopped], [[["openOverlay", { mod: "glyph", kind: "popup", at: { x: 730, y: 40 }, width: 340, props: { role: "usage" } }]], 1], "the pill opens the popup, 340px wide, centered under the press and under the bar, and the press goes no further");
  let pop = shown();
  eq(words(), null, "the popup open: the pill has no hover words");
  eq(click(), ["close ov1"], "the pill again closes it, and opens none");
  pop.gone();
  clock += 500;
  eq(words(), "Claude Code: 5 hours 9%, week 92%, Fable 81% (⇧⌘M)", "the popup gone: its words are back");
  click();
  pop = shown();
  pop.gone();
  eq(click(), [], "when the press beside it closed the popup first, the click opens none either");
  clock += 500;
  globalThis.__zoom = 2;
  eq(click(1200), ['open {"x":860,"y":80}'], "at a zoom, in the window's pixels");
  delete globalThis.__zoom;
  shown().gone();
  clock += 500;
  CALLS.length = 0;
  const c = pillOf(bar.render());
  byId(bar.render(), "wants-blocked").handlers["on_mouse_down:left"]({ position: { x: 900, y: 20 } }, cx);
  c.handlers.on_click({}, cx);
  eq(CALLS, [], "a click with no press of its own opens nothing");
  // The key: under the window's top edge, and closed when sent again.
  CALLS.length = 0;
  bar.command("usage", cx);
  eq(CALLS, [["openOverlay", { mod: "glyph", kind: "popup", at: "top", offset: 40, width: 340, props: { role: "usage" } }]], "the key opens it under the window's top edge");
  eq(words(), "Claude Code: 5 hours 9%, week 92%, Fable 81% (⇧⌘M)", "opened by the key, away from the pill: it keeps its words");
  pop = shown();
  CALLS.length = 0;
  bar.command("usage", cx);
  eq(CALLS, [["closeOverlay", "ov1"]], "and closes it when it shows");
  pop.gone();
  clock += 500;
  click();
  pop = shown("ov2");
  CALLS.length = 0;
  bar.command("usage", cx);
  eq(CALLS, [["closeOverlay", "ov2"]], "and the one the pill opened too, opening none");
  pop.gone();
  clock += 500;
  bar.command("usage", cx);
  pop = shown("ov3");
  eq(click(), ["close ov3"], "with the key's on show, a click on the pill closes it");
  pop.gone();
  globalThis.__props = undefined;
  clock += 500;
}

// ---- The popup ---------------------------------------------------------------------------------
{
  let last = null;
  // `view`: as if someone had picked it ("all" for every machine's accounts); none, as it opens.
  const fresh = (view = null, overlay = "ov9") => {
    last?.gone();
    globalThis.__props = { role: "usage", overlay };
    CALLS.length = 0; timers.length = 0;
    const w = (last = new Usage(cx));
    if (view) w.chosen = view;
    const api = { w, root: w.render() };
    api.draw = () => (api.root = w.render());
    api.key = (k, keystroke = k) => { stopped = 0; byId(api.root, "usage").handlers.on_key_down({ key: k, keystroke, modifiers: {} }, cx); return api.draw(); };
    return api;
  };
  const heads = (root) => { const out = []; walk(root, (n) => { if (n.id?.startsWith("usage-head-")) out.push(n.children.slice(1).map((c) => text(c.__node))); }); return out; };
  const rows = (root) => { const out = []; walk(root, (n) => { if (/^usage-(claude|codex|antigravity)-\d+-/.test(n.id ?? "")) out.push([n.children[0], n.children[2], n.children[3]].map((c) => text(c.__node))); }); return out; };
  const lines = (root) => byId(root, "usage-list").children.filter((c) => c.__node.props.h?.[0] === 1).length;
  // The times left, in its words, from noon on the Sunday.
  clock = NOON;
  eq([until(clock + 57 * M, clock), until(clock + 57 * M - 1, clock), until(clock + 2 * H + 57 * M, clock), until(clock + 23 * H + 59 * M, clock), until(clock + 28 * H, clock), until(clock + 3 * D + 4 * H + 30 * M, clock), until(null, clock), until(clock, clock)],
    ["57m", "57m", "2h 57m", "23h 59m", "1d 4h", "3d 4h", "", ""], "minutes, hours and minutes, then days and hours");
  eq([1, H - 1, D, 7 * D].map((span) => until(clock + span, clock)), ["1m", "1h", "1d", "7d"], "rounds up the last minute and omits trailing zeros");
  // One account each.
  await start({ "": claudeSays(9, 92) + codexSays(4) });
  answers = {};
  let a = fresh();
  eq(heads(a.root), [["Claude Code", "This Mac", "2m"], ["Codex", "This Mac", "3h"]], "a head for each account: its name, the machines it was read on, though one, and how old its newest record is");
  eq(rows(a.root), [["5 hours", "9%", "57m"], ["Week", "92%", "1d 4h"], ["Fable", "81%", "1d 4h"], ["Week", "4%", "5d"]], "a row for each limit: its name, its percent and time left");
  eq(lines(a.root), 1, "a hairline between the agents");
  const row = byId(a.root, "usage-claude-0-week");
  const column = row.children[3].__node;
  eq([row.props.h[0], row.children[0].__node.props.w[0], row.children[2].__node.props.w[0], column.props.min_w[0], row.children[2].__node.props.text_color[0], byId(a.root, "usage-claude-0-5h").children[2].__node.props.text_color[0]], [24, 64, 38, 64, t.blocked, t.foreground], "rows 24px tall, the name in 64px, the percent in 38, the countdown column in 64");
  const label = byId(a.root, "usage-time-claude-0-week");
  eq([column.handlers.on_click, label.props.w, label.props.h, label.props.px], [undefined, undefined, [18], [3]], "only the label takes a click, at its own width with 3px on each side");
  const bar4 = row.children[1].__node.children[0].__node;
  eq([bar4.props.h[0], bar4.props.bg[0], bar4.children[0].__node.props.w[0], bar4.children[0].__node.props.bg[0]], [4, t.border, "92%", t.blocked], "its meter takes the rest: 4px tall, filled as far as the percent");
  const head = byId(a.root, "usage-head-claude-0");
  eq([head.props.h[0], head.children[0].__node.props.w[0], head.children[1].__node.props.text_size[0], head.children[3].__node.props.text_size[0]], [28, 16, 13, 11.5], "a head 28px tall, the logo at 16, the name at 13, the age at 11.5");
  // It asked for a fresh read as it opened, which the bar's next look makes.
  calls.length = 0;
  look(cx, clock + SOON);
  await tick();
  eq(calls.map((c) => c[1]), THERE, "opening it hurries the next look: every machine is read");
  // Two accounts of one agent, in the view of every machine: each names its machines.
  await start({ "": claudeSays(9, 92) + codexSays(4), bravo: printed(["statusline", 2400, statusline(30, 15, 3 * H + 10 * M, 4 * D)]), alpha: claudeSays(12, 90) });
  a = fresh("all");
  eq(heads(a.root), [["Claude Code", "This Mac, alpha", "2m"], ["Claude Code", "bravo", "40m"], ["Codex", "This Mac", "3h"]], "two accounts: each names its machines, this one first by its own name");
  eq(rows(a.root).slice(0, 5), [["5 hours", "12%", "57m"], ["Week", "92%", "1d 4h"], ["Fable", "81%", "1d 4h"], ["5 hours", "30%", "3h 10m"], ["Week", "15%", "4d"]], "each with its own limits, the same account's at their highest");
  eq([lines(a.root), byId(a.root, "usage-head-claude-1").props.mt[0]], [1, 4], "no hairline between two accounts of one agent");
  eq(pillLook(bar.render(), "claude")[2], ["92%", "peach"], "the bar's pill is this computer's account");
  globalThis.__platform = "linux";
  eq([heads(fresh().root)[0][1], text(byId(fresh().root, "usage-view-here"))], ["This computer, alpha", "This computer"], "this computer as Linux calls it");
  globalThis.__platform = "macos";
  // The cswap mod: where it is installed, a Claude Code account's head opens its popup.
  a = fresh("all");
  await tick();
  const SWAPS = "/Users/me/.config/herdr-app/mods/cswap/mod.json";
  eq([ASKS.filter((x) => x[0] === "readTextFile" && x[1] === SWAPS).length > 0, Boolean(byId(a.draw(), "usage-head-claude-0").handlers.on_click), byId(a.root, "usage-head-claude-0").children.length, byId(a.root, "usage-head-claude-0").props.tooltip[0]],
    [true, false, 4, "Claude Code, on This Mac, alpha"], "as it opens it looks for the cswap mod in the app's home: without it, a head is no control");
  TEXTS[SWAPS] = '{ "place": "none" }';
  a = fresh("all");
  eq(Boolean(byId(a.root, "usage-head-claude-0").handlers.on_click), false, "with it, not before the file was read");
  notified = 0;
  await tick();
  fire(500);
  const head0 = byId(a.draw(), "usage-head-claude-0"), head1 = byId(a.root, "usage-head-claude-1"), headX = byId(a.root, "usage-head-codex-0");
  eq([notified, Boolean(head0.handlers.on_click), Boolean(head1.handlers.on_click), Boolean(headX.handlers.on_click)], [1, true, true, false], "then it draws again: each Claude Code account's head takes a click, Codex's none");
  eq([head0.children.length, head0.children[4].__node.arg, head0.children[4].__node.props.size[0], headX.children.length], [5, "mods/glyph/icons/chevron-right.svg", 12, 4], "and ends in a chevron");
  eq([head0.props.tooltip[0], headX.props.tooltip[0]], ["Claude Code, on This Mac, alpha. Click to switch accounts with cswap", "Codex, on This Mac"], "its hover says what the click does");
  globalThis.__keys = [{ section: "global", keys: "cmd-shift-a", action: "mod.open:cswap" }];
  eq(byId(a.draw(), "usage-head-claude-0").props.tooltip[0], "Claude Code, on This Mac, alpha. Click to switch accounts with cswap (⇧⌘A)", "and ends with the key bound to that mod, where one is");
  delete globalThis.__keys;
  a.draw();
  eq(heads(a.root).map((h) => h.slice(0, 3)), [["Claude Code", "This Mac, alpha", "2m"], ["Claude Code", "bravo", "40m"], ["Codex", "This Mac", "3h"]], "the rest of a head is as it was");
  CALLS.length = 0;
  head1.handlers.on_click({}, cx);
  eq(CALLS, [["closeOverlay", "ov9"], ["openOverlay", { mod: "cswap", kind: "popup", at: "top", offset: 40, width: 360 }]], "a click closes this popup and opens the cswap mod's in its place: under the top edge when the key opened this one");
  last.gone();
  // Opened by the pill, it hangs where this one hung: centered under the press, 360 wide.
  CALLS.length = 0;
  clock += 500;
  globalThis.__props = { role: "bar" };
  byId(bar.render(), "usage-pill").handlers["on_mouse_down:left"]({ position: { x: 900, y: 20 } }, cx);
  byId(bar.render(), "usage-pill").handlers.on_click({}, cx);
  a = fresh("all", "ov1");
  await tick();
  CALLS.length = 0;
  byId(a.draw(), "usage-head-claude-0").handlers.on_click({}, cx);
  eq(CALLS[1], ["openOverlay", { mod: "cswap", kind: "popup", at: { x: 720, y: 40 }, width: 360 }], "opened by the pill: centered under the press");
  last.gone();
  delete TEXTS[SWAPS];
  clock += 500;
  // The two views: the accounts of the machine whose project is on show, which it opens on, and
  // those of every machine.
  const parts = (root) => byId(root, "usage-views").children.map((c) => [c.__node.id, text(c.__node), c.__node.props.bg?.[0] === t.selected]);
  const picked = (root) => parts(root).filter((x) => x[2]).map((x) => x[0].slice(11));
  const icon = (root) => byId(root, "usage-view-here").children[0].__node.arg;
  a = fresh();
  eq(parts(a.root), [["usage-view-here", "This Mac", true], ["usage-view-all", "All machines", false]], "over the list, the two views: this computer by its name, filled as it opens, and every machine");
  eq([icon(a.root), byId(a.root, "usage-view-all").children.length], ["mods/glyph/icons/laptop.svg", 1], "this computer with its laptop, as in the rail; the other part is words alone");
  eq(heads(a.root), [["Claude Code", "This Mac, alpha", "2m"], ["Codex", "This Mac", "3h"]], "as it opens: the accounts of this computer, whose project is on show, each with all its machines");
  const views = byId(a.root, "usage-views"), one1 = byId(a.root, "usage-view-here");
  eq([views.props.h[0], one1.props.h[0], one1.props.flex_1 !== undefined, one1.props.rounded[0], byId(a.root, "usage").children.map((c) => c.__node.id)], [28, 24, true, 8, ["usage-views", "usage-list"]], "the two share a 28px row over the list, each 24px tall with round corners");
  notified = 0;
  byId(a.root, "usage-view-all").handlers.on_click({}, cx);
  eq([notified, picked(a.draw()), heads(a.root).length], [1, ["all"], 3], "a click on the other part: every machine's accounts");
  byId(a.root, "usage-view-all").handlers.on_click({}, cx);
  eq(picked(a.draw()), ["all"], "a click on the part on show changes nothing");
  const went = [];
  for (const k of ["left", "right", "tab", "tab"]) { a.key(k); went.push([picked(a.root)[0], heads(a.root).length, stopped]); }
  eq(went, [["here", 2, 1], ["all", 3, 1], ["here", 2, 1], ["all", 3, 1]], "Left, Right and Tab go from one view to the other, and go no further");
  // The project on show is another machine's.
  showOn("bravo");
  a = fresh();
  eq([parts(a.root)[0].slice(1), icon(a.root), heads(a.root)], [["bravo", true], "mods/glyph/icons/server.svg", [["Claude Code", "bravo", "40m"]]], "a project of bravo on show: bravo by its name, with a server, and its account");
  notified = 0;
  showOn("alpha");
  fire(500);
  eq([notified, parts(a.draw())[0][1], heads(a.root)], [1, "alpha", [["Claude Code", "This Mac, alpha", "2m"]]], "another machine's project shown while it is open: it follows");
  // A machine with no account of what the popup lists: every machine's at once.
  showOn("foxtrot");
  a = fresh();
  eq([picked(a.root), heads(a.root).length], [["all"], 3], "a project of foxtrot on show, which has no account: it opens on every machine's");
  a.key("tab");
  eq([picked(a.root), text(byId(a.root, "usage-none")), byId(a.root, "usage-list")], [["here"], "No usage found on foxtrot", null], "its own view, once picked, says it has none");
  a = fresh();
  answers = { foxtrot: printed(["statusline", 60, statusline(50, 60, 2 * H, 6 * D)]) };
  look(cx, clock + EVERY);
  await tick();
  notified = 0;
  fire(500);
  eq([notified, picked(a.draw()), heads(a.root)], [1, ["here"], [["Claude Code", "foxtrot", "1m"]]], "left as it opened, it comes to foxtrot's own once foxtrot has an account");
  a = fresh("all");
  fire(500);
  eq(picked(a.draw()), ["all"], "a view someone picked stays");
  showOn("alpha");
  eq([picked(fresh().root), heads(fresh().root)], [["here"], [["Claude Code", "This Mac, alpha", "2m"]]], "a project of alpha on show, which has an account of Claude Code's and none of Codex's: alpha's own view, and Codex's is in the other");
  showOn("");
  // An account whose email is known is called by it, and its machines are those it was read on
  // and those logged in to it.
  await start({
    "": claudeSays(9, 92) + codexSays(4) + login("claude", DANA, "org-1") + login("codex", LEE, "acct-7"),
    alpha: claudeSays(12, 90) + login("claude", DANA, "org-1") + printed(["codex", 5 * 86400, codexLine(win(25, 10080, 2 * D), null, 5 * D), "acct-7"]) + login("codex", LEE, "acct-7"),
    bravo: printed(["statusline", 2400, statusline(30, 15, 3 * H + 10 * M, 4 * D)]) + login("claude", SAM, "org-3"),
    foxtrot: login("claude", SAM, "org-3") + login("codex", LEE, "acct-7"),
  });
  a = fresh("all");
  eq(heads(a.root), [[DANA, "This Mac, alpha", "2m"], [SAM, "bravo, foxtrot", "40m"], [LEE, "This Mac, alpha, foxtrot", "3h"]], "each account by its email in place of its agent's name, with the machines it was read on and those logged in to it");
  eq(rows(a.root).slice(5), [["Week", "4%", "5d"]], "Codex's two records, a week apart in when they start over, are one account's: one row, the newer record's");
  const h0 = byId(a.root, "usage-head-claude-0");
  eq([h0.props.tooltip[0], byId(a.root, "usage-head-codex-0").props.tooltip[0]], [`Claude Code, ${DANA}, on This Mac, alpha`, `Codex, ${LEE}, on This Mac, alpha, foxtrot`], "a head's hover says all of it: the agent, the email, every machine");
  eq([h0.children[1].__node.props.flex_shrink[0], h0.children[1].__node.props.truncate !== undefined, h0.children[2].__node.props.min_w[0], h0.children[2].__node.props.flex_1 !== undefined], [1, true, 40, true], "the email is cut short only when it is too long for the head, and the machines take the room it leaves, 40px at least");
  showOn("foxtrot");
  a = fresh();
  eq([picked(a.root), heads(a.root)], [["here"], [[SAM, "bravo, foxtrot", "40m"], [LEE, "This Mac, alpha, foxtrot", "3h"]]], "foxtrot has no record of its own: its view has the accounts it is logged in to, as read elsewhere");
  showOn("");
  await start({ "": claudeSays(9, 92) });
  eq(byId(fresh().root, "usage-head-claude-0").props.tooltip[0], "Claude Code, on This Mac", "an account with no email known: its agent's name, in the head and in its hover");
  // With no other machine there is one view, and no row to pick it.
  globalThis.__alone = true;
  a = fresh();
  for (const k of ["left", "right", "tab"]) a.key(k);
  eq([byId(a.root, "usage-views"), byId(a.root, "usage").children.map((c) => c.__node.id), CALLS, stopped], [null, ["usage-list"], [], 0], "this computer alone: no views to pick, the list is all there is, and Left, Right and Tab go on");
  delete globalThis.__alone;
  await start({ "": claudeSays(9, 92) + codexSays(4), bravo: printed(["statusline", 2400, statusline(30, 15, 3 * H + 10 * M, 4 * D)]), alpha: claudeSays(12, 90) });
  // A popup given an agent, as an older bar might open one, lists every agent's all the same.
  globalThis.__props = { role: "usage", agent: "claude", overlay: "ov9" };
  last?.gone();
  last = new Usage(cx);
  last.chosen = "all";
  eq(heads(last.render()).map((h) => h[0]), ["Claude Code", "Claude Code", "Codex"], "props that name an agent: every agent's all the same");
  // An agent read after it opened joins the list.
  await start({ "": claudeSays(9, 92) });
  a = fresh();
  eq(heads(a.root).map((h) => h[0]), ["Claude Code"], "(Claude Code alone was read)");
  answers = { "": claudeSays(9, 92) + codexSays(6) };
  look(cx, clock + EVERY);
  await tick();
  notified = 0;
  fire(500);
  eq([notified, heads(a.draw()).map((h) => h[0])], [1, ["Claude Code", "Codex"]], "an agent read while it is open: drawn again with it");
  // Nothing read.
  await start({});
  a = fresh();
  eq([text(byId(a.root, "usage-none")), heads(a.root), rows(a.root)], ["No usage found yet", [], []], "nothing read: one line says so");
  // It follows what was read, and the time.
  await start({ "": claudeSays(9, 92) });
  a = fresh();
  notified = 0;
  fire(500);
  fire(500);
  eq(notified, 0, "nothing changed: not drawn again");
  clock += 5 * S;
  fire(500);
  eq(notified, 0, "nor five seconds on, with the same words and the ticks where they were (a tick moves by a thousandth of its window: every 18 s for 5 hours)");
  clock += 56 * S;
  fire(500);
  eq(notified, 1, "a minute on, the time left changed: drawn again");
  a.draw();
  eq(rows(a.root)[0], ["5 hours", "9%", "56m"], "and it says so");
  answers = { "": claudeSays(20, 92) };
  look(cx, clock + EVERY);
  await tick();
  fire(500);
  eq(notified, 2, "a read that came: drawn again");
  // Esc closes it, once; other keys go on.
  a = fresh();
  a.key("down");
  eq([CALLS, stopped], [[], 0], "it has nothing to pick: other keys go on");
  a.key("escape");
  eq([CALLS, stopped], [[["closeOverlay", "ov9"]], 1], "Esc closes it");
  a.key("escape");
  eq(CALLS, [["closeOverlay", "ov9"]], "once");
  // How much of each window has passed: a tick on its bar.
  clock = NOON;
  await start({ "": claudeSays(9, 92) + codexSays(4) + printed(["statusline", 30, '{"rate_limits":{"seven_day":{"used_percentage":20}}}']) });
  a = fresh();
  const ticks = (root) => { const out = []; walk(root, (n) => { if (/^usage-(claude|codex)-\d+-/.test(n.id ?? "")) { const track = n.children[1].__node.children[0].__node; out.push(track.children[1]?.__node.props.left[0] ?? null); } }); return out; };
  eq(ticks(a.root), [null, "81%", "83.3%", "83.3%", "28.6%"], "a tick on each bar at how much of its window has passed: 243 of 300 minutes, 140 of 168 hours, 2 of 7 days; none on a week with no time (an account of its own)");
  eq(byId(a.root, "usage-time-claude-0-week"), null, "a row with no reset time has no time button");
  const tick1 = byId(a.root, "usage-claude-1-5h").children[1].__node.children[0].__node.children[1].__node;
  eq([tick1.props.absolute !== undefined, tick1.props.w[0], tick1.props.h[0], tick1.props.top[0], tick1.props.bg[0]], [true, 1, 8, -2, t.muted], "a 1px line, 8px tall over the 4px bar, in the muted color");
  eq([pace(L("5h", "5 hours", 300, 1, null), clock), pace(L("5h", "5 hours", 300, 1, clock - 1), clock), pace(L("x", "x", null, 1, clock + H), clock), pace(L("5h", "5 hours", 300, 1, clock + 6 * H), clock), pace(L("5h", "5 hours", 300, 1, clock + 5 * H), clock)], [null, null, null, null, 0],
    "no tick without a reset time, a length, or a window running now");
  ok(!pillOf(bar.render(), "claude").children[1].__node.children.some((c) => c.__node.children.length > 1), "the bar's pills have none");
  // A limit used up keeps its percent in the popup.
  await start({ "": printed(["statusline", 60, statusline(100, 40, 2 * H + 13 * M, 3 * D)]) });
  eq(rows(fresh().root)[0], ["5 hours", "100%", "2h 13m"], "a limit at 100: the popup still says 100%");
  // The bar and popup share one format, including across popup instances. In Tokyo this
  // reset falls on New Year's Day, while the UTC date is still in December.
  const savedClock = clock;
  clock = Date.UTC(2026, 11, 31, 14);
  process.env.TZ = "Asia/Tokyo";
  await start({ "": printed(["statusline", 60, statusline(100, 40, 2 * H + 13 * M, D)]) + codexSays(4) });
  a = fresh();
  const labels = () => rows(a.draw()).map((r) => r[2]);
  const clickTime = (node) => {
    stopped = 0;
    node.handlers["on_mouse_down:left"]({}, cx);
    node.handlers.on_click({}, cx);
    return stopped;
  };
  SHARED["glyph.usage.timeFormat"] = "unknown";
  eq(labels(), ["2h 13m", "1d", "5d"], "an unknown saved format falls back to time left");
  const timer = byId(bar.render(), "usage-pill-time");
  eq([timer.props.w, timer.props.h, timer.props.px], [undefined, [18], [3]], "the bar timer hugs the text at the same height as the popup timer");
  ok(timer.props.tooltip[0].includes("1 Jan 01:13 local, 31 Dec 16:13 UTC"), "hover shows both calendar dates before any click");
  eq([clickTime(timer), CALLS, labels()], [2, [], ["1 Jan 01:13", "1 Jan 23:00", "5 Jan 23:00"]], "a timer press and click stop at the bar timer, open no overlay, and change every row to local time");
  eq(text(byId(bar.render(), "usage-pill-time")), "1 Jan 01:13", "the bar shows the local reset");
  const weekTime = byId(a.root, "usage-time-claude-0-week");
  eq([clickTime(weekTime), labels()], [2, ["31 Dec 16:13 UTC", "1 Jan 14:00 UTC", "5 Jan 14:00 UTC"]], "a click on another row advances the whole column to UTC");
  a = fresh("all");
  eq([labels()[0], text(byId(bar.render(), "usage-pill-time"))], ["31 Dec 16:13 UTC", "31 Dec 16:13 UTC"], "both views and a reopened popup use the saved format");
  a.key("t", "cmd-t");
  eq([stopped, labels()[0]], [0, "31 Dec 16:13 UTC"], "modified T passes through");
  a.key("t");
  eq([stopped, labels()[0]], [1, "2h 13m"], "T cycles back to the countdown");
  clock += M;
  eq(labels()[0], "2h 12m", "the countdown follows the clock");
  clock += 2 * H + 12 * M;
  eq([byId(a.draw(), "usage-time-claude-0-5h"), byId(bar.render(), "usage-pill-time")], [null, null], "at the reset, the expired timer loses its click target in both places");
  clock = savedClock;
  process.env.TZ = "UTC";
  await start({ "": codexSays(4) }, { "": agySays() });
  a = fresh();
  eq(heads(a.root).at(-1), ["Antigravity", "This Mac", "now"], "Antigravity is identified by agent and machine");
  eq(rows(a.root).slice(1), [["Claude/GPT 5h", "38%", "1h"], ["Claude/GPT 7d", "25%", "4d"], ["Gemini 5h", "0%", ""], ["Gemini 7d", "85%", "3d"]], "the popup shows all group limits and only known reset times");
  eq(byId(a.root, "usage-list").props.h[0], 52 + 9 + 28 + 4 * 24, "the four windows and the divider fit");
  const agyRow = byId(a.root, "usage-antigravity-0-5h:Claude and GPT models");
  ok(agyRow.children[0].__node.props.w[0] > textWidth("Claude/GPT 5h", 12), "the group and its window fit in the label");
  eq(agyRow.children[1].__node.children[0].__node.children[1].__node.props.left[0], "80%", "one hour left on the group's five-hour window");
  // Up, Down and Enter do nothing: there is no row to pick.
  await start({ "": claudeSays(9, 92) + codexSays(4) });
  a = fresh();
  for (const k of ["up", "down", "enter"]) a.key(k);
  eq([CALLS, stopped, byId(a.root, "usage").children.map((c) => c.__node.id)], [[], 0, ["usage-views", "usage-list"]], "Up, Down and Enter go on: the views and the list are all there is");
  // It scrolls past 520px.
  const many = {};
  THERE.forEach((on, i) => { many[on] = printed(["statusline", 60, statusline(10 + i, 20 + i, H + i * M, D + i * D)], ["codex", 60, codexLine(win(i, 10080, D + i * H), null, M)]); });
  await start(many);
  a = fresh("all");
  eq([byId(a.root, "usage-list").props.h[0], byId(a.root, "usage-list").props.overflow_y_scrollbar !== undefined], [520, true], "twelve accounts: the list is 520px tall and scrolls");
  eq([byId(fresh().root, "usage-list").props.h[0], heads(fresh().root).length], [137, 2], "this computer's two: as tall as they are");
  await start({});
  a = fresh();
  eq([text(byId(a.root, "usage-none")), byId(a.root, "usage-list")], ["No usage found yet", null], "nothing read: the line that says so");
  // Going, it ends its timers.
  a = fresh();
  const mine = [...timers];
  eq([mine.map((x) => x.ms).sort(), mine.some((x) => x.cancelled)], [[500, 600], false], "open, it has its two timers running");
  a.w.gone();
  eq(mine.map((x) => x.cancelled), [true, true], "closed, it ends them");
  const older = { ...cx, timer: { every() {}, after() {} } };
  let threw = null;
  try { new Usage(older).gone(); } catch (e) { threw = e; }
  eq(threw, null, "with timers that give nothing back, it closes all the same");
  last = null;
  globalThis.__props = undefined;
}

eq([AGENTS, HOT, EVERY, SOON, WAIT], [["claude", "codex", "antigravity"], 80, 60000, 10000, 15000], "agent order, peach from 80, a read a minute, hurried no sooner than 10 s after one, 15 s to answer");
Date.now = real;
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
