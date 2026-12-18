// Run: sh logic/run.sh machines-test.mjs. The dialogs are local copies of
// Herdr's, with all their calls to the app answered by the sample fleet.
import assert from "node:assert/strict";
import Glyph from "./main.mjs";
import { Rail } from "./rail.mjs";
import { Bar } from "./bar.mjs";
import { byId } from "./kit-stub.mjs";
import { ASKS, CALLS, TEXTS } from "./herdr-fake.mjs";
import { reconnecting } from "./machines.mjs";

globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.window = { viewport_size: () => ({ width: 1200, height: 900 }) };
const tasks = [], timers = new Map();
const cx = {
  notify() {}, spawn(fn) { tasks.push(fn(cx)); }, focus_handle: () => ({ focus() {} }),
  timer: { every(ms, fn) { timers.set(ms, fn); }, after() {} },
};
async function flush() { while (tasks.length) await tasks.shift(); }
const saved = [
  { name: "elm", target: "forest", state: "unreachable" },
  { name: "ash", target: "forest", state: "connected" },
  { name: "fir", target: "branch", state: "connected", temporary: true },
];
globalThis.__hc = () => ({ code: 0, stdout: JSON.stringify({ machines: saved }) });
const config = "/Users/me/.ssh/config";
TEXTS[config] = "Host spruce\n  HostName spruce.example";
globalThis.__ping = () => true;
const rail = new Rail(cx);
await flush();
const click = (part, id) => byId(part.render(cx), id).handlers.on_click({}, cx);
const opened = () => CALLS.at(-1)[1].props;
async function dialog() {
  globalThis.__props = { ...opened(), overlay: "ov1" };
  const view = new Glyph();
  view.init({}, cx);
  await flush();
  return view;
}

click(rail, "shelf-elm");
assert.deepEqual(opened(), { role: "settings", section: "machines" });
const settings = await dialog();
assert.ok(byId(settings.render(cx), "st-m-rename-elm"));
assert.ok(byId(settings.render(cx), "st-m-rm-elm"));
click(settings, "st-m-add");
assert.equal(opened().role, "add");
const add = await dialog();
assert.ok(byId(add.render(cx), "ma-add-spruce"));
assert.ok(!byId(add.render(cx), "reconnect-spruce"));
TEXTS[config] = "Host pine";
add.part.input.set_value("draft");
for (const view of [add, settings]) {
  const at = id => byId(view.render(cx), id);
  assert.ok(at("reconnect-ash"));
  assert.ok(!at("reconnect-fir"));
  ASKS.length = 0;
  click(view, "refresh-machines");
  await flush();
  assert.deepEqual(ASKS.filter(([k]) => k === "hc"), [["hc", ["machine", "ls", "--json"]]]);
  assert.equal(ASKS.filter(([k]) => k === "exec").length, 0);
  if (view === add) {
    assert.ok(at("ma-add-pine") && !at("ma-add-spruce"));
    assert.equal(add.part.input.value(), "draft");
  }
  let finish;
  globalThis.__exec = cmd => cmd === "sh" ? new Promise(resolve => { finish = resolve; }) : null;
  const retry = at("reconnect-ash").handlers.on_click;
  retry({}, cx);
  retry({}, cx);
  assert.equal(at("reconnect-ash").props.tooltip[0], "Reconnecting to ash");
  assert.equal(at("reconnect-elm").props.tooltip[0], "Reconnect to elm");
  assert.equal(byId(rail.render(), "ping-ash").props.tooltip[0], "Reconnecting to ash");
  const calls = ASKS.filter(([k]) => k === "exec");
  assert.deepEqual(calls.map(([, , args]) => JSON.parse(args.at(-1)).params.machine), ["ash"]);
  finish({ code: 0, stdout: JSON.stringify({ result: { name: "ash", state: "connected" } }) });
  await flush();
  assert.equal(CALLS.at(-1)[1].title, "Connected to ash");
  assert.equal(reconnecting.size, 0);
  assert.equal(ASKS.filter(([k]) => k === "hc").length, 2);
  rail.pings.ash = [900];
  timers.get(120)(cx);
  await flush();
  assert.ok(rail.pings.ash.length === 1 && rail.pings.ash[0] < 900);
  await view.close();
}
click(rail, "add-machine");
assert.equal(opened().role, "add");
click(rail, "settings");
assert.equal(opened().role, "settings");
const look = await dialog();
Bar.prototype.command("settings", cx);
assert.deepEqual(CALLS.at(-1), ["closeOverlay", "ov1"]);
await look.close();
Bar.prototype.command("machines", cx);
assert.equal(opened().section, "machines");
console.log("Machine dialogs passed");
