# herdr-app / gpui-kit: limits and gotchas

Learned while building looks on herdr-app 0.1.15 (2026-11-11 to 2026-11-15) and 0.1.16 (since), on macOS. "On Linux and Windows" at the end is from herdr-app 0.1.18 and hc 0.1.22. Recheck after an app update.

## Layout and drawing

- In gpui-kit, a bare number in `line_height()` is a multiple of the font size, so write `"16px"`. `flex_shrink()` needs a number.
- Herdr's UI font is Geist, and the app ships only its Regular face, so every weight draws the same and `font_bold()` does nothing. Letters that must be bold need another face: glyph's `DISPLAY` (ui.js) is Avenir Next on a Mac, and elsewhere Nunito Sans, which the mod brings.
- A mod can bring fonts. By Herdr's manual, `.ttf` and `.otf` files in a mod's `fonts/` folder load when Herdr starts and at the next change of look, as the shipped `win98` mod's do. Herdr itself ships Geist, Geist Mono and JetBrains Mono on every system (`assets/fonts` in herdr-app's source, tag `v0.1.16`). glyph's Nunito Sans was drawn by the app on Linux and on Windows: frames taken with the `fonts/` folder moved away and the app started again had Geist in its place. On Windows the fonts loaded at a layout switch, with no restart (herdr-app 0.1.18, 2026-11-27).
- A mod can't measure text. glyph's `textWidth` (ui.js) sums Geist's letter widths, which were read from the font inside the app binary (`dev/glyph/fonts/geist.json`). It comes out 1–5px wide on a 120px label, never narrow.
- To share a row's width fairly, give the row a definite width (`flex_1`) and give each item `flex_grow(1).flex_basis(0).max_w(<its own width>)`.
- Slides: `.relative().left(n).transition("left", {duration, easing})` animates between renders. The animation is tied to the element's id.
- An element takes a transition for each of several properties. One placed with `absolute()` and given `transition("left", …)` and `transition("width", …)` moved and changed its width together in real frames, as the beads of glyph's status lines do (2026-11-19). `--print-spec` prints both.
- A transition, a `loop` and a `spin` go on when the mod is rendered again with the same targets. A slide took as long while its mod was rendered every 45 ms, and a turning arc and a pulse kept their pace (filmed 2026-11-19 with `dev/glyph/tools/line-pass.sh`). A loop given another `from` or `to` starts over.
- `loop("left", {from, to})` on a child placed with `absolute()` moves it there and back, as the glint on glyph's working beads does.
- `overflow_hidden()` cuts a child to its parent's box, not to the parent's round corners. A child as tall as a `rounded_full()` parent squared the parent's end off when it stood there (seen 2026-11-19). Keep such a child clear of the corners.
- glyph takes a size told by `on_size_change` to be in the window's pixels, which Herdr's zoom makes larger than a mod's own. It divides a measured width by `settings().zoom` (a tab's in bar.js, a status line's in rail.js). At zoom 1.2, on Linux and on Windows, a folded machine's status line and the bar's tabs fitted their room (2026-11-27).
- There is no z-order: whatever must be on top has to be drawn last.
- A `flex_1` child after the rows of an `overflow_y_scrollbar` column takes the height the rows leave: 3px under 14 rows of glyph's transfer window, 0 under a list that scrolled (measured with `on_size_change`, 2026-11-15).
- A popup opened without a fixed size is as tall as what it holds. A scrolling area (`overflow_y_scrollbar`) adds no height of its own: with only `max_h` it collapsed to nothing (seen 2026-11-14). Give it a height, the sum of its rows up to a cap, as the shipped `picker` does.

## Input

- There is no pointer capture and no drag API. An element gets moves only while hovered (`on_mouse_move`) and a release only over itself (`on_mouse_up`). It gets `on_hover(false)` when the pointer leaves, even with a button held. Herdr's own `tabs` and `spaces` mods use the same hooks. "Watch out" in glyph/RECIPE.md says how the glyph bar and the transfer window cope.
- A move does not say whether a button is down: `MouseMoveEvent` in `gpui-kit.d.ts` has `position`, `local_position`, `bounds` and `modifiers`. A mod that follows a held button has to remember the press and end the hold itself.
- `hover()` styles the element under the pointer and no other: `gpui-kit.d.ts` has nothing that styles one element while another is hovered. A mod that wants that notes the hovered thing in `on_hover` and renders again. glyph's rail lights a tab's row for its bead that way, and one real frame had a row under the pointer with its bead grown taller (2026-11-19).
- A press, a release and a move carry the keys held (`event.modifiers`: `shift`, `control`, `alt`, `platform`), by `gpui-kit.d.ts`. A mod that does not hold the keyboard can still tell a Shift-click. ⇧ and ⌘ clicks worked by hand in glyph's transfer window (2026-11-15).
- When one mod fills several roles, `<mod>.<command>` keys go to whichever copy awaits `nextCommand()`, as the shipped `win98` does.
- A `layout:<name>` section in `keys.json` binds keys only while that layout shows, and wins over `global`. Settings has no key editor; `keys.json` is where keys are set.
- `keys.json` has no section for one system: every key in it is bound on all of them. By herdr-app's source (the public `herdrdev/herdr-app`, tag `v0.1.15`):
  - `cmd`, also spelled `super` or `win`, is the Super key on Linux and the Windows key on Windows. `secondary` is `cmd` on macOS and `ctrl` elsewhere (`Keystroke::parse` in `vendor/gpui-pre/src/platform/keystroke.rs`).
  - Herdr's own keys are `defaults/keys.macos.json` on macOS and `defaults/keys.json` on Linux and Windows, which uses Ctrl+Shift where macOS uses ⌘. 0.1.16 adds ⌘M (minimize) and, in a terminal, ⌘A (select all) on macOS, and keeps the Linux and Windows file as it was.
  - `keys()` lists the bindings by section, then by key, in byte order: `cmd-t` comes before `ctrl-shift-t` (`listing()` in `src/keys.rs`).
- `herdr-app do <mod>.<command>` sends a mod the same command its key would. That tests what a key does without pressing it.
- `openOverlay` takes `at: "top"` with `offset: n` for a popup under the window's top edge, as the shipped `terminals-bar` opens `picker`. `herdr.d.ts` lists only `"pointer"` and `{x, y}`.
- A popup opened at the pointer has its top left corner there, and is moved to fit the window, 8px clear of its edges (`position_popup` in `src/window.rs` of herdr-app's source, tag `v0.1.16`). This was not seen in a frame.
- `openOverlay` takes `at: {x, y}` in the window's pixels as they are, while it multiplies `width`, `height` and `offset` by Herdr's zoom (`open_overlay` and `render_overlays` in `src/window.rs`, tag `v0.1.16`). glyph takes a press's `position` to be in the window's pixels too: at zoom 1.2 the lists its bell and tick open stood under their pills (2026-11-27). A `ClickEvent` has no position (`gpui-kit.d.ts`), so a mod that opens a popup where a click was notes where the press was.
- A popup lies over a layer as big as the window, which closes it at a left or a right press beside it (`render_overlays`). The layer does not stop the press. Whether the element under the pointer hears it too was not tried, so a button that opens a popup and closes it at a second press has to work either way (glyph's bell and tick, "Watch out" in glyph/RECIPE.md).
- Popups stack: a second `openOverlay` leaves the first one open under it. `overlay.close` with no id closed the top popup, and `herdr-app commands` says it closes "the top dialog or popup". It leaves a window overlay open ("Looking at the real window" below).
- Herdr's peek (`terminal.peek`) dims the window as a dialog does, and holds a layout: `herdr-app status` lists it as `layout`. While it is open, `focused()` gives the peeked terminal with `pane` null, no pane in `panes()` is `focused`, and a `<mod>.<command>` still reaches a mod under it. `overlay.close` with no id closes it: its terminal keeps running, and the pane under it has the keyboard again (herdr-app 0.1.16, 2026-11-19, a peek opened by command on a terminal without a pane).
- An error thrown inside the loop around `nextCommand()` ends the loop, and every key bound to the mod stops working until it reloads. Catch errors inside the loop.

## Data

- The app decodes Claude's OSC 7501 title/msg, which Claude sends base64-encoded.
- A program tells Herdr its state by printing `ESC ] 7501 ; state=working:app=claude:title=<base64>:msg=<base64> ESC \`. `state` is `idle`, `working`, `done`, `blocked` or `error`, and `app` names the agent (`crates/herdr-core/src/status.rs` in herdr-core's source). A script that prints these stands in for an agent in any state: a tab that ran one was listed as working, with Claude Code's logo (2026-11-27). A terminal that printed only `state=working` was listed as working with no agent.
- `hc send` refuses a terminal whose agent is blocked, unless it is given `--force` (2026-11-27).
- The app's `terminals()` report has {state, kind, msg, title}, but `status_ms` is null. `tab.changed_at` and `working_since` are reliable.
- `tab.changed_at` starts empty when the app starts. `hc get <t> --json` has `status_ms`, the time the terminal's state word last changed: it stayed as it was when a terminal reported the same word again (2026-11-27). glyph's bell and tick lists ask for it when Herdr has no time for a tab, and a row of a tab blocked since before a restart then read "4m".
- A terminal nobody titled reports its address (e.g. "alpha/t1t") as its title.
- Agent titles can start with status glyphs, and Codex's end with " | <project or folder>".
- A tab started with `argv` reports that program, not the shell it runs in: `program.shell` is false while `cat` runs.
- A terminal an agent started with `hc run` is in `terminals()` with `parent` set to its starter's address, and with `name` if it was started with `--name`. It has no pane, so `panes()` leaves it out. `herdr-app ls` lists it under its parent's `sub_agents`.
- Herdr's state for a tab, and a project, is the most urgent of the agents in its panes (`rollup` in `src/model.rs`, tag `v0.1.16`), so a sub-agent counts for nothing there. Herdr posts no notice for a sub-agent either: "A sub-agent reports to its parent, not to the person" (`alert_for`). `herdr-app ls` had a pane `idle` while its three sub-agents were in `error` (2026-11-24).
- An agent in `error` is shown as `blocked`, needing you, and looking at it does not clear that: only the agent's next report does (`status` in `src/model.rs`). Claude Code reports `error` when it stops at a usage limit, with the limit and when it resets in its report's `msg` (2026-11-24).
- `machines()` always lists this computer. It lists another machine from when `hc machine ls` first names it until hc no longer does, with projects or without, and drops that machine's projects with it (`src/window.rs` in herdr-app's source, tag `v0.1.16`). So a machine that is missing from it was taken off Herdr, or Herdr has only just started.
- `hc ls` and `herdr-app ls` list terminals only. A helper inside an agent's own process (Claude Code's Agent tool) was in neither while it ran (checked 2026-11-14).
- `hc ls --json` gives a short record for each terminal (`address`, `agent`, `cwd`, `state`, `exit_code`, `reason`), without its labels or `argv`. `hc get <t> --json` has those. `hc ls --label k=v` keeps the terminals with that label, and `--all` adds the finished ones, which stay until `hc rm`. `hc get` on a terminal that is gone exits 3.
- An agent is "done" while its terminal's turn, herdr-core's count of the times it stopped working, is past the label `herdr.seen`, which every Herdr raises to that turn once someone looks at the agent (`share_seen` in `src/window.rs` and `docs/labels.md` in herdr-app's source, tag `v0.1.16`). So it is done on every client or on none. `hc ls --json` and `hc get --json` give `turn`, and `hc get` the labels. The core's own `status` stays `done` after the agent was seen: what Herdr shows comes from the label.
- No Herdr command marks an agent as read, but `hc label <t> herdr.seen=<turn>` does what Herdr does: a throwaway terminal that reported working and then done had turn 1 and no label, and the label afterwards (2026-11-24). `docs/labels.md` says to only raise it, except to mark an agent unread (`turn - 1`). glyph's tick list does this ("Watch out" in glyph/RECIPE.md).
- `hc machine ls` lists machines. With `--json` each has its `target` (what ssh is given: a Host, `user@host` or `user@host:port`) and `via` (false for a machine reached over ssh; one added with `--via` was not looked at). Nothing in it says how quick a machine is to answer.
- `hc exec --on <machine> true` came back in the time of one ICMP ping to that machine plus 35 to 45 ms, on five machines, from a few milliseconds to over 200 ms away (2026-11-16). No ssh was started on this computer for a run, and eight runs in a row changed no file under `~/.local/state/herdr-core` here. What the other machine keeps of a run was not looked at. A mod's `exec` with `on` took about as long in glyph's rail, which times it as a measure of the connection.
- A mod's `exec` rejects when the program can't start, a program the machine lacks among the reasons (`herdr.d.ts`). `true` is no program on Windows, so glyph's rail runs `whoami`, which macOS, Linux and Windows all have. `hc exec --on <machine> whoami` took as long as `true` on five machines, two runs of each (2026-11-20). On a Windows machine `true` was refused with "program not found", and `whoami` answered (2026-11-27).

## Files between machines

Checked on 2026-11-14 with hc 0.1.20.

- hc has no command that copies from one machine to another. `hc file write`, `hc put` and the input and output of `hc exec` carry at most 8 MB a call, and `hc file read` is for text.
- A mod's `exec` ends a program after 10 minutes at most (`herdr.d.ts`). A program started with `hc run --bg --no-parent` has no such limit and is herdr-core's, which keeps terminals alive when the window closes. It has no pane and no parent, so glyph's rail gives it no row. `terminal.peek` on one was not tried.
- `scp -3` given two paths on this computer copies between them (2026-11-15).
- `scp -3` run on this computer copies between any two ssh machines hc knows, through here. With OpenSSH 9 or later scp speaks SFTP: every path is taken as written, except a source on another machine, which is matched there as a pattern (escape `\ * ? [ ] { }`). glyph's `copy.js` builds on this.
- A mod's `exec` keeps NUL bytes in a program's output, on this computer and through `on` (glyph's folder listing splits on them).
- `hc run --on <machine>` starts a program in a terminal of that machine's herdr-core, addressed `machine/t7`. From this computer `hc read`, `send`, `kill`, `get` and `rm` take that address, and a mod's `hc()` does the same. Such a terminal, started with `--no-parent`, was not in the output of `herdr-app ls` while it ran.
- `hc send <t> <text>` types the text and Enter into the terminal's program. Sent to a prompt that had turned echo off, the text was not on the screen afterwards, and in no file under `~/.local/state/herdr-core` or `~/.config/herdr-core`, on this computer and on a Linux machine. `hc send --force -- <t> <text>` takes a text that starts with `-`.
- `hc kill <t>` ends the program. `hc get` then gives `state: "finished"` and `reason: "killed"`, with `exit_code` 1 for an scp that stood at a prompt, and `exit_code` null with `signal` 1 for a `sleep`.
- scp in SFTP mode (OpenSSH 10.2):
  - It does not expand braces in a source on another machine: `host:/dir/{a,b}` was looked for as one name.
  - Three sources fetched from another machine were three logins, one after the other. Three local sources sent to another machine were one.
- ssh can be told the one host key to accept, with nothing read or written on the machine that runs it: `-o StrictHostKeyChecking=yes -o UserKnownHostsFile=/dev/null -o GlobalKnownHostsFile=/dev/null -o "KnownHostsCommand=/bin/echo * <type> <key>"` (OpenSSH 9.6, 10.2 and 10.3). With another key it ends with "Host key verification failed." The `*` reached `echo` as written, so the command is not run through a shell. A command without its full path was not tried.
- An ssh that may not ask anything says how far it got. With `BatchMode=yes` and `PubkeyAuthentication=no` it ends with `Permission denied (publickey,password).`: the machine was reached, its host key accepted, and those are the logins it takes. glyph's `copy.js` reads this to learn whether one machine can log in to another by password.
- An ssh started without a terminal can wait forever on a key agent that wants an answer from a person (seen once, through `hc exec`). `-o PubkeyAuthentication=no -o IdentityAgent=none` keeps it from asking, and `-F none` keeps that machine's ssh settings out of it.

## Tabs and projects

Checked on 2026-11-14 with throwaway tabs.

- `tab.new` opens the tab right after the shown one and shows it.
- `tab.select {id}` on a tab of another project shows that project too.
- Closing the shown tab shows the tab after it, or the one before it when it was the last. A tab whose program exits goes the same way.
- Closing a tab that isn't shown changes nothing on screen. That holds for the last tab of a project that isn't shown, which closes the project.
- Closing the last tab of the shown project closes the project, and Herdr shows the next project in the list, which can be on another machine, on the tab it was last left on. `tab.close` asks first there unless `confirmed` is set.
- A new project goes after this computer's other projects, before those of other machines.
- `spaces()` lists this computer's projects first and then each other machine's, the machines by name, and Herdr has no command that changes the machines' order (Herdr's manual, "The model"). `space.move {id, index}` moves a project only among its machine's. Its `index` is a place in the whole list, 1 first: checked on 2026-11-20 with herdr-app 0.1.16 on two throwaway projects of this computer, made with `focus: false`, which left the window on what it showed. An index past the machine's last project put it last among them. Herdr's own Spaces list gives the index of the project dropped on, in `defaults/mods/spaces/main.js` (tag `v0.1.16`). A project on another machine was not moved.
- `tab.move {id, index}` moves a tab only among its project's tabs, and its `index` is the tab's place there, 1 first. An index past the last tab put it last. Checked on 2026-11-20 with herdr-app 0.1.16 on a throwaway project made with `focus: false`: its tabs moved while another project was on show, which stayed on show. A tab nobody named is called by its place, so its name changed as it moved.
- Herdr remembers a closed project as its name and its folder, the last 20 and one for each name, so that opening it again doesn't ask for its name (`Recent` in `src/model.rs`, tag `v0.1.16`). The list is `recent` in `view.json` and in the output of `herdr-app ls`. `herdr.d.ts` has nothing that reads it, and no shipped mod shows it. A mod that wants a list of closed projects keeps one itself, as glyph's bar does (`keep()` in bar.js).
- `space.new` with a `folder` keeps that folder as the project's own (`spaces()[i].folder`): glyph tells by it that a project was made where a closed one was (`dev/glyph/tools/history-pass.py`, 2026-11-20). By herdr-app's source (`new_space` and `run` in `src/window.rs`, tag `v0.1.16`), and not run: with `argv` it starts the agent in a shell that stays when the agent exits, and when a command a mod runs fails, Herdr shows why, as it does for a key or a click.
- A project always has a tab, but the tab's only pane can be a mod: `tab.new {space, mod, props}`. `panes()` lists that pane with `terminal: null` and `mod`, and `herdr-app ls` lists the tab with no terminals.
- With no terminal left, an unnamed project is called after the folder it was made in (`~` for home), and a new tab starts in that folder (`spaces()[i].folder`). Before that, both followed its terminals, so the folder is often a different one.
- `space.new` and `tab.new` take `focus: false` since herdr-app 0.1.16. Checked on 2026-11-19 with that version, by `herdr-app do` on a throwaway project that was never on show:
  - The project and the tab on show, and the pane with the keyboard, stayed as they were (`herdr-app status`). The new tab went last in its project, which kept showing the tab it showed.
  - `tab.settle {id}` put away a tab that its project was not showing: `herdr-app ls` then lists it with `settled: true`. Herdr's changelog does not say which version brought the command.
  - A shell that exited took its tab with it, and its project stayed, because it had another tab: one whose only pane is a mod. That tab became the one the project shows. Put away, it stayed put away.
  - When the shown tab's program exits, the tab after it takes over even when it is put away. By Herdr's manual `tab.next`, `tab.prev` and `tab.select {index}` skip such a tab, which was not tried.
  - The same held in the project on show: its only shell was told to `exit`, and the project stayed on show on its mod tab, which had been put away (glyph's `close-pass.py`, 2026-11-19).

## Mod code

- `window()` is null while a mod's file loads: a throwaway mod that read `window().platform` at its top level failed `herdr-app check` with "cannot read property 'platform' of null" (2026-11-20). Whether it is null then in the running app too was not seen. Read it in `render`, as glyph does for the face its bold letters are set in.
- `cx.timer.every` and `cx.timer.after` return a Task with `cancel()` (`gpui-kit.d.ts`). When a copy goes, herdr-app 0.1.18 logs the repeating timers it still had: "a reload stranded script tasks that will never settle". With the timers cancelled in the view's `close()`, a popup that closed and a layout that was switched away from logged none of them. A save that loads the mod again calls no `close()`: Herdr ends the old build's tasks itself and logs them. A pending `nextCommand()` is named at a layout switch either way (2026-11-27).
- `cx.notify()` throws during `render`. Herdr's manual (`~/.config/herdr-app/AGENTS.md`) allows it from an event handler or a task, and says nothing about running commands in `render`. glyph's bar runs its own follow-up commands from a timer (`look()` in bar.js).
- Copies of a mod share its module code, but each has its own instance and `localStorage`. To pass something from one copy to another, use `setShared` (`closeTab` in glyph's data.js), which also redraws every copy. A module-level variable is shared by the copies too, and redraws nothing (`going` in glyph's data.js).
- A copy in an overlay gets `close()` on its exported View when the overlay goes, whoever closed it: glyph's Go-to list was closed with `herdr-app do overlay.close` and had cleared `going` by the next command (2026-11-14).
- `InputState.set_masked(true)` draws a field's text as dots. A field in a window overlay showed its placeholder, and dots for a value set from code (2026-11-14). glyph's field asks for the keyboard at a press, and what was typed after a click reached it (by hand, 2026-11-15).
- `herdr-app check` runs a mod's `init` for real, an `exec` or an `hc` in it included. Since herdr-app 0.1.16 `checking()` is true there, so a mod can leave such work out: glyph's rail asks no machine anything under a check.
- Since herdr-app 0.1.16 a mod can put a badge on Herdr's Dock icon on macOS: `setBadge(text)`, and `null` or `""` takes it off (`herdr.d.ts`). The last call wins, whichever mod made it, and the badge does not outlive the app. On Linux and Windows the call is accepted and does nothing (`src/badge.rs` in herdr-app's source, tag `v0.1.16`). glyph's bar set one, and `lsappinfo info -only StatusLabel -app Herdr` read it back within a second (2026-11-19). Before 0.1.16 there was no way: lsappinfo only stores strings.
- By Herdr's manual a copy in a layout's own place gets `close()` too when that place goes, as an overlay's copy does. glyph's bar takes its badge off there. When a file of the mod was saved and the app loaded the mod again, the badge was on the icon a second later, with the bar's own number (2026-11-19). In which order the old copy's `close()` and the new copy's start came was not seen.
- The app's JavaScript sorts text by letter codes, even through `localeCompare` with options: "README.md" came before "import.py" in `herdr-app check`, where Node puts it after (2026-11-14). Sort names with a comparison of your own (`byName` in glyph's copy.js).

## Can't be done (checked)

- No cursor trail or any cursor animation (checked 2026-11-14 on 0.1.15, and the changelog of 0.1.16 names nothing for it). A theme file is colors only (`background`, `foreground`, `selection`, `cursor`, `ansi`, `colors`). The keys on a layout's root that set its look are `theme`, `colors`, `font`, `font_size`, `ui_font`, `terminal_padding` and `terminal_opacity`, and no trail-like name is in the binary. A mod can't fake a trail either:
  - Mods can't change how a terminal draws.
  - Neither `herdr.d.ts` nor `hc schema` gives the cursor's position (only its color; `hc read` returns text alone), the cell size or a pane's pixel rectangle.
  - Every way to draw over a terminal (floating block, popup/window overlay, hover header) swallows the pointer.

## Installing and reloading

- The app reloads on save.
- A new mod folder must appear complete, with `mod.json` `{ "place": "none" }` inside, or the app docks it somewhere. Build it elsewhere on the same volume and `mv` it in.
- When updating, copy leaf modules before the ones that import them (`dev/glyph/tools/sync.sh` does this).

## Sharing a look

Checked on 2026-11-14 against Herdr's manual ("Layouts and mods other people made") and public repos with the `herdr-layout` topic.

- A shared layout is a folder laid out like the app's home: `layouts/<name>.json`, the `mods/<name>/` it needs, `RECIPE.md`, `preview.png`, and maybe a `keys.json` to merge. The manual gives the recipe's six parts and their order.
- It goes in a public GitHub repo with the topic `herdr-layout`. A repo with one layout keeps those folders at its root. A repo with several keeps one folder per layout at its root, as `herdrdev/herdr-layout-examples` does. Whether herdr.dev lists a folder any deeper was not tried.
- The manual's install steps name the layout file and the mod folders, not `themes/`. Layouts that bring a theme keep it in `themes/` in their folder and say in the recipe to copy it.
- What Herdr shows when a layout names a theme file that isn't there was not tried. Another layout's recipe says it falls back to Herdr's default theme.

## Looking at the real window

- `herdr-app shot` takes about 40 ms and returns the last drawn frame. That frame is stale whenever the window is not on screen, which is often for a full-screen window. Two shots a moment apart that are byte-identical mean the app isn't drawing. Either wait for it in a background loop (`tools/await-frame.sh`) or ask the user to look at Herdr.
- To see motion, or states real work doesn't show:
  1. Wait for the window to draw.
  2. For a few seconds, swap in a stand-in file whose `run`/`openOverlay` are stubs and which plays the state on timers.
  3. Film it with repeated shots.
  4. Put the real file back in a `trap`.

  `dev/glyph/tools/drag-pass.sh` and `live-pass.sh` do this.
- Something else may install files while a stand-in is in place: another checkout's install replaced one three seconds into a film (2026-11-19). Keep a copy of what was installed and put that back, and only over a file that is still the stand-in. `dev/glyph/tools/line-pass.sh` does.
- `herdr-app check` warns after its verdict when the mod's `init` ran `hc` or `exec` ("mod called hc; it runs for real"). A tool has to look for `check passed` in all of the output, not in its last line.
- Commands that end tabs can be tried on throwaway tabs in the real window, since `herdr-app do` returns the ids of what it made and `herdr-app status` and `ls` say what is shown. `dev/glyph/tools/close-pass.py` does this. It changes what the window shows while it runs.
- `herdr-app check <dir>` writes the app's `gpui-kit.d.ts` and `jsconfig.json` into `<dir>`. Both are gitignored here.
- `overlay.close` left a window overlay (`kind: "window"`) open, with no id and with the window's `key` as the id (2026-11-14). A window closes from inside, with `closeOverlay(props().overlay)`. Another copy of the same mod can close it with that id too: glyph's bar closes the transfer window with the id the window's copy noted in a module variable, so `herdr-app do glyph.transfer` sent again closed it (2026-11-15). To close a window whose mod has no such command from a tool, swap in for a moment a stand-in that closes itself as it starts (`dev/glyph/tools/transfer-pass.sh`).
- `herdr-app check <dir> --print-spec` prints the first render. What a part asked for in `init` through a task (an `exec`, an `hc`) has not answered by then, so such state has to be put in by hand too (glyph's harness has `LISTED=1`).
- `herdr-app status` lists the open overlays by their mod's name only, toasts among them. `shot` shows them.
- A tool can read what a mod set with `setShared` in `shared.json`, which Herdr saves in the background a moment later (its manual). The file is Herdr's to write: a shared value is changed through a mod. `dev/glyph/tools/history-pass.py` reads the list of closed projects there, and takes its own rows off with a stand-in that calls the mod's `forget()`.
- `--print-spec` prints a text field as `Input #n`, without its text or placeholder.
- `herdr-app check <dir> --print-spec` never lays out, so `on_size_change` never fires there. State that depends on a measured size has to be set by hand (glyph's harness has `ROOM=n` for this).
- Test instances need short `HERDR_APP_HOME` and `XDG_STATE_HOME` paths, because socket names are limited to 103 bytes. They also need their own `HC_SESSION`.

## On Linux and Windows

Checked on 2026-11-27 with herdr-app 0.1.18 and hc 0.1.22, on an Ubuntu 26.04 VM with nobody logged in to its desktop and on a Windows 11 VM with someone logged in, both worked from another computer.

**Installing and starting**

- Herdr's installers put the app in `~/.local/share/herdr-app` on Linux, with `herdr-app` and `hc` in `~/.local/bin`, and in `%LOCALAPPDATA%\Programs\herdr-app` on Windows, with the core beside it in `Programs\herdr-core` (`distribution/install.sh` and `install.ps1` in herdr-app's source). The app's home on Windows is `%USERPROFILE%\.config\herdr-app`, and the core keeps its state in `%LOCALAPPDATA%\herdr-core`.
- On X11 the Linux app needs `libxkbcommon-x11.so.0` and `libxcb-xkb.so.1`, Ubuntu's packages `libxkbcommon-x11-0` and `libxcb-xkb1`. Without the first it stops as it starts and names the package. Unpacked into a folder on `LD_LIBRARY_PATH`, the two served as well as installed.
- The Linux app runs on a bare Xvfb display, with no window manager, drawn by Mesa's software Vulkan driver. It takes X11 when `WAYLAND_DISPLAY` is empty, as Herdr's own `scripts/sandbox` starts it.
- `window().buttons` is false on a bare Xvfb display, so a layout that draws its own window buttons has none there. It is true on Windows, and on Linux under GNOME 50, for a Wayland client and for an X11 client.
- GNOME runs with no desktop login as `dbus-run-session -- gnome-shell --headless --wayland-display=NAME --virtual-monitor 1600x1000`. The app joins it with `WAYLAND_DISPLAY=NAME`, or as an X11 client with `DISPLAY=:0` and `XAUTHORITY` naming the `.mutter-Xwaylandauth.*` file in the user's runtime folder. A window minimized there could not be brought back by a command.
- On Windows a window needs the desktop of someone logged in. Start the app from a scheduled task that runs as that user with the logon type Interactive. A remote PowerShell or an ssh session has no desktop: `herdr-app check` fails in one with "cannot open windows while headless", for Herdr's own mods too, and passes from such a task.
- Herdr keeps no log file on Windows. What a mod throws goes to the app's standard output, so start it with that sent to a file. On Linux, an app started as a systemd user unit has it in the journal.
- `window.close` quits the app on Linux and on Windows. The core keeps the terminals.
- `HERDR_APP_HOME`, `XDG_STATE_HOME` and `HC_SESSION` give a second Herdr of its own on Windows too ("Looking at the real window"). Every Herdr window opens at the same rectangle there, one over the other.
- A Herdr with a new home shows its welcome window. `overlay.close` leaves it open, with its id (`frame-welcome`) too, and `app.welcome` opens a second one. A click on its × closes it. So does `"frame.welcomed": "skipped"` in the home's `shared.json`, written while the app is not running, which is what its Skip button writes.

**A pointer and keys without a person**

- On X11, events made with XTEST reach the app: moves, presses, the wheel and keys. The line "Found no xinput mouse pointers" in its log changes nothing.
- Keys arrive only once the window has the keyboard. With no window manager it has to be given it (`XSetInputFocus`): until then a text field draws no caret.
- A drag is followed when the move is made in steps with a pause between them. Twelve steps of 60 ms and twenty-four of 25 ms both held.
- On Windows, `SendInput` from a task in the desktop session reaches the app only while its window is in front. With several Herdr windows open, look which one is under the point first: a click meant for one landed on another.
- A key sent after the popup it was for has closed reaches the terminal under it.

**Terminals and names**

- On Windows a new tab runs PowerShell 7 when it is installed, as `pwsh -NoExit -Command` with a prompt hook, and an agent is started as `pwsh -NoExit -Command "& 'claude'"`. An agent that is not installed leaves a shell that says so. On Linux it leaves the person's shell with "command not found".
- On Windows Herdr reports the program in front as a tab's program: `PING.EXE` while `ping` ran in a shell.
- Git's bash titles its terminal `MINGW64:` followed by its folder.
- Herdr calls a project nobody named after where its terminal is, and changes that name when the project's first shell changes folder. Its own computer's home it calls `~`, on Windows as well. Another system's home it calls by the folder's last part: a Linux Herdr showed the home project of a Windows machine, `C:\Users\dana`, as `dana`, and a Windows Herdr showed that of a Linux machine, `/home/dana`, the same way.
- On Windows a project at a drive's root is called `C:`, with the folder `C:\`.

**Other machines**

- A computer can be its own second machine: `hc machine add --session NAME user@127.0.0.1` starts another core there under that session. Without `--session` hc answers that the target is this core.
- `--session` fails for a Windows machine, where `herdr-core` is not on the ssh session's PATH. So another Herdr attaches to its default core, the one the Windows computer's own Herdr shows, and the two show the same projects.
- `hc machine login` needs a terminal. A machine whose key was taken away is `needs_login` once hc's ssh to it has ended, and one whose ssh port refuses is `connecting`. hc does not add a target it can't reach.
- Windows' own OpenSSH server could not be added on the VM (`Add-WindowsCapability` ended with 0x800f0950). The Win32-OpenSSH release from GitHub served. An administrator's key goes in `C:\ProgramData\ssh\administrators_authorized_keys`.
