#!/bin/sh
# read-pass.sh [--plain] [--all | MACHINE…]: runs the mod's own data.js against real machines,
# with nothing shown in the Herdr window. It puts the mod beside a "herdr" module whose exec is
# the real one, asks each machine for its list once (`cswap list --json`, as the popup would),
# and prints what the popup's two views would list. No name: this computer only. --all: every
# machine `hc machine ls` names. Emails are printed as a1@…, a2@… unless --plain.
# What each machine printed is kept in .local/lists.json, for check.sh's LISTS hook.
# It never switches anything. Needs the Bash sandbox off (hc).
S=$(cd "$(dirname "$0")/.." && pwd)
L=$(cd "$S/../../cswap" && pwd)
D=$S/.local/read-pass
rm -rf "$D"; mkdir -p "$D"
cp "$S/tools/read-pass.mjs" "$D/read-pass.mjs"
sed -e 's|from "herdr"|from "./herdr-real.mjs"|' "$L/mods/cswap/data.js" > "$D/data.mjs"
cat > "$D/herdr-real.mjs" <<'JS'
// The few things data.js asks of Herdr, done for real: a program on another machine runs
// through `hc exec`, as the app's own exec does, and one that cannot start is a rejection.
import { execFile } from "node:child_process";
const sh = (cmd, args) => new Promise((resolve, reject) => execFile(cmd, args, { maxBuffer: 64 << 20 }, (err, stdout, stderr) => {
  if (err && err.code === "ENOENT") return reject(new Error(`cannot start ${cmd}: No such file or directory (os error 2)`));
  const refused = /^\s*\{"error":\{.*"message":"([^"]*)"/.exec(stdout || stderr);
  if (refused && cmd === "hc") return reject(new Error(refused[1]));
  resolve({ code: err ? (typeof err.code === "number" ? err.code : 1) : 0, stdout, stderr });
}));
const secs = (options) => (options.timeout ? ["--timeout", String(Math.ceil(options.timeout / 1000))] : []);
// What each machine printed for its list, by its name.
export const SAID = {};
export const exec = async (command, args = [], options = {}) => {
  const r = await (options.on ? sh("hc", ["exec", "--on", options.on, ...secs(options), "--", command, ...args]) : sh(command, args));
  if (args.includes("list")) SAID[options.on ?? ""] = r.stdout;
  return r;
};
export const FLEET = [];
export const machines = () => [{ name: null, layout: "ready" }, ...FLEET.map((name) => ({ name, layout: "ready" }))];
export const spaces = () => [{ id: "sp1", machine: "", active: true }];
export const NOTES = [];
export const notify = (n) => { NOTES.push(n); return "n1"; };
export const checking = () => false;
export const window = () => ({ platform: process.platform === "darwin" ? "macos" : process.platform });
JS
cd "$D" && node read-pass.mjs "$@"
