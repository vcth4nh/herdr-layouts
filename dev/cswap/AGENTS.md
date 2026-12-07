# cswap: agent instructions

The root [AGENTS.md](../../AGENTS.md) has the rules that hold for everything in this repo. These are for this mod's tools, which [CONTRIBUTING.md](CONTRIBUTING.md) describes.

- Never run `cswap switch`, or anything else of cswap's that changes an account (`add`, `remove`, `import`, `auto`, `purge`), unless the user asks for that run. A switch changes the login every Claude Code session on that machine uses, yours too when you run there. The tests switch nothing: they answer for cswap themselves.
- `tools/read-pass.sh` runs `cswap list --json` on the machines named to it. Each such run can make cswap on that machine ask Anthropic for each account's usage, and Anthropic answers about 28 to 30 such requests an hour for one account, across all machines ("Watch out" in the recipe). Name only machines the user has said may be used, and don't run `--all` more than twice in an hour.
- What `read-pass.sh` prints with `--plain`, the file `.local/lists.json`, and a picture drawn with `LISTS=` hold real emails. They stay under `.local/` and out of the repo, its docs and commit messages.
- Opening the popup in the user's window (`herdr-app do mod.open`) takes the keyboard there. Look at `herdr-app status` first, and leave the window alone while another overlay is open: the user is using it.
