# Contributing

This file covers what holds for every look, and for every mod that is shared by itself. Each has a guide of its own, `dev/<name>/CONTRIBUTING.md`, with its design rules and its tools: [glyph's](dev/glyph/CONTRIBUTING.md) and [cswap's](dev/cswap/CONTRIBUTING.md).

Read [docs/herdr-platform.md](docs/herdr-platform.md), the platform doc, before building anything.

## Checking a change

Check a change in frames from the real app (`herdr-app shot`), not just with `herdr-app check`, which only loads the mod and renders it once. "Looking at the real window" in the platform doc says when a frame is stale and how to film motion.

## A look's two folders

Everything about a look is in two folders: `<look>/` is what is shared, and `dev/<look>/` is the rest.

- `<look>/` holds only what is shared: `layouts/`, `mods/`, `themes/`, `keys.json`, `RECIPE.md` and `preview.png`.
  - It is laid out like `~/.config/herdr-app`, where `AGENTS.md` is Herdr's manual. A look's folder never holds an `AGENTS.md`, or any other doc than its recipe.
  - `RECIPE.md` is the one description of what the look shows and does, in the order Herdr's manual asks of a recipe. When a change alters what it says, change the recipe with it.
  - Renew `preview.png` when the picture is no longer true.
- `dev/<look>/` holds the look's tools, its tests, their output and its other docs:
  - `CONTRIBUTING.md`: its design rules and its tools.
  - `VERIFIED.md`: what was checked, with what, and what was never tried.
  - `AGENTS.md`: the rules for AI agents about its tools, when a tool needs one.

## Adding a look

- Give it the two folders above. Write its recipe in the six parts Herdr's manual asks for ("Sharing a look" in the platform doc).
- List it under "The looks" in [README.md](README.md).
- A tool gets a rule in `dev/<look>/AGENTS.md` when it changes what the Herdr window shows, uses another machine, or leaves a trace outside the repo. List that file in the root [AGENTS.md](AGENTS.md), which is what makes an agent read it.
- glyph's tools name glyph's own files. Copy the ones a new look needs into its `dev/` folder, and move a helper that works for any look to the root `tools/`.
- A fact that holds for every look goes in a root doc. A fact about one look goes in that look's docs, even when another look could use it later.

## Adding a mod

A mod shared by itself is laid out as a look is, without the layout and the theme: `<name>/` holds `mods/<name>/`, `RECIPE.md`, `preview.png` and maybe `keys.json`, and `dev/<name>/` the rest. What this file says of a look's two folders, its recipe and its tools holds for it too.

- List it under "The mods" in [README.md](README.md).
- It follows the theme that is on: take colors from `theme()` by name.
- Its `mod.json` says `"place": "none"` unless it is meant to be docked, and how it opens as an overlay.

## Shared tools

Everything a tool writes goes under a `.local/` folder. Any `.local/` folder in this repo is gitignored and meant for local files.

`tools/` at the repo root holds the helpers that work for any look. The two that save frames write to the root `.local/shots/`.

- `await-frame.sh` and `await-project.sh NAME` wait until the window is drawing (or showing project NAME) before taking a frame.
- `crop.py` and `filmstrip.py` cut regions out of frames.
- `inkrows.py` finds text bands in a frame.
- `contrast.py` checks theme contrast.
- `advances.py` reads font advance widths.
- `fontscan.py` saves the fonts embedded in a binary.
- `doc.py NAME…` prints gpui-kit.d.ts docs for a method.
- `kit-stub.mjs` stands in for gpui-kit and gpui-base in a node test: its builders record ids, props and handlers, so a test can find an element and call what the mod gave it.
- `spec2html.py` turns `herdr-app check --print-spec` trees into an HTML page, to judge spacing, sizes and color before the real window. Run it from `dev/<name>/`: it reads a tree's `mods/…` paths from `<name>/` at the repo root, and the app's Geist from a `.local/fonts/` folder under `dev/`.

