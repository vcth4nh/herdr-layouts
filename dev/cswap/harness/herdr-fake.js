// A fixed fleet in place of Herdr's live data, for `herdr-app check` (harness/check.sh) and for
// the node tests (logic/run.sh): this computer and three machines, alpha, bravo and charlie,
// each with one project. __THEME__ and __ACTIVE__ are filled in by the script that stages it.
const THEME = __THEME__;
let shown = "__ACTIVE__"; // the machine whose project is on show: "" for this computer

const FLEET = [
  { machine: "", id: "sp1", name: "notes-app" },
  { machine: "alpha", id: "alpha/sp4", name: "acme-shop-backend" },
  { machine: "bravo", id: "bravo/sp7", name: "fieldnotes" },
  { machine: "charlie", id: "charlie/sp9", name: "kettle" },
];
// globalThis.__alone: Herdr lists this computer only.
const fleet = () => (globalThis.__alone ? FLEET.slice(0, 1) : FLEET);
export const machines = () => fleet().map((p) => ({ name: p.machine || null, layout: "ready" }));
export const spaces = () => fleet().map((p) => ({ id: p.id, name: p.name, machine: p.machine, active: p.machine === shown, tabs: [] }));
export const showOn = (machine) => {
  if (!FLEET.some((p) => p.machine === machine)) throw new Error(`the sample has no project on ${machine}`);
  shown = machine;
};

// Every exec, as it was asked, and what answers it: a test sets that with answerWith().
export const calls = [];
let answer = async () => ({ code: 0, stdout: "", stderr: "" });
export const answerWith = (fn) => {
  answer = fn;
};
export const exec = (command, args = [], options = {}) => {
  calls.push({ command, args, options });
  return answer(command, args, options);
};

export const notices = [], closed = [];
export const notify = (n) => {
  notices.push(n);
  return `n${notices.length}`;
};
export const closeOverlay = (id) => {
  closed.push(id);
  return null;
};
export const theme = () => THEME;
export const props = () => ({ overlay: "ov1" });
const values = new Map();
export const shared = (key) => values.get(key);
export const setShared = (key, value) => { values.set(key, value); return null; };
// True under `herdr-app check`, where the mod must ask no machine anything.
export const checking = () => Boolean(globalThis.__checking);
export const window = () => (globalThis.__platform === null ? null : { platform: globalThis.__platform ?? "macos" });
