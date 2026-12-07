// See read-pass.sh. Asks each machine once through the mod's own look(), then prints the
// popup's two views as text.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { look, state, accountsOn, everyone, missing, standing, places } from "./data.mjs";
import { FLEET, SAID } from "./herdr-real.mjs";

const args = process.argv.slice(2), plain = args.includes("--plain");
let names = args.filter((a) => !a.startsWith("--"));
if (args.includes("--all")) names = (JSON.parse(execFileSync("hc", ["machine", "ls", "--json"], { encoding: "utf8" })).machines ?? []).map((k) => k.name);
FLEET.push(...names);

// Every exec's output is kept as it came, by machine.
const pending = [];
const cx = { spawn: (fn) => { const p = Promise.resolve(fn(cx)); pending.push(p); return p; }, notify() {} };
const started = Date.now();
look(cx, "all", 1);
await Promise.all(pending);
// Kept beside what earlier runs kept of other machines.
let kept = {};
try {
  kept = JSON.parse(readFileSync("../lists.json", "utf8"));
} catch {}
writeFileSync("../lists.json", JSON.stringify({ ...kept, ...SAID }));

const seen = new Map();
const mask = (text) => (plain ? text : String(text).replace(/[^\s@,]+@[^\s@,]+/g, (m) => { if (!seen.has(m.toLowerCase())) seen.set(m.toLowerCase(), `a${seen.size + 1}@…`); return seen.get(m.toLowerCase()); }));
const bar = (l) => `${l.name} ${l.text}${l.left ? ` (${l.left})` : ""}`;
console.log(`asked ${places().length} machine(s) in ${((Date.now() - started) / 1000).toFixed(1)} s`);
for (const on of places()) {
  const s = state(on);
  console.log(`\n== ${on || "this computer"}: ${standing(on)}${s.failed ? ` (${s.failed})` : ""}, through ${s.how ?? "nothing"}`);
  for (const a of accountsOn(on)) console.log(mask(`  ${a.number} ${a.email}${a.plan ? ` [${a.plan}]` : ""}${a.active ? " IN USE" : a.can ? "" : " (cannot switch)"}${a.note ? ` !${a.note}` : ""} ${a.old ? "old " : ""}${a.age}: ${a.limits.map(bar).join(", ") || "no numbers"}`));
}
console.log("\n== every machine");
for (const a of everyone()) console.log(mask(`  ${a.email}${a.plan ? ` [${a.plan}]` : ""} ${a.old ? "old " : ""}${a.age}: ${a.limits.map(bar).join(", ") || "no numbers"}\n     ${a.places.map((p) => `${p.active ? "[" : ""}${p.name}${p.active ? "]" : ""}${p.note ? ` !${p.note}` : ""}`).join("  ")}`));
for (const m of missing()) console.log(`  (${m.name}: ${m.how}${m.why ? `, ${m.why}` : ""})`);
