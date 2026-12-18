#!/bin/sh
# preview-states.sh: like preview.sh, for the states a still fleet doesn't show: a folded
# machine, folded projects, a project, a machine and a tab dragged in the rail, a machine that does not answer, a tab and a pane waiting for their second close press, the tab menu asking
# again, a project's empty page, the list of closed projects, the lists the bell and the tick open, the cup that keeps this computer awake in each of its states and the popup it opens,
# the agents' plan usage pill in the bar and the popup it opens, and the transfer window (read, with rows picked, its arrow
# pressed once, picked rows carried over the other side and over a folder's row there, files
# from outside the app dragged over a folder's row, with a word in a side's find box, with
# a side's path field open and after a path there could not be read, with a side on a folder
# of more entries than are read, with both sides cut short and a word in one find box, with
# both sides on a Windows computer, and between two other machines of
# which one can log in to the other: as it opens, with rows picked, and with a password
# typed) with the bar while copies are under way, and the Files panel (beside the pane, and on
# its own: a word found, a path that could not be read, a file on show under the tree, a
# binary one, a file with the whole panel, a folder of more rows than are drawn, a folder that
# can't be read, files from outside the app over a folder's row and over the tree, as on
# Windows, with its right-click menu open on a row, a new file's name field, a rename, a name
# that can't be one and a busy row, and on a folder of another machine: as read, with rows
# picked, with a download starting, with rows held and the head as the place to let them go,
# and with the pointer over it) and its menu (on a file, a folder and the tree, Delete chosen
# once: to the Trash, for good, a link, not known yet, and to Windows' Recycle Bin, and on a
# file of another machine).
# Pictures land in .local/preview/.
S=$(cd "$(dirname "$0")/.." && pwd)
# Playwright's headless Chromium: the last build in its cache, or the binary CHROME_HEADLESS_SHELL names.
HS=${CHROME_HEADLESS_SHELL:-$(ls -d "$HOME"/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell 2>/dev/null | tail -1)}
[ -x "$HS" ] || { echo "no headless Chromium found: set CHROME_HEADLESS_SHELL"; exit 1; }
cd "$S" || exit 1
mkdir -p .local/preview
sh harness/all.sh
O=.local/harness/out
P=.local/preview
python3 ../../tools/spec2html.py $P/states.html --rail $O/rail.txt --bar $O/bar.txt --pane $O/pane-hover.txt --rail-width 256
python3 ../../tools/spec2html.py $P/fold.html --rail $O/rail-fold.txt --bar $O/bar-armed.txt --pane $O/pane-sure.txt --rail-width 256
python3 ../../tools/spec2html.py $P/lost.html --rail $O/rail-lost.txt --bar $O/bar.txt --pane $O/pane.txt --rail-width 256
python3 ../../tools/spec2html.py $P/fold-compact.html --rail $O/rail-fold-compact.txt --bar $O/bar-crowd-armed.txt --pane $O/pane.txt --rail-width 160
python3 ../../tools/spec2html.py $P/tuck.html --rail $O/rail-tuck.txt --bar $O/bar.txt --pane $O/pane.txt --rail-width 256
python3 ../../tools/spec2html.py $P/tuck-compact.html --rail $O/rail-tuck-compact.txt --bar $O/bar.txt --pane $O/pane.txt --rail-width 160
python3 ../../tools/spec2html.py $P/lift.html --rail $O/rail-lift.txt --bar $O/bar.txt --pane $O/pane.txt --rail-width 256
python3 ../../tools/spec2html.py $P/lift-machine.html --rail $O/rail-lift-machine.txt --bar $O/bar.txt --pane $O/pane.txt --rail-width 256
python3 ../../tools/spec2html.py $P/lift-compact.html --rail $O/rail-lift-compact.txt --bar $O/bar.txt --pane $O/pane.txt --rail-width 160
python3 ../../tools/spec2html.py $P/lift-tab.html --rail $O/rail-lift-tab.txt --bar $O/bar.txt --pane $O/pane.txt --rail-width 256
python3 ../../tools/spec2html.py $P/lift-tab-compact.html --rail $O/rail-lift-tab-compact.txt --bar $O/bar.txt --pane $O/pane.txt --rail-width 160
# The window as on Linux: the face glyph brings, and the window buttons the system does not draw there.
python3 ../../tools/spec2html.py $P/linux.html --rail $O/rail-linux.txt --bar $O/bar-linux.txt --pane $O/pane.txt --rail-width 256
python3 ../../tools/spec2html.py $P/page.html --rail $O/rail-blank.txt --bar $O/bar-blank.txt --pane $O/pane-blank.txt --body $O/blank.txt --rail-width 256
python3 ../../tools/spec2html.py $P/menu.html --only body --body $O/menu.txt --w 200 --h 116
python3 ../../tools/spec2html.py $P/menu-sure.html --only body --body $O/menu-sure.txt --w 200 --h 116
for n in transfer transfer-picked transfer-sure transfer-carry transfer-carry-into transfer-outside transfer-find transfer-address transfer-address-bad transfer-big transfer-cut transfer-windows transfer-direct-idle transfer-direct transfer-direct-typed; do python3 ../../tools/spec2html.py $P/$n.html --only body --body $O/$n.txt --w 880 --h 560; done
python3 ../../tools/spec2html.py $P/copies.html --rail $O/rail.txt --bar $O/bar-copies.txt --pane $O/pane.txt --rail-width 256
shot() {
  "$HS" --hide-scrollbars --force-device-scale-factor=2 --window-size=$2 --user-data-dir="${TMPDIR:-/tmp}/glyph-hs-prof" \
    --screenshot="$S/$P/$1.png" "file://$S/$P/$1.html" 2>&1 | grep -c "written to file"
}
for n in states fold lost fold-compact tuck tuck-compact lift lift-machine lift-compact lift-tab lift-tab-compact page linux; do shot $n 1710,1073; done
for n in menu menu-sure; do shot $n 200,116; done
# The Go-to list: as it opens, with a word typed, and with a first close press on its picked tab.
for n in goto goto-find goto-sure; do python3 ../../tools/spec2html.py $P/$n.html --only body --body $O/$n.txt --w 560 --h 572; shot $n 560,572; done
# The list of closed projects: as it opens, with a word typed, on Linux, and before any project was closed.
for n in history history-find history-linux; do python3 ../../tools/spec2html.py $P/$n.html --only body --body $O/$n.txt --w 440 --h 234; shot $n 440,234; done
python3 ../../tools/spec2html.py $P/history-empty.html --only body --body $O/history-empty.txt --w 440 --h 94; shot history-empty 440,94
# The lists the bell and the tick in the bar open: the tabs that need you, and those that finished.
python3 ../../tools/spec2html.py $P/wants.html --only body --body $O/wants.txt --w 380 --h 56; shot wants 380,56
python3 ../../tools/spec2html.py $P/wants-done.html --only body --body $O/wants-done.txt --w 380 --h 86; shot wants-done 380,86
# The cup in the bar, at the bar's end: on and held, following the agents while one works and while none does
# (the bar's own pictures have it off), and when it can't keep this computer awake.
for n in on agent idle failed; do
  python3 ../../tools/spec2html.py $P/bar-awake-$n.html --rail $O/rail.txt --bar $O/bar-awake-$n.txt --pane $O/pane.txt --rail-width 256; shot bar-awake-$n 1710,1073
  python3 ../../tools/crop.py $P/bar-awake-$n.png $P/bar-awake-$n-end.png 3000 0 420 84 2
done
python3 ../../tools/crop.py $P/states.png $P/bar-awake-off-end.png 3000 0 420 84 2
# The popup the cup opens: following the agents while one works and while none does, on, off, when it can't, and on Linux.
for n in awake awake-idle awake-on awake-off awake-linux; do python3 ../../tools/spec2html.py $P/$n.html --only body --body $O/$n.txt --w 300 --h 179; shot $n 300,179; done
python3 ../../tools/spec2html.py $P/awake-failed.html --only body --body $O/awake-failed.txt --w 300 --h 203; shot awake-failed 300,203
# The plan usage pill at the bar's end, after the bell and the tick: as read, all under 80, a week used up, with a
# second account on another machine (the pill shows this computer's), short of room, where its number goes, a 5 hours
# used up, which says when it starts over, with a project of that other machine on show (its account), with one of a
# machine that has no account at all (faint), and on a Codex tab while Claude Code's account runs low (Codex's, with a dot).
for n in usage usage-agy usage-low usage-full usage-two usage-small usage-capped usage-utc usage-bravo usage-away usage-dot; do
  python3 ../../tools/spec2html.py $P/bar-$n.html --rail $O/rail.txt --bar $O/bar-$n.txt --pane $O/pane.txt --rail-width 256; shot bar-$n 1710,1073
  python3 ../../tools/crop.py $P/bar-$n.png $P/bar-$n-end.png 2480 0 940 84 2
done
# The popup the key opens, as tall as what it holds, on this computer's accounts: as read, all under 80, a week used up,
# a 5 hours used up, and with a second account on another machine, which that view leaves out. Then every machine's
# accounts picked, a project of that other machine on show, one of a machine with no account (every machine's at once,
# and its own view picked), and before anything was read.
for n in usage:203 usage-agy:336 usage-agy-utc:336 usage-low:203 usage-full:203 usage-capped:203 usage-local:203 usage-utc:203 usage-two:203 usage-two-all:283 usage-two-swap:283 usage-two-bravo:118 usage-two-away:283 usage-two-bare:70 usage-none:70; do python3 ../../tools/spec2html.py $P/${n%:*}.html --only body --body $O/${n%:*}.txt --w 340 --h ${n#*:}; shot ${n%:*} 340,${n#*:}; done
for n in transfer transfer-picked transfer-sure transfer-carry transfer-carry-into transfer-outside transfer-find transfer-address transfer-address-bad transfer-big transfer-cut transfer-windows transfer-direct-idle transfer-direct transfer-direct-typed; do shot $n 880,560; done
shot copies 1710,1073
# The Files panel. A code view's text is not in the tree: the file on show is drawn from the
# sample's text here.
printf 'import csv\n\n# Reads a supplier'"'"'s feed and the prices in it.\ndef read(path):\n    with open(path) as f:\n        return list(csv.DictReader(f))\n' > $P/import.py
python3 ../../tools/spec2html.py $P/files-window.html --rail $O/rail.txt --bar $O/bar.txt --pane $O/pane.txt --panel $O/files-show.txt --code $P/import.py --rail-width 256
shot files-window 1710,1073
for n in files files-find files-address-bad files-show files-binary files-wide files-cut files-error files-outside files-outside-tree files-windows files-menu files-new files-rename files-name-bad files-busy files-far files-far-picked files-far-getting files-far-carry files-far-over; do python3 ../../tools/spec2html.py $P/$n.html --only panel --panel $O/$n.txt --code $P/import.py --w 368 --h 640; shot $n 368,640; done
# The Files panel's menu, as tall as its rows.
for n in filemenu-file:245 filemenu-dir:245 filemenu-top:143 filemenu-trash:245 filemenu-gone:262 filemenu-link:245 filemenu-wait:245 filemenu-windows:245 filemenu-far:245; do python3 ../../tools/spec2html.py $P/${n%:*}.html --only body --body $O/${n%:*}.txt --w 260 --h ${n#*:}; shot ${n%:*} 260,${n#*:}; done
python3 ../../tools/crop.py $P/copies.png $P/copies-bar.png 2400 0 1020 100 1
python3 ../../tools/crop.py $P/states.png $P/states-bar.png 512 0 1900 170 1
python3 ../../tools/crop.py $P/fold.png $P/fold-rail.png 0 0 540 1100 2
python3 ../../tools/crop.py $P/tuck.png $P/tuck-rail.png 0 0 540 1100 2
python3 ../../tools/crop.py $P/tuck-compact.png $P/tuck-compact-rail.png 0 0 340 1100 2
python3 ../../tools/crop.py $P/lift.png $P/lift-rail.png 0 0 540 1500 2
python3 ../../tools/crop.py $P/lift-machine.png $P/lift-machine-rail.png 0 0 540 1500 2
python3 ../../tools/crop.py $P/lift-compact.png $P/lift-compact-rail.png 0 0 340 900 2
python3 ../../tools/crop.py $P/lift-tab.png $P/lift-tab-rail.png 0 0 540 900 2
python3 ../../tools/crop.py $P/lift-tab-compact.png $P/lift-tab-compact-rail.png 0 0 340 1300 2
python3 ../../tools/crop.py $P/lost.png $P/lost-rail.png 0 760 540 760 2
python3 ../../tools/crop.py $P/fold.png $P/fold-bar.png 512 0 1900 170 1
python3 ../../tools/crop.py $P/fold.png $P/fold-pane.png 2200 80 1220 120 1
