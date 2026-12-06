// The lists the bar's bell and tick open (wants.js), and how the bar opens and closes them.
// Run: ACTIVE=sp2 sh logic/run.sh wants-test.mjs (the shown tab is tb3, which needs you).
// The fake app does nothing by itself: a test changes a tab's state in spaces().
import { Wants } from "./wants.mjs";
import { Bar } from "./bar.mjs";
import { model, lineUp } from "./data.mjs";
import { byId, walk } from "./kit-stub.mjs";
import { CALLS, ASKS, spaces, terminals, theme } from "./herdr-fake.mjs";

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
const timers = [];
let stopped = 0;
const cx = {
  notify() {}, stop_propagation() { stopped += 1; }, spawn(fn) { return Promise.resolve().then(() => fn(cx)); },
  timer: { every(ms, fn) { timers.push({ ms, fn, every: true }); }, after(ms, fn) { timers.push({ ms, fn }); } }, focus_handle: () => ({ focus() {} }),
};
const fire = (ms) => { for (const t of [...timers]) if (t.ms === ms) t.fn(cx); };
const runs = () => CALLS.filter((c) => c[0] === "run").map((c) => [c[1], c[2]]);
const text = (node) => { const out = []; const go = (n) => { for (const c of n.children) { if (typeof c === "string") out.push(c); else if (c?.__node) go(c.__node); } }; go(node); return out.join(" | "); };
const rows = (root) => { const all = []; walk(root, (n) => { if (n.id?.startsWith("want-") && n.id !== "want-list") all.push(n.id.slice(5)); }); return all; };
const picked = (root) => rows(root).filter((id) => Boolean(byId(root, `want-${id}`).props.bg));
const tabOf = (id) => spaces().flatMap((s) => s.tabs).find((c) => c.id === id);
const showing = (sid) => { for (const s of spaces()) s.active = s.id === sid; };
// A second tab that needs you, after tb3 in the rail. The sample's tb6 does not: its own
// agent works, and its sub-agent's error is that sub-agent's, as in Herdr.
tabOf("alpha/tb8").status = "blocked";

// A list as the popup would hold it. The one before it is gone, as the app tells a copy
// whose overlay closed.
let last = null;
const fresh = (status) => {
  globalThis.__props = { role: "wants", status, overlay: "ov7" };
  last?.gone();
  CALLS.length = 0; timers.length = 0;
  const w = (last = new Wants(cx));
  const api = { w, root: w.render() };
  api.draw = () => (api.root = w.render());
  api.key = (k) => { byId(api.root, "wants").handlers.on_key_down({ key: k, modifiers: {} }, cx); return api.draw(); };
  return api;
};

// What it lists: the tabs in its state, in the rail's order, which is their beads' order.
{
  const a = fresh("blocked");
  eq(rows(a.root), ["tb3", "alpha/tb8"], "the tabs that need you, and not one whose sub-agent hit an error");
  eq(rows(a.root), lineUp(model().flat).filter((c) => c.status === "blocked").map((c) => c.id), "in the order of their beads");
  eq(rows(fresh("done").root), ["alpha/tb10"], "the tick's list: the tabs that finished");
  const b = fresh("blocked");
  eq(text(byId(b.root, "want-tb3")), "Stock importer: supplier detection | IA | inventory-and-order-reports | 1m", "a row: its words, its project, and how long it has needed you");
  eq(text(byId(b.root, "want-alpha/tb8")), "acme.cpp | AS | acme-shop-backend | alpha | 2m", "another machine's tab names its machine");
  eq(byId(b.root, "want-tb3").props.tooltip[0], "Stock importer: supplier detection, inventory-and-order-reports, needs you", "hovering a row says the rest");
  eq(byId(b.root, "want-list").props.h[0], 88, "the list is as tall as its rows");
}

// Where it opens: on the first tab after the one on show, from the top after the last.
{
  const a = fresh("blocked");
  eq(picked(a.root), ["alpha/tb8"], "the shown tab needs you: the list opens on the next one");
  showing("bravo/sp6");
  eq(picked(fresh("blocked").root), ["tb3"], "past the last one, it opens on the first");
  showing("sp2");
}

// Going: Enter or a click shows the tab and closes the list. Esc only closes it.
{
  const a = fresh("blocked");
  a.key("down");
  eq(picked(a.root), ["tb3"], "down goes around to the top");
  a.key("up");
  eq(picked(a.root), ["alpha/tb8"], "up comes back");
  CALLS.length = 0;
  a.key("enter");
  eq(CALLS, [["closeOverlay", "ov7"], ["run", "pane.focus", { pane: "p8" }]], "Enter shows the picked tab, and the list closes");
  const b = fresh("blocked");
  byId(b.root, "want-tb3").handlers.on_click({}, cx);
  eq(runs(), [["pane.focus", { pane: "p3" }]], "a click on a row shows its tab");
  const c = fresh("done");
  c.key("escape");
  eq(CALLS, [["closeOverlay", "ov7"]], "Esc closes it, and goes nowhere");
}

// It follows the tabs: one that leaves its state leaves the list, the picked one handing
// over to the row in its place, and the list closes once none is left.
{
  const a = fresh("blocked");
  a.key("down");
  tabOf("tb3").status = "working";
  a.draw();
  eq([rows(a.root), picked(a.root)], [["alpha/tb8"], ["alpha/tb8"]], "a tab that no longer needs you leaves the list");
  tabOf("tb3").status = "blocked";
  a.draw();
  eq([rows(a.root), picked(a.root)], [["tb3", "alpha/tb8"], ["alpha/tb8"]], "one that comes to need you joins it, and the pick stays");
  const b = fresh("done");
  CALLS.length = 0;
  fire(250);
  eq(CALLS, [], "with a tab in it, it stays");
  tabOf("alpha/tb10").status = "idle";
  fire(250);
  eq(CALLS, [["closeOverlay", "ov7"]], "with none left, it closes");
  fire(250);
  eq(CALLS, [["closeOverlay", "ov7"]], "once");
  tabOf("alpha/tb10").status = "done";
  b.w.done = true;
}

// The tick's list marks every tab in it as read: each of their agents that finished gets
// herdr-core's `herdr.seen` label raised to its turn, as Herdr does for one a person looks at.
{
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const asked = () => ASKS.filter((a) => a[0] === "hc").map((a) => a[1].join(" "));
  const notices = () => CALLS.filter((c) => c[0] === "notify").map((c) => [c[1].title, c[1].body, c[1].level]);
  const term = (address) => terminals().find((x) => x.address === address);
  ok(!byId(fresh("blocked").root, "read-all"), "the bell's list has no such button: what needs you can't be read away");
  const a = fresh("done");
  const button = () => byId(a.root, "read-all");
  eq([button().props.tooltip[0], button().arg ?? null], ["Mark all as read", null], "the tick's list has the button, with its words on hover");
  ASKS.length = 0;
  button().handlers.on_click({}, cx);
  await tick();
  eq([asked(), notices()], [["label alpha/t10 herdr.seen=3"], []], "a press raises each finished agent's label to its turn");
  // Its sub-agents too: one that finished is written, one at work and one already seen are not.
  const kids = [
    { address: "alpha/t10-1", state: "live", status: "done", parent: "alpha/t10", program: null, report: {}, turn: 2, labels: { "herdr.seen": "1" } },
    { address: "alpha/t10-2", state: "live", status: "working", parent: "alpha/t10", program: null, report: {}, turn: 5, labels: { "herdr.seen": "1" } },
    { address: "alpha/t10-3", state: "live", status: "idle", parent: "alpha/t10", program: null, report: {}, turn: 4, labels: { "herdr.seen": "4" } },
  ];
  terminals().push(...kids);
  ASKS.length = 0;
  const b = fresh("done");
  byId(b.root, "read-all").handlers.on_click({}, cx);
  byId(b.root, "read-all").handlers.on_click({}, cx);
  await tick();
  eq(asked().sort(), ["label alpha/t10 herdr.seen=3", "label alpha/t10-1 herdr.seen=2"], "and its sub-agents' that finished, once for two presses in a row; none at work, and none lowered");
  terminals().splice(terminals().length - kids.length, kids.length);
  // A listing without the turn: hc is asked for it.
  const t10 = term("alpha/t10"), turn = t10.turn;
  delete t10.turn;
  globalThis.__hc = (args) => (args[0] === "get" ? { code: 0, stdout: JSON.stringify({ address: "alpha/t10", status: { app: "codex", state: "done" }, turn: 4, labels: { "herdr.seen": "2" } }), stderr: "" } : null);
  ASKS.length = 0;
  const c = fresh("done");
  byId(c.root, "read-all").handlers.on_click({}, cx);
  await tick();
  eq(asked(), ["get alpha/t10 --json", "label alpha/t10 herdr.seen=4"], "a turn the listing lacks is asked of hc");
  t10.turn = turn;
  // A label that can't be written: a notice names the tab.
  globalThis.__hc = (args) => (args[0] === "label" ? { code: 1, stdout: "", stderr: "alpha is out of reach" } : null);
  CALLS.length = 0;
  const d = fresh("done");
  byId(d.root, "read-all").handlers.on_click({}, cx);
  await tick();
  eq(notices(), [["Glyph could not mark a tab as read", "gateway", "error"]], "a tab that could not be marked is named in a notice");
  delete globalThis.__hc;
  d.w.done = true;
}

// A row of the tick's list ends in a tick of its own, which marks that tab alone as read and
// leaves the list open.
{
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const asked = () => ASKS.filter((a) => a[0] === "hc").map((a) => a[1].join(" "));
  const notices = () => CALLS.filter((c) => c[0] === "notify").map((c) => [c[1].title, c[1].body, c[1].level]);
  const t = theme();
  // A second finished tab, before the other in the rail: tb3, whose agent is one turn past
  // what was seen.
  const tb3 = tabOf("tb3"), t3 = terminals().find((x) => x.address === "t3");
  const was = { tab: tb3.status, term: { status: t3.status, turn: t3.turn, labels: t3.labels } };
  tb3.status = "done";
  Object.assign(t3, { status: "done", turn: 6, labels: { "herdr.seen": "5" } });
  const ticks = (root) => { const all = []; walk(root, (n) => { if (n.id?.startsWith("read-")) all.push(n.id); }); return all; };
  eq(ticks(fresh("blocked").root), [], "the bell's list has no tick on a row, and none at its head");
  const a = fresh("done");
  const own = (id) => byId(a.root, `read-${id}`);
  const ink = (id) => own(id).props.text_color[0];
  eq([rows(a.root), ticks(a.root)], [["tb3", "alpha/tb10"], ["read-all", "read-tb3", "read-alpha/tb10"]], "two finished tabs, each with a tick of its own under the head's");
  eq([own("tb3").props.tooltip[0], own("alpha/tb10").props.tooltip[0], ink("tb3"), ink("alpha/tb10")], ["Mark as read", "Mark as read", t.done, t.done], "each row of the tick's list ends in a green tick, with its words on hover");
  ok(byId(a.root, "want-tb3").children.at(-1).__node === own("tb3"), "the tick is the last thing in its row, after the time");
  // A press marks that tab, and no other. It is not the row's click: it goes to no tab, and
  // the list stays.
  ASKS.length = 0; CALLS.length = 0; stopped = 0;
  own("tb3").handlers["on_mouse_down:left"]({ position: { x: 1000, y: 80 } }, cx);
  own("tb3").handlers.on_click({}, cx);
  own("tb3").handlers.on_click({}, cx);
  a.draw();
  eq([ink("tb3"), ink("alpha/tb10"), byId(a.root, "read-all").props.text_color[0]], [t.dim, t.done, t.done], "while it is being marked its tick is faint, and the other row's and the head's are as before");
  await tick();
  eq([asked(), CALLS, stopped], [["label t3 herdr.seen=6"], [], 3], "a press on a row's tick raises that tab's label alone, once for two presses, shows no tab and leaves the list open");
  // Herdr has not heard yet: the row is still there, its tick faint, and a press does nothing.
  a.draw();
  ASKS.length = 0;
  own("tb3").handlers.on_click({}, cx);
  await tick();
  eq([ink("tb3"), asked()], [t.dim, []], "marked, and still in the list: its tick stays faint and writes nothing more");
  // The head's two ticks then mark only the others.
  byId(a.root, "read-all").handlers.on_click({}, cx);
  a.draw();
  eq(byId(a.root, "read-all").props.text_color[0], t.dim, "with every row being marked, the head's ticks are faint too");
  await tick();
  eq(asked(), ["label alpha/t10 herdr.seen=3"], "the head's button marks the tabs not marked yet");
  // Herdr hears of the label: the row leaves, and the pick with it.
  tb3.status = "idle";
  Object.assign(t3, { status: "idle", labels: { "herdr.seen": "6" } });
  a.draw();
  eq([rows(a.root), picked(a.root)], [["alpha/tb10"], ["alpha/tb10"]], "a tab that was read leaves the list, which stays open on the next one");
  // A tab that is still finished a while after it was marked (its agent finished again):
  // its tick comes back, and marks it again.
  const real = Date.now;
  Date.now = () => real() + 3000;
  let drew = 0;
  const notify = cx.notify;
  cx.notify = () => { drew += 1; };
  fire(250);
  cx.notify = notify;
  a.draw();
  ok(drew > 0, "the list draws again when a tick comes back");
  eq(ink("alpha/tb10"), t.done, "still finished after a while: its tick is green again");
  ASKS.length = 0;
  own("alpha/tb10").handlers.on_click({}, cx);
  await tick();
  eq(asked(), ["label alpha/t10 herdr.seen=3"], "and a press marks it again");
  Date.now = real;
  // A label that can't be written: a notice names the tab, and its tick is as before.
  globalThis.__hc = (args) => (args[0] === "label" ? { code: 1, stdout: "", stderr: "alpha is out of reach" } : null);
  const b = fresh("done");
  byId(b.root, "read-alpha/tb10").handlers.on_click({}, cx);
  await tick();
  b.draw();
  eq([notices(), byId(b.root, "read-alpha/tb10").props.text_color[0]], [[["Glyph could not mark a tab as read", "gateway", "error"]], t.done], "a tab that could not be marked is named in a notice, and its tick can be pressed again");
  delete globalThis.__hc;
  b.w.done = true;
  tb3.status = was.tab;
  Object.assign(t3, was.term);
}

// The bar: a click on the bell or the tick lists its tabs under it, and a click while its
// list shows closes the list.
{
  last?.gone();
  // The list above went just now: the clock moves on, so no press counts as closing it.
  const real = Date.now;
  let skew = 1000;
  Date.now = () => real() + skew;
  globalThis.__props = undefined;
  const bar = new Bar(cx);
  const root = bar.render();
  const pill = (k) => byId(root, `wants-${k}`);
  eq([pill("blocked").props.tooltip[0], pill("done").props.tooltip[0]], ["2 need you: list them", "1 finished: list them"], "the pills' words");
  const click = (k, x = 900) => {
    CALLS.length = 0; stopped = 0;
    pill(k).handlers["on_mouse_down:left"]({ position: { x, y: 20 } }, cx);
    pill(k).handlers.on_click({}, cx);
    return CALLS.map((c) => (c[0] === "closeOverlay" ? `close ${c[1]}` : `open ${c[1].props.status} ${c[1].at.x},${c[1].at.y}`));
  };
  const SPEC = { mod: "glyph", kind: "popup", at: { x: 710, y: 40 }, width: 380, height: 0.8, props: { role: "wants", status: "blocked" } };
  click("blocked");
  eq([CALLS, stopped], [[["openOverlay", SPEC]], 1], "the bell opens its list, centered under the press and under the bar, and the press goes no further");
  // While its list is on show the bell has no hover words, which Herdr would leave over the
  // list's corner; they come back once the list has gone.
  const tips = () => { const r = bar.render(); return ["blocked", "done"].map((k) => byId(r, `wants-${k}`).props.tooltip?.[0] ?? null); };
  eq(tips(), [null, "1 finished: list them"], "the bell's list open: the bell has no hover words, the tick keeps its own");
  globalThis.__props = { role: "wants", status: "blocked", overlay: "ov1" };
  new Wants(cx).gone();
  globalThis.__props = undefined;
  eq(tips(), ["2 need you: list them", "1 finished: list them"], "the list gone: the bell has them again");
  globalThis.__zoom = 2;
  eq(click("done", 1200), ["open done 820,80"], "at a zoom, in the window's pixels");
  delete globalThis.__zoom;
  // The list says it is on show. A click on its pill: the app has closed it at the press
  // (a press beside a popup), or it is closed now.
  globalThis.__props = { role: "wants", status: "blocked", overlay: "ov1" };
  const list = new Wants(cx);
  eq(click("blocked"), ["close ov1"], "the bell again closes its list, and opens none");
  list.gone();
  eq(click("blocked"), [], "when the press beside it closed it first, the click opens none either");
  skew += 500;
  eq(click("blocked"), ["open blocked 710,40"], "later, the bell opens it again");
  const again = new Wants(cx);
  eq(click("done"), ["close ov1", "open done 710,40"], "the tick over the bell's list: the tick's list in its place");
  again.gone();
  // A click is a press and a release on the pill: a release alone, or one on the other pill, does nothing.
  CALLS.length = 0;
  pill("blocked").handlers.on_click({}, cx);
  pill("done").handlers["on_mouse_down:left"]({ position: { x: 900, y: 20 } }, cx);
  pill("blocked").handlers.on_click({}, cx);
  eq(CALLS, [], "a click with no press of its own opens nothing");
  // Nothing steps through the tabs any more.
  ok(!runs().length, "the pills go to no tab by themselves");
  Date.now = real;
}

// A tab that has needed you since before the app started: Herdr's own tab times start empty
// then. herdr-core keeps when its agent's state last changed, which `hc get` gives as
// `status_ms`: the row's time comes from there, asked once for that row.
{
  const tab = tabOf("alpha/tb8"), was = tab.changed_at;
  tab.changed_at = null;
  let answer = { status: { app: "codex", state: "blocked" }, status_ms: Date.now() - 7 * 60000 };
  globalThis.__hc = (args) => (args[0] === "get" ? { code: 0, stdout: JSON.stringify(answer), stderr: "" } : null);
  const gets = () => ASKS.filter((a) => a[0] === "hc" && a[1][0] === "get").map((a) => a[1].join(" "));
  const time = (a) => text(byId(a.draw(), "want-alpha/tb8")).split(" | ").at(-1);
  ASKS.length = 0;
  let a = fresh("blocked");
  const before = time(a);
  await new Promise((r) => setTimeout(r, 5));
  eq([before, gets()], ["", ["get alpha/t8 --json"]], "no time from Herdr: its agent is asked, the tab with a time of its own is not");
  eq(time(a), "7m", "the row then has how long it has needed you");
  fire(250); a.draw(); fire(250);
  await new Promise((r) => setTimeout(r, 5));
  eq(gets().length, 1, "asked once, however often the list looks and draws");
  // An agent in error needs you too. One whose state has changed since, or that can't be
  // asked, leaves the row without a time.
  answer = { status: { state: "error" }, status_ms: Date.now() - 3 * 3600000 };
  a = fresh("blocked");
  await new Promise((r) => setTimeout(r, 5));
  eq(time(a), "3h", "an agent in error: the time it has been in it");
  answer = { status: { state: "working" }, status_ms: Date.now() - 60000 };
  a = fresh("blocked");
  await new Promise((r) => setTimeout(r, 5));
  eq(time(a), "", "an agent no longer in that state: no time");
  globalThis.__hc = () => ({ code: 3, stdout: "", stderr: "no such terminal" });
  a = fresh("blocked");
  await new Promise((r) => setTimeout(r, 5));
  eq(time(a), "", "an agent that can't be asked: no time");
  // Under `herdr-app check` nothing is asked.
  globalThis.__checking = true;
  ASKS.length = 0;
  a = fresh("blocked");
  eq(gets(), [], "nothing is asked under herdr-app check");
  delete globalThis.__checking;
  delete globalThis.__hc;
  a.w.gone();
  last = null;
  tab.changed_at = was;
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
