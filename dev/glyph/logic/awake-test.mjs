// Keeping this computer awake (awake.js): the way set, what counts as wanted, the heartbeat
// that holds the system awake, its failures, the cup in the bar and the popup it opens.
// Run: ACTIVE=sp2 sh logic/run.sh awake-test.mjs
// This computer has two agents at work, each in a tab of one pane (tb2, tb6), and a sub-agent
// at work under tb6 (t6-1); alpha has two more. The clock is the test's own, and the test
// answers for every program started (globalThis.__exec): it ends each hold when it likes.
import { readFileSync } from "node:fs";
import { Awake, awake, busy, mode, setAwake, pulse, holders, AWAKE, HOLD, BEAT, FAST, POWERSHELL } from "./awake.mjs";
import { Bar } from "./bar.mjs";
import { model } from "./data.mjs";
import { byId, walk } from "./kit-stub.mjs";
import { CALLS, SHARED, spaces, panes, terminals, theme } from "./herdr-fake.mjs";

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
const real = Date.now;
let clock = real();
Date.now = () => clock;
// A timer gives back its task, as since herdr-app 0.1.18, which cancel() ends.
const timers = [];
const task = (o) => { const x = { ...o, cancelled: false, cancel() { x.cancelled = true; }, is_done: () => x.cancelled }; timers.push(x); return x; };
let stopped = 0, notified = 0, watch = null;
const cx = {
  notify() { notified += 1; watch?.(); }, stop_propagation() { stopped += 1; }, spawn(fn) { return Promise.resolve().then(() => fn(cx)); },
  timer: { every(ms, fn) { return task({ ms, fn, every: true }); }, after(ms, fn) { return task({ ms, fn }); } }, focus_handle: () => ({ focus() {} }),
};
const fire = (ms) => { for (const t of [...timers]) if (t.ms === ms) t.fn(cx); };
const tick = () => new Promise((r) => setTimeout(r, 5));
const t = theme();
const text = (node) => { const out = []; const go = (n) => { for (const c of n.children) { if (typeof c === "string") out.push(c); else if (c?.__node) go(c.__node); } }; go(node); return out.join(" | "); };
const tabOf = (id) => spaces().flatMap((s) => s.tabs).find((c) => c.id === id);
const term = (address) => terminals().find((x) => x.address === address);
// A tab of one pane in a state: Herdr's state for the tab, and its pane's own.
const set = (id, status) => {
  tabOf(id).status = status;
  for (const p of panes()) if (p.tab === id) p.status = status;
};
// A second pane in a tab, with an agent in `status`, and the tab as Herdr rolls it up then:
// its most urgent agent's state. unsplit() takes it away again.
const claude = panes().find((p) => p.pane === "p1").program;
const split = (tab, status, rolled) => {
  const at = tab.includes("/") ? tab.split("/")[0] + "/" : "";
  const pane = { pane: `${at}p-split`, terminal: `${at}t-split`, tab, title: "Review the parser", cwd: null, status, app: "claude", program: claude, focused: false, zoomed: false };
  panes().push(pane);
  terminals().push({ address: pane.terminal, state: "live", status, parent: null, program: claude, report: { state: status, title: "Review the parser" }, turn: 1, labels: {} });
  tabOf(tab).status = rolled;
  return pane;
};
const unsplit = (pane) => {
  panes().splice(panes().indexOf(pane), 1);
  terminals().splice(terminals().findIndex((x) => x.address === pane.terminal), 1);
};
const state = () => awake(model());
// A look of the heartbeat. A hold's program is started from a task, which runs a moment later.
const look = async () => { pulse(model(), clock, cx); await tick(); };

// Every program started, with what it was given: end(code, stderr) and fail(message) end it.
const started = [];
globalThis.__exec = (command, args, options) => {
  if (command === "whoami") return undefined;
  return new Promise((resolve, reject) => {
    const p = { command, args, options, over: false };
    p.end = (code = 0, stderr = "") => { p.over = true; resolve({ code, stdout: "", stderr }); };
    p.fail = (message) => { p.over = true; reject(new Error(message)); };
    started.push(p);
  });
};
const what = () => started.map((p) => [p.command, p.args, p.options]);
// Every hold still running ends as it would after HOLD, and the list starts afresh.
const rest = async () => {
  clock += HOLD;
  for (const p of started) if (!p.over) p.end(0);
  await tick();
  started.length = 0;
};

// The way: off unless set, and anything else reads as off.
{
  eq([mode(), state()], ["off", { mode: "off", wanted: false, held: false, failed: null, busy: 0 }], "nothing set: off, and nothing wanted though agents work here");
  for (const junk of ["sideways", 42, null, { on: true }]) {
    SHARED[AWAKE] = junk;
    eq(mode(), "off", `${JSON.stringify(junk)} reads as off`);
  }
  delete SHARED[AWAKE];
  setAwake("on");
  eq(SHARED[AWAKE], "on", "a way set is shared, for every copy and the next start");
  setAwake("sideways");
  setAwake(undefined);
  eq(SHARED[AWAKE], "on", "a word that is no way sets nothing");
  setAwake("off");
}

// What counts as wanted: on, always; agent, while an agent works on this computer.
{
  setAwake("agent");
  eq([busy(model()), state().wanted, state().busy], [3, true, 3], "two tabs at work here and a sub-agent at work: three agents, and awake is wanted");
  set("tb2", "idle");
  set("tb6", "idle");
  term("t6-1").status = "idle";
  ok(model().flat.some((c) => c.space.machine === "alpha" && c.status === "working"), "(alpha has agents at work)");
  eq([busy(model()), state().wanted], [0, false], "agents at work on another machine count for nothing here");
  term("t6-1").status = "working";
  eq([busy(model()), state().wanted], [1, true], "a sub-agent at work here is enough, its tab resting");
  term("t6-1").status = "idle";
  for (const s of ["blocked", "done", "idle", null]) {
    set("tb2", s);
    eq(state().wanted, false, `a tab here that is ${s ?? "without a state"} is not at work`);
  }
  term("t6-2").status = "working";
  eq([busy(model()), state().wanted], [1, true], "a sub-agent that was in error and works again counts");
  term("t6-2").status = "error";
  set("tb2", "working");
  eq([busy(model()), state().wanted], [1, true], "one tab at work here");
  // Each agent counts by itself, not its tab's state: Herdr shows a tab as its most urgent agent.
  let extra = split("tb2", "blocked", "blocked");
  eq([model().flat.find((c) => c.id === "tb2").status, busy(model()), state().wanted], ["blocked", 1, true], "a tab here of two panes, one agent at work and one that needs you: it shows as needing you, and its agent at work keeps this computer awake");
  unsplit(extra);
  extra = split("tb2", "working", "working");
  eq(busy(model()), 2, "two agents at work in one tab are two");
  unsplit(extra);
  set("tb2", "idle");
  extra = split("alpha/tb8", "blocked", "blocked");
  eq([model().flat.find((c) => c.id === "alpha/tb8").status, busy(model()), state().wanted], ["blocked", 0, false], "the same tab on another machine counts for nothing");
  unsplit(extra);
  tabOf("alpha/tb8").status = "working";
  set("tb2", "working");
  set("tb2", "idle");
  setAwake("on");
  eq([state().wanted, state().busy], [true, 0], "on: wanted with none at work");
  set("tb2", "working");
  setAwake("off");
  eq(state().wanted, false, "off: not wanted with agents at work");
  set("tb6", "working");
  term("t6-1").status = "working";
}

// The heartbeat: a hold of HOLD started on this computer, and the next a BEAT later.
{
  eq([HOLD, BEAT, FAST], [120000, 60000, 5000], "a hold is two minutes, one starts every minute, and one has held after five seconds");
  await look();
  eq(started.length, 0, "off: nothing starts");
  setAwake("on");
  const t0 = clock;
  await look();
  eq(what(), [["caffeinate", ["-i", "-t", "120"], { timeout: 135000 }]], "wanted: a hold starts at once, for two minutes, and exec waits 15 s longer before it ends it");
  ok(!("on" in started[0].options), "on this computer: no machine is named");
  eq(state().held, true, "it is held while that runs");
  clock += 1000;
  await look();
  eq(started.length, 1, "a second later nothing more starts");
  clock = t0 + BEAT - 1;
  await look();
  eq(started.length, 1, "nor just before a BEAT");
  clock = t0 + BEAT;
  await look();
  eq(started.length, 2, "a BEAT after the first, the next starts, while the first still runs");
  clock = t0 + HOLD;
  started[0].end(0);
  await tick();
  eq([state().held, state().failed], [true, null], "the first ends after its two minutes: held by the second, nothing failed");
  setAwake("off");
  clock = t0 + 2 * BEAT;
  await look();
  eq([started.length, state().held], [2, false], "off: nothing more starts, and the last hold lapses by itself");
  setAwake("agent");
  set("tb2", "idle");
  set("tb6", "idle");
  term("t6-1").status = "idle";
  clock = t0 + 3 * BEAT;
  await look();
  eq([started.length, state().held], [2, false], "agent with none at work here: nothing starts");
  set("tb2", "working");
  await look();
  eq([started.length, state().held], [3, true], "an agent that starts working here: a hold starts at the next look");
  set("tb2", "idle");
  eq(state().held, false, "it stops: not held, though the hold runs out its time");
  set("tb2", "working");
  set("tb6", "working");
  term("t6-1").status = "working";
  await rest();
  globalThis.__checking = true;
  setAwake("on");
  await look();
  eq(started.length, 0, "under `herdr-app check` nothing starts");
  delete globalThis.__checking;
  // A hold whose end is never heard counts until its time is up, and then not.
  await look();
  const t1 = clock;
  clock = t1 + HOLD;
  eq(state().held, false, "a hold not heard to end does not count past its time");
  await look();
  eq(started.length, 2, "and the next ones go on");
  started[0].over = true;
  clock = t1 + HOLD + 15000;
  await look();
  await rest();
}

// The programs on each system, in the order they are tried.
const GNOME = ["gnome-session-inhibit", ["--inhibit", "suspend", "--reason", "Glyph keeps this computer awake", "sleep", "120"]];
const LOGIND = ["systemd-inhibit", ["--what=idle", "--who=Herdr", "--why=Glyph keeps this computer awake", "sleep", "120"]];
{
  const list = (system) => holders(system).map((x) => [x.command, x.args]);
  eq(list("macos"), [["caffeinate", ["-i", "-t", "120"]]], "macOS: caffeinate, for idle sleep");
  eq(list("windows"), [["powershell", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand", POWERSHELL]]], "Windows: PowerShell with the encoded script, and no window");
  eq(list("linux"), [GNOME, LOGIND], "Linux: GNOME's session first, then logind's idle lock, and no lock on sleep");
  eq(holders(undefined), [], "none while Herdr has not said which system this is");
  for (const [system, want] of [
    ["windows", ["powershell", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand", POWERSHELL]]],
    ["linux", GNOME],
    ["macos", ["caffeinate", ["-i", "-t", "120"]]],
  ]) {
    globalThis.__platform = system;
    await look();
    eq(what(), [[...want, { timeout: 135000 }]], `${system}: the first is the one started`);
    await rest();
  }
  // The script PowerShell is given is the one written out above it, and holds for HOLD.
  const src = readFileSync(process.env.L + "/mods/glyph/awake.js", "utf8").split("\n");
  const at = src.findIndex((l) => l.startsWith("export const POWERSHELL"));
  const clear = [];
  for (let i = at - 1; src[i].startsWith("//   "); i--) clear.unshift(src[i].slice(5));
  eq(Buffer.from(POWERSHELL, "base64").toString("utf16le"), clear.join("\n"), "Windows: the encoded script is the one in the comment above it");
  eq([clear.length, clear[clear.length - 1]], [5, `Start-Sleep -Seconds ${HOLD / 1000}`], "and it sleeps through one hold");
  ok(clear.some((l) => l.includes(`SetThreadExecutionState([uint32]${(0x80000000 | 0x1) >>> 0})`)), "asking for ES_CONTINUOUS | ES_SYSTEM_REQUIRED, as an unsigned number");
}

// Failure, on a Mac, which has one program: it can't start, ends with an error or ends at once.
{
  await look();
  started[0].fail("program not found");
  notified = 0;
  await tick();
  eq([state().failed, state().held, notified], ["caffeinate: program not found", false, 1], "it can't start: failed, with the program's name and why, and the bar drawn again");
  clock += 1000;
  await look();
  eq(started.length, 1, "it is not tried again at every look");
  clock += BEAT - 1000;
  await look();
  eq([started.length, state().failed], [2, "caffeinate: program not found"], "a BEAT later it is tried again, and has failed until that one has run a while");
  clock += FAST;
  await look();
  eq([state().failed, state().held], [null, true], "the try has run FAST: it holds, and the failure is gone");
  await rest();
  await look();
  started[0].end(1, "No assertion was made\nsecond line\n");
  await tick();
  eq(state().failed, "caffeinate: No assertion was made", "it ends with an error: the first line it said");
  setAwake("on");
  eq(state().failed, null, "setting a way clears it");
  await look();
  eq(started.length, 2, "and it is tried again at once");
  started[1].end(3);
  await tick();
  eq(state().failed, "caffeinate: ended with code 3", "an error with nothing said");
  setAwake("agent");
  await look();
  clock += FAST - 1;
  started[2].end(0);
  await tick();
  eq(state().failed, "caffeinate: ended at once", "a hold that ends well but too soon did not hold");
  setAwake("off");
  eq(state().failed, null, "off: no failure");
  clock += BEAT;
  setAwake("on");
  await look();
  clock += FAST + 1;
  started[3].end(0);
  await tick();
  eq(state().failed, null, "a hold that ends well after FAST held");
  await rest();
}

// Linux: a program that does not hold hands over to the next one at once, with no failure
// shown, and the one that held is kept. Awake has failed only when the last one has not held.
{
  const names = () => started.map((p) => p.command);
  // GNOME's answer outside a GNOME session, and polkit's to a lock asked for outside a seat.
  const NO_GNOME = "Failed to call Inhibit: GDBus.Error:org.freedesktop.DBus.Error.ServiceUnknown: The name org.gnome.SessionManager was not provided by any .service files\n";
  const DENIED = "Failed to inhibit: Access denied as the requested operation requires interactive authentication. However, interactive authentication has not been enabled by the calling program.\n";
  globalThis.__platform = "linux";
  setAwake("on");
  const bright = [];
  watch = () => bright.push(state().held);
  await look();
  eq([names(), state().held], [["gnome-session-inhibit"], true], "GNOME's session is asked first, and the cup is bright at once");
  const t0 = clock;
  clock += 70;
  started[0].end(1, NO_GNOME);
  await tick();
  eq([names(), state().held, state().failed], [["gnome-session-inhibit", "systemd-inhibit"], true, null], "outside GNOME it ends at once: logind's idle lock is asked for at once, no failure shows, and the cup stays bright");
  eq([bright.length > 0, bright.every(Boolean)], [true, true], "every time the bar was drawn meanwhile, the cup was bright");
  watch = null;
  ok(started[1].options.timeout === 135000 && !("on" in started[1].options), "on this computer, with the same wait");
  clock += FAST;
  await look();
  eq([names().length, state().held, state().failed], [2, true, null], "it held");
  clock = t0 + 70 + BEAT;
  await look();
  eq(names()[2], "systemd-inhibit", "the next beat starts the one that held, and asks GNOME nothing");
  await rest();
  await look();
  const t1 = clock;
  eq(names(), ["systemd-inhibit"], "and so on after that");
  // The one in use stops holding: it is the last, so awake has failed, with its reason cut short.
  clock += FAST;
  await look();
  started[0].end(1, DENIED);
  await tick();
  const said = state().failed;
  ok(said.startsWith("systemd-inhibit: Failed to inhibit: Access denied as the requested operation") && said.endsWith("…") && said.length <= 120, `the last one fails: its reason, cut to 120 letters (${JSON.stringify(said)})`);
  eq(state().held, false, "and the cup is no longer bright");
  clock = t1 + BEAT;
  await look();
  eq([names()[1], state().failed], ["gnome-session-inhibit", said], "the try a BEAT later starts from the first again, and shows the failure until one holds");
  clock += 70;
  started[1].end(1, NO_GNOME);
  await tick();
  eq([names()[2], state().failed], ["systemd-inhibit", said], "the first fails: the next is tried at once");
  started[2].end(1, "Failed to inhibit: Access denied\n");
  await tick();
  eq(state().failed, "systemd-inhibit: Failed to inhibit: Access denied", "both fail: the last one's reason, not the first one's");
  await rest();
  // A way set starts from the first again, and GNOME holding is kept.
  setAwake("on");
  await look();
  eq([names(), state().failed, state().held], [["gnome-session-inhibit"], null, true], "a way set clears the failure and starts from the first");
  const t2 = clock;
  clock += FAST;
  await look();
  clock = t2 + BEAT;
  await look();
  eq(names(), ["gnome-session-inhibit", "gnome-session-inhibit"], "in a GNOME session the first holds, and is kept");
  // The one in use stops holding later: the next one takes over at once, and only once.
  clock += 10000;
  started[0].end(1, "Failed to call Inhibit: the session went away\n");
  await tick();
  eq([names().length, names()[2], state().held, state().failed], [3, "systemd-inhibit", true, null], "it fails later: the next one takes over at once, with no failure shown");
  started[1].end(1, "Failed to call Inhibit: the session went away\n");
  await tick();
  eq([names().length, state().failed], [3, null], "a hold of the one no longer in use that fails changes nothing");
  await rest();
  // No longer wanted by the time the first one fails: nothing more starts, and the next one
  // is the one tried when it is wanted again.
  await look();
  started[0].end(1, DENIED);
  await tick();
  setAwake("on");
  await look();
  eq(names(), ["systemd-inhibit", "gnome-session-inhibit"], "(the list started over)");
  setAwake("off");
  clock += 70;
  started[1].end(1, NO_GNOME);
  await tick();
  eq([names().length, state().failed], [2, null], "off before the first one failed: nothing more starts, and nothing has failed");
  setAwake("on");
  await look();
  eq(names()[2], "systemd-inhibit", "on again: the next one is tried");
  clock += FAST;
  await look();
  await rest();
  globalThis.__platform = "macos";
}

// The bar's part: a look of the heartbeat on a timer of its own, every second.
const bar = new Bar(cx);
await tick(); // what it asked of the machines as it started has answered
{
  ok(timers.some((x) => x.ms === 1000 && x.every), "the bar looks every second");
  setAwake("off");
  bar.render();
  notified = 0;
  bar.wake(cx);
  await tick();
  eq([started.length, notified], [0, 0], "off: nothing starts, and the bar is not drawn again");
  setAwake("on");
  bar.wake(cx);
  await tick();
  eq([started.length, notified], [1, 1], "on: a hold starts, and the bar is drawn again for the cup");
  bar.render();
  bar.wake(cx);
  await tick();
  eq([started.length, notified], [1, 1], "drawn, it is not drawn again until the cup changes");
  await rest();
  bar.wake(cx);
  await tick();
  eq(notified, 2, "the hold is over: a new one starts and the bar is drawn");
  await rest();
}

// The cup in the bar.
{
  const cupOf = (root) => byId(root, "awake");
  // The dot: the absolute child beside the cup's button.
  const dotOf = (root) => {
    let d = null;
    walk(root, (n) => { if (n.children.some((c) => c?.__node?.id === "awake")) d = n.children.map((c) => c.__node).find((c) => c.props.absolute) ?? null; });
    return d;
  };
  const looks = () => {
    const root = bar.render(), c = cupOf(root), d = dotOf(root);
    return [c.props.text_color[0], d?.props.bg[0] ?? null, c.props.tooltip[0]];
  };
  setAwake("off");
  eq(looks(), [t.dim, null, "Keep this Mac awake (⇧⌘S)"], "off: the dim cup, no dot");
  setAwake("on");
  await look();
  eq(looks(), [t.foreground, null, "Keeping this Mac awake (⇧⌘S)"], "on and held: the bright cup, no dot");
  setAwake("agent");
  eq(looks(), [t.foreground, t.working, "Keeping this Mac awake while 3 agents work (⇧⌘S)"], "agent, held: bright, a blue dot, and how many work");
  set("tb6", "idle");
  term("t6-1").status = "idle";
  eq(looks()[2], "Keeping this Mac awake while 1 agent works (⇧⌘S)", "one agent");
  set("tb2", "idle");
  eq(looks(), [t.dim, t.idle, "Awake while an agent works on this Mac (⇧⌘S)"], "agent, none at work here: dim, a grey dot");
  ok(t.idle !== t.dim && t.idle !== t.chrome, "(that grey is neither the cup's nor the strip's)");
  for (const id of ["tb2", "tb6"]) set(id, "working");
  term("t6-1").status = "working";
  await rest();
  setAwake("on");
  await look();
  started[0].fail("program not found");
  await tick();
  eq(looks(), [t.dim, t.blocked, "Can't keep this Mac awake: caffeinate: program not found (⇧⌘S)"], "failed: dim, a peach dot, and why");
  setAwake("agent");
  eq(looks()[1], t.idle, "another way: the failure goes");
  await look();
  eq(looks()[1], t.working, "and the next look holds again");
  await rest();
  setAwake("off");
  globalThis.__platform = "linux";
  eq(looks()[2], "Keep this computer awake (Ctrl+Shift+S)", "Linux: this computer, and its key");
  globalThis.__platform = "macos";
  // Between the transfer window's button and search, which stays at the far end.
  const strip = byId(bar.render(), "strip");
  const has = (n, id) => { let found = false; walk({ __node: n }, (x) => { if (x.id === id) found = true; }); return found; };
  const at = (id) => strip.children.findIndex((c) => c?.__node && has(c.__node, id));
  eq([at("awake") - at("transfer"), at("search") - at("awake")], [1, 1], "the cup stands between the transfer button and search");
}

// A click on the cup opens the popup under it, and a click on it while it shows closes it.
{
  const click = (x = 900) => {
    const c = byId(bar.render(), "awake");
    CALLS.length = 0; stopped = 0;
    c.handlers["on_mouse_down:left"]({ position: { x, y: 20 } }, cx);
    c.handlers.on_click({}, cx);
    return CALLS.map((x) => (x[0] === "closeOverlay" ? `close ${x[1]}` : `open ${x[1].props.role} ${JSON.stringify(x[1].at)}`));
  };
  const SPEC = { mod: "glyph", kind: "popup", at: { x: 750, y: 40 }, width: 300, props: { role: "awake" } };
  click();
  eq([CALLS, stopped], [[["openOverlay", SPEC]], 1], "the cup opens the popup, centered under the press and under the bar, and the press goes no further");
  // While its popup is on show the cup has no hover words, which Herdr would leave over the
  // popup's corner; they come back once the popup has gone.
  const words = () => byId(bar.render(), "awake").props.tooltip?.[0] ?? null;
  eq(words(), null, "the popup open: the cup has no hover words");
  const was = globalThis.__props;
  globalThis.__props = { role: "awake", overlay: "ov1" };
  new Awake(cx).gone();
  globalThis.__props = was;
  clock += 500;
  eq(words(), "Keep this Mac awake (⇧⌘S)", "the popup gone: the cup has them again");
  globalThis.__zoom = 2;
  eq(click(1200), ['open awake {"x":900,"y":80}'], "at a zoom, in the window's pixels");
  delete globalThis.__zoom;
  globalThis.__props = { role: "awake", overlay: "ov1" };
  const pop = new Awake(cx);
  eq(click(), ["close ov1"], "the cup again closes it, and opens none");
  pop.gone();
  eq(click(), [], "when the press beside it closed it first, the click opens none either");
  clock += 500;
  eq(click(), ['open awake {"x":750,"y":40}'], "later, the cup opens it again");
  CALLS.length = 0;
  const c = byId(bar.render(), "awake");
  c.handlers.on_click({}, cx);
  byId(bar.render(), "wants-blocked").handlers["on_mouse_down:left"]({ position: { x: 900, y: 20 } }, cx);
  c.handlers.on_click({}, cx);
  eq(CALLS, [], "a click with no press of its own opens nothing");
  // The key: under the window's top edge, and closed when asked again. The popup the cup
  // opened just now has gone first.
  globalThis.__props = { role: "awake", overlay: "ov1" };
  new Awake(cx).gone();
  CALLS.length = 0;
  bar.command("awake", cx);
  eq(CALLS, [["openOverlay", { mod: "glyph", kind: "popup", at: "top", offset: 40, width: 300, props: { role: "awake" } }]], "the key opens it under the window's top edge");
  eq(words(), "Keep this Mac awake (⇧⌘S)", "opened by the key, away from the cup: the cup keeps its words");
  const again = new Awake(cx);
  CALLS.length = 0;
  bar.command("awake", cx);
  eq(CALLS, [["closeOverlay", "ov1"]], "and closes it when it shows");
  again.gone();
  // The commands that set a way, with no popup.
  for (const k of ["on", "agent", "off"]) {
    CALLS.length = 0;
    bar.command(`awake-${k}`, cx);
    eq([SHARED[AWAKE], CALLS], [k, []], `awake-${k} sets ${k}, and opens nothing`);
  }
  for (const name of ["awake-sideways", "awake-", "awake-On"]) {
    CALLS.length = 0;
    bar.command(name, cx);
    eq([SHARED[AWAKE], CALLS], ["off", []], `${name} does nothing`);
  }
  globalThis.__props = undefined;
}

// The popup: the state now, the three ways, and the one set.
{
  let last = null;
  const fresh = () => {
    globalThis.__props = { role: "awake", overlay: "ov7" };
    last?.gone();
    CALLS.length = 0; timers.length = 0;
    const w = (last = new Awake(cx));
    const api = { w, root: w.render() };
    api.draw = () => (api.root = w.render());
    api.key = (k) => { byId(api.root, "awake-menu").handlers.on_key_down({ key: k, modifiers: {} }, cx); return api.draw(); };
    return api;
  };
  const row = (root, k) => byId(root, `awake-${k}`);
  const picked = (root) => ["on", "agent", "off"].filter((k) => Boolean(row(root, k).props.bg));
  const dotted = (root) => ["on", "agent", "off"].filter((k) => row(root, k).children[0].__node.children.length > 0);
  const head = (root) => { const h = byId(root, "awake-head"); return [text(h), h.children[1].__node.props.bg[0]]; };
  setAwake("agent");
  await look();
  let a = fresh();
  eq(head(a.root), ["Keep computer awake | Agent, active", t.working], "agent, held: the head says so, by a blue dot");
  eq(["on", "agent", "off"].map((k) => text(row(a.root, k))), ["On | Keep this Mac awake", "Agent | Awake while an agent works on this Mac", "Off | Let it sleep as usual"], "the three ways and what each does");
  eq([dotted(a.root), picked(a.root)], [["agent"], ["agent"]], "the way set has the dot, and is picked as it opens");
  ok(!byId(a.root, "awake-why"), "no failure, no line for one");
  setAwake("on");
  eq(head(fresh().root), ["Keep computer awake | On, active", t.foreground], "on, held: the dot in the foreground");
  setAwake("off");
  a = fresh();
  eq([head(a.root), picked(a.root)], [["Keep computer awake | Off, inactive", t.idle], ["off"]], "off: a grey dot");
  setAwake("agent");
  set("tb2", "idle");
  set("tb6", "idle");
  term("t6-1").status = "idle";
  eq(head(fresh().root), ["Keep computer awake | Agent, inactive", t.idle], "agent with none at work here: grey");
  for (const id of ["tb2", "tb6"]) set(id, "working");
  term("t6-1").status = "working";
  await rest();
  setAwake("on");
  await look();
  started[0].fail("program not found");
  await tick();
  a = fresh();
  eq([head(a.root), text(byId(a.root, "awake-why"))], [["Keep computer awake | On, inactive", t.blocked], "caffeinate: program not found"], "failed: a peach dot, and why under the ways");
  globalThis.__platform = "linux";
  a = fresh();
  eq(["on", "agent"].map((k) => text(row(a.root, k))), ["On | Keep this computer awake", "Agent | Awake while an agent works on this computer"], "Linux: this computer");
  globalThis.__platform = "macos";
  setAwake("off");
  // The keys.
  a = fresh();
  a.key("down");
  eq(picked(a.root), ["on"], "down goes around to the top");
  a.key("down");
  eq(picked(a.root), ["agent"], "and on down");
  a.key("up");
  a.key("up");
  eq(picked(a.root), ["off"], "up comes back around");
  a.key("up");
  CALLS.length = 0;
  a.key("enter");
  eq([SHARED[AWAKE], CALLS], ["agent", [["closeOverlay", "ov7"]]], "Enter sets the picked way, and the popup closes");
  a.key("enter");
  eq(CALLS, [["closeOverlay", "ov7"]], "once");
  a = fresh();
  a.key("escape");
  eq([SHARED[AWAKE], CALLS], ["agent", [["closeOverlay", "ov7"]]], "Esc only closes it");
  a = fresh();
  row(a.root, "off").handlers.on_click({}, cx);
  eq([SHARED[AWAKE], CALLS], ["off", [["closeOverlay", "ov7"]]], "a click on a way sets it, and the popup closes");
  // It follows the state while open.
  a = fresh();
  notified = 0;
  fire(500);
  eq(notified, 0, "nothing changed: not drawn again");
  SHARED[AWAKE] = "on";
  fire(500);
  eq(notified, 1, "the state changed: drawn again");
  a.draw();
  eq(head(a.root)[0], "Keep computer awake | On, inactive", "and the head follows");
  // Going, it ends its timers. An app before 0.1.18 gave none back, which it takes in its stride.
  a = fresh();
  const mine = [...timers];
  eq([mine.map((x) => x.ms).sort(), mine.some((x) => x.cancelled)], [[500, 600], false], "open, it has its two timers running");
  a.w.gone();
  eq(mine.map((x) => x.cancelled), [true, true], "closed, it ends them");
  const older = { ...cx, timer: { every() {}, after() {} } };
  let threw = null;
  try { new Awake(older).gone(); } catch (e) { threw = e; }
  eq(threw, null, "with timers that give nothing back, it closes all the same");
  last = null;
  globalThis.__props = undefined;
  await rest();
}

// A look that goes wrong does not end the looking: a notice says so, once.
{
  setAwake("on");
  const bad = { ...cx, spawn() { throw new Error("no room for a task"); } };
  CALLS.length = 0;
  bar.wake(bad);
  clock += BEAT;
  bar.wake(bad);
  eq(CALLS.filter((x) => x[0] === "notify").map((x) => [x[1].title, x[1].body]), [["Glyph could not keep this computer awake", "no room for a task"]], "a notice, once for two looks that went wrong alike");
}

Date.now = real;
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
