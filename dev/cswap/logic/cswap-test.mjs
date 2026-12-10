// The cswap mod against a fake Herdr (harness/herdr-fake.js) and what cswap would print on a
// sample fleet (harness/sample.js): what it reads of cswap's output, which machine it asks and
// when, how it runs cswap, what a switch does, what the popup shows, and its clicks and keys.
// The script that finds cswap is also run for real, by every sh this computer has, against a
// stand-in program called cswap in folders of its own. The real cswap is never run.
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse, switched, limits, reads, state, look, refresh, take, switchTo, gone, accountsOn, everyone, missing, standing, working, until, pace, ago, key, usable, hot, SH, EVERY, REST, SOON, WAIT, SWITCH_WAIT } from "./data.mjs";
import Cswap from "./main.mjs";
import { byId, walk, focusHandle } from "./kit-stub.mjs";
import { calls, answerWith, notices, closed, showOn, shared, setShared } from "./herdr-fake.mjs";
import { lists, row, DANA, LEE, SAM, USED } from "./sample.mjs";

let passed = 0, failed = 0;
const ok = (cond, name) => {
  if (cond) passed += 1;
  else {
    failed += 1;
    console.log(`FAILED: ${name}`);
  }
};
const eq = (got, want, name) => ok(JSON.stringify(got) === JSON.stringify(want), `${name}\n   got  ${JSON.stringify(got)}\n   want ${JSON.stringify(want)}`);

// A cx as the app hands one out: a task runs at once up to its first await, as in the app, and
// to its end when settle() is awaited. Its repeating timers run when a test calls them.
const pending = [], every = [];
let cancelled = 0;
const cx = {
  notified: 0,
  notify() { this.notified += 1; },
  stop_propagation() {},
  spawn(fn) { const p = Promise.resolve(fn(cx)); pending.push(p); return p; },
  timer: { after: () => ({ cancel() { cancelled += 1; } }), every: (_ms, fn) => { every.push(fn); return { cancel() { cancelled += 1; } }; } },
  focus_handle: () => focusHandle(),
};
const settle = async () => { while (pending.length) await pending.shift(); };
const fresh = () => { reads.clear(); calls.length = 0; notices.length = 0; closed.length = 0; every.length = 0; showOn(""); globalThis.__alone = false; };
// cswap on the sample fleet: a list for `list`, and for `switch` what `switching` says.
let switching = () => JSON.stringify({ schemaVersion: 1, switched: true, to: { number: 2, email: LEE.email }, message: "Switched" });
const fleet = () => answerWith(async (command, args, o) => {
  const said = lists(), on = o.on ?? "", sub = command === "sh" ? args.slice(3) : args;
  return { code: 0, stdout: sub[0] === "switch" ? switching(on, sub) : said[on], stderr: "" };
});
const seed = () => { const said = lists(), now = Date.now(); for (const on of Object.keys(said)) take(state(on), parse(said[on], now), now); };

// ---- What cswap prints ------------------------------------------------------------------------
{
  const now = Date.now(), said = lists();
  const here = parse(said[""], now), alpha = parse(said.alpha, now), bravo = parse(said.bravo, now);
  eq(here.accounts.map((a) => [a.number, a.email, a.plan, a.active, a.status]), [[1, DANA.email, "Ultra", true, "ok"], [2, LEE.email, "Max 5x", false, "ok"], [3, SAM.email, "Ultra", false, "ok"]], "a list: each account's slot, email, plan, whether it is in use, and its status");
  eq(here.accounts[1].limits.map((l) => [l.key, l.name, l.span, l.used, l.model]), [["5h", "5 hours", 300, 58, null], ["week", "Week", 10080, 99, null], ["week:Fable", "Fable", 10080, 85, "Fable"]], "its limits: the 5 hours, the week, and a model's week");
  ok(Math.abs(here.accounts[1].limits[0].resets - (now + 41 * 60000)) < 5000, "a limit's reset is read from its ISO time");
  eq(here.accounts[0].limits.map((l) => l.key), ["week", "week:Fable"], "an account without a 5 hour window has none");
  ok(Math.abs(here.accounts[0].read - (now - 40000)) < 50 && here.accounts[0].old === false, "numbers are as old as cswap says, counted back from when the answer came");
  eq([alpha.accounts[0].status, alpha.accounts[0].old, alpha.accounts[0].limits.length], ["relogin_required", true, 3], "a login that no longer works keeps the usage cswap last read well, marked old");
  ok(Math.abs(alpha.accounts[0].read - (now - 3 * 3600000)) < 50, "and how old that is");
  eq([bravo.accounts[1].status, bravo.accounts[1].old], ["unavailable", true], "usage that could not be read just now: the same");
  eq(parse("@@none\n", now), { none: true }, "no cswap on the machine");
  eq(parse('{"schemaVersion":1,"error":{"type":"SwitchError","message":"no accounts\\nare managed"}}', now), { error: "no accounts are managed" }, "cswap's own error, in one line");
  eq(parse("Traceback (most recent call last):", now), { error: "cswap printed no list" }, "what is no JSON is no list");
  eq(parse('{"schemaVersion":1}', now), { error: "cswap printed no list" }, "nor is JSON without accounts");
  eq(parse(`notice: slow\n${said[""]}\n`, now).accounts.length, 3, "words around the JSON are passed over");
  const odd = parse(JSON.stringify({ accounts: [{ number: 1, email: "not an email", usageStatus: "ok" }, { number: "2", email: "a@b.c" }, { number: 3, email: " Zed@Example.com ", usageStatus: "brand_new", organizationUuid: "has space", alias: "  work \n box ", plan: { label: 7 }, usage: { fiveHour: { pct: 250 }, sevenDay: { pct: "9" }, scoped: [{ pct: 5 }, { name: "Opus", pct: -3, resetsAt: "soon" }], spend: { pct: 12.5, used: 5, limit: 40 } } }] }), now);
  eq(odd.accounts.length, 1, "a row without an email or a whole slot number is left out");
  eq([odd.accounts[0].email, odd.accounts[0].org, odd.accounts[0].alias, odd.accounts[0].plan, odd.accounts[0].status], ["Zed@Example.com", "", "work box", "", "unavailable"], "a row's texts are trimmed, an id that is none is dropped, a status cswap does not have counts as unavailable");
  eq(limits({ fiveHour: { pct: 250 }, sevenDay: { pct: "9" }, scoped: [{ pct: 5 }, { name: "Opus", pct: -3, resetsAt: "soon" }], spend: { pct: 12.5 } }).map((l) => [l.key, l.used, l.resets]), [["5h", 100, null], ["week:Opus", 0, null], ["spend", 12.5, null]], "a percent is kept within 0 and 100, one that is no number leaves its limit out, a model without a name too, and a time that is none is not known");
  eq(limits(null), [], "no usage, no limits");
  eq(key({ email: "Dana@Example.com", org: "o1" }), key({ email: "dana@example.com", org: "o1" }), "an account is the same whatever the case of its email");
  ok(key({ email: "dana@example.com", org: "o1" }) !== key({ email: "dana@example.com", org: "o2" }), "and another in another organization");
  eq(switched(JSON.stringify({ schemaVersion: 1, switched: true, to: { number: 2, email: LEE.email }, message: "Switched to Account-2" })), { to: LEE.email, message: "Switched to Account-2" }, "a switch: the email now in use");
  eq(switched('{"schemaVersion":1,"error":{"type":"X","message":"Account not found: 9"}}'), { error: "Account not found: 9" }, "a switch cswap refused");
  eq(switched("@@none"), { error: "cswap is not installed there" }, "a switch where there is no cswap");
  eq(switched(""), { error: "cswap printed no answer" }, "a switch that printed nothing");
}

// ---- The script that finds cswap, run for real against a stand-in --------------------------
{
  const shells = ["sh", "dash", "bash"].filter((s) => { try { execFileSync(s, ["-c", "exit 0"]); return true; } catch { return false; } });
  const root = mkdtempSync(join(tmpdir(), "cswap-test-"));
  const tool = (dir) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, "cswap"), `#!/bin/sh\nprintf 'ran %s\\n' "$0"\nfor a in "$@"; do printf '[%s]\\n' "$a"; done\n`); chmodSync(join(dir, "cswap"), 0o755); };
  const onPath = join(root, "bin"), home = join(root, "home"), bare = join(root, "bare");
  tool(onPath); tool(join(home, ".local", "bin")); mkdirSync(bare);
  const run = (shell, env, args) => execFileSync(shell, ["-c", SH, "cswap", ...args], { env, encoding: "utf8" });
  for (const shell of shells) {
    eq(run(shell, { PATH: `${onPath}:/usr/bin:/bin`, HOME: bare }, ["switch", "dana@example.com", "--json"]), `ran ${join(onPath, "cswap")}\n[switch]\n[dana@example.com]\n[--json]\n`, `${shell}: cswap on the PATH is run with every argument as given`);
    eq(run(shell, { PATH: "/usr/bin:/bin", HOME: home }, ["list", "--json"]), `ran ${join(home, ".local/bin/cswap")}\n[list]\n[--json]\n`, `${shell}: off the PATH, the one in ~/.local/bin is found`);
    eq(run(shell, { PATH: "/usr/bin:/bin", HOME: bare }, ["list", "--json"]), "@@none\n", `${shell}: nowhere, it says so`);
    eq(run(shell, { PATH: `${onPath}:/usr/bin:/bin`, HOME: bare }, ["switch", "a b;c$(x)`y`", "--json"]), `ran ${join(onPath, "cswap")}\n[switch]\n[a b;c$(x)\`y\`]\n[--json]\n`, `${shell}: an argument is never read as shell`);
  }
  ok(shells.length > 0, "some sh ran the script");
  rmSync(root, { recursive: true, force: true });
  ok(!SH.includes("\\"), "the script holds no backslash");
}

// ---- Which machine is asked, and when -------------------------------------------------------
{
  fresh(); fleet();
  const t0 = 1_000_000_000;
  look(cx, "here", 1, t0);
  eq(calls.map((c) => [c.command, c.args.slice(0, 1), c.args.slice(2), c.options]), [["sh", ["-c"], ["cswap", "list", "--json"], { on: null, timeout: WAIT }]], "the machine's own view asks the machine on show: sh runs the script with cswap's arguments");
  ok(calls[0].args[1] === SH, "the script is the one tested above");
  ok(state("").busy && working("here"), "it is being asked");
  eq(standing(""), "reading", "and stands as being read");
  look(cx, "here", 1, t0 + 5000);
  eq(calls.length, 1, "not asked again while it is being asked");
  await settle();
  eq([state("").busy, state("").accounts.length, standing(""), state("").how], [false, 3, "listed", "sh"], "its answer is kept");
  look(cx, "here", 1, t0 + EVERY - 1);
  eq(calls.length, 1, "not asked again before a minute has passed");
  look(cx, "here", 1, t0 + EVERY);
  eq(calls.length, 2, "asked again after it");
  await settle();
  showOn("alpha");
  look(cx, "here", 1, t0 + EVERY + 1);
  eq(calls.slice(2).map((c) => c.options), [{ on: "alpha", timeout: WAIT }], "with a project of another machine on show, that machine is asked");
  await settle();
  eq(accountsOn("alpha").map((a) => a.email), [LEE.email, SAM.email, DANA.email], "and its own accounts are listed, in its order");
  look(cx, "here", 1, t0 + EVERY * 2 + 1);
  eq(calls.slice(3).map((c) => c.options.on), ["alpha"], "a minute later it is asked again, and this computer, asked a minute ago, is not");
  await settle();
  look(cx, "here", 1, t0 + EVERY + REST);
  eq(calls.slice(4).map((c) => c.options.on), ["alpha", null], "this computer is asked beside it every quarter of an hour, for the usage that machine's cswap cannot read");
  await settle();
  fresh(); fleet(); showOn("bravo");
  look(cx, "here", 1, t0);
  eq(calls.map((c) => c.options.on), ["bravo", null], "opened on another machine with nothing known: that machine and this computer are asked");
  await settle();

  fresh(); fleet();
  look(cx, "all", 1, t0);
  eq(calls.map((c) => c.options.on), [null, "alpha", "bravo", "charlie"], "the view of all machines asks every machine");
  await settle();
  eq(["", "alpha", "bravo", "charlie"].map(standing), ["listed", "listed", "listed", "none"], "each stands as it answered");
  look(cx, "all", 1, t0 + EVERY * 5);
  eq(calls.length, 4, "none is asked again five minutes later");
  look(cx, "here", 1, t0 + EVERY * 5);
  eq(calls.length, 5, "but the machine on show is, in its own view");
  await settle();
  look(cx, "all", 1, t0 + REST - 1);
  eq(calls.length, 5, "the others not before a quarter of an hour");
  look(cx, "all", 1, t0 + REST);
  eq(calls.slice(5).map((c) => c.options.on), ["alpha", "bravo", "charlie"], "then they are, and this computer when its own quarter has passed");
  await settle();
  refresh("all", t0 + REST + SOON - 1);
  look(cx, "all", 1, t0 + REST + SOON - 1);
  eq(calls.slice(8).map((c) => c.options.on), [null], "asked for again a moment after: only this computer, which was not asked in the last ten seconds");
  await settle();
  refresh("all", t0 + REST + SOON);
  look(cx, "all", 1, t0 + REST + SOON);
  eq(calls.slice(9).map((c) => c.options.on), ["alpha", "bravo", "charlie"], "asked for again ten seconds after their asking: the other three");
  await settle();
  refresh("here", t0 + REST + 3 * SOON);
  look(cx, "here", 1, t0 + REST + 3 * SOON);
  eq(calls.slice(12).map((c) => c.options.on), [null], "asked for again in the machine's own view: that machine alone");
  await settle();

  // A read that never answers.
  fresh();
  answerWith(() => new Promise(() => {}));
  look(cx, "here", 1, t0);
  look(cx, "here", 1, t0 + 2 * WAIT);
  eq(calls.length, 1, "a read that has not answered holds the next one back");
  look(cx, "here", 1, t0 + 2 * WAIT + 1);
  eq(calls.length, 2, "until twice its time has passed");
  pending.length = 0;

  // Under a check nothing is asked.
  fresh(); fleet();
  globalThis.__checking = true;
  look(cx, "all", 1, t0);
  globalThis.__checking = false;
  eq(calls.length, 0, "under herdr-app check no machine is asked anything");
}

// ---- How cswap is run -------------------------------------------------------------------------
{
  fresh();
  const said = lists();
  // A Windows computer without Git's sh: sh cannot start, cswap can.
  answerWith(async (command, args, o) => { if (command === "sh") throw new Error("`herdr.exec`: cannot run sh: program not found"); return { code: 0, stdout: said[o.on ?? ""], stderr: "" }; });
  look(cx, "here", 1, 1000); await settle();
  eq(calls.map((c) => [c.command, c.args]), [["sh", ["-c", SH, "cswap", "list", "--json"]], ["cswap", ["list", "--json"]]], "where sh cannot start, cswap is run by its name");
  eq([state("").how, state("").accounts.length], ["plain", 3], "and its answer kept");
  look(cx, "here", 1, 1000 + EVERY); await settle();
  eq(calls.slice(2).map((c) => c.command), ["cswap"], "the next time it is run that way at once");

  fresh();
  answerWith(async (command) => { throw new Error(command === "sh" ? "`herdr.exec`: cannot run sh: program not found" : "`herdr.exec`: cannot run cswap: program not found"); });
  look(cx, "here", 1, 1000); await settle();
  eq([standing(""), state("").failed], ["none", null], "where neither is a program, the machine has no cswap (Windows' words)");
  fresh();
  answerWith(async (command) => { throw new Error(`cannot start ${command}: No such file or directory (os error 2)`); });
  look(cx, "here", 1, 1000); await settle();
  eq(standing(""), "none", "the same in the words of a Mac or Linux");

  fresh(); fleet();
  look(cx, "here", 1, 1000); await settle();
  answerWith(async () => { throw new Error("`herdr.exec`: the machine is unreachable"); });
  look(cx, "here", 1, 1000 + EVERY); await settle();
  eq(calls.slice(1).map((c) => c.command), ["sh"], "a machine that answered through sh is not tried the other way when it stops answering");
  eq([standing(""), state("").accounts.length, state("").failed], ["listed", 3, "the machine is unreachable"], "a read that failed keeps what was known, with why");
  fresh();
  answerWith(async () => { throw new Error("`herdr.exec`: the machine is unreachable"); });
  look(cx, "here", 1, 1000); await settle();
  eq([standing(""), state("").failed, calls.length], ["failed", "the machine is unreachable", 2], "a machine that never answered stands as failed, after both ways were tried");
  fresh();
  answerWith(async () => ({ code: 1, stdout: '{"schemaVersion":1,"error":{"type":"E","message":"store is locked"}}', stderr: "" }));
  look(cx, "here", 1, 1000); await settle();
  eq([standing(""), state("").failed], ["failed", "store is locked"], "cswap's own error is why");
}

// ---- A switch ---------------------------------------------------------------------------------
{
  fresh(); fleet(); seed();
  const lee = key({ email: LEE.email, org: LEE.org }), dana = key({ email: DANA.email, org: DANA.org }), sam = key({ email: SAM.email, org: SAM.org });
  state("").asked = 5000;
  ok(switchTo("", lee, cx, 1) === true, "a switch to an account the machine keeps starts");
  eq([calls[0].command, calls[0].args.slice(2), calls[0].options], ["sh", ["cswap", "switch", LEE.email, "--json"], { on: null, timeout: SWITCH_WAIT }], "cswap is told the account by its email");
  eq([accountsOn("").map((a) => a.switching), accountsOn("").map((a) => a.can), working("here")], [[false, true, false], [false, false, false], true], "meanwhile that account is marked, and no other can be clicked there");
  ok(switchTo("", sam, cx, 1) === false && calls.length === 1, "a second switch there does not start");
  look(cx, "here", 1, 5000 + EVERY * 3);
  eq(calls.length, 1, "nor is the machine asked for its list meanwhile");
  await settle();
  eq(accountsOn("").map((a) => a.active), [false, true, false], "done: the account is marked as in use at once");
  eq([state("").switching, state("").asked, notices.length], [null, 0, 0], "the machine is asked again at the next look, and no notice is posted");
  look(cx, "here", 1, 6000); await settle();
  eq(calls[1].args.slice(2), ["cswap", "list", "--json"], "which asks for its list");

  fresh(); fleet(); seed();
  ok(switchTo("", dana, cx, 1) === false, "no switch to the account already in use");
  ok(switchTo("alpha", lee, cx, 1) === false, "nor to one whose login there no longer works");
  ok(switchTo("bravo", lee, cx, 1) === false, "nor to one the machine does not keep");
  ok(switchTo("charlie", dana, cx, 1) === false && calls.length === 0, "nor on a machine without cswap");
  ok(usable({ active: false, status: "token_expired" }) && usable({ active: false, status: "unavailable" }) && usable({ active: false, status: "foreign_credential" }), "an account whose token Claude Code can renew, or whose usage could not be read, can still be switched to");
  ok(!usable({ active: false, status: "no_credentials" }) && !usable({ active: true, status: "ok" }), "one without a login cannot");
  switching = () => JSON.stringify({ schemaVersion: 1, switched: true, to: { number: 3, email: DANA.email }, message: "ok" });
  ok(switchTo("alpha", dana, cx, 1) === true && calls[0].options.on === "alpha", "a switch on another machine runs there");
  await settle();
  eq(accountsOn("alpha").map((a) => a.active), [false, false, true], "and marks that machine's account");
  eq(accountsOn("").map((a) => a.active), [true, false, false], "and no other machine's");

  // Two accounts of one email on a machine: the slot number tells them apart.
  fresh(); fleet();
  take(state(""), parse(JSON.stringify({ accounts: [row(1, DANA, USED.dana(), { active: true }), row(2, LEE, USED.lee()), row(5, { ...LEE, org: "org-other" }, USED.lee())] }), 1), 1);
  switchTo("", key({ email: LEE.email, org: "org-other" }), cx, 1);
  eq(calls[0].args.slice(2), ["cswap", "switch", "5", "--json"], "where two accounts there share an email, cswap is told the slot");
  await settle();

  // cswap refuses, the machine does not answer, cswap lands elsewhere.
  fresh(); fleet(); seed();
  switching = () => '{"schemaVersion":1,"error":{"type":"E","message":"Account-2 needs a new login"}}';
  switchTo("", lee, cx, 1); await settle();
  eq(notices, [{ title: "cswap could not switch This Mac", body: "Account-2 needs a new login", level: "error" }], "a switch cswap refused: a notice with its words");
  eq([accountsOn("").map((a) => a.active), state("").switching, state("").asked], [[true, false, false], null, 0], "nothing is marked, and the machine is asked again");
  fresh(); seed();
  answerWith(async () => { throw new Error("`herdr.exec`: the machine is unreachable"); });
  switchTo("alpha", dana, cx, 1); await settle();
  eq(notices, [{ title: "cswap could not switch alpha", body: "the machine is unreachable", level: "error" }], "a machine that does not answer: a notice that names it");
  fresh(); fleet(); seed();
  switching = () => JSON.stringify({ schemaVersion: 1, switched: true, to: { number: 3, email: SAM.email }, message: "Switched to Account-3" });
  switchTo("", lee, cx, 1); await settle();
  eq(notices, [{ title: `cswap put This Mac on ${SAM.email}`, body: "Switched to Account-3", level: "warning" }], "cswap landing on another account than asked: a notice, and nothing marked");
  eq(accountsOn("").map((a) => a.active), [true, false, false], "(nothing marked)");
  switching = () => JSON.stringify({ schemaVersion: 1, switched: true, to: { number: 2, email: LEE.email }, message: "Switched" });

  // A list asked before a switch is not heard after it.
  fresh(); seed();
  let release;
  answerWith((command, args) => (args.includes("list") ? new Promise((r) => { release = () => r({ code: 0, stdout: lists()[""], stderr: "" }); }) : Promise.resolve({ code: 0, stdout: switching(), stderr: "" })));
  state("").asked = 0;
  look(cx, "here", 1, 9000);
  switchTo("", lee, cx, 1);
  await pending.pop();
  release(); await settle();
  eq(accountsOn("").map((a) => a.active), [false, true, false], "a list asked before a switch, answering after it, does not undo the mark");

  // The popup that asked is gone.
  fresh(); seed();
  answerWith(() => new Promise(() => {}));
  state("").asked = 0; state("alpha").asked = 0;
  look(cx, "here", 7, 9000);
  switchTo("alpha", dana, cx, 7);
  state("bravo").asked = 4000;
  gone(8);
  ok(state("").busy && state("alpha").switching !== null, "another popup going changes nothing");
  gone(7);
  eq([state("").busy, state("").asked, state("alpha").switching, state("alpha").asked, state("bravo").asked], [false, 0, null, 0, 4000], "the popup that asked going: its machines are free again and asked at the next look, others as they were");
  pending.length = 0;
}

// ---- What the popup shows ---------------------------------------------------------------------
{
  fresh(); seed();
  const now = Date.now();
  const here = accountsOn("", now);
  eq(here.map((a) => [a.number, a.email, a.plan, a.active, a.can, a.note, a.age, a.old]), [[1, DANA.email, "Ultra", true, false, "", "now", false], [2, LEE.email, "Max 5x", false, true, "", "now", false], [3, SAM.email, "Ultra", false, true, "", "now", false]], "this computer: its accounts, the one in use, the ones a click switches to");
  eq(here.map((a) => a.tip), [`This Mac uses ${DANA.email}`, `Switch This Mac to ${LEE.email}`, `Switch This Mac to ${SAM.email}`], "each one's hover says what a click does");
  eq(here[1].limits.map((l) => [l.name, l.text, l.hot, l.left]), [["5 hours", "58%", false, "41m"], ["Week", "99%", true, "15h 31m"], ["Fable", "85%", true, "15h 31m"]], "a limit: its name, its percent, whether it is running low, and when it starts over");
  ok(here[1].limits[0].pace > 0.85 && here[1].limits[0].pace < 0.88, "and how much of its window has passed");
  const alpha = accountsOn("alpha", now);
  eq(alpha.map((a) => [a.number, a.email, a.active, a.can, a.note, a.age, a.old]), [[1, LEE.email, false, false, "log in again", "now", false], [2, SAM.email, true, false, "", "now", false], [3, DANA.email, false, true, "", "now", false]], "alpha: a login that no longer works is said so and cannot be clicked, and every account's numbers are the newest any machine read");
  ok(alpha[0].tip.startsWith(`cswap on alpha needs ${LEE.email} logged in again`), "its hover says what to do");
  eq(accountsOn("bravo", now).map((a) => [a.email, a.can, a.note, a.age, a.old]), [[SAM.email, false, "", "now", false], [DANA.email, true, "", "now", false]], "bravo: an account whose usage it could not read has this computer's numbers, and can be switched to");
  // A machine read alone has only its own cswap's numbers.
  fresh();
  take(state("alpha"), parse(lists().alpha, now), now);
  eq(accountsOn("alpha", now).map((a) => [a.email, a.age, a.old, a.limits.map((l) => l.text)]), [[LEE.email, "3h", true, ["58%", "99%", "85%"]], [SAM.email, "4m", false, ["39%", "66%"]], [DANA.email, "4m", false, ["10%", "14%"]]], "read alone, a login that no longer works shows what cswap last read of it, as old");
  fresh();
  take(state("bravo"), parse(lists().bravo, now), now);
  eq(accountsOn("bravo", now).map((a) => [a.email, a.age, a.old]), [[SAM.email, "9m", false], [DANA.email, "50m", true]], "and usage that could not be read just now, the same");
  // Numbers kept from an earlier read say nothing of a window that has started over since.
  fresh();
  const gone5h = { fiveHour: { pct: 70, resetsAt: new Date(now - 3600000).toISOString() }, sevenDay: { pct: 60, resetsAt: new Date(now + 86400000).toISOString() }, scoped: [{ name: "Fable", pct: 30 }], spend: { pct: 20 } };
  take(state(""), parse(JSON.stringify({ accounts: [row(1, LEE, null, { active: true, status: "token_expired", last: gone5h, lastAge: 7200 }), row(2, SAM, null, { status: "relogin_required", last: { fiveHour: { pct: 12, resetsAt: new Date(now - 59 * 86400000).toISOString() }, sevenDay: { pct: 39, resetsAt: new Date(now - 55 * 86400000).toISOString() } }, lastAge: 60 * 86400 }), row(3, DANA, null, { status: "unavailable", last: { sevenDay: { pct: 44 } }, lastAge: 8 * 86400 })] }), now), now);
  eq(accountsOn("", now).map((a) => [a.email, a.age, a.old, a.limits.map((l) => `${l.name} ${l.text}`)]), [[LEE.email, "2h", true, ["Week 60%", "Fable 30%"]], [SAM.email, "", false, []], [DANA.email, "", false, []]], "kept numbers: a window that has started over since, or may have, is left out, and an account left with none shows none");
  seed();
  eq([accountsOn("charlie", now), standing("charlie")], [[], "none"], "charlie: no cswap");

  const all = everyone(now);
  eq(all.map((a) => [a.email, a.plan, a.age, a.old]), [[DANA.email, "Ultra", "now", false], [LEE.email, "Max 5x", "now", false], [SAM.email, "Ultra", "now", false]], "every machine: each account once, with the newest numbers a machine read well");
  eq(all[0].places.map((p) => [p.on, p.name, p.active, p.can, p.note]), [["", "This Mac", true, false, ""], ["alpha", "alpha", false, true, ""], ["bravo", "bravo", false, true, ""]], "dana: in use on this computer, kept on alpha and bravo");
  eq(all[1].places.map((p) => [p.name, p.active, p.can, p.note]), [["This Mac", false, true, ""], ["alpha", false, false, "log in again"]], "lee: kept here, and on alpha with a login that no longer works");
  eq(all[2].places.map((p) => [p.name, p.active]), [["This Mac", false], ["alpha", true], ["bravo", true]], "sam: in use on alpha and bravo");
  eq(all[0].places[1].tip, `Switch alpha to ${DANA.email}`, "a chip's hover names the machine and the account");
  eq(missing(), [{ on: "charlie", name: "charlie", how: "none", why: "" }], "and the machine that lists none, with how it stands");

  // Only old numbers anywhere, and an older reading against a newer.
  fresh();
  take(state(""), parse(JSON.stringify({ accounts: [row(1, LEE, null, { active: true, status: "token_expired", last: USED.lee(), lastAge: 7200 })] }), now), now);
  take(state("alpha"), parse(JSON.stringify({ accounts: [row(4, LEE, null, { status: "unavailable", last: USED.sam(), lastAge: 600 })] }), now), now);
  eq(everyone(now).map((a) => [a.age, a.old, a.limits.map((l) => l.text)]), [["10m", true, ["39%", "66%"]]], "of two machines' old numbers the newer are shown");
  take(state("bravo"), parse(JSON.stringify({ accounts: [row(2, LEE, USED.dana(), { age: 1800 })] }), now), now);
  eq(everyone(now).map((a) => [a.age, a.old, a.limits.map((l) => l.text)]), [["30m", false, ["10%", "14%"]]], "numbers read well come before newer ones kept from an earlier read");
  take(state("charlie"), parse(JSON.stringify({ accounts: [row(1, LEE, null, { status: "api_key" })] }), now), now);
  eq([everyone(now)[0].age, accountsOn("charlie", now).map((a) => [a.note, a.age, a.limits.length])], ["30m", [["API key", "30m", 2]]], "a machine that has no numbers of an account shows another machine's");

  // A window that has started over since it was read.
  fresh();
  const past = { fiveHour: { pct: 80, resetsAt: new Date(now - 60000).toISOString() }, sevenDay: { pct: 50, resetsAt: new Date(now + 3600000).toISOString() } };
  take(state(""), parse(JSON.stringify({ accounts: [row(1, DANA, past, { active: true })] }), now), now);
  eq(accountsOn("", now)[0].limits.map((l) => [l.text, l.left, l.hot]), [["0%", "", false], ["50%", "1h", false]], "a limit whose window has started over since it was read is unused");

  // Times.
  const noon = new Date(2026, 11, 7, 12, 0, 0).getTime();
  eq([until(noon + 57 * 60000, noon), until(noon + 177 * 60000, noon), until(noon + 28 * 3600000, noon), until(noon - 1, noon), until(null, noon)], ["57m", "2h 57m", "1d 4h", "", ""], "time left in minutes, hours and minutes, then days and hours");
  eq([ago(59000), ago(60000), ago(59 * 60000), ago(3 * 3600000), ago(49 * 3600000)], ["now", "1m", "59m", "3h", "2d"], "how old: now, minutes, hours, days");
  eq([pace({ span: 300, resets: noon + 150 * 60000 }, noon), pace({ span: null, resets: noon + 1 }, noon), pace({ span: 300, resets: null }, noon), pace({ span: 300, resets: noon + 301 * 60000 }, noon)], [0.5, null, null, null], "how much of a window has passed, where that can be told");
  ok(hot(79.5) && !hot(79.4), "a limit is running low from the percent written as 80");
}

// ---- The popup --------------------------------------------------------------------------------
{
  fresh(); fleet(); seed();
  for (const s of reads.values()) s.asked = Date.now();
  const open = () => { const v = new Cswap(); v.init({}, cx); return v; };
  let v = open();
  let root = v.render();
  eq([calls.length, every.length], [0, 1], "opened: machines read a moment ago are not asked again, and one timer looks every half second");
  ok(byId(root, "cswap-view-here") && byId(root, "cswap-view-all") && byId(root, "cswap-refresh"), "the two views and the button that asks again");
  const texts = (node) => { const out = []; walk({ __node: node }, (n) => { for (const c of n.children) if (typeof c === "string") out.push(c); }); return out; };
  eq(texts(byId(root, "cswap-view-here")), ["This Mac"], "the machine's own view is named after the machine on show");
  ok(byId(root, "cswap-view-here").props.bg && !byId(root, "cswap-view-all").props.bg, "and filled, as the one on show");
  eq(["cswap-account-1", "cswap-account-2", "cswap-account-3"].map((id) => Boolean(byId(root, id))), [true, true, true], "a block for each account");
  eq(texts(byId(root, "cswap-account-2")), ["2", LEE.email, "Max 5x", "now", "5 hours", "58%", "41m", "Week", "99%", "15h 31m", "Fable", "85%", "15h 31m"], "a block: the slot, the email, the plan, how old, and a row for each limit");
  ok(byId(root, "cswap-account-1").props.bg && !byId(root, "cswap-account-1").handlers.on_click, "the account in use is filled and takes no click");
  ok(!byId(root, "cswap-account-2").props.bg && byId(root, "cswap-account-2").handlers.on_click, "another takes one");
  eq(byId(root, "cswap-account-2").props.tooltip, [`Switch This Mac to ${LEE.email}`], "and says so on hover");
  byId(root, "cswap-account-2").handlers.on_click({}, cx);
  eq(calls.map((c) => c.args.slice(2)), [["cswap", "switch", LEE.email, "--json"]], "a click on it switches this computer to it");
  root = v.render();
  const spins = (node) => { let n = 0; walk({ __node: node }, (x) => { if (x.props.spin) n += 1; }); return n; };
  eq([spins(byId(root, "cswap-account-2")), spins(byId(root, "cswap-refresh")), Boolean(byId(root, "cswap-account-3").handlers.on_click)], [1, 1, false], "meanwhile a ring turns on it and on the button, and no other account takes a click");
  await settle();
  root = v.render();
  ok(byId(root, "cswap-account-2").props.bg && !byId(root, "cswap-account-1").props.bg && byId(root, "cswap-account-1").handlers.on_click, "then it is the one filled, and the other can be clicked");

  // Keys.
  calls.length = 0;
  for (const s of reads.values()) s.asked = Date.now();
  root.__node.handlers.on_key_down({ key: "tab" }, cx);
  root = v.render();
  ok(byId(root, "cswap-view-all").props.bg && byId(root, "cswap-all-0") && !byId(root, "cswap-account-1"), "Tab shows the view of every machine");
  eq(texts(byId(root, "cswap-all-1")), [LEE.email, "Max 5x", "now", "5 hours", "58%", "41m", "Week", "99%", "15h 31m", "Fable", "85%", "15h 31m", "This Mac", "alpha"], "there an account is its email, its plan, its limits and its machines");
  ok(byId(root, "cswap-place-1-here").props.bg && !byId(root, "cswap-place-1-alpha").props.bg, "the chip of the machine that uses it is filled");
  ok(!byId(root, "cswap-place-1-alpha").handlers.on_click && !byId(root, "cswap-place-1-here").handlers.on_click, "a chip takes no click where the account is in use, or its login no longer works");
  eq(texts(byId(root, "cswap-outs")), ["charlie"], "the machine without cswap is in the row after the accounts");
  eq(byId(root, "cswap-out-charlie").props.tooltip, ["cswap is not installed on charlie"], "with why on hover");
  switching = () => JSON.stringify({ schemaVersion: 1, switched: true, to: { number: 3, email: DANA.email }, message: "ok" });
  byId(root, "cswap-place-0-alpha").handlers.on_click({}, cx);
  eq(calls.map((c) => [c.options.on, c.args.slice(2)]), [["alpha", ["cswap", "switch", DANA.email, "--json"]]], "a click on another machine's chip switches that machine");
  await settle();
  root = v.render();
  ok(byId(root, "cswap-place-0-alpha").props.bg && !byId(root, "cswap-place-2-alpha").props.bg, "and its chip is then the one filled");
  root.__node.handlers.on_key_down({ key: "left" }, cx);
  ok(byId(v.render(), "cswap-account-1"), "Left, Right and Tab go from one view to the other");
  calls.length = 0;
  for (const s of reads.values()) s.asked = Date.now() - SOON - 1;
  v.render().__node.handlers.on_key_down({ key: "r" }, cx);
  eq(calls.map((c) => [c.options.on, c.args.slice(2)]), [[null, ["cswap", "list", "--json"]]], "r asks the machine on show again");
  await settle();
  byId(v.render(), "cswap-refresh").handlers.on_click({}, cx);
  eq(calls.length, 1, "the button does the same, and nothing a moment after an asking");
  let stopped = 0;
  v.render().__node.handlers.on_key_down({ key: "x" }, { ...cx, stop_propagation() { stopped += 1; } });
  eq(stopped, 0, "a key it has no use for is left alone");
  v.render().__node.handlers.on_key_down({ key: "escape" }, cx);
  eq(closed, ["ov1"], "Esc closes it");
  const before = cancelled;
  state("bravo").busy = true; state("bravo").owner = v.me;
  await v.close();
  eq([cancelled - before, state("bravo").busy], [2, false], "closed: its timers end, and what it was asking is free again");

  // The timer: asks the machines that are due, and draws again when what it shows changed.
  fresh(); fleet();
  v = open();
  eq(calls.map((c) => c.options.on), [null], "opened with nothing known: the machine on show is asked at once");
  v.render();
  cx.notified = 0;
  every[0](cx);
  eq(cx.notified, 0, "nothing changed: not drawn again");
  await settle();
  every[0](cx);
  eq(cx.notified, 1, "the answer came: drawn again");
  eq(texts(byId(v.render(), "cswap-account-1")).slice(0, 3), ["1", DANA.email, "Ultra"], "with the accounts");

  // Nothing to list.
  fresh();
  answerWith(() => new Promise(() => {}));
  v = open(); root = v.render();
  eq([texts(byId(root, "cswap-none")), spins(byId(root, "cswap-none"))], [["Asking cswap on This Mac"], 1], "while the machine is asked for the first time: a ring and a line that says so");
  pending.length = 0;
  fresh(); showOn("charlie"); seed();
  for (const s of reads.values()) s.asked = Date.now();
  eq(texts(byId(open().render(), "cswap-none")), ["cswap is not installed on charlie"], "a machine without cswap");
  fresh();
  take(state(""), { accounts: [] }, Date.now()); state("").asked = Date.now();
  eq(texts(byId(open().render(), "cswap-none")), ["cswap keeps no account on This Mac"], "a cswap that keeps no account");
  fresh();
  take(state(""), { error: "the machine is unreachable" }, Date.now()); state("").asked = Date.now();
  root = open().render();
  eq([texts(byId(root, "cswap-none")), byId(root, "cswap-none").props.tooltip], [["cswap did not answer on This Mac"], ["the machine is unreachable"]], "a machine that never answered, with why on hover");

  // This computer only, and more accounts than fit.
  fresh(); seed(); globalThis.__alone = true;
  for (const s of reads.values()) s.asked = Date.now();
  v = open(); root = v.render();
  ok(!byId(root, "cswap-view-here") && !byId(root, "cswap-view-all") && byId(root, "cswap-refresh") && byId(root, "cswap-account-1"), "Herdr listing this computer only: no views to pick, its name and its accounts");
  root.__node.handlers.on_key_down({ key: "tab" }, cx);
  ok(byId(v.render(), "cswap-account-1"), "and Tab changes nothing");
  ok(!byId(root, "cswap-list").props.overflow_y_scrollbar, "a few accounts: the list is as tall as they are");
  fresh();
  take(state(""), parse(JSON.stringify({ accounts: [1, 2, 3, 4, 5, 6, 7].map((n) => row(n, { ...DANA, email: `team${n}@example.com` }, USED.dana(), { active: n === 1 })) }), Date.now()), Date.now()); state("").asked = Date.now();
  root = open().render();
  eq([byId(root, "cswap-list").props.h, Boolean(byId(root, "cswap-list").props.overflow_y_scrollbar)], [[520], true], "more than six: the list is 520 tall and scrolls");
  globalThis.__alone = false;
  globalThis.__platform = "linux";
  fresh(); seed();
  eq(accountsOn("")[0].tip, `This computer uses ${DANA.email}`, "off a Mac this computer is called This computer");
  globalThis.__platform = undefined;

  // A reset on New Year's Eve UTC falls on New Year's Day in Tokyo.
  const savedNow = Date.now, savedZone = process.env.TZ, format = "glyph.usage.timeFormat";
  let clock = Date.UTC(2026, 11, 31, 15, 30);
  Date.now = () => clock;
  process.env.TZ = "Asia/Tokyo";
  fresh(); fleet(); seed();
  for (const s of reads.values()) s.asked = clock;
  setShared(format, "local");
  v = open();
  root = v.render();
  const hereTimer = "cswap-time-here-2-0", allTimer = "cswap-time-all-1-0";
  const label = (id) => texts(byId(root, id)).join("");
  // A click can start on the label or in the empty space beside it.
  const clickTimer = (accountId, timerId, onLabel = true) => {
    const account = byId(root, accountId), column = byId({ __node: account }, `${timerId}-column`);
    const path = onLabel ? [byId({ __node: column }, timerId), column] : [column];
    const bubbled = [];
    for (const event of ["on_mouse_down:left", "on_click"]) {
      let stopped = false;
      for (const node of path) {
        node.handlers[event]?.({}, { ...cx, stop_propagation() { stopped = true; } });
        if (stopped) break;
      }
      if (!stopped) { bubbled.push(event); account.handlers[event]?.({}, cx); }
    }
    root = v.render();
    return bubbled;
  };
  eq(label(hereTimer), "1 Jan 01:11", "opens in the local date format already chosen in glyph");
  const button = byId(root, hereTimer), column = byId(root, `${hereTimer}-column`);
  eq([button.props.w, button.props.h, button.props.px, column.props.min_w], [undefined, [18], [3], [88]], "the local timer takes only its text and 3px of padding on each side");
  eq([clickTimer("cswap-account-2", hereTimer, false), shared(format), calls.length], [[], "local", 0], "a miss beside the label leaves the format and account alone");
  eq(byId(root, hereTimer).props.tooltip, ["41m left. 1 Jan 01:11 local, 31 Dec 16:11 UTC. Click or press T to cycle time formats."], "hover names all three readings and the gesture");
  eq(clickTimer("cswap-account-2", hereTimer), [], "neither the press nor the click reaches the switchable account");
  eq([shared(format), label(hereTimer), label("cswap-time-here-1-0"), calls.length], ["utc", "31 Dec 16:11 UTC", "2 Jan 20:30 UTC", 0], "the click updates the shared format and all timers without asking cswap");
  root.__node.handlers.on_key_down({ key: "tab" }, cx);
  root = v.render();
  eq(label(allTimer), "31 Dec 16:11 UTC", "the all-machines view uses the same format");
  clickTimer("cswap-all-1", allTimer);
  eq([shared(format), label(allTimer)], ["left", "41m"], "a click in the all-machines view wraps back to time left");
  for (const e of [{ keystroke: "cmd-t" }, { keystroke: "t", is_held: true }]) root.__node.handlers.on_key_down({ key: "t", ...e }, cx);
  eq(shared(format), "left", "a modified or held T leaves the format alone");
  root.__node.handlers.on_key_down({ key: "t", keystroke: "t" }, cx);
  await v.close();
  v = open(); root = v.render();
  eq([shared(format), label(hereTimer)], ["local", "1 Jan 01:11"], "T cycles the format and the next popup remembers it");
  setShared(format, "unknown");
  clock += 60000;
  root = v.render();
  eq(label(hereTimer), "40m", "an unknown preference falls back to the live countdown");
  clock += 40 * 60000;
  root = v.render();
  eq([byId(root, hereTimer), label(`${hereTimer}-column`)], [null, ""], "the expired timer leaves an empty column with no button");
  eq([clickTimer("cswap-account-2", hereTimer, false), shared(format), calls.length], [[], "unknown", 0], "pressing the empty cell neither picks a format nor switches accounts");
  await v.close();
  Date.now = savedNow;
  if (savedZone === undefined) delete process.env.TZ;
  else process.env.TZ = savedZone;
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
