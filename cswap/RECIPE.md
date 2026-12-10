# cswap

A popup for people who keep several Claude Code accounts with [claude-swap](https://github.com/realiti4/claude-swap) (`cswap`). It lists the accounts cswap keeps on each of your machines, with how much of its plan each has used, and a click has a machine use another one. It is a mod for your own window: it works in any layout.

![cswap](preview.png)

## What you see

- Two things first:
  - A project is what Herdr calls a space: a place to work on one machine, this computer or another machine Herdr is connected to (`hc machine ls` lists them). The project on show is the one whose tabs the window shows now, and "the machine on show" is the machine that project is on.
  - A color in code type (`popover`, `muted`, `blocked`) is a color of whatever theme Herdr has on, by its name in that theme. The mod takes every color from Herdr's `theme()`, so it follows the theme. The picture above is in Herdr's default dark theme.
- A popup 360px wide under the window's top edge, 40px down, as tall as what it lists, on the theme's `popover` color with 6px around.
- A 28px row on top:
  - Where Herdr lists another machine than this computer, the two views side by side, each 24px tall with 8px corners and 12px words: the machine whose project is on show, a 13px laptop for this computer or a server for another and then its name ("This Mac", "This computer" off a Mac), and "All machines". The view on show is filled with `selected` and its words are in `foreground`. The other is in `muted`.
  - Where Herdr lists this computer only, its icon and its name in `muted` instead.
  - At the row's end a 24px button with a 13px icon in `muted`: ask cswap again. While cswap is being asked, or a switch is under way, a ring turns there in `working`.
- **The view of one machine:** a block for each account cswap keeps there, in the order of its slots, 2px apart, with 8px corners. The account in use is filled with `selected`.
  - Its head is 28px tall: the slot's number at 11px in an 18px tile with 6px corners (`accent` with the number in `accent_foreground` for the account in use, `raised` with the number in `muted` for another), the email at 13px in `foreground`, then the alias and the plan in `muted` at 11.5px ("work, Max 5x").
  - At the head's end, one of: a 13px ring in `working` while the machine switches to it; a 12px mark and one or two words in `blocked` where its login there is not in order ("log in again", "no login", "keychain locked", "another login", "API key"); else a 13px tick in `done` for the account in use, and how old its numbers are in `muted` at 11.5px ("now", "4m", "3h", "2d").
  - Under the head a 22px row for each limit: its name in `muted` at 12px in 64px ("5 hours", "Week", a model's name such as "Fable", "Extra" for extra usage), a meter across the rest, the percent right-aligned in 38px at 12px, and a right-aligned reset timer at 11.5px in `muted`. The button is 18px tall with 3px on either side of the text. Its column widens for dates and stays empty for an unknown reset.
  - A meter is a 4px track in `border`, filled as far as the percent in `muted`, at least 2px once anything is used. From 80 the fill and the percent are in `blocked`. A 1px line 8px tall in `muted` marks how much of the window has passed, where its length and its reset time are known.
  - Numbers cswap could not read now and kept from an earlier read are drawn at 55% opacity.
- **The view of every machine:** each account once, 1px lines in `border` between them (8px in from the sides, 4px above and below).
  - Its head as above, without the tile and the tick, then its limits.
  - Then a row of chips that wraps, 4px apart, one for each machine whose cswap keeps the account: 22px tall with 6px corners and a 1px border, a 12px laptop or server and the machine's name at 11.5px.
  - A chip is filled with `selected`, its words in `foreground`, where the account is in use. It is outlined in `border` with its words in `muted` where the machine keeps the account. It has a mark in place of the icon, and is in `blocked`, where the login there is not in order. A ring turns in place of its icon while that machine switches to the account.
  - After the accounts, a row of the machines that list none, without a border: a ring while a machine is asked for the first time, a mark and the name in `blocked` for one that never answered, and at 55% opacity one where cswap is not installed or keeps no account.
- With nothing to list, the view of one machine is a 28px line in `muted` at 12px: "Asking cswap on alpha" with a ring, "cswap is not installed on alpha", "cswap did not answer on alpha" with a mark in `blocked`, or "cswap keeps no account on alpha".
- With more than six accounts the list is 520px tall and scrolls.

## How it behaves

- It shows no agent and no agent status. It shows accounts.
- **Opening:** the command `mod.open {name: "cswap"}` opens it, and closes it when it is open. That is what its key does (⇧⌘A on a Mac, Ctrl+Shift+A on Linux and Windows), the command palette's "Claude accounts (cswap)", and any mod that opens it. Esc closes it, and so does a press beside it.
- It opens on the view of the machine whose project is on show, and follows when another project is shown. A click on a part of the top row shows that view. Left, Right and Tab go from one view to the other.
- Click a reset timer in either view, or press T, to cycle through time left ("1d 4h"), local date and time ("7 Dec 17:00") and UTC ("7 Dec 16:00 UTC"). Hover to see all three. Herdr remembers the format across restarts and shares it with glyph when installed.
- **Switching:** in the view of one machine, click an available account outside the timer column to have that machine use it. In the view of every machine, a click on an outlined chip has that chip's machine use the account.
  - While cswap switches, a ring turns on the account (or the chip) and in the button on top, and the other switch controls on that machine are disabled.
  - When cswap is done the account is marked as in use at once, and the machine is asked for its list again.
  - When cswap refuses, or the machine does not answer, a notice says so with cswap's own words ("cswap could not switch alpha"), and nothing is marked. When cswap ends on another account than the one asked for, a notice names that account.
  - Only an account with a working login can be switched to. Where it says "log in again" or "no login", cswap needs that login again on the machine.
  - Claude Code takes the new account by itself, by cswap's manual: on Linux and Windows at its next message, on a Mac within about half a minute. Nothing is restarted.
- **Numbers:** an account's usage is the account's, whichever machine reads it. So an account's rows show the best reading among the machines read so far: one cswap read well before one it kept from an earlier read, then the newest. From numbers kept from an earlier read, a limit whose window has started over since is left out.
- **Asking cswap:**
  - As it opens, the machine on show is asked for its list, and again every minute while its view is on show.
  - While another machine is the one on show, this computer, the one Herdr runs on, is asked as well, every 15 minutes. The other machine's cswap cannot read the usage of an account whose login there has stopped working, and this computer's may be able to.
  - The view of every machine asks each machine when it is first shown, and then each no more often than every 15 minutes.
  - The button on top, or R, asks the machines of the view on show again, but one asked in the last 10 seconds.
  - What was read stays while the mod is loaded: opened again, the popup shows it at once.
- Hovering an account, a chip or the button says what a click does, or why it does nothing: "Switch alpha to dana@example.com", "alpha uses sam@example.net", "cswap on alpha needs lee@example.org logged in again: log in with it in Claude Code there, then run cswap add".

## Built from

- One mod, `mods/cswap/`, and no layout:
  - `mod.json`: `"place": "none"`, the popup it opens as (`"overlay": { "kind": "popup", "at": "top", "offset": 40, "width": 360 }`), and one entry for the command palette that runs `mod.open {name: "cswap"}`.
  - `main.js`: the view. It takes no props but `overlay`, the id it closes itself with.
  - `data.js`: asks cswap, keeps its answers by machine in a module variable, and says what each view lists.
  - `icons/`: six SVGs on a 24px grid, drawn in the text color: `laptop`, `server`, `refresh`, `check`, `bang`, `ring`.
- `keys.json`: the key, under `global`.
- From the `herdr` module: `exec`, `machines`, `spaces`, `theme`, `props`, `closeOverlay`, `notify`, `checking`, `window`, `shared` and `setShared`. It runs no Herdr command.
- From gpui-kit: `flex_wrap` for the chips, `spin` for the ring, `overflow_y_scrollbar` for a long list, `track_focus` and `on_key_down` for its keys, `tooltip` for the hover words.
- **The programs it runs**, each on the machine it is about, through `exec` with `on`, given 60 seconds:
  - `cswap list --json` for a machine's accounts.
  - `cswap switch <email> --json` for a switch. The slot's number takes the email's place where two accounts on that machine share an email.
  - Both are run as `sh -c <script> cswap <arguments>`. The script runs the `cswap` on the PATH, else the first of `~/.local/bin/cswap`, `/opt/homebrew/bin/cswap` and `/usr/local/bin/cswap`, and prints `@@none` where there is none. Where `sh` cannot be started, `cswap` is run by its name.
- **What it reads of cswap's list** (schema 1): for each account `number`, `email`, `organizationUuid`, `alias`, `plan.label`, `active`, `usageStatus`, and its usage: `usage` with `usageAgeSeconds` when the status is `ok`, else `lastGoodUsage` with `lastGoodAgeSeconds`. Of a usage: `fiveHour`, `sevenDay`, each of `scoped` by its `name`, and `spend`, each by `pct` and `resetsAt`. Of a switch's answer: `to.email`, `message`, and `error.message`.
- Two timers while it is open: one after 600 ms that takes the keyboard, and one every 500 ms that asks the machines that are due and draws again when what it shows changed.
- It reads no file and looks at no login. It opens no connection of its own: cswap asks Anthropic for an account's usage, on the machine it runs on.

## Watch out

- **How often cswap may be asked.** cswap reads an account's usage from Anthropic, which answers about 28 to 30 such requests an hour for one account, however many machines ask, and then none for up to an hour (cswap's `poll_policy.py`). cswap keeps what it read and asks again only every few minutes, so one machine can be asked for its list as often as wanted. Each machine keeps its own, though, so a popup that asked every machine every minute would use that hour's requests as many times as fast as there are machines. That is why the other machines are asked only for the view of every machine, and then every 15 minutes.
- An account is the same on two machines when its email, whatever its case, and its organization's id are the same. Its slot number is not: cswap numbers each machine's accounts by itself.
- A switch is told the account's email, since a slot may have been moved since the list was read. cswap's answer names the account it ended on, and the mod marks nothing when that is another.
- Numbers cswap kept from an earlier read can be weeks old. Without the rule under "How it behaves", an account whose login stopped working on a machine weeks ago would read "Week 0%" there, however much of it was used since.
- A task is work a mod starts with `cx.spawn`, such as waiting for cswap's answer. A task belongs to the popup that started it and ends with it, while what was read is the module's. A popup that goes while a machine is being asked, or switched, frees that machine (`gone()` in `data.js`), or the next popup would wait for an answer that never comes.
- A switch started before the popup closed runs to its end on the machine, with nobody to hear of it: no notice is posted then if it fails. The next popup asks that machine again.
- A task's body runs at once, up to its first `await`, inside the call that spawns it. The mod asks cswap from `init`, the method Herdr calls once as the popup starts, from a timer and from handlers, never from `render`, the method Herdr calls for each draw.
- `herdr-app check` runs `init` for real. The mod asks no machine anything under a check (`checking()`).
- A mod cannot measure text, so the chips wrap by `flex_wrap` and the list's height is not worked out: up to six accounts the list is as tall as what it holds, and past six it is 520px and scrolls.
- cswap can switch by itself (`cswap auto`, its menu bar). The mod neither shows nor changes that, and a switch made here can be undone by it.
- It does not add, remove, disable or reorder accounts, and does not log in. Those stay with cswap.
- It needs a cswap that takes `list --json` and prints schema 1. The lists of cswap 1.1.0, 1.2.0, 1.4.0 and 1.5.0 were read.
- On a Windows computer without Git's `sh`, `cswap` has to be on the PATH of herdr-core. Nothing was run on Windows.

## Done when

- `herdr-app check mods/cswap` passes, and `herdr-app status` lists no error after the mod is installed.
- The key, and "Claude accounts (cswap)" in the command palette, open the popup under the window's top edge, and close it again.
- It lists the accounts that `cswap list` prints on the machine whose project is on show, the one in use filled, with the same percents.
- With a project of another machine on show, it lists that machine's accounts, under that machine's name.
- "All machines" lists each account once, with a chip for each machine that keeps it, filled where `cswap status` on that machine names it.
- A click on an account that is not in use makes it the one `cswap status` names on that machine, and the popup marks it.
- An account whose login no longer works on a machine says "log in again" there and cannot be selected for a switch.
- A machine without cswap reads "cswap is not installed on …", and is faint in the row after the accounts of every machine.
- Esc closes it, and Left, Right and Tab change the view.
