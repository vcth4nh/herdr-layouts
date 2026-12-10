# cswap: working on it

What holds for everything in this repo is in the root [CONTRIBUTING.md](../../CONTRIBUTING.md). This file has the mod's design rules and its tools. [VERIFIED.md](VERIFIED.md) says what was checked and what was never tried, and [AGENTS.md](AGENTS.md) has the rules for AI agents about the tools here.

## Design rules

- The mod works in any layout and follows whatever theme is on: colors come from `theme()` by name, never as hex values.
- It stands by itself: it needs no look, and no look needs it. Its code imports nothing of a look's and its tools read no look's files. The two helpers it shares with glyph's tools are in the root `tools/`. glyph looks whether it is installed and, where it is, offers a way into it from its usage popup. The two mods use the same Herdr preference for reset times, `glyph.usage.timeFormat`.
- A state is a fill, a color or a motion. The words are names: an email, a plan, a machine. Everything says on hover what a click on it does, or why it does nothing.
- It asks cswap and nothing else. It reads no file and looks at no login.
- It asks other machines rarely: "Watch out" in the [recipe](../../cswap/RECIPE.md) says why, and `EVERY` and `REST` in `data.js` are the two rates.
- It switches only at a click. Nothing it does on a timer changes anything on a machine.

## Tools

Run them from `dev/cswap/`. Everything they write goes under `.local/`.

- `harness/check.sh [TAG] [ACTIVE]` copies the mod, swaps Herdr's live data for a fixed sample (`harness/herdr-fake.js`: this computer and the machines alpha, bravo and charlie) and what cswap would have printed there (`harness/sample.js`), and runs `herdr-app check --print-spec` on the copy. The tree lands in `.local/harness/out/TAG.txt`.
  - `ACTIVE` is the machine whose project is on show, and nothing for this computer.
  - The sample's lists go through the mod's own `parse()` and `take()`, so a check also reads cswap's output as the mod does.
  - Env hooks pretend what a check can't reach by itself. Each is described at the top of `check.sh`: `VIEW`, `READ`, `FAILED`, `EMPTY`, `SWITCH`, `ALONE`, `MANY`, `USAGE_TIME` and `LISTS`.
  - The pictures are drawn in Herdr's own theme: `harness/theme.json` is what `theme()` gave a mod under a bare `herdr-app check`.
- `harness/all.sh` runs check.sh in every one of those states and prints one line each.
- `tools/preview.sh [publish]` runs all.sh, turns each tree into HTML with the shared `tools/spec2html.py`, and photographs it with Playwright's headless Chromium, as tall as the popup came out, into `.local/preview/`. With `publish` the view of every machine becomes `cswap/preview.png`. It shows the sample, so no real account gets into the shared picture.
  - It uses the last `chromium_headless_shell-*` build in Playwright's cache (`~/Library/Caches/ms-playwright`), or the binary named by `CHROME_HEADLESS_SHELL`.
- `logic/run.sh cswap-test.mjs` puts the mod next to the shared `tools/kit-stub.mjs`, the fake Herdr and the sample, and runs the test in node, in a folder of its own under `.local/logic/`.
  - The test covers what the mod reads of cswap's output, which machine it asks and when, how it runs cswap, what a switch does, what the two views list, and the popup's clicks and keys.
  - It also runs the script that finds cswap for real, by every `sh`, `dash` and `bash` the computer has, against a stand-in program called `cswap` in folders of its own. The real cswap is never run. A real `cswap` in `/opt/homebrew/bin` or `/usr/local/bin` would be found by the check that expects none.
  - Every account in it is made up.
- `tools/sync.sh` installs the mod into the app's home, or copies what changed into the copy that is there, then checks it and prints the app's errors.
- `tools/read-pass.sh [--plain] [--all | MACHINE…]` runs the mod's own `data.js` against real machines, with nothing shown in the Herdr window: it asks each for its list once, as the popup would, and prints what the two views would list, with emails as `a1@…` unless `--plain`. It keeps what each machine printed in `.local/lists.json`, which `LISTS=` gives to check.sh. It never switches anything.
