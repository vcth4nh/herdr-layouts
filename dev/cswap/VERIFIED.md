# cswap: what has been verified

What the mod was checked with, and what was never tried. The tools named here are described in [CONTRIBUTING.md](CONTRIBUTING.md), and their paths are relative to `dev/cswap/`.

- **Quota reset timers** (2026-12-10, macOS). All 174 logic checks and all 17 sample renders passed. With simulated input on a switchable account, a click on the timer cycled the format and a click beside it did nothing. The tests covered both views, the T shortcut, reopening the popup and an expired reset. Running both mods against one sample preference confirmed that clicking glyph's bar changed cswap to the local date and clicking cswap changed the bar to UTC, including when those dates fell in different years. In the preview the “41m” button measured 27 by 18px. A point 1px outside the label's padding missed the button in all three formats. `cswap/preview.png` shows the countdown in the all-machines view. The installed mod passed `herdr-app check`.
- **Offline** (2026-12-07, herdr-app 0.1.20, node 24):
  - `logic/run.sh cswap-test.mjs`: 161 passed. What it covers is in CONTRIBUTING.md. The script that finds cswap ran for real under `sh`, `dash` and `bash` on a Mac, against a stand-in program.
  - `harness/all.sh`: 15 runs, all passed `herdr-app check`: the view of one machine (this computer, a machine with a login that no longer works, a machine read alone, one without cswap, being asked, never answered, no account, a switch under way, this computer alone, nine accounts) and the view of every machine (read, a switch under way, only this computer read, a machine that never answered, seen from another machine's project).
  - `tools/preview.sh`: a picture of each of those states, in Herdr's own theme.
- **Against real cswap, outside the window** (2026-12-07, `tools/read-pass.sh`, cswap 1.1.0, 1.2.0, 1.4.0 and 1.5.0, on a Mac and on Linux machines):
  - Every machine's list was read through the mod's own `data.js`: each through `sh`, with cswap found off the PATH where herdr-core's PATH lacks `~/.local/bin`. All four versions printed the same shape.
  - The statuses `ok`, `relogin_required`, `token_expired` and `unavailable` came up, some with usage kept from a much earlier read. That is where the rule for kept numbers comes from ("Watch out" in the recipe).
  - The same account stood in different slots on different machines, and was listed once in the view of every machine.
  - A second run on one machine within a few minutes came back in 0.2 s with numbers two minutes old: cswap had not asked Anthropic again.
  - The script that finds cswap, run by hand on a Mac and through `hc exec` on a Linux machine with `HOME` and `PATH` pointed away from cswap, printed `@@none` on both, which the mod reads as a machine without cswap. Run there as the machine is, it ran cswap.
- **In the real app** (2026-12-07, herdr-app 0.1.20, on a Mac, installed with `tools/sync.sh`):
  - The mod's folder was moved in whole, `herdr-app check` passed on the installed copy, `herdr-app status` listed no error, and nothing was docked into the layout.
  - `herdr-app do mod.open '{"name":"cswap"}'` opened the popup under the window's top edge, and the same command sent again closed it (`herdr-app status` listed `cswap` among the overlays, then nothing).
  - One real frame, in glyph's layout and theme, with a project of another machine on show: the view of that machine under its name with a server, its accounts in their slots with their plans, the one in use filled, with its tile in the accent color and a tick, both with "now", and the limits' meters, ticks, percents and reset times. It looked as the harness's pictures do. The accounts and the one in use were those `tools/read-pass.sh` had printed for that machine.
- **Never tried:**
  - A switch, with a real cswap: every switch in the tests is answered by the test.
  - In the real app: the view of every machine, a click on anything, the popup's keys, the key in `keys.json`, the command palette's entry, the hover words, and whether the popup takes the keyboard as it opens.
  - glyph's usage popup opening it: the chevron that leads to it was seen in a real frame, and never clicked.
  - A machine that really has no cswap, a machine that cannot be reached, and a cswap that keeps no account, against real machines.
  - An account with an alias, a disabled one, an API-key account, extra usage (`spend`), and two accounts of one email on a machine, from a real cswap.
  - Linux and Windows as the computer Herdr runs on, and a Windows machine at all.
  - In the real app, another layout or theme than glyph's.
