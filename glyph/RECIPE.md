# Glyph

An icon-first window for watching coding agents. It is a look for the Herdr desktop app: a layout, a theme and one mod. A dark rail on the left lists every machine, project and tab. A strip on top holds the shown project's tabs. A floating window copies files from one machine to another, and a panel beside the panes shows the folder of the pane you are in. A list has the projects you closed, to open one again. A cup in the bar keeps this computer awake while its agents work, or all the time. A pill in the bar shows how much of its plan's limits the agent you are looking at has used, and a click lists every agent's accounts on that machine by email, or on every machine. A program is its logo, a state is a color and a motion, and a button is an icon. Words are kept for names and for what tells two agents apart. The colors are Catppuccin Mocha.

![Glyph](preview.png)

## What you see

Three regions: the rail down the left, the bar across the top of the rest, and the shown tab's panes below the bar. Text is Herdr's UI font (Geist). Letters that act as pictures are bold: in Avenir Next on a Mac, and on Linux and Windows in Nunito Sans, which glyph brings.

**Shared pieces**

- A project, which Herdr calls a space, is a square tile with two letters ("notes-app" is NA, "kettle" is Ke). Each project gets one of six hues: `#94e2d5`, `#f9e2af`, `#b4befe`, `#cba6f7`, `#89dceb`, `#f5c2e7`. The tile is tinted at 15% with letters in the hue, and filled with `#11111b` letters when its project is on show. A project at its machine's home ("~"), on any system, shows a house and is written "Home". A project someone named keeps its name.
- A tab is a round orb with its program's logo at 60% of the orb.
- A dashed outline in `#45475a` is an empty place to start something.
- Red (`#f38ba8`) is something one more press will close.

**Rail**

- It is 256px wide on chrome `#11111b`, and resizes from 120px to 420px.
- A status line on top has a bead for every tab that has a state: a pill 5px tall, in the state's color. The beads share the width between the rail's 13px margins, 2px apart. "The status line" below has their order and what they do.
- Under the bead of the tab on show is a 2px mark in the accent (`#cba6f7`), as wide as the bead and at most 14px.
- Each machine with projects has a 26px line: a 10px chevron, a laptop or server icon, its name at 12.5px, a hairline, and a 18px "+". One machine alone gets no line. Where the hairline would leave this computer's name too little room, as in the 160px rail on Linux and Windows, the hairline goes and the name is whole. A rail dragged narrower than that cuts "This computer" short.
- A connected machine other than this computer has four bars after its name, each 2px wide and rising from 4px to 10px, as a phone shows its signal. After them comes the time that machine takes to answer, at 11px ("270ms"). A machine out of reach has a round arrow in place of the bars and a gear in place of the "+".
- Under it, each project is a 36px tile beside its name at 13px. The shown project also has a 3px bar at the rail's edge.
- A project with tabs has a 10px chevron in the margin left of its tile, under its machine's.
- Each tab is a 28px row: a 20px orb and a label at 12.5px. The shown tab's row is raised (`#313244`).
- Each sub-agent is a 24px row under its tab's: a hook in `#45475a` hanging from the logo of whatever started it, a 16px orb and a name at 12px. A sub-agent is a terminal that one of the tab's agents started with Herdr's `hc run`, a helper agent or a plain program, and that has no pane. `hc` is the command line of herdr-core, the background program that runs Herdr's terminals and keeps them alive when the window closes.
- Machines with nothing running share one row of dashed pills at the end. Each pill is 26px tall and fills to its dashed edge on hover. The pill of a machine other than this computer has the same bars or round arrow after its name.
- A 42px foot has five icon buttons: settings, add a machine, new project, closed projects (a clock whose rim turns back), and one that switches the rail between 256px and 160px.
- A project, a machine or a tab being dragged is drawn at 40% opacity in its place, a machine with its projects and a tab with its sub-agents. A 2px line in the accent says where it would land: across the rail for a project or a machine, across the tabs' rows for a tab, and upright beside a logo in the rail narrower than 200px.
- Narrower than 200px, the rows go, sub-agents' too, and each project's orbs wrap beside its tile. A machine keeps its bars and loses the time. The chevrons stay.

**Bar**

- It is 42px tall, and is also the window's drag strip.
- The shown project's 22px tile and name at 13.5px, and its machine if it is another one.
- Its tabs as 32px pills: a 24px orb and a title at 12.5px. Every pill with a title is as wide as the others. The shown tab is raised and has an ×.
- A dashed pill of launchers: a plus, up to four installed agents' logos, the terminal logo, and three dots.
- On the right: a peach bell with the number of tabs that are blocked and a green tick with the number that are done, each only while there is such a tab ("Agent states" below), then the usage pill, once glyph has read an agent's plan usage, then Files, Changes, the transfer button (two opposed arrows), a cup with steam rising from it, and search.
- While files are being copied a blue arc turns around the transfer button. A peach dot on it says a copy failed.
- The cup is bright while glyph keeps this computer awake, and dim otherwise. A 6px dot at its top right says it follows the agents: blue while one works on this computer, grey (`#6c7086`) while none does. A peach dot says this computer can't be kept awake.
- The usage pill is 26px tall with round ends: its agent's 14px logo, its meters, one over the other in a column 22px wide, and a number at 11.5px. A meter is a track in `#313244` filled as far as the percent used, 4px tall for a window shorter than a day over 2px for a longer one, 2px apart. An agent with one window has one meter. The number is the most used of its limits, a single model's included ("92%"). A fill and the number are grey (`#a6adc8`) below 80 and peach from 80, each meter by its own percent. At 100% a peach reset timer takes the number's place. If several limits are full it shows the latest reset. If any full limit has an unknown reset it reads "100%". Short of room, when the launchers are one "+" ("Tabs" under "How it behaves"), the number goes. A 6px peach dot at the pill's top right corner says another account is running low, and a pill for an account of another machine than the one whose project is on show is drawn at 45% opacity ("Plan usage" under "How it behaves").
- Where the system draws no window buttons (Linux, Windows), minimize, maximize and close come last.

**Panes**

- Each pane is a card: 12px corners, a 1px border, `#b4befe66` when focused, 8px apart.
- Its 28px header shows the program's logo, the folder when it isn't the project's own, the branch, and the agent's state at the right.

**Files panel**

- The panel beside the panes, 368px wide, as a card with 10px corners and a 1px border. Changes is the other page of that panel.
- A 40px head: the way down to the folder on show, as the transfer window draws it, then four 24px buttons: find (a magnifier), read again (a rim that turns forward), fold every folder (two chevrons closing on a line), and back to this pane's folder (a sight: a ring around a dot, with a tick at each of its four sides), which is in the accent while the panel shows another folder.
- For a folder of another machine a fifth button comes first among them: download, an arrow into a tray. It is grey while nothing is picked, and in the accent while rows are. While downloads from that machine are starting or under way, a blue ring turns around it, as around the bar's transfer button.
- The tree: 26px rows, a 12px chevron for a folder, an open or closed folder or a file at 14px, the name at 12.5px. Each level stands in 14px, with a 1px line in `#313244` down from the chevron of the folder it is in.
- git's state is a color. A file's name and its letter at the row's end are green (`#a6e3a1`) and "A" when new or added, peach (`#fab387`) and "M" when changed, red (`#f38ba8`) and "U" when in conflict. A deleted file keeps its row, struck through in red with "D". These are the Changes panel's colors and letters.
- A folder that holds changes wears a 6px dot at its row's end, in the color of the most urgent state inside it, however deep: red, then peach, then green.
- A picked row is tinted with the accent (`#cba6f7` at 20%), as in the transfer window. The file on show has its icon in the accent. The row the arrow keys are on has a 1px outline in `#45475a`.
- With more than one row picked, their number is in a 16px badge in the accent before the head's buttons, as on the transfer window's arrow. Picked rows being carried are faint in their place, and Herdr draws a chip by the pointer with the first name and how many more ("import.py (+2)").
- While rows of another machine are held and moved, the head is the place to let them go. In place of the way down and the buttons it holds one 28px box with a dashed edge in the accent, the download arrow and "Drop here to download" at 12px. With the pointer over it the edge is solid and the box is filled with the accent at 15%.
- At most 200 rows. When there are more, the head says "200 / 1734" before its buttons, and a line under the rows "200 of 1734 rows shown: fold folders, or find by name, for the rest". A folder of more entries than are read puts a + on both, and says under its own row "The first 1000 are listed: find by name for the rest".
- A path being typed, or a word being found, takes the place of the way down, in a field with an accent border. After a path that can't be read the border is peach. The find field has a magnifier and a clear button of its own, and the find button is not there while it is open.
- With a word found, the tree gives way to the files found: a file icon, the name with the letters found in the accent, then its folder at 11.5px in the dim grey. The first has the outline. At most 150 rows, and under them "150 of 812 shown".
- A file on show takes the panel's lower half, under the tree: a 32px head with its icon, its name and letter in git's color, and three buttons (copy its path, the whole panel, close), with a download button before them for a file of another machine, then its text in the terminal's font at 12px, with line numbers and colors. The copy button wears a tick for 1.5 s after it copied.
- Loading is a turning ring, in place of a folder's chevron while it is read. An empty folder reads "Empty", one that can't be read says why in one peach line, and "No folder" stands for a pane with none.
- Files dragged in from outside the app light the folder they would land in: its row takes a 1px accent outline and the accent at 15%, or for the folder on show the whole tree takes an accent border and the accent at 10%.
- A right-click opens a menu 260px wide at the pointer, drawn as a tab's menu is: a 31px row for each choice, with a 14px icon and a few words. New file and New folder come first. Under a rule come, for a file, Rename, Copy path, Copy relative path and Show in Finder (Show in Explorer on Windows, Show in file manager on Linux). A folder has Go into it before Rename, and no relative path. Delete is last, under another rule. The tree's empty part and the way down have New file, New folder, Copy path and Show in Finder. On one of several picked rows it has New file, New folder, Copy paths and "Delete 3 items", as the transfer window's has. A row of another machine has Download where a row of this computer has Show in Finder, and several picked rows there have "Download 3 items" after Copy paths.
- While its menu is open, every row it is about keeps a 1px outline in the accent. For the menu of the folder on show, the tree's border takes the accent.
- Delete chosen once turns its row red, the red at 20% behind it, and makes it say what the second choice does: "Again to move it to the Trash", "Again to move it to the Recycle Bin", "Again to delete it for good" (", and all that is in it" for a folder, on two lines), "Again to remove the link", or "It is not there any more". Until the panel has looked at the row, its icon is a turning ring.
- A name being typed is a field with an accent border: in a row of its own, first in the folder it will be made in, behind a file's or a folder's icon in the accent, or in place of the name for a rename. After a name that can't be one, or is already there, the border is peach.
- A row a script is at work on is drawn at 60%, with a turning ring in place of its icon.

**Empty page**

- A project whose last tab was closed, or ended by itself, shows a 56px tile, its name at 16px, and a larger dashed pill of the same launchers, centered.

**Dock icon**

- On macOS, Herdr's icon in the Dock wears a red badge with the number of tabs that are blocked, the bell's number. With no such tab it wears none.

**Go-to list**

- A popup 560px wide under the window's top edge: a search field, then every tab as a 30px row, a 20px orb and its label at 13px, in the rail's order and words.
- Each project is a block. On top is its line, a 20px tile and its name. Its tabs come under the name, 31px in, so a tab's logo starts where the name does.
- A 2px line in the project's hue runs down beside its tabs, from under the middle of the tile to the last of them. It is at 40%, and at 80% for the project on show. Home's is in the grey of its tile.
- A block stands 7px clear of the one before it. Projects sit under their machine's line when there is more than one machine, and that line stands 8px clear of the machine before it.
- The picked row is raised (`#313244`). The list is at most 520px tall, then it scrolls.

**The bell's and the tick's lists**

- A popup 380px wide that hangs from under the bar, centered under the pill that opened it as far as the window's edge allows: a 44px row for each tab in that state.
- A row has the tab's 24px orb with its state's ring and its label at 13px, peach for a tab that needs you. Under the label, at 11.5px, are its project's 14px tile and name, and a server icon and the machine's name when that is another machine. At the row's end is how long the tab has been in that state ("4m").
- In the tick's list a row ends in a tick in green (`#a6e3a1`), a 26px button after the time. The list has a 30px head with one button at its right end, over the rows' ticks: two ticks in green. A tick is grey while its tab is being marked as read.
- The picked row is raised (`#313244`). The list is at most 440px tall, then it scrolls.

**Closed projects**

- A popup 440px wide: a search field, then a 44px row for each project that was closed, the last closed first.
- A row has the project's 28px tile in the hue it had and its name at 13px. Under the name, at 11.5px, is where it was: a server icon and its machine's name when that is another machine, then its folder, with home as `~`.
- At the row's end are the logos of the agents its tabs ran, at 15px, or the terminal logo when it ran none. Then comes how long ago it closed ("9m", "3h", "6d"), then an ×.
- The picked row is raised (`#313244`). A project whose machine is out of reach is drawn at 45%.
- The list is at most 440px tall, then it scrolls. Before any project was closed it reads "No closed projects yet".

**Keeping this computer awake**

- A popup 300px wide that hangs from under the bar, centered under the cup as far as the window's edge allows.
- Its 30px head reads "Keep computer awake" at 12px. At its right end is the state now: a 6px dot, then the way set and whether it keeps this computer awake now ("Agent, active", "Off, inactive"). The dot is blue while the agents keep it awake, `#cdd6f4` while it is kept awake all the time, peach when it can't be, and grey otherwise.
- Under a hairline, a 44px row for each way: On, Agent and Off at 13px, each over what it does at 11.5px. On a Mac those read "Keep this Mac awake", "Awake while an agent works on this Mac" and "Let it sleep as usual". On Linux and Windows they say "this computer".
- The way set has a 6px dot left of its name. The picked row is raised (`#313244`).
- When this computer can't be kept awake, a line in peach at 11.5px under the rows says why: the program and the first line it said ("caffeinate: program not found").

**Plan usage**

- A popup 340px wide with every agent's accounts, a hairline between the agents. Opened by the pill it hangs from under the bar, centered under the pill as far as the window's edge allows. Opened by its key, ⇧⌘M on a Mac and Ctrl+Shift+M on Linux and Windows, it stands under the window's top edge.
- Where Herdr lists another machine than this computer, a 28px row on top holds the two views side by side, each 24px tall with 8px corners and 12px words: the machine whose project is on show, as the rail draws a machine (a laptop for this computer, a server for another, then its name), and "All machines". The view on show is filled (`#313244`) with its words in `#cdd6f4`, and the other is grey.
- Each account has a 28px head: the agent's 16px logo, the account's email at 13px (the agent's name where no email is known), then in grey at 11.5px the names of its machines, in the width the email leaves and cut short with an ellipsis where they do not fit, this computer as "This Mac" ("This computer" on Linux and Windows), and at its right end how old its newest record is ("2m"). Hovering a head shows the whole head in one line, with every machine ("Claude Code, dana@example.com, on This Mac, alpha"). Two accounts of one agent stand 4px apart.
- Under the head a 24px row for each limit: its name in grey at 12px in 64px ("5 hours", "Week", or a model's name such as "Fable"), a 4px meter across the rest, colored as a pill's, its percent right-aligned in 38px, peach from 80, and a right-aligned reset timer in grey at 11.5px. The button is 18px tall with 3px on either side of the text. Its column widens for dates and stays empty for an unknown reset. With Antigravity in the list the name column widens to 100px for all rows, so a group and its window fit together ("Claude/GPT 5h", "Gemini 7d").
- On a meter a 1px grey line 8px tall marks how much of the window has passed, where the window's length and its reset time are known and the window is running. A fill past the line is being used faster than the window lasts.
- It is at most 520px tall, then it scrolls. With nothing read it reads "No usage found yet", and the view of a machine that has no account while another has reads "No usage found on bravo".
- Where the [cswap mod](../cswap/RECIPE.md) of this repo is installed, which switches a machine between Claude Code accounts, a Claude Code account's head ends in a 12px chevron in grey, has 8px corners, and takes a fill under the pointer. Without that mod there is none of this.

**Transfer window**

- A floating window, 880 by 560px, on chrome `#11111b`: a 40px head, and under it two sides with a round 38px arrow between them.
- Each side, from the top:
  - Every machine as a 24px chip: a laptop or server icon and its name at 12px. The machine the side shows is raised (`#313244`).
  - 22px tiles for places on that machine: home as a house, the top folder as "/", then each project there. On a Windows computer or machine the top folder is the top of the drive the folder on show is on, drawn as its letter ("C:").
  - The way down to the folder on show, at 12px, starting from the house, from "/", or on Windows from the drive ("C:"), in a 22px box whose edge shows under the pointer. At the row's right end is the find box, a magnifier.
  - The folder as a card of 26px rows: a folder or file icon, the name at 12.5px, a file's size at 11px, a folder's chevron. Folders come first, and names that start with a dot come last and dim.
  - At most 150 rows. When there are more, a line at 12px under them says how many are drawn of how many there are: "150 of 420 shown". A folder of more entries than are read has a + on the total: "150 of 1000+ shown".
  - While a side draws fewer rows than it has, the end of the way down says it too, before the magnifier, at 11px in the dim grey: "150 / 420", or "150 / 1000+".
- A path being typed takes the place of the way down, in a field with an accent border. After a path that can't be read the border is peach.
- The find box opens into a field 150px wide: a magnifier, what is typed, and an × once something is. Its border takes the accent while it has the keyboard. Short of room, the parts of the way down before the folder on show are cut first.
- With something typed in it, the list has only the names found, the best first, with the letters found in the accent. The first row has a 1px outline in `#45475a`: it is the one Enter takes. When no name is found the list reads "Nothing by that name".
- A picked row is tinted with the accent (`#cba6f7` at 20%).
- A right-click opens the Files panel's menu (above), where it was pressed. On a row, when the arrow would copy, its first row is the copy to the other side, with the arrow pointing there and words that say where to: "Copy to acme-shop-backend on alpha". A folder's row has Open where the panel has Go into it, and no row has a relative path. On several picked rows the menu has New file, New folder, Copy paths and "Delete 3 items". Rows of another machine have Download as in the panel.
- While the menu is open, the rows it is about keep a 1px outline in the accent, and for the menu of the folder on show the list's border takes the accent.
- Delete chosen once on several says what the second choice does to all of them: "Again to move all 3 to the Trash", "Again to remove 1 link and move 2 to the Trash", "Again to delete both for good, and all that is in them". One that will stay as it is is named, with why: "notes.txt is not there any more".
- A name being typed is the panel's field: in a row of its own on top of the list, behind a file's or a folder's icon in the accent, or in place of the row's name for a rename. After a name that can't be one, or is already there, the border is peach.
- A row a script is at work on is drawn at 60%, with a turning ring in place of its icon, and so are the other side's rows inside it.
- The arrow is dashed, with two opposed arrows, while nothing is picked. With rows picked it is filled with the accent and points at the other side. With more than one picked it wears their number in a 16px badge.
- Between two other machines the arrow wears a second 16px badge at its foot, for the way the copy would go: a laptop while it would pass through this computer, a bolt in the accent once a password is typed in the head's field (below) and it would be a direct copy.
- Picked rows being carried to the other side are faint in their place. A 26px chip by the pointer shows the first of them and how many more. While they are over the other side, its list is filled with the accent at 10% and its border is solid.
- Over a folder's row there, that row takes a 1px accent outline and the accent at 15%, with its folder icon in the accent, and the list is not filled.
- Files dragged over the window from outside the app light the list, or the folder's row, under the pointer in the same way, on either side.
- The side that would take the files gets an accent border. A row that would be replaced gets a dashed outline, except while a folder's row of that side is lit.
- A copy under way is a pill in the head: a 16px orb with the turning blue arc, its first name and how many more, the machine it goes to, and scp's own figures at 11.5px: its speed, and for a single file its percent before that and the time left after ("42%  11.2MB/s  00:07 left"). One that failed wears the peach ring and "!".
- The picture in the orb is the way the copy goes: an arrow when this computer is one of its two ends, a laptop when it passes through this computer between two other machines, and a bolt when it goes directly from one of them to the other.
- A direct copy does not pass through this computer, and takes a password ("Moving files" below).
- A direct copy that stands at its password prompt with no password in the window to type for it, as after the window was closed and opened again, wears the peach ring and "!" too.
- With two other machines on the sides, the head ends in a 14px bolt: a turning ring while the window asks whether one of the two can log in to the other, then the bolt, faint when neither can.
- When one of them can, by password, the bolt is followed by a server icon, whose password a copy takes, written `user@machine` at 12px, and a field 150px wide that reads "password" and shows dots for what is typed. The bolt and the field's border take the accent once something is typed.

## How it behaves

Keys are written here as on a Mac. "Keys" under "Built from" gives the ones for Linux and Windows.

**Agent states**

- Working: a blue (`#89b4fa`) arc turns around the orb, once every 1.3 s.
- Blocked: a peach (`#fab387`) ring pulses and carries a "!" badge. The tab's label turns peach in the rail.
- Done: a green (`#a6e3a1`) ring with a tick badge.
- Idle: no ring. The logo fades to 75% after 15 minutes of rest and to 50% after two hours.
- A tab takes the most urgent state of the agents in its panes: blocked comes first, then done, working and idle. Its sub-agents leave that alone, as in Herdr, and add one small dot in their most urgent color.
- A sub-agent's row shows working and blocked as a tab does, and its error counts as blocked. Finished or idle, the row is dim.
- The badge on the Dock icon follows the bell within about a second, for when Herdr is not the app in front. Tabs that are done are not counted there. The badge comes off when another layout is shown.
- A bead moves as its orb's ring does. A lighter glint runs along a working bead and back, once every 2.6 s. A blocked bead pulses, a done one is still, and an idle one fades as its logo does.

**The status line**

- Each tab that has a state is one bead. Those that need you come first, then the finished, the working and the idle.
- Within a color the beads stand as their tabs' rows do in the rail, from top to bottom. The lists the bell and the tick in the bar open have their tabs in that order too.
- When a tab changes state, its bead takes the new color at once and slides to its new place in 420 ms. A bead on its way to the ones that need you passes over the others. One that comes to rest passes under them.
- Hover a bead and it grows 4px taller, and its tab's row in the rail is drawn as under the pointer. In the rail narrower than 200px its logo is. Hover a row or a logo, and its bead grows the same way.
- Click a bead to show its tab. Right-click it for the tab's menu.
- A folded machine or project has a status line of its own tabs, 4px tall ("Folding" below). It works the same way, and the same tab's bead grows on every line it is on.
- A bead that needs you or has finished keeps 8px for as long as the others then have 2px each. In a crowd the beads stand 1px apart once they would be under 4px wide, and touch once they would be under 2px.

**Going places**

- Click a rail row, a bar pill or a bead of a status line to show that tab. Click a project's name in the rail to show the project.
- Click a sub-agent's row for Herdr's peek at its terminal, over the shown tab. ⌘W or the peek's × closes the peek, and the sub-agent keeps running.
- Keep in the peek gives the sub-agent a tab of its own, which then shows at once, as any tab does ("Sub-agents" under "Watch out").
- Click the bell or the tick in the bar for a list of the tabs in that state ("The bell and the tick" below).
- Click the project's name in the bar, or search, or press ⌘P, for the Go-to list. It opens on the shown tab.
- Type in it to narrow the list: every word typed must be in a tab's label, its agent's title, its project, its machine or its program. ↑ and ↓ move, and Enter or a click shows the picked tab. A click on a project's line shows that project. Esc or ⌘P again closes the list.
- Scroll over the bar to step through its tabs.
- Hover a tab, its bead or a sub-agent for its words: a tab's title, project, machine, state, how long it has been working or idle, and how many sub-agents; a sub-agent's name, title and state.
- Hover a button for what a press on it does. Where a key does the same, the words end with it in brackets: "Close tab (⌘W)", "Settings (⌘,)", "Copy files between machines, 2 under way (⇧⌘T)". A button no key is bound to has its words alone: "Add a machine".
- The keys shown are the ones bound at that moment, glyph's own and Herdr's. Herdr reads its keys from `~/.config/herdr-app/keys.json` ("Keys" under "Built from"), so a key you bind there, change or take out shows at the next draw.
- A pane header's buttons show the keys that split, zoom and close the pane with the keyboard. A machine's "+" shows Herdr's key for a new project only on the machine of the project on show, where that key starts one.

**The bell and the tick**

- Click the bell for the tabs that need you, and the tick for those that finished. Click it again, click beside the list or press Esc to close it.
- Click a row, or pick it with ↑ and ↓ and press Enter, to show that tab.
- The list opens on the first tab after the one on show, in the rail's order, and on the first one when none comes after it.
- It follows the tabs while it is open. A tab that leaves the state leaves the list, one that comes into it joins it, and the list closes once none is left.
- The time on a row is how long the tab has been in that state.
- Hover a row for the tab's words.
- The tick at the end of a row of the tick's list marks that tab as read, as if you had looked at it, in every Herdr that shows it. Its row leaves, the list stays open, and no tab is shown. The bell's list has no such tick: a tab needs you until its agent says otherwise.
- The two ticks at the head of the tick's list do the same for every tab in it. The rows leave and the list closes.
- A tab whose machine can't be reached stays, and a notice names it.

**Tabs**

- A tab's title is the name it was given, else its agent's own title, else nothing. The rail falls back to its folder or program.
- A title the terminal sets shows once it has stayed 0.5 s, so a shell's quick command (`ls`, `cd`, `clear`) never puts its name on the tab. A name you give a tab shows at once.
- A sub-agent goes by the name it was started with (`hc run --name`), else its agent's own title, else its program.
- In the bar every tab with a title has the same width: what the longest title needs beside the shown tab's ×, with at most 240px for the title. A tab with no title is its logo alone.
- Short of room they all get narrower together, and a title that no longer fits ends in an ellipsis. The shown tab has its × inside the same width. It keeps at least 56px of its title, so in very little room it is the wider one.
- With under 32px for the title of each tab that is not shown, every tab but the shown one shows its logo only.
- Shorter of room still, the launchers become one "+" that opens Herdr's full "new" menu, and then the shown tab gives up its title and keeps its logo and ×. Only past that is the row cut.
- Double-click a tab's pill in the bar, press F2, or right-click a tab and choose Rename to name it. The dialog is Herdr's own, with the agent's title as its hint.
- Right-click a tab for Rename, New tab and Close.
- Drag a pill along the bar to move it. It lifts, the others slide aside in 140 ms, and it lands where it stands.

**Starting**

- A logo in the dashed pill starts a tab running that agent. The terminal logo starts a plain shell. The dots open Herdr's full "new" menu.
- ⌘T starts a shell, ⇧⌘C Claude Code, ⇧⌘O Codex.
- A key for an agent that the project's machine does not have starts nothing. A notice says the agent is not installed on this computer, or on that machine by its name.

**Closing**

- A plain shell closes at one press. Anything else takes two within 3 s: the first turns the tab red. This goes for ⌘W, a tab's ×, a pane header's ×, ⇧⌘W, Close in the tab menu, whose row turns red in place, and Ctrl+D on the picked row of the Go-to list, which turns red too.
- A pane alone in its tab closes the tab.
- Closing a sub-agent you kept from the peek takes one press. Its tab goes, and the sub-agent is back on its row under the agent that started it, still running. Anything else in that tab closes.
- While Herdr's peek is on show, ⌘W and ⇧⌘W close the peek and nothing else. The sub-agent or the copy it showed keeps running, and the tab under it is not asked to close.
- After the shown tab closes, or ends by itself, the tab of its project you used last before it is shown. A tab you open counts as used at once, however soon you open the next. Any other tab counts once it has been on show for a second, so one passed on the way to another does not. When no other tab of the project was used since the layout came on show, the tab after it is shown, or the one before it for the last. Closing a tab that isn't shown moves nothing.
- Closing a project's last tab leaves the project on show as its empty page. A tab started there starts in the folder the last tab was in.
- A last tab that ends by itself leaves the same page, as when you leave its shell with Ctrl+D or `exit`.
- The empty project closes once another project is shown, or at ⌘W on the page.
- When the project on show closes, the window stays on its machine. The project after it there shows its first tab. After the machine's last project, the one before it shows its last tab.
- Only a machine's only project hands over to another machine. The next project in the rail shows its first tab, or after the rail's last project, the one before it shows its last tab.
- A project that closed can be opened again from the list of closed projects.

**Closed projects**

- A project that closes goes on a list, however it closed: from its empty page, with its last tab, or from Herdr's own menu. The list has its name, its machine, the folder its first tab was in, its hue and the agents its tabs ran.
- The clock in the rail's foot opens the list where the pointer is. ⌘Y opens it under the window's top edge, where the Go-to list opens, and closes it when it is on show.
- Click a row, or pick it with ↑ and ↓ and press Enter, to open that project again: on its machine, in its folder, under the name it was given and in its hue.
- It opens with one tab. The tab runs the agent most of the project's tabs ran, which is the first logo on its row. A project that ran no agent opens with a plain shell.
- The agent starts afresh. What it was doing before the project closed does not come back.
- Type to narrow the list: every word typed must be in the project's name, its folder, its machine or its agents' names.
- A project that is open is not on the list. Its row goes once it is open again, whether it was opened from the list or by hand in the same folder.
- The × at a row's end takes the row off the list. Esc closes the list.
- The list keeps the last 30 projects, and each of them once. Two that were on the same machine, in the same folder and under the same name count as one, so a project closed twice is listed as it was the second time.
- Hover a row for what a press on it starts.

**Keeping this computer awake**

- There are three ways. Off, the default, lets this computer sleep as it would without glyph. On keeps it awake. Agent keeps it awake while an agent on it works: one in any pane of a tab in one of this computer's projects, or a sub-agent of one. Agents on other machines don't count, and no other machine is kept awake.
- Click the cup for the popup. Click the cup again, click beside the popup or press Esc to close it. ⇧⌘S opens the popup under the window's top edge, where the Go-to list opens, and closes it when it is on show.
- Click a way, or pick it with ↑ and ↓ and press Enter, to set it, and the popup closes. It opens with the way set picked. The way is kept across restarts: Herdr started again takes it up within two seconds, with nothing asked.
- Kept awake, this computer does not sleep while it is idle, and that is all ("Keeping this computer awake" under "Watch out").
- With Agent set, the cup brightens and its dot turns blue within about a second of an agent starting work here, and the cup dims about as soon once none works.
- Off, another layout or quitting Herdr lets this computer sleep again within two minutes.
- Hover the cup for what it does now and its key ("Keeping this Mac awake while 2 agents work (⇧⌘S)").
- When this computer can't be kept awake, the cup gets its peach dot, and the popup and the hover say why. It is tried again a minute later, and at once when a way is set, the one set too.

**Plan usage**

- A limit is how much of what a plan allows in a window has been used, as a percent, and when that window starts over. Claude Code's and Codex's plans have a window of 5 hours and a week, and some a week for a single model.
- On each machine glyph looks for five sources of usage data.
  - A capture of Claude Code's status line data, where a status line writes it to `~/.cache/glyph/claude-status.json` ("Plan usage" under "Watch out" says how).
  - ccstatusline's cache, `~/.cache/ccstatusline/usage.json`, which that status line tool keeps.
  - Claude Code's own answer to `/usage`, which glyph asks for.
  - Codex's session files, to which Codex adds its limits after each turn.
  - Antigravity's quota report. For each group of models glyph converts the fraction left to the percent used. It skips limits given only as a count.
- Once a minute glyph reads the files on this computer and every other machine in reach. Opening the popup also reads the files on any machine last read at least 10 s ago.
- On each machine glyph asks Antigravity separately, so the files and Claude Code can answer while it runs. It asks Claude Code only when no file there has a live reading for it less than 5 minutes old. Each command runs every 5 minutes when needed, or on opening the popup if a minute has passed since its last run. A command that failed or gave no limits waits 30 minutes before its next try.
- A failed read or a machine out of reach leaves the last reading in place. The files have 15 s to answer, or 30 s when the reader also asks Claude Code. Antigravity has 30 s of its own. A machine Herdr no longer lists is forgotten.
- What was read becomes accounts. A reading says whose it is where its machine tells: Claude Code's by the account that machine is logged in to, and a Codex record by the account its own session file says made it. Two readings are of one account when their accounts' ids are the same, or, where one has no id, their emails. So an account read on several machines is listed once, and a Codex record from before that account's week was started over still counts as that account's.
- An account is called by its email. A Codex record made by another account than the one its machine is logged in to now has no email, unless another machine is logged in to that account. Antigravity's report gives no email, so its heading shows the agent's name and the machines.
- An account's machines are those it was read on and those logged in to it: a machine with a login and no record of its own shows its account as it was read elsewhere.
- A reading that says nothing of its account joins the account whose week starts over within 2 minutes of its own (with no week, its longest window still running). One with no window whose reset time is still to come is an account of its own, on its machine.
- When two records give the same limit, glyph uses the newer reading even if the percentage fell or the reset time changed. The status line capture is the exception ("Plan usage" under "Watch out").
- There is one pill, however many agents glyph reads. It shows the account of the agent in the tab on show, on the machine whose project is on show, so its logo is that tab's. Hover it for each of that account's limits ("Claude Code: 5 hours 42%, week 97%, Fable 83% (⇧⌘M)").
- For Antigravity the top meter shows the highest five-hour usage across model groups. The bottom meter shows the highest weekly usage. The two can come from different groups.
- When another account on that machine is at 80% or more, the pill gets a peach dot, and its hover names the fullest of those ("Codex: week 4%, and Claude Code at 92%").
- When the shown tab's agent has no account on that machine (a shell, or an agent glyph reads nothing of), the pill shows the fullest account there: the one whose most used limit is the most used, and of two alike the one read last.
- When that machine has no account at all, the pill shows the fullest account of the other machines, faint, and its hover says so ("Codex on other machines: week 4%"). A pill for the fullest of several accounts of one agent says how many, and whose where the email is known ("Claude Code, dana@example.com: 5 hours 42%, week 97%, fullest of 2 accounts").
- The popup has two views where Herdr lists another machine: the accounts of the machine whose project is on show, and the accounts of every machine. It opens on the first. When that machine has no account and another machine has one, it shows the second. An agent that only another machine runs is in the second view, so it can be looked up without going to that machine. Click a view, or press Left, Right or Tab, to pick one, and a picked view stays until the popup closes. While it is open the first view follows the project on show.
- A window whose time has come reads 0, with no time, from that moment on, with no read needed.
- Click the logo, meters or percentage on the pill to open the accounts. Click there again, click beside the popup or press Esc to close it. ⇧⌘M opens the same popup under the window's top edge, and closes it when it is on show. While the popup the pill opened is on show, the pill has no hover words.
- The popup follows what is read while it is open, and its times left.
- Click a reset timer in the bar or the popup to cycle through time left ("1d 4h"), local date and time ("7 Dec 17:00") and UTC ("7 Dec 16:00 UTC"). You can also press T in the popup. Hover a timer to see all three at once. Herdr remembers the format across restarts and shares it with the bar, all accounts and the cswap mod when installed.
- glyph needs no other mod. Where the [cswap mod](../cswap/RECIPE.md) happens to be installed, a click on a Claude Code account's head closes the popup and opens that mod's in its place: the accounts that claude-swap, a tool that keeps several Claude Code logins on a machine, has on each machine, to switch a machine to another one. The head's hover says so. Without the mod a head takes no click.

**Folding**

- Click a machine's name to fold its projects away, and again to bring them back. Folded, the machine's line has a status line of its tabs where the hairline was.
- Click a project's tile, or the chevron beside it, to fold its tabs away, their sub-agents with them, and again to bring them back. Folded, the project shows a status line of its tabs: under its name, or beside its tile in the rail narrower than 200px.
- A chevron points down when what it folds shows, and right when it is folded.
- A project's name shows the project, folded or not. Folded, the name and the status line are one block, 36px tall like the tile. A click on the name shows the project as it was left. A click on a bead shows that tab, which shows the project too.
- A fold is kept across restarts. A folded machine keeps the folds of its projects.

**Moving projects, machines and tabs**

- Drag a project by its tile or its name, up or down among the projects of its machine. Drag a machine by its name, and its projects come with it.
- Drag a tab by its row, up or down among the tabs of its project, and its sub-agents come with it. In the rail narrower than 200px, drag its logo.
- A press becomes a drag once the pointer is 5px from where it went down. Until then it is the click it was: a fold, showing the project, or going to the tab.
- Over a project, a machine or a tab, the line says where what is dragged would land: over that one when it would go before it, under it when it would go after. Beside a logo, left of it is before and right of it after. A project over its own machine's line would go first, and a tab over its own project's name.
- Let go and it moves there. With no line on show, nothing moves: over its own place, over another machine's projects or another project's tabs, or over the machines with nothing running.
- The place of a project or a tab is kept by its machine, so every Herdr that shows that machine has it, Herdr's own Spaces list and the bar too. The machines' order is glyph's own and kept on this computer. The Go-to list, the transfer window's chips, what shows after the project on show closes, and `agent.next` and `agent.prev` follow it.
- A machine added later comes after the others.

**Machines**

- "+" on a machine's line starts a project there. Click the name in a dashed pill to do the same. For a machine out of reach, the gear on its line or the name in its pill opens Settings at Machines.
- Click the round arrow after a machine's name to reconnect now. If the machine still shows as connected, click its bars or time. A blue ring turns while Herdr tries, and a notice gives the result. Once connected, the machine gets a fresh timing.
- In Glyph's “Add a machine” and Settings → Machines, the round arrow beside a saved machine retries that connection. The arrow in the heading reads the list again. In “Add a machine” it also reads the SSH hosts again and keeps what you typed.
- A machine that needs a login is drawn in peach. Hover its name for the command to run in a terminal.
- The bars after a machine's name say how quick it is to answer. Four are lit up to 100 ms, three up to 400 ms, two up to a second, and one beyond that.
- A machine that takes over a second has its one bar and its time in peach. One that does not answer within 5 s has the one peach bar and no time.
- The rail asks every 10 s and shows the middle one of the last three answers. One slow answer changes nothing, and two do.
- Hover the bars for the time in words.

**Panes**

- Hover a pane's header for split right, split down and close. Zoom shows only when the tab has other panes.
- Files and Changes in the bar open the panel beside the panes, on glyph's Files panel or on Herdr's Changes panel.

**The Files panel**

- It shows the folder of the pane that has the keyboard, on that pane's machine. Another pane, or the same pane after a `cd`, brings that folder, with the folders that were open there and the file that was on show last time.
- Click a folder's row to open it or close it, and double-click it to make it the folder on show. The folder left is kept as it was before the double-click. Closing a folder closes the folders inside it. The fold button closes them all.
- Click a part of the way down to go there, the last part to read the folder again. Click the box beside the parts to type a path: it holds the folder's whole path, all of it picked. Enter goes there once that machine has read it. `~`, a path from the folder on show and `..` work, as in the transfer window. A file's path shows its folder with that file on show. A path that can't be read leaves the field open in peach, and a notice says why. Esc closes the field and goes nowhere.
- A folder gone to by hand stays until the pane with the keyboard changes, or its folder does, or until the button back to this pane's folder, lit while the panel is elsewhere.
- Click a file to show it under the tree. The head's buttons copy its path, give it the whole panel and back, and close it. A binary file, one that is over 1 MiB or one that is gone says so in one line.
- Click the magnifier, or type, to find a file by name under the folder on show, all the way down, not only in the open folders. Every character typed has to be in a name, in that order, as in the transfer window's find. Enter shows the first file found, a click that one, and the folders down to it open in the tree. Esc empties the find and the tree is back.
- In a git repo the find goes through the files git knows or would add (`git ls-files`), elsewhere through what a walk of the folder finds, skipping `.git` and `node_modules`. Of a big tree it takes the first 5000 and says so. Where neither can be had, it goes through the files of the open folders and says so.
- Picking rows works as in the transfer window, in the tree and in the files found:
  - Click a row to pick it alone. The click also does what it did: it shows the file, or opens or closes the folder.
  - ⇧-click to pick every row on show from the last one clicked to this one. With ⌘ held too, they are added to what is picked.
  - ⌘-click (Ctrl-click on Linux and Windows) to pick one more row, or to let one go. Neither of these two clicks opens, closes or shows anything.
  - Hold a row and move down or up to sweep: every row from the held one to the pointer is picked, and nothing opens when it is let go.
  - Click the tree's empty part to let go of everything. Held there and moved up over the rows, it sweeps them from the last one.
  - A deleted file's row and the notes under a folder are not picked.
- Carry rows onto a terminal: their paths are pasted there, without Enter, in the order on show, each in single quotes when it has a space, and on Windows every one. A row moved sideways first is carried alone. A row that was picked before the press carries every picked row, whichever way it moves. A sweep from a row carries that row alone once the pointer leaves the panel.
- What is picked stays while its row is in the tree or among the files found. A read that no longer finds a row, a folder closed over it, or a find that no longer lists a file whose folder is closed lets that one go. Everything is let go when the panel goes to another folder.
- Drop files from outside Herdr on a folder's row to copy them into that folder, on a file's row to copy them into the folder it is in, and anywhere else on the tree to copy them into the folder on show. The copy is the transfer window's, with its pill in the bar. A drop replaces nothing: if a name is already there it copies nothing and says so. A folder is never copied into itself.
- Download what is on another machine to this computer, into its Downloads folder, in any of four ways:
  - Pick rows and click the download button in the head.
  - Hold rows, move them, and let them go on the head, which is drawn as the place for it meanwhile. A row that was picked brings every picked row. A row that was not comes alone: moved up or down first it sweeps, and once the pointer is on the head it is carried by itself, and the rows swept on the way are let go. Let go anywhere else in the panel, nothing is downloaded.
  - Click the download button in the head of the file on show, for that file alone, whatever is picked.
  - Choose Download in a row's menu, or in the menu of several picked rows.
- A folder comes with all that is in it. A picked file inside a picked folder comes once, with that folder.
- A download replaces nothing. A name that is already in the Downloads folder gets a number, as a browser gives one: `report.md` lands as `report (1).md`, the folder `build` as `build (1)`, and `logs.tar.gz` as `logs (1).tar.gz`. Two things of one name that come at once get a number each.
- What was picked is let go once its download has started. One that could not start says why in a notice, and its rows stay picked.
- A download is a copy like the transfer window's ("Moving files" below): it has a pill in that window's head, turns the ring around the bar's transfer button, and goes on when the panel closes and when Herdr quits. One that failed stays in that window's head.
- When a download ends, a notice says what came, from which machine, into which folder, and under which name when that is not its own. Click the notice to see the file in Finder (in Explorer on Windows, in the file manager on Linux).
- The Downloads folder is the one the system calls so: on Linux the one `xdg-user-dir` names, on Windows the one its shell knows as Downloads, else `Downloads` in home. It is made if it is not there.
- What is on this computer is not downloaded. There the panel has no download button, its menu no such row, and its head stays as it is while rows are held.
- After a click in the panel it has the keyboard. Letters start a find, `/` or `~` a path. Backspace with nothing found goes up a folder. The arrow keys walk the tree: right opens a folder or goes into it, left closes it or goes to the folder it is in, and Enter takes the row they are on, as a click does, or the first file found. The outline is where the keys are, and a press leaves it on its row. The arrows move it and leave what is picked alone. With ⇧, ↑ and ↓ also pick every row from the last one clicked to the outline. F5 reads everything again. Esc undoes one thing at a time: the path field, then the find, then the file on show, then what is picked, and nothing else.
- Click the read-again button, or press F5, to read every open folder and git's state at once. It turns while it reads.
- A folder the panel goes to is read at once, with git's state, whether Herdr's window is in front or not, and so is the folder on show when the panel comes back on show.
- It notices changes by itself: a watch on the folder on show, on this computer, and a look every 10 s while Herdr's window is in front, the panel on show. A copy that starts or ends is a change too.

**Changing files in the Files panel**

- Right-click a file's row, a folder's row, a file found by name, the tree's empty part or the way down for its menu ("Files panel" above). ↑ and ↓ move, and Enter or a click does what the row says. Esc, or a click beside the menu, closes it. On a Mac a Ctrl-click is a right-click.
- A right-click on a row that is not picked picks it alone. On one of several picked rows they stay picked, and the menu is about all of them, as in the transfer window: those the find hides and those past the rows drawn too, as the count in the head says. On the tree's empty part nothing stays picked, as at a left press there; on the way down what is picked stays.
- The menu is about the rows it opened on, by their paths: when the tree is read again meanwhile and rows move, it still acts on those. It closes when the panel goes to another folder, or out of sight.
- When it goes, the keyboard is back where it was as it opened: the panel's, its find field's, or the pane's. A click elsewhere that closed it leaves the keyboard where that click put it.
- New file and New folder put a field in the folder they make in: the folder of a file's row, the folder of a folder's row, else the folder on show. On several picked rows, the row right-clicked says which. That folder opens first, and the field has the keyboard. Enter makes it. Esc, Enter with nothing typed, or a click elsewhere gives up.
- A name with `/` in it (`notes/today.md`) makes the folders on the way that are not there. A path that leads out of the folder is refused: `..`, a leading `/`, a drive (`C:`), or `~` first. If what is at the end can't be made, the folders made on the way are taken away again.
- A new file or folder is then the row the arrows are on, in sight, with the folders down to it open.
- Rename turns the row's name into a field holding it, with the part before the last dot picked (the whole name of a folder). Enter renames. Esc, Enter on the name unchanged or with nothing typed gives up.
- Afterwards the tree is as it was but for the name: a folder that was open stays open, with what was open inside it, and a file on show stays on show under its new name.
- A name that is already there, or that can't be a name, leaves the field open in peach with a one-line notice, and nothing is made or renamed. On a Mac's or a Windows disk a new case of the same name (`readme.md` to `README.md`) is a rename, not a name already there.
- Delete takes two choices. The first turns its row red and says what the second will do. Moving off it with the arrows takes it back.
  - On this computer a file or a folder goes to the system's trash, where there is one that asks nobody anything: the Trash on a Mac (macOS 15 or later) and on Linux (gio), the Recycle Bin on Windows. It can be put back from there.
  - On another machine, or on a computer without such a trash, it is deleted for good, and the red row says so.
  - A link is removed as a link, and what it points at stays, wherever it is.
  - The row goes, and so does the preview of the file, or of a file inside the folder. What was open under the folder is forgotten, and what went is picked no more.
  - Several picked rows go in the same words and the same way as in the transfer window: each is looked at as the menu opens, the red row says what happens to all of them ("Again to move all 3 to the Trash"), a link is removed as a link, and one whose kind changed since is left as it is. A file inside a folder that goes with it goes with that folder. One notice afterwards says how many went, and why the first that did not.
- What a copy under way reads from or writes into is neither renamed nor removed. The red row says so before the second choice, and a notice says so after a rename.
- Copy paths, on several picked rows, puts every path on the clipboard, one a line. Copy path puts the whole path on the clipboard, as its system writes it. Copy relative path puts the way down from the folder on show. Show in Finder opens the folder with the row picked in it, or the folder on show itself for its own menu. Go into it does what a double-click on the folder does.
- While its script runs, a row is faint, turns in place of its icon, and takes no click and no menu.
- When something fails, one notice says why in the system's own words, and the folder is read again so the tree shows what is there. After every change the folder is read again at once.
- No key deletes or renames: F2 is the tab's rename, and nothing destructive comes from a single key, click, drag or drop.

**Moving files**

- The transfer button in the bar, or ⇧⌘T, opens the transfer window, and closes it when it is on show. Its left side opens at the shown tab's folder. Its right side opens where it was left. The first time, that is the home of the first other machine in reach when the left side is on this computer, and this computer's home otherwise.
- Click a machine's chip for its home, a tile for that place, a part of the way down to go back up, and its last part to read the folder again.
- The button left of the window's ×, or F5, reads both sides again in place: what is picked or found stays where its rows still are. It turns until both sides have answered.
- A folder opens by its chevron or a double-click.
- Click the box of the way down beside its parts to type a path, as in a file manager's address bar. The field holds the folder's whole path as that machine writes it, all of it picked. On Windows that is with its drive and `/`: `C:/Users/me`.
  - Enter goes there once that machine has read it. Meanwhile the side stays as it is.
  - A path starts with `/`, or with `~` for home on that machine. Anything else is taken from the folder on show, `..` included. Spaces around it, and one pair of quotes around it, are dropped.
  - On a Windows side a path may be written with either slash. It starts with a drive (`C:\Users`, `c:/work`), with `~`, with `/c/` for drive C as Git's sh writes it, or with a slash alone for the top of the drive on show. Another drive is reached by typing its path.
  - A file's path shows its folder, with that file picked alone and scrolled into sight. A find that would hide it goes, and when it would be past the 150 rows drawn, its name goes in the find box.
  - A path that can't be read leaves the side on its folder and the field open with what was typed, in peach, and a notice says why.
  - Esc closes the field and goes nowhere. So does a click on the side's list, the find box or the password field, which take the keyboard, and going to another folder or machine.
- Click the magnifier, or type, to find by name on that side. Every character typed has to be in a name, in that order and in any case, but not necessarily next to each other. A space parts words, which each have to be there.
  - The names found come best first: a word found whole beats scattered letters, then letters at the start of the name beat letters at the start of a word in it (after `.`, `-`, `_`, a space, or a capital after a small letter), which beat letters inside a word, then fewer and shorter gaps win, then the shorter name.
  - Enter takes the first row: a folder opens, and a file is picked alone.
  - The × empties the field. Going to another folder or machine empties it too, and reading the folder again keeps it.
  - Rows the find hides stay picked, and the arrow's number counts them. A ⇧-click range and a sweep take only the rows on show, in the order on show.
- A side draws its first 150 rows, or the first 150 found. The others are reached by name: the find box goes through every entry read. Rows past the 150 count as rows the find hides: picked, they stay picked, and a ⇧-click range or a sweep never takes them. Hover the count at the end of the way down for how to reach the rest.
- Typing while no field has the keyboard goes to the side under the pointer, else to the side clicked last, the left one at first. `/` or `~` starts a path there, and any other character a find, whose field then has the keyboard for the rest.
  - Backspace takes the last character off the find, or with none goes up a folder. At "/" or the top of a drive it does nothing. Enter takes the first row found.
  - Esc undoes one thing at a time: a path being typed, then the find of the side under the pointer, then the other side's, and then it closes the window. In a field, Esc ends only what that field is doing.
  - A click on a list's rows, or on its empty part, gives the window the keyboard back, so typing then finds on that side. What is typed in the password field stays there.
- Picking rows works as in a file manager:
  - Click a row to pick it alone.
  - ⇧-click to pick every row from the last one clicked to this one. With ⌘ held too, they are added to what is picked.
  - ⌘-click (Ctrl-click on Linux and Windows) to pick one more row, or to let one go.
  - Hold a row and move down or up the list to sweep: every row from the held one to the pointer is picked.
  - Click the one picked row, or the empty part of its list, to let go of everything.
  - A pick on one side lets go of what was picked on the other.
- Click the arrow to copy what is picked into the other side's folder. It is a copy: nothing is removed from where it was.
- Or carry the picked rows across: hold one of them, move to the other side and let go there. Let go on a folder's row there, they go into that folder. Let go anywhere else, nothing is copied.
- A row that is not picked is picked and carried by itself when the pointer moves sideways first. Moved down or up first, it sweeps, and once the pointer reaches the other side it is carried by itself: the rows swept on the way are let go. A sweep from the empty part of a list stays a sweep.
- When a picked name is already there, the first press turns the arrow and those rows red, and a second press within 3 s replaces them. Rows let go on the other side count as a press of the arrow.
- Rows let go on a folder's row are one gesture, and replace nothing. That folder is read first. If a name is already in it, or it can't be read, nothing is copied, a notice says why, and the rows stay picked.
- Drop files from outside Herdr (Finder) on a side to copy them into its folder, or on a folder's row to copy them into that folder. A drop replaces nothing: if a name is already there it copies nothing and says so.
- A folder is never copied into itself, nor into a folder inside it. On one machine, the arrow does nothing while the other side shows a picked folder or a folder inside one, and says so on hover. Carried rows and files dropped from this computer are refused the same way.
- A copy between two other machines passes through this computer, unless you give it a password. When one of the two can log in to the other with a password, the head shows a field beside the name of the machine whose password it asks for.
- One of the two is enough. The machine that can log in runs the copy either way: it sends its files to the other, or fetches the other's. The user it logs in as is written before the other machine's name. Hover the bolt for which machine logs in to which.
- Click the field and type the password. The arrow, or Enter in the field, then starts the copy on one of the two machines, and the files go directly to the other. Left empty, the copy passes through this computer.
- Which way a copy goes is on show. Before it starts, the badge at the arrow's foot is a laptop for through this computer, or a bolt for a direct copy. While it runs, its pill wears the same laptop or bolt. The notice it gives when it ends says "direct" or "through this computer".
- What the window learns about two machines is kept. Opened again, it shows the bolt and the field at once, and asks the machines again behind that when the answer is over five minutes old.
- The password is for that one copy. The field empties as the copy starts, and whenever it would be for another machine.
- A wrong password ends the copy, and it is not tried a second time.
- A pill that turns peach while its copy is under way is waiting for its password: click it and type it in Herdr's peek.
- A copy goes on when the window closes and when Herdr quits. When it ends a notice says how, and the folders on show are read again.
- A copy that failed stays in the head. Hover it for scp's last line, click it to dismiss it.
- Click a copy under way for Herdr's peek at its terminal: scp's own meter, and the way to end it.
- The window takes the keyboard when it opens, so nothing typed reaches the terminal behind it. Click a terminal to type there again.
- Drag the window by its head or by any spot that is not a control. Its ×, or Esc once there is nothing left to undo, closes it.

**Changing files in the transfer window**

- Right-click a row, the empty part of a list or the way down for the Files panel's menu, done on the machine that side shows. Its keys, its clicks and Esc are the panel's ("Changing files in the Files panel" above).
- A right-click on a row that is not picked picks it alone, and the other side lets go, as a click does. On one of several picked rows they stay picked, and the menu is about all of them, rows the find hides or past the 150 drawn included: Delete says how many. On the empty part of a list what is picked on that side is let go, as a left press there does; on the way down it stays.
- The menu's first row copies what is picked to the other side, as the arrow does, and is there only when the arrow would copy. It counts as a first press of the arrow: with a name already there it copies nothing, and the arrow turns red for a press of its own.
- Download, on a row of another machine or on several picked rows there, brings them into this computer's Downloads folder, as in the panel ("The Files panel" above), whatever the other side shows. To choose the folder they go to, show it on the other side and use the arrow.
- New file and New folder put the field on top of the list, and make in the folder that side shows, whatever row the menu opened on. A find there goes first. A name may hold folders on the way, as in the panel. What was made in that folder, the thing or the first folder on the way, is then picked alone and scrolled into sight.
- Rename turns the row's name into a field, with the part before the last dot picked. The new name is then picked alone and in sight.
- Delete takes two choices, and goes where the panel's does: to this computer's trash where it has one, for good elsewhere. For several, each is looked at as the menu opens, a link is removed as a link, and one whose kind changed since is left as it is. One notice afterwards says how many went, and why the first that did not.
- After every change the side is read again in place, keeping what is picked as far as it is still there. So is the other side when it shows the same folder of the same machine. One on a folder inside something renamed follows it to its new name, and one inside something removed is read again and says it can't be.
- While its script runs a row takes no click, no menu and no drop, and neither do the other side's rows inside it.
- Nothing a copy under way reads from or writes into is renamed or removed. Delete's red row says so, and a rename says it in a notice.
- The menu closes when its side goes to another folder or machine, when a copy or a drag starts, and when the window closes.
- A name field has the keyboard: letters, `/` and Backspace go into it, not to the window, and Esc closes the field and nothing else. When the menu goes the window takes the keyboard back, unless a click elsewhere took it.

## Built from

**Layout**

- `layouts/glyph.json`, with `layouts/glyph.svg` as the layout picker's thumbnail.
- Root: a row with `"titlebar": "none"`, `"traffic_lights": [14, 14]`, `"theme": "glyph"`, `"background": "canvas"`, `"terminal_padding": [12, 10]`.
- `sidebar`: a block, 256px, min 120, max 420, the mod with `{ "role": "rail" }`.
- `work`: a column that doesn't resize.
  - `bar`: a block, 42px, `window_drag`, the mod with `{ "role": "bar" }`.
  - `body`: a row, padding 8, gap 8.
    - `main`: a block with `{ "tab": "active" }`. Pane frames: gap 8, radius 12, `lone: true`, header 28px on top, always shown, the mod with `{ "role": "pane" }`.
    - `panel`: a hidden column, 368px (280 to 900), holding the stack `panel-body`: `files`, the mod with `{ "role": "files" }`, and Herdr's `changes`.

**Theme**

`themes/glyph.json` is Catppuccin Mocha. The layout's root names it, so copy it to `themes/` with the layout. The mod asks `theme()` for its colors by name. Fixed in code are the six project hues, the `#11111b` ink on filled tiles and badges, and the terminal logo's `#4ec95f` when no shell is open to ask.

**Mod**

- `mods/glyph/`, whose `mod.json` is `{ "place": "none", "title": "Glyph" }`.
- `main.js` picks a part from `props().role`: `rail.js`, `bar.js`, `pane.js`, `files.js` (the Files panel), `menu.js` (a popup the mod opens for a tab), `filemenu.js` (the right-click menu of the Files panel and of the transfer window, and the scripts its rows run), `goto.js` (the Go-to list, a popup the bar opens), `wants.js` (the list of the tabs that need you or that finished, a popup the bell and the tick open), `history.js` (the list of closed projects, a popup the rail and the bar open), `awake.js` (the popup the cup in the bar opens, and the heartbeat the bar runs to keep this computer awake), `usage.js` (the popup the usage pill or its key opens, what the pill shows, and the reading of each machine's usage records that the bar runs) or `blank.js` (a project's empty page, as a tab's only pane).
- A part's repeating timers end with its copy: `main.js` ends them when Herdr calls the copy's `close()`, as a popup closes or another layout is shown (`repeat()` in `data.js`). The transfer window's are its own, and the popups of `awake.js` and `usage.js` end their two themselves as they go.
- `data.js` shapes Herdr's lists into machines, projects and tabs. `ui.js` draws the tile, the orb, the bead and the icon button.
- `machines.js` handles reconnects and opens the two machine dialogs. The [install steps](../README.md#installing-a-look) link local copies of Herdr's Settings and Add a machine through `screens.js`. Without that step, or if the tool cannot match the installed screens, Glyph opens Herdr's original dialogs. Herdr's own menu and palette still open the originals.
- `transfer.js` is the transfer window, opened as a Herdr window overlay with props `{ "role": "transfer" }`. `copy.js` reads folders, starts, lists and ends copies, and finds out whether one machine can log in to another. `find.js` matches names against what is typed in a find box, and ranks them. `download.js` finds this computer's Downloads folder and the names that are free in it, and starts the copies of a download.
- `fonts/`: Nunito Sans SemiBold and Bold, for Linux and Windows, as they come from `github.com/googlefonts/NunitoSans`, with their license beside them (`OFL.txt`, the SIL Open Font License).
- `icons/`: 45 SVGs on a 24px grid with round strokes, drawn in `currentColor`. Program logos are Herdr's own, from `icons/` in Herdr's home (`~/.config/herdr-app`).

**From Herdr**

- Reads: `spaces`, `panes`, `terminals`, `agents`, `machines`, `focused`, `layout`, `window`, `settings`, `keys`, `updates`, `theme`, `props`, `knownAgents`, `checking`.
- Calls: `run`, `hc`, `exec`, `readTextFile`, `watchFolder`, `openOverlay`, `closeOverlay`, `nextCommand`, `notify`, `shared`, `setShared`, `setAgentOrder`, `setBadge`, and the clipboard (`cx.write_to_clipboard`).
- Shared values: `space.colors` (the hues, shared with Herdr's Spaces list), `glyph.machines` (the order of the machines, as the rail's drag left them), `new-menu.agents` (read: the agents each machine can start, as Herdr's `new-menu` mod keeps them, for the launchers and the start keys before `knownAgents` has answered), `glyph.blank` (the name and folder an empty project's page shows, noted while its last tab is still there), `glyph.shut` (a close asked of the bar), `glyph.copies` (the copies under way and the ones that failed), `glyph.side` (where the transfer window's right side was left), `glyph.routes` (what was last learned of the direct way between two machines), `glyph.history` (the projects that were closed, the last one first), `glyph.awake` (how this computer is kept awake: `off`, `agent` or `on`, and off when unset), `glyph.usage.timeFormat` (the reset timer format).
- Kept in the rail's `localStorage`: `seen` (since when each tab has rested), `folded` (the folded machines) and `tucked` (the folded projects). Kept in the bar's: `notes` (what each open project would be listed as if it closed now). Each place the layout puts the mod is a copy with a `localStorage` of its own.
- Commands: `tab.select`, `tab.new`, `tab.close`, `tab.settle`, `tab.move`, `tab.next`, `tab.prev`, `space.select`, `space.new`, `space.move`, `pane.focus`, `pane.split`, `pane.zoom`, `pane.close`, `terminal.peek`, `terminal.park`, `overlay.close`, `mod.open`, `layout.resize`, `layout.select`, `layout.show`, `layout.hide`, `app.settings`, `window.minimize`, `window.maximize`, `window.close`.
- Herdr's own mods, opened as they are: `menu` (the project menu), `prompt` (rename), `new-menu`, `changes`.
- `setAgentOrder` follows the rail, so `agent.next` and `agent.prev` walk it top to bottom.

**Programs**

- The rail runs `hc machine ls --json` every 20 s, to learn of machines without projects and of those that need a login. The transfer window does too while it is open, for how ssh reaches each machine.
- A manual reconnect sends `machine.connect` with the saved machine's name to `hc connect` on this computer, through `sh` on a Mac or Linux and PowerShell on Windows. It needs `hc` on the PATH.
- Marking finished tabs as read runs `hc label <terminal> herdr.seen=<turn>` for each of their agents that finished, sub-agents included, and `hc get <terminal> --json` first for one whose turn Herdr's listing lacks.
- The bell's and the tick's lists run `hc get <terminal> --json` on a row's agent when Herdr has no time for its tab, once for each row.
- The rail runs `whoami` on every other machine in reach every 10 s, through Herdr's `exec`, and times it. It goes over the connection Herdr keeps to that machine.
- While this computer is to be kept awake, the bar runs a program on it through Herdr's `exec` that holds it awake for 120 s and then ends, and the next one 60 s after that one started:
  - On a Mac, `caffeinate -i -t 120`.
  - On Linux, `gnome-session-inhibit --inhibit suspend --reason "Glyph keeps this computer awake" sleep 120`, and when that one does not hold, `systemd-inhibit --what=idle --who=Herdr "--why=Glyph keeps this computer awake" sleep 120`.
  - On Windows, `powershell -NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand` with a script that calls `SetThreadExecutionState` with `ES_CONTINUOUS | ES_SYSTEM_REQUIRED` and sleeps 120 s. The script is written out in `awake.js`.
- Once a minute the bar runs `sh -c <reader> glyph` on this computer and on every other machine in reach, through Herdr's `exec`. It prints `~/.cache/glyph/claude-status.json`, `~/.cache/ccstatusline/usage.json`, and of the newest of Codex's session files from the last 8 days that has any (`${CODEX_HOME:-~/.codex}/sessions`, the 5 newest looked at, the last 4 MB of each) the last 40 lines that hold `"rate_limits":{`, each after a line that says what it is and how old its file is. A Codex record's line also has the `creator_account_id` from the first line of its session file. Then it prints whose each agent's login is, an email and an id: the `emailAddress` and `organizationUuid` that follow `"oauthAccount"` in `${CLAUDE_CONFIG_DIR:-~}/.claude.json`, and the `email` and `chatgpt_account_id` claims of the ID token in `${CODEX_HOME:-~/.codex}/auth.json`. It cuts that token's middle part out with `sed`, decodes it with `base64`, and prints those two values and nothing else of the file. Where a machine has no `sh` it runs `powershell -NoProfile -NonInteractive -Command` with a script that prints the same. Both scripts are written out in `usage.js`.
- When Claude Code is to be asked on a machine, the reader is given `ask` and then, after the files, runs the `claude` on the PATH, else the first of `~/.local/bin/claude`, `~/.claude/local/claude`, `/opt/homebrew/bin/claude` and `/usr/local/bin/claude`, as `claude -p /usage --output-format stream-json --verbose --model haiku --settings '{"disableAllHooks":true}' --strict-mcp-config --no-session-persistence < /dev/null`, and prints the last line of its answer that holds `"usage_report"`:
  - `-p /usage` asks Claude Code's own command in print mode, which it answers itself, and `--output-format stream-json` with `--verbose` is the output that holds that answer.
  - `--settings '{"disableAllHooks":true}'` runs none of the person's hooks, `--strict-mcp-config` starts none of their MCP servers, and `--no-session-persistence` leaves no session file.
  - `< /dev/null` gives it nothing to read, without which it waits 3 s for input.
  - `--model haiku` names the cheapest model, should a version ever take the words for a prompt.
- The bar runs [`agy usage --json`](https://antigravity.google/docs/cli/commands/usage/) through `sh`, or PowerShell where there is no `sh`. It looks on the PATH first, then in `~/.local/bin/agy` or on Windows in `%LOCALAPPDATA%\agy\bin\agy.exe`. The command needs Antigravity CLI 1.5.22 or later and is unavailable when signed in with a Gemini API key.
- As it opens, the usage popup reads `mods/cswap/mod.json` in the app's home with `readTextFile`, only to learn whether that mod is installed. It opens the mod with `openOverlay({ mod: "cswap", kind: "popup", width: 360 })`, at the place its own popup had, worked out for that width.
- The transfer window lists a folder by running `sh` on the machine that side shows, through Herdr's `exec`: a loop over the folder's names and `ls -lnA` for the sizes. It lists a folder's row the same way when rows or files are let go on it, and a path typed in a side's path field, which may be a file's.
- A copy is `scp -3 -r -o BatchMode=yes -o ConnectTimeout=20`, started on this computer with `hc run --bg --no-parent --no-notify --label glyph.copy=1`. Between two folders of a Windows computer it is `cp -R`, run the same way by that computer's `sh`. The window reads its screen with `hc read`. When it ends the bar asks how with `hc get`, reads scp's last lines if it failed, and removes the terminal with `hc rm`.
- Before a download the mod asks this computer, through Herdr's `exec`, for its Downloads folder and which of the names that would come are already in it:
  - On a Mac and on Linux, `sh -c` with a script that asks `xdg-user-dir DOWNLOAD` where that program is, takes `Downloads` in home when it names none, makes the folder with `mkdir -p`, and tests each name with `[ -e ]` and `[ -L ]`.
  - On Windows, `powershell -NoProfile -NonInteractive -Command` with a script that asks the shell for `shell:Downloads`, takes `Downloads` in home when it names none, makes the folder with .NET's `CreateDirectory`, and tests each name with `File.Exists` and `Directory.Exists`.
  - The names are in the script, as a path is in the reader's. A long list is asked in several runs, as the menu's scripts are.
- A download is then the copy above, from the machine the files are on into that folder. What lands under a number is a copy of its own, whose last argument is the folder and the new name in place of the folder alone.
- A click on a download's notice runs what Show in Finder runs (below), on what the download brought.
- With two other machines on the sides, the window finds out whether one can log in to the other:
  - On this computer it runs `ssh -G` for how ssh reaches each machine (user, name, port), `ssh-keygen -F` for the host key on record here, and `getent hosts` or `dscacheutil` for the address behind the name.
  - On each of the two, through Herdr's `exec`, it runs `ssh -V` and one `ssh` to the other with no key, no agent and no password. That attempt is refused, and the refusal says whether the other machine was reached and takes passwords.
- A direct copy is `scp -r` started on one of the two machines with `hc run --on <machine>` and the same labels. It is given `-F none`, `PubkeyAuthentication=no`, `IdentityAgent=none`, `ControlMaster=no`, `NumberOfPasswordPrompts=1`, and `KnownHostsCommand=/bin/echo * <key>` with empty known-hosts files, so it reads none of that machine's ssh settings and accepts only the host key this computer has on record.
- The window types the password into that scp's prompt with `hc send`, and ends a copy whose login was refused with `hc kill`.
- The Files panel reads a folder with the reader the transfer window uses, through Herdr's `exec` on the machine on show. On a Windows computer or machine without `sh` it runs `powershell -NoProfile -NonInteractive -Command` with a script that prints the folder the same way.
- Every git it runs starts with `--no-optional-locks -c core.fsmonitor=false`, in the folder on show. For git's state that is `rev-parse --show-prefix`, then `status --porcelain=v1 -z --no-renames --untracked-files=all -- .`. Its find runs `ls-files -z --cached --others --exclude-standard`, else `find . -name .git -prune -o -name node_modules -prune -o -type f -print | head -n 5001` through `sh`.
- It reads a file on show with Herdr's `readTextFile`, and watches the folder on show with `watchFolder`.
- Its menu, and the transfer window's, changes files with a script run through Herdr's `exec` on the machine on show: `sh -c` on a Unix machine, and `powershell -NoProfile -NonInteractive -Command` on a Windows one, whether it has Git's sh or not. The folder on show and the way down are set inside the script. Before Delete's words show, a script looks at what the row is now.
  - Several things are looked at, and removed, by one script for all of them, which answers for each. A long list is cut into runs that each fit in one command line: a script holds at most 60000 bytes for `sh` (Linux takes an argument of 128 KiB) and 24000 characters for PowerShell (Windows takes a command line of 32767).
  - Before renaming or removing, the transfer window asks hc what each copy under way reads (`hc get <copy> --json`, its scp's arguments).
  - In `sh`: `mkdir` for each folder on the way, `: >` with `set -C` for a file, `mv` for a rename, `rm` or `rm -r` for good, `/usr/bin/trash -s` on a Mac and `gio trash` on Linux.
  - In PowerShell: .NET's `CreateDirectory`, `File.Open` with `CreateNew`, `File.Move` and `Directory.Move`, `File.Delete` and `Directory.Delete`, and for the Recycle Bin `Microsoft.VisualBasic.FileIO.FileSystem`'s `DeleteFile` and `DeleteDirectory`, after which it reads the bin's own record of what it took.
- On this computer it asks once which of `/usr/bin/trash`, `gio`, `gdbus` and `xdg-open` there are. Show in Finder runs `open -R` on a Mac, asks the file manager on the session's bus with `gdbus` on Linux (`org.freedesktop.FileManager1`), else runs `xdg-open` on the folder, and on Windows asks the running Explorer through its `Shell.Application` object.
- The mod opens no connection of its own. scp connects to your machines over ssh with your keys, and reads and writes the files you pick. In a direct copy, scp on one of your machines connects to the other with the password you typed. Besides that the mod reads the names and sizes in the folders you browse, the host keys in your known-hosts files, the usage records above on each machine, Claude Code's settings file and Codex's login file there for whose the account is ("Plan usage" under "Watch out"), and no other file outside Herdr's home.
- The password is kept in the window's memory until scp's last prompt has it, or the window closes. It is in no shared value, no `localStorage` and no file.

**Keys**

`keys.json` holds a `layout:glyph` section. Each action is a command the bar waits for with `nextCommand()`: `rename`, `new`, `new-<key>` for any agent key in Herdr's program table, `close`, `close-pane`, `transfer`, `settings`, `goto`, `history`, `awake`, `usage`.

Each command has a key for macOS and one for Linux and Windows. Where glyph takes one of Herdr's own keys, it is for the command that does that job in glyph.

| Command | macOS | Linux and Windows | In place of Herdr's |
| --- | --- | --- | --- |
| `rename` | F2 | F2 | `tab.rename` |
| `new` (a shell) | ⌘T | Ctrl+Shift+T | `tab.new` |
| `new-claude` | ⇧⌘C | Ctrl+Shift+A | |
| `new-codex` | ⇧⌘O | Ctrl+Shift+D | |
| `close` | ⌘W | Ctrl+Shift+W | `tab.close` |
| `close-pane` | ⇧⌘W | Ctrl+Shift+X | `pane.close` |
| `transfer` | ⇧⌘T | Ctrl+Shift+R | |
| `settings` | ⌘, | Ctrl+, | `app.settings` |
| `goto` | ⌘P | Ctrl+Shift+K | `mod.open:picker` |
| `history` | ⌘Y | Ctrl+Shift+H | |
| `awake` | ⇧⌘S | Ctrl+Shift+S | |
| `usage` | ⇧⌘M | Ctrl+Shift+M | |

Seven more commands have no key.

- `machines` opens Settings at Machines. A reconnect warning uses it.
- `add-machine` opens Add a machine.
- `transfer-show`, which a copy's notice sends when it is clicked. It opens the transfer window and leaves an open one alone.
- `landed-<n>`, which a download's notice sends when it is clicked. It shows what that download brought in the system's file manager. The number is the notice's own.
- `awake-on`, `awake-agent` and `awake-off`. Each sets that way of keeping this computer awake without the popup, for `herdr-app do` or a key you bind yourself.

## Watch out

**Drawing**

- Herdr's UI font has one weight, so bold does nothing. Letters that must be bold use Avenir Next on a Mac, which every Mac has. Linux and Windows have no such face in common, so there the mod names Nunito Sans, which it brings in `fonts/`.
- Herdr loads a mod's fonts when it starts and at the next change of look. By its manual, switching layouts switches the look. Until then a glyph that was just put in place draws those letters in Herdr's own font, in one weight.
- Herdr can't say which system it is on while a mod loads, so the mod asks before every draw and names the Mac's face until it knows.
- A mod can't measure text. The bar finds the width its tabs share with a table of Geist's letter widths (`ADVANCE` in `ui.js`), which runs a few pixels wide, never narrow. The tab menu is opened as wide as its longest row by the same table, since a key spelled for Linux and Windows (`Ctrl+Shift+W`) is longer than a Mac's (`⌘W`).
- The bar takes the measured room of its tabs to be in the window's pixels, and divides it by Herdr's zoom, as it does with its tabs' widths.
- There is no z-order. The dragged tab is a copy drawn last, and the original keeps its place at zero opacity.
- A slide is tied to its element's id. While a drag lasts every tab gets an id unique to that drag, so each drag starts its slides from rest.
- An element hears a release only over itself. A dragged tab lands 400 ms after the pointer leaves the bar unless it comes back, and any later press drops a drag whose release was missed.

**Closing**

- Herdr closes a project with its last tab and shows another project. The empty page is a tab whose only pane is the mod, which is there before the last tab goes. The rail and bar must not count it as a tab.
- With no terminal left, Herdr calls a project after the folder it was made in and starts new tabs there. The page's name and folder come from `glyph.blank`, which the bar keeps current while the project on show has one tab.
- A mod is not told that a program is about to exit. So while the project on show has one tab, the bar keeps a page standing by behind it. The page is made with `focus: false`, which neither shows it nor takes the keyboard, and put away with `tab.settle`, so stepping through the tabs skips it. When the tab ends, the page is the tab Herdr has left to show, and the project stays.
- A look is the bar reading from Herdr what is on show. One follows each draw of the bar, and with nothing drawn the bar still looks about once a second.
- The bar asks for that page at the second look that finds the project on show, within a quarter of a second. A project Herdr shows only for a moment, after another one closed, gets none: the bar moves the window on from it.
- The page that stands by is a tab like any other to Herdr, and the only hidden one there is: it goes when its project gets a second tab, and when another project is shown. Until then another layout, Herdr's own picker, and Herdr on another computer that shows the same machine list it as one more tab, whose pane is empty. A tab is put away on one screen only.
- A bar closes every page it finds in a project it is not showing. So Herdr on another computer, with glyph on show there, closes the page that stands by here. When a page goes that this bar did not close, it waits a minute before it asks for another.
- A last tab that ends by itself still takes its project with it in two cases. One is the last tab of a project that is not on show, which changes nothing on screen. The other is a tab that ends within a moment of becoming the only tab on show, before the page is there. The project on show then closes as it does from Herdr's own menu.
- `focus: false` came with herdr-app 0.1.16, so the page that stands by needs that version or a later one.
- A tab whose panes aren't known yet counts as more than a shell.
- Showing a tab also shows its project, so the bar never selects a tab in a project that isn't on show, except to move there.
- When the shown project closes, Herdr shows the next one in its list, on the tab it was last left on. After a machine's last project, that can be a project on another machine. The bar selects the tab its own rule gives ("Closing" under "How it behaves"): before the page goes for ⌘W on a page, and just after for a close from Herdr's own menu, or for a last tab that ended by itself with no page behind it. A project that is only missing because its machine went out of reach is left alone.
- For a close that is not the bar's own, the window is on Herdr's choice for a moment before the bar moves it. After a machine's last project, that moment can show another machine's project.
- The rule passes over a project left with only its empty page, since that one closes once another project is on show.
- Every close ends in the bar's `shut()`, because a last tab hands over to its page first, and waits for one that is not there yet. The menu and the pane header ask through `glyph.shut`, since copies of a mod share code but not state.
- The bar keeps the order the last 100 tabs were used in, one list for all projects, in memory only, so it starts empty with the layout. A stay on a tab runs from the look that first finds it on show to the look that finds another. A change of tab on screen has Herdr draw the bar, and a look follows the draw at once. While the window is not on screen Herdr draws nothing, and the bar looks only about once a second (its timer, below), so a stay is known only to about a second then.
- A tab is new to the bar when the last look did not list it, with the same project on show. Tabs opened between two looks are first seen together, and count from left to right, since Herdr opens each right after the shown one. A tab made out of sight (`focus: false`) is listed before it is shown, so it waits its second like any other.
- When the shown tab ends by itself, Herdr shows the tab after it, and the bar's next look shows the one used last before it. For that moment the window is on Herdr's choice. A close of the bar's own is not followed up: the bar notes the shown tab it last closed after showing another.
- Herdr does not tell a mod which overlays are open. The bar knows a peek by what has the keyboard: a terminal, and no pane (`focused()`). It closes the peek with `overlay.close`, which closes the top dialog or popup. With a menu open over the peek that would be the menu, which was not tried.
- The bar runs its follow-up commands from a 120 ms timer, not from `render`. With nothing drawn it still looks about once a second.
- An error inside the loop around `nextCommand()` would end every key. The loop catches it and posts a notice.

**Sub-agents**

- Only terminals get rows. A helper that runs inside its agent's own process, such as Claude Code's Agent tool, is not a terminal, and Herdr reports nothing about it.
- A row lasts as long as its terminal. A program an agent runs through `hc run` and waits for has a row until it exits, so rows come and go.
- A sub-agent that was given a pane (`terminal.keep`, or keep in the peek) is a pane like any other and has no row. What it started is listed under the tab that holds its pane.
- Closing such a pane, or its tab, from glyph puts it back with `terminal.park`, which takes its pane away and leaves it running. Herdr does that once the sub-agent's machine has answered, so the tab goes a moment after the press. It goes back only while an agent above it, however far up, still has a pane and every one between is running, since only then does a row show it. Otherwise it ends as any pane's terminal does, and so it does when it was kept beside the agent that started it and that tab closes. Herdr's own right-click menu on a terminal closes it for good.
- The peek connects to a sub-agent's terminal each time it opens, and lets go when it closes. hc sizes a terminal to whoever views it and puts it back to 200×120 when nobody does, so the sub-agent is resized as the peek opens and again as it closes. Claude Code draws its whole conversation again at a resize, so a peek at one plays it from the start. A sub-agent kept as a pane stays connected, at its pane's size, as every tab's terminal does.
- The rail keeps times for tabs only, so a resting sub-agent does not fade by age as a tab does. It is dim at once.
- Herdr gives a tab the state of the agents in its panes only, and posts no notice for a sub-agent, which reports to the agent that started it. glyph does the same. A sub-agent that needs you, one stopped at a usage limit among them, shows it on its own row and as the dot on its tab's orb. Its tab keeps its own agent's state, and the bell, its list and the Dock badge leave it out.

**The status line**

- A tab with no agent in it, such as a plain shell, has no state and no bead. Sub-agents have none either, and leave their tab's bead as it is. With no bead at all the rail has no status line on top, and a folded machine or project shows a hairline.
- Only what is placed by hand can slide, so the beads are not laid out by Herdr: the rail gives each its left edge and its width. For that it has to know how wide the line is. On top that is the rail's width less the margins. A folded machine's line gets what its name and bars leave, which the rail estimates for the first frame and then measures.
- What was measured holds for the rail's width it was measured at. After a resize the rail goes by the estimate again until Herdr has laid the line out.
- The rail takes a measured width to be in the window's pixels and divides it by Herdr's zoom, as the bar does with its tabs' widths. At zoom 1.2 a folded machine's line was as wide as its room.
- A slide belongs to a bead's id, which names its line and its tab. A line that has just changed its width is drawn in place, with no slide.
- There is no z-order, so the beads are drawn last to first: the ones that need you are on top.
- Herdr styles the element under the pointer, not another one. To light a row for its bead, the rail keeps which tab the pointer is on, and is drawn again each time that changes. Slides, turning arcs and pulses go on through that.
- Herdr cuts a child to its parent's box, not to its round ends. So the glint is 1px short of its bead above and below: at the bead's own height it squared the ends off.
- On a line whose working and idle beads are under 4px wide a glint has no room: there a working bead pulses instead, down to 60%, once every 1.3 s.
- The line has no words of its own. How many tabs need you and how many have finished is on the bell and the tick in the bar.

**Folding**

- Going to a tab inside a folded project does not unfold it. The project's tile is filled and its row has the 3px bar, and the tab's own row stays out of sight: the mark under its bead says which tab it is. Inside a folded machine, the machine's name turns as bright as the shown project's.
- A press anywhere from the rail's edge to the far side of a project's tile folds: the margin with the chevron is 13px wide, the tile 36px.
- The rail narrower than 200px has no names. An open project is shown there by one of its tabs' logos, and a folded one by a bead of its status line, which is as tall as the tile there.
- A project showing its empty page has no tab to fold, and no chevron. Its tile shows the project, as its name does.
- A project's fold is kept by its id. It is forgotten at the next fold after the project has closed, but not while a machine is out of reach: that machine's projects are only missing.

**Moving projects, machines and tabs**

- Herdr moves a tab only among its project's tabs (`tab.move`), and has no command that moves one to another project.
- Herdr keeps a machine's projects together and moves one only among them (`space.move`). It lists this computer first and the other machines by name, and has no command that changes that. So glyph keeps an order of machines of its own, in the shared value `glyph.machines`. Herdr's own Spaces list and `space.next` and `space.prev` keep Herdr's order.
- A moved machine takes its place among all the machines, those with nothing running included, so a machine in the row of dashed pills comes back to the same place when it gets a project.
- An element hears a release only over itself, so the whole rail listens for it. A drag whose pointer left the rail lands where the line was 400 ms later, unless the pointer comes back. A press or a drag that hears no move for 15 s is let go, and so is one whose list changes under it, as when a project closes: what was dragged stays where it was.
- Herdr may tell the element that was pressed of its click before or after the rail hears the release. So for 300 ms after a drag ends, no click in the rail counts.
- A project or a tab on another machine takes a moment to move. The line stays until it is there, at most 2 s.
- The rail does not scroll by itself during a drag. While something is dragged, the rail shows no hover words.

**A machine's bars**

- The time is longer than a network ping to the same machine. It is how long a program that does nothing takes to come back through Herdr's connection to that machine: the trip there and back, and some tens of milliseconds for Herdr to start the program there.
- The time is written to the millisecond under 100 ms and to 10 ms above. Since two answers have to agree, the bars trail a change by 10 to 20 s.
- A machine that is still being asked is not asked again, and an answer is given up on after 5 s.
- The program is `whoami`, which macOS, Linux and Windows all have, and nothing is done with what it prints. A program a machine lacks can't start there, and that counts as no answer: `true`, which the rail ran before, is no program on Windows: a Windows machine refused it, and answered `whoami`.
- Under `herdr-app check` the rail asks no machine anything.

**The Dock badge**

- The badge is the app's, not the layout's: Herdr has one, and the last mod to set it wins. Another mod that sets one would take turns with glyph's.
- The system draws every badge red, so only tabs that are blocked are counted. A number that mixed in the done ones would not say whether anything waits for you.
- The bar sets the badge when the number changes, not at every look, and takes it off as it goes: when another layout is shown, and when Herdr loads the mod again.
- When Herdr loads the mod again, the bar that goes may take the badge off after the new bar has put it on. So a bar says its number once more two seconds after it started.
- Only macOS shows a badge. On Linux and Windows Herdr takes the call and does nothing, so the bar makes it on every system: nothing shows there, and nothing fails. `setBadge` came with herdr-app 0.1.16. Under `herdr-app check` the bar sets none.
- The badge does not outlive Herdr, and a bar that starts says its number, or none, at its first look.

**Go-to list**

- Herdr's own picker lists an unnamed tab by its number, so the bar opens the mod's list instead. ⌘P reaches it only through the `layout:glyph` keys. Without them ⌘P still opens Herdr's picker.
- The popup is only as tall as what it holds, and a scrolling area holds nothing by itself. The list's height is the sum of its rows and of the room between them, up to 520px.
- The list keeps the picked row in sight by its place among the list's own children, so a project's block is not an element: every row is a child of the list. Each tab's row draws its own piece of its project's line. The pieces meet because a row's 31px include the 1px that parts it from the row above.
- Copies of a mod share its modules. The list notes its overlay in a variable of `data.js` when it starts and clears it when Herdr calls its `close()`. That is how the bar knows to close the list when asked for it again.
- It lists tabs only: no sub-agents, and none of the rows Herdr's picker has for a new tab or a new project.

**The bell's and the tick's lists**

- Herdr closes a popup at any press beside it, a press on the pill that opened it too. So the bar notes at the press whether that pill's list was on show, and the click that follows opens a list only when it was not. A list that went less than 0.4 s before the press counts as on show, unless it closed itself.
- A click does not tell a mod where it was, so the list opens centered on where the press was, as far below the window's top as the Go-to list. Herdr moves a popup to fit the window, 8px clear of its edges, so near the right edge the list ends 8px from it.
- That place is given in the window's pixels, which Herdr's zoom makes larger, so the bar multiplies by the zoom.
- The list looks four times a second whether any tab is left in it, and closes once none is.
- Herdr's own tab times start empty when the app starts. For a tab that has been in its state since before that, the list asks herdr-core when the tab's agent last changed state (`status_ms` in `hc get`), once for each row. A row whose agent can't be asked, or has changed state since, has no time.
- It lists tabs, as the bell and the tick count them. A sub-agent that needs you is not listed, and neither is its tab for it ("Sub-agents" above).
- Herdr has no command that marks an agent as read. Each Herdr writes a label on an agent's terminal, `herdr.seen`, with herdr-core's count of the times that agent stopped working (its turn) once someone has looked at it, and calls an agent that rests "done" while its turn is past that label (`docs/labels.md` in herdr-app's source). A row's tick and the head's two write that label as Herdr would, so the agents are read on every Herdr that shows them, a phone's too. They only raise a label, and leave an agent that works or needs you alone.
- An agent that finishes again after that is "done" once more: its turn has gone past the label.
- A sub-agent makes no tab finished. Both buttons still mark the finished sub-agents of their tabs read, since Herdr's own lists show them as finished.
- A row leaves once Herdr has heard of the label, not at the press. Until then its tick is grey and a press on it does nothing. A tab still in the list 2.5 s after it was marked, as when its agent finished again meanwhile, has its tick back.

**Closed projects**

- Herdr does not tell a mod that a project closes. The bar looks at Herdr's list of projects once a second and notes, for each project that has tabs, what its row would say. A project that is gone from Herdr's list has closed, and its note becomes its row.
- Only the bar looks, so only while this layout is on show. A project closed under another layout is found closed when glyph shows again, and the time on its row counts from then.
- A project whose machine goes out of reach is only missing, and gets no row. It gets one if it is gone when the machine is back.
- A project on a machine that Herdr was told to forget (`hc machine rm`) gets no row.
- Herdr keeps a list of its own, the name and folder of each closed project, which it shows nowhere and a mod can't read. glyph's list is its own, in the shared value `glyph.history` on this computer. Herdr on another computer has another list.
- The list holds the names and folders of your projects. It is in Herdr's `shared.json` on this computer and goes nowhere else.
- The agents on a row are those the project's tabs ran while the bar looked, as far as Herdr calls a tab's program an agent. A shell or any other program is not noted. An agent whose tabs were closed before the project was stays on the row.
- The note of a project made where a closed one was, on its machine, in its folder and under its name, starts from that one's row (`former()` in data.js). So the agents it ran stay on it: one opened again with a plain shell and closed again still opens with its agent.
- The list asks Herdr for a project with one tab. A project that had five comes back with one. The others are started as any tab is: by a logo in the bar's dashed pill, or by its key.
- The agent is started the way its machine starts it now. One that was taken off the machine since is passed over for the next agent the project ran, else for a plain shell. On a machine that has not said yet what it can start, the project opens once it has.
- A project nobody named is called after its folder again, as Herdr names any project. Its hue comes back because glyph gives a project made in a closed one's folder, on its machine, the hue that one had.
- A folder is kept without the slash it ends in, but a root keeps its own (`/`, `C:\`): on Windows `C:` alone is that drive's current folder, and a project opened there would start somewhere else.
- A row goes once the bar finds a project by that name, in that folder, on that machine, which takes a second or so.
- Where a folder is gone, Herdr can't start a terminal in it and says so in a notice of its own, and the row stays. This is from Herdr's source, and was not tried.
- A popup opened at the pointer stands where the pointer was, moved to fit the window. Opened from the rail's foot, the list is over the foot and the rows above it.

**Keeping this computer awake**

- A mod can't end a program it started with Herdr's `exec`, so glyph starts nothing that could outlive the wish. Each hold ends by itself after 120 s. While this computer is to be kept awake, the bar starts the next hold 60 s after the last one started, so two overlap and no gap is left. Once it is not to be kept awake, nothing more starts, and the last hold runs out.
- Only the bar starts holds, so this computer is kept awake only while glyph is the layout on show. A bar that goes, when Herdr quits, another layout is shown or Herdr loads the mod again, starts no more, and a hold it started runs out its time on its own, as one did on Windows after the app closed. Where Herdr runs as a systemd unit on Linux, stopping the unit ends a hold at once, as it ends every process in the unit. Another layout taking the window was not tried.
- Herdr loads the mod again with its module state fresh, so the new bar knows nothing of the holds before it and starts one at its first look. Each load adds a hold, and each runs out. So for up to two minutes after a load, a hold of the copy before it can still keep this computer awake while the new cup wears the peach dot.
- The bar looks once a second on a timer of its own, so an agent that starts work here is noticed while Herdr draws nothing.
- The Agent way counts each agent by itself, not by its tab's state: a pane's agent while it is working, and a sub-agent while its row shows it working. So a tab where one agent works and another needs you keeps this computer awake, though the tab shows as needing you.
- Claude Code keeps a Mac awake by itself while it works: its own `caffeinate -i -t 300` was among the system's assertions (seen 2026-11-27). The Agent way matters most for the agents that don't.
- Herdr's `exec` ends a program after 30 s unless it is told otherwise, so each hold is given 135 s, 15 s past its own end. A hold whose end is never heard counts for 120 s all the same.
- A hold keeps the system from sleeping while it is idle, and is meant to do nothing more: a sleep someone asks for, and a laptop's closed lid, are left to the system. On a Mac and on Windows the display still sleeps when it would.
- What each system runs:
  - On a Mac, `caffeinate`, which every Mac has, with `-i` for idle sleep.
  - On Windows, PowerShell. The state it asks for lasts as long as the thread that asked for it, so the script sleeps through the hold. The script is given encoded, so no quoting stands between it and the program. Herdr starts it with no window.
  - On Linux, two programs, because GNOME's own idle suspend and logind go by different locks. `gnome-session-inhibit` asks GNOME's session not to suspend, and GNOME's power daemon goes by the session's inhibitors for its idle suspend. Outside a GNOME session it ends at once with an error and runs nothing. `systemd-inhibit` takes logind's idle lock, which polkit grants anyone. What KDE or another desktop does with that lock was not looked at.
- No lock on sleep is asked of logind. On an Ubuntu 26.04 VM polkit refused one to a program outside a desktop session, asking for an admin password. One that is granted makes logind refuse a suspend someone asks for, unless they give an admin password to skip it (systemd 259's source), and a hold must never stand in the way of that. gnome-session keeps logind's sleep lock for its own inhibitors as `block-weak`, which by that source does not refuse the person's own suspend.
- A program that does not hold hands over to the next one in the system's list at once, and nothing shows: the cup stays as it was. The one that held stays in use. Only when the last one has not held has this computer failed to be kept awake, and the reason shown is that program's. The next try, a minute later, starts from the first program again, and so does setting a way.
- A program has not held when it can't start, ends with an error, or ends within 5 s. A hold that runs 5 s clears a failure.
- A reason is cut to 120 letters, ending in "…", since a refusal can be a paragraph on one line: polkit's stood over four lines of the popup.
- With Agent set, a failure stays on show while no agent works here, until a way is set: nothing is tried while this computer is not to be kept awake.
- Where it was run, on 2026-11-27 with herdr-app 0.1.18: on a Mac, on a Windows 11 VM with someone logged in at its desktop, and on an Ubuntu 26.04 VM with GNOME 50 and systemd 259, where Herdr ran with nobody logged in to the desktop. There `gnome-session-inhibit` ended at once and handed over to `systemd-inhibit`, whose idle lock held beat after beat.
- Never seen on Linux: a hold started from a person's logged-in desktop, where `gnome-session-inhibit` would hold, and so whether GNOME's idle suspend then stays away. A suspend asked for with a hold on. Never seen on Windows: that the request keeps the computer from sleeping, since that VM never sleeps on mains power, and a hold that fails.
- Nothing starts while Herdr has not said which system it is on, or under `herdr-app check`.
- The popup closes at a second press on the cup as the bell's list does, and opens where the press was in the same way, Herdr's zoom included ("The bell's and the tick's lists" above).
- The popup looks twice a second whether the state has changed, so its head follows a hold that starts or fails and an agent that stops.

**Plan usage**

- glyph reads files and asks Claude Code and Antigravity through their own commands. The agents handle their own sign-ins. glyph never calls a provider's usage service itself.
- To call an account by its email the reader opens two files that hold more than that. Claude Code's settings file names the account in plain text. Codex's login file holds its tokens, and the reader decodes the claims of the ID token on that machine and prints the email and the account's id. No token and no part of one is printed, kept or sent. The emails and ids are kept in memory only, never in a shared value, `localStorage` or a file.
- To have Claude Code's status line leave a record without ccstatusline, make its folder once (`mkdir -p ~/.cache/glyph`), and give the status line `tee ~/.cache/glyph/claude-status.json | <your status line command>` as its command, or `cat > ~/.cache/glyph/claude-status.json` with no command of its own. This was never run with a real Claude Code. The status line data has the 5 hours and the week only, not a single model's week.
- Asking Claude Code ran no model turn and cost nothing with Claude Code 2.1.337 (`num_turns` 0, `total_cost_usd` 0). A version that took `/usage` for a prompt would spend a little on the cheapest model, which is why that model is named.
- An email is the login its machine has now. Claude Code's records do not say which account wrote them, so one written before a machine was logged in to another account is listed under the new login until a newer record replaces it. A Codex record names its own account.
- Where no login can be read, accounts are told apart only by when their weeks start over: two whose weeks start over within 2 minutes of each other read as one, and one account whose week was started over between two of its records reads as two. One account was listed twice that way, from an older record on another machine.
- The pill and the popup's first view go by the machine whose project is on show, not by this computer.
- An agent that is not the shown tab's is in the bar only as the dot, once it runs low. Its numbers are in the popup.
- Codex is only as current as its last turn on a machine glyph reads: its record has an age in the popup's head, and use of the same account elsewhere does not show until then. A Codex line can be about one model, which is why the plan's own line is looked for among the last 40.
- A status line capture can be older than its file, since an idle session writes what it last heard. So among captures the higher percent of a window stands, and a capture counts against the other records only where it is newer and higher: it can raise a number, never lower it. A percent that drops within one window, as when a plan's usage is reset before the window ends, therefore shows late where only captures are read.
- A record whose every window with a reset time has started over says nothing: it is left out when another machine has a live one of that agent, and read at 0 when there is none. A cache more than a month old has been seen.
- Claude Code has put a time, a count of seconds such as 1796605800, where a percent belongs. A value above 1000 is read as such a time, and that limit is left out.
- The PowerShell reader, for a machine with no `sh`, was never run, and does not ask Claude Code.
- The Gemini rows belong to Antigravity. Gemini CLI, Copilot and Cursor have no usage reader.

**Keys**

- Whoever installs the layout merges its section by hand into their own `~/.config/herdr-app/keys.json`, after the mod is in place: ⌘T and ⌘W go to the bar, and a bar that doesn't know a command ignores it.
- Herdr starts an agent that its machine does not have all the same, in a shell that says it was not found. So a start key for an agent that the bar knows as missing asks the machine again before the notice: it may have been installed since.
- A `keys.json` has no section for one system, so both sets are bound on every system.
  - On a Mac, the Ctrl+Shift keys go to glyph too. While the layout shows, a terminal's program no longer gets them. It still gets the same keys pressed without Shift.
  - On Linux and Windows, `cmd` is the Super or Windows key. Most of those keys are the system's (Win+T, Win+W and Win+P on Windows, and on Windows 11 Win+Shift+T, which opens its screen clipping), and the ones that get through do the same as on a Mac. Win+Y, Win+Shift+C and Win+Shift+O got through on Windows 11.
- On Linux and Windows, Ctrl+Shift+C is the terminal's copy, which wins while a terminal has the keyboard, Ctrl+Shift+O splits a pane, and Ctrl+Shift+T is the new shell's. So each of Claude Code, Codex and the transfer window takes the next free letter of its name: A, D and R.
- The list of closed projects takes ⌘Y, the key browsers show their history with on a Mac, and Ctrl+Shift+H, since theirs elsewhere is Ctrl+H. Herdr binds neither.
- The cup's popup takes ⇧⌘S and Ctrl+Shift+S, which Herdr binds on no system.
- The usage popup takes ⇧⌘M and Ctrl+Shift+M, which Herdr binds on no system. Herdr's ⌘M, which minimizes on a Mac, has no Shift.
- Herdr's `secondary` modifier, ⌘ on a Mac and Ctrl elsewhere, would have kept one key for each command. It would also have made ⌘W Ctrl+W, a key shells rely on. A hover shows the key spelled for its system: `keyFor` in `data.js` picks the one with ⌘ on a Mac and the one without elsewhere.
- No key is written into a hover label. `keyFor` reads Herdr's list of bindings (`keys()`) at each draw and finds a command as `keys.json` names it, with its first argument where it has one: `tab.close`, `pane.split:right`, `mod.open:machine-add`. It looks in the layout's own section, `layout:glyph`, whose keys hold while this layout shows, and in `global`, the section of the keys that hold in every layout.
- The layout's section wins over `global`. So a global key that the layout gives to another command is not shown for Herdr's: with glyph's keys merged, ⌘W is shown for closing a tab through the bar, and not for `tab.close`.
- A key bound with named arguments, an object in `keys.json`, is not shown. What `keys()` lists for one was not looked at.

**Titles**

- A folder on a Windows machine is written with `\`, and home there is `C:\Users\<name>`. A path that starts as a Windows path does is cut at either slash, so a tab that goes by its folder shows the folder's name there too. Any other path is cut at `/` only, where a `\` can be part of a name.
- A terminal nobody titled reports its address as its title, which counts as none. So does a title that only repeats the program's name, and one that is a folder. Git's bash on Windows, and MSYS's other shells, title theirs with a word for their kind and the folder (`MINGW64:/c/work`), which counts as a folder.
- Herdr calls a project nobody named after its folder, and its own computer's home `~`. Another system's home it calls by the folder's last part: `dana` for a Windows machine's `C:\Users\dana` seen from a Mac or Linux, or for a Linux machine's `/home/dana` seen from Windows. glyph takes a project on another machine that nobody named, whose name is the last part of the home folder it is in, to be that home (`atHome()` in data.js). On this computer Herdr's own `~` is the only home: `/Users/Shared` is none.
- Leading status glyphs and Codex's trailing " | project" are cut.
- Shells title themselves after the command they run, which is why a tab's own title is held (`hold()` in data.js). One that changed back within the hold never shows, and a tab seen for the first time shows its title at once. Herdr draws a mod again when its lists change, and a held title coming to show changes nothing in them. So the bar and the rail check every 120 ms, on timers of their own, and draw again then.
- An unnamed tab goes by its agent's title, not its number. That is why tabs have the mod's own right-click menu and rename hint. The project menu and ⇧F2, which renames the project, are Herdr's.

**Moving files**

- scp has to be OpenSSH 9 or later on this computer: from then on it speaks SFTP and takes a path as it is written. A source name on another machine is still matched there as a pattern, so `\ * ? [ ] { }` in it are escaped.
- Windows' own scp matches a path of its computer as a pattern too, a source and the folder the files go to alike, and takes a `\` for a `/`. Copied from a Windows computer as written, `c[1].txt` was sent as the other file `c1.txt`. So on a Windows computer a `[` in a path of that computer is written `[[]`, the `[`, `*` and `?` of a source on another machine go in brackets the same way, and a source there whose path holds a `\` is refused before scp starts.
- A machine is reached by the ssh target `hc machine ls` gives for it. A machine added with `hc machine add --via`, which is reached by a command instead of ssh, has none, and can't be copied to or from. Two machines on different ssh ports can't be paired in one copy.
- A copy between two other machines passes through this computer (`-3`), so the two need not reach each other, and this computer has to stay on until it ends. It is as fast as the slower of the two links. A direct copy (below) does not pass through here.
- scp runs with `BatchMode=yes`, except in a direct copy. A machine that would ask for a password or a passphrase fails at once, and the failed copy says so.
- scp replaces a file of the same name without asking. The two presses are the mod's own, from the names the other side showed when it was last read. A drop from outside Herdr is one gesture, so it replaces nothing.
- A copy is not a tab and gets no row in the rail: its terminal has no pane and no parent. `hc ls --all --label glyph.copy=1` lists the copies hc still has.
- The bar says how a copy ended. With another layout on show the copy still runs, and its notice comes when glyph shows again.
- scp's percent and time left are for the file it is on, so the pill shows them for a single file only. Its speed is shown for any copy. A copy that scp calls stalled says "stalled" in peach where the time left would be.
- Folders are read by the machine's own `sh`. A Windows computer or machine has one only if someone installed one, most often with Git for Windows. Without it a side that shows this computer says so, and one that shows another machine names it.
- Git's sh writes a Windows folder as `/c/Users/me`, and takes `/` for Git's own folder. scp and every other Windows program want the drive. So on Windows the window has `sh` print each folder with its drive, and writes every path one way, with `/`: `C:/Users/me`, which Windows' scp, Git's sh and an scp on another machine all take ("On Linux and Windows" in the platform doc, [docs/herdr-platform.md](../docs/herdr-platform.md)). That is why a typed `/` goes to the top of the drive.
- An `sh` on Windows that can't print a folder with its drive, or a folder on no drive (`\\server\share`), leaves the side with a line that says so, never with a path scp could not take.
- Herdr starts a program on Windows with a command line, and Git's sh takes a word of it that has no space as a pattern: `c[1].txt` was read as another file, `c1.txt`. So the path a folder is read at, and the paths a copy takes, go inside the script, which has spaces and reaches `sh` whole.
- Windows' own scp copies from one folder of its computer to another with cmd's `copy` and `xcopy`, without quotes, so a name with a space fails there. Such a copy is that computer's `cp` instead, from the `sh` its folders were read with.
- A folder's first 1000 entries are read, and a side draws 150 of them. A size comes from `ls -l`, and a name with a line break in it shows none.
- The app sorts text by letter codes, every capital before every small letter. The mod sorts names itself, whatever their case and with numbers by value.
- Herdr's manual says a window overlay does not take the keyboard when it opens, and that a mod may. The window takes it as it starts, and again 300 ms later unless one of its fields has it by then. A field takes it at a press on its box. A layout switch closes the window.
- ⇧ and ⌘ work without the keyboard: every press tells the mod which keys were held.
- The window is closed by the bar. The window notes its overlay in a variable of `copy.js` when it starts and clears it when Herdr calls its `close()`, and copies of a mod share its modules. The bar forgets that overlay as it asks for it to close, so a window that did not go is opened again by the next press, not asked twice.

**Typing a path and finding by name**

- A character typed into a field reaches the window's own key handler first, and one that handler kept would never reach the field. So the window acts on a key only while it holds the keyboard itself, not one of its fields. Esc is the one key a field lets through to it, once the field has nothing of its own to dismiss.
- Herdr tells a field that it got the keyboard or lost it at its next draw. That is how the window knows which field an Esc is for, and that a path field lost the keyboard.
- A field whose text the window sets says nothing of it, so the window updates the list itself when a character typed to it starts a find.
- A field that is no longer drawn takes the keyboard with it, and keys then reach nothing in the window. So the window takes the keyboard back when it closes a path field that had it.
- A path is read by that machine's own `sh`, which also finds `~` there: the window never guesses another machine's home. The folder shown is the one that `sh`'s `cd` lands in, `..` and symbolic links followed as `cd` follows them.
- Only the last path tried counts. One read after the field closed, or after another try, goes nowhere.
- Names are matched by whole characters, so an emoji or a letter with its accent is never cut in two. A name a Mac keeps with its accents apart from their letters is found by the accented letter typed. An accent is part of its letter: `e` does not find `é`.
- The rows are ranked when the words or the folder change, not at each draw: the window is drawn at every move of the pointer while a row is held, and Herdr cuts a draw off after 50 ms.
- A find goes through the entries the window has, the first 1000 of a folder. In a folder of more, the + stays on the total at the list's foot even when every row found is drawn: the entries not read were not searched.
- A side draws 150 rows at most. Herdr cuts a draw off after 50 ms, and a row with the letters found in the accent takes twice as long to build as a plain one. With 300 a side, a find on both sides kept the window from being drawn. A list that builds only the rows in sight can't give each row a press, a move, a release and a drop of its own, so the list is cut instead.
- The first letter typed in a folder of names with accents or emoji takes longer than the next ones: each name is read once, and those have no quick way.
- Keys with ⌘ or Ctrl are Herdr's and the fields' own (copy, paste, select all), never the window's.

**The Files panel**

- Herdr's own Files panel was a mod of Herdr's, `files`, which glyph's layout no longer uses. glyph's panel does what it did, and keeps git's state the way Herdr's Changes panel shows it.
- A mod is told which pane has the keyboard (`focused()`), not when the panel takes the keyboard itself. While the panel or nothing with a folder has it, the panel stays where it is.
- git is run by the panel itself, not shared with Herdr's Changes panel. The looks that repeat do not run while Herdr's window is not in front. A folder the panel goes to or comes back on show to is still read then, git included, once, and so is one read again by hand. A `git status` that took over half a second puts the next look off by five times as long, up to a minute.
- git runs in whatever folder the pane is in, a repo the person only stepped into too. A repo's own `core.fsmonitor`, which can name a program for git to run, is set off, and git takes no lock: the person's own git never meets one of the panel's. No hook runs. `git status` may still run a clean filter that a repo's attributes name, for a file whose size or time changed, as any `git status` there does, a shell's prompt too: nothing turns every filter off.
- A folder of this computer is watched for changes, but not home nor the top of a disk: too much changes there. On Linux Herdr's watch skips folders git ignores, and a tree of over 4096 folders can't be watched at all: the looks every 10 s still find what changed. On Windows a file made in a folder git ignores showed within 3 s. Another machine's folders are not watched, only looked at.
- Out of sight (another page of the panel, or the panel closed), the panel stops its watch and reads nothing. The folder, its open folders and git are read once as soon as it is on show again, by its first draw. The turning mark is drawn only while a read is under way.
- git's own folder, `.git`, is not listed, as in Herdr's panel. A deleted file keeps a row only in a folder that is still there: a deleted folder shows as its parent's dot.
- Herdr reads a file of up to 1 MiB, and refuses one that is not UTF-8, which is how a binary file is told. The panel shows 400000 characters of a file at most, and says "cut short" in its head.
- At most 200 rows are drawn: Herdr cuts a draw off after 50 ms, which a busy or slower computer eats into, and a row with its guide lines takes about 0.05 to 0.1 ms to build. With 300, the whole panel took 30 ms on a busy Mac. A list that builds only the rows in sight can't give each row a press, a drop and a drag of its own.
- A find ranks names while the words change, never while the panel is drawn. It goes by a file's name, not its folder's.
- Rows dropped on a terminal arrive as a paste: no Enter, in the order on show, each in single quotes when it has a space, with a space after each. Nothing runs until Enter is pressed (seen on Linux and on Windows, where Herdr put every path in single quotes).
- Herdr's own drag carries the rows: it starts from an element that is a source of paths (`drag_paths`) once a press on it has moved 2px, whichever way. So at rest no row is one, or a sweep could never begin. A held row becomes one once the panel has seen the pointer 5px sideways, or 5px any way from a row picked before the press, and Herdr's drag begins at its next move: Herdr remembers the press by the row, and starts the drag from the row as it was last drawn ("Input" in the platform doc).
- To Herdr a press that comes back up on its own row is a click, even after a sweep: the panel takes no action for a press that became a sweep or a carry.
- A carry is followed while the button is held anywhere in Herdr's window, Herdr's own drag included. Let go outside Herdr's window, it is over at the next move, with nothing typed anywhere.
- A row is dragged as a path of the machine the panel shows. By Herdr's manual a terminal of another machine refuses it, unless it is a file of this computer, which Herdr copies there. That was not tried.
- A row can't be dragged out of Herdr, onto the desktop or into a Finder window. Herdr's drag of paths stays inside its window, and only its terminals take what it carries. So rows are downloaded by letting them go on the panel's head.
- The panel can't hear a drop of Herdr's drag. It hears every move and every release in Herdr's window, and takes a release as one on the head when the last move it heard was over the head. Herdr's own drag ends there with nothing typed.
- Any hold that began on a row of another machine turns the head into the place to let go, a sweep too: a sweep and a carry begin alike, and the head has to be on show before the pointer gets there.
- Whether a name is taken is asked of the Downloads folder itself. So a Mac's and a Windows disk, which take a name in any case, answer for `Report.md` when `report.md` comes. Of two things that come at once the second gets a number whatever the case of the two names, on Linux too.
- A name is tried with the numbers 1 to 200. With every one taken, the download does not start, and a notice says so.
- One scp gives a new name to one thing only. So each thing that lands under a number is a copy of its own, with its own pill and notice, and the things that keep their names share one copy.
- A file made in the Downloads folder by another program, between the look at the folder and the moment scp writes there, would be written over. glyph looks at the folder right before each download.
- A click on a download's notice shows the file only until the mod is loaded again. The notice carries a number and nothing else, and what the last 20 numbers stood for is kept in memory.
- A machine that hc does not reach over ssh can't be downloaded from, as it can't be copied from: the notice says that scp can't get there.
- Files dragged in from outside the app light where they would land the way the transfer window lights them, and the light goes the same way: 1.5 s after nothing more was heard of the drag, 5 s on Linux.
- On Linux F5 sent by xdotool reached the panel with Alt held. F5 is the one key the panel and the transfer window take with Alt.

**Changing files in the Files panel**

- Where a deleted thing goes:
  - On a Mac, `/usr/bin/trash` moves it to the Trash, as Finder does. That tool came with macOS 15: before it, Delete there is for good, and says so.
  - On Linux, `gio trash` moves it to the Trash file managers share (`~/.local/share/Trash`, or a disk's own `.Trash-<uid>`), where a file manager or `gio trash --restore` puts it back. gio refuses some disks, `/tmp` among them on Ubuntu ("Trashing on system internal mounts is not supported"): then nothing is deleted, and the notice says so.
  - On Windows, the Recycle Bin, through `Microsoft.VisualBasic.FileIO.FileSystem`. Windows deletes for good, and says nothing, what the bin does not take: everything, when it is asked from outside the desktop's session, and by its documentation a disk without a bin or a thing too big for it. So the script refuses outside the desktop's session, and afterwards looks for the bin's own record of the thing. Without one, the notice says it was deleted for good.
  - Everywhere else it is deleted for good (`rm`, or .NET's delete), and the red row says so before the second choice.
  - A script deletes for good only when it is told so, and what tells it is the red row's choice. Told a way it does not know, or to remove a link where there is something else, it removes nothing and says so.
- Nothing undoes a deletion for good, a rename or a new file.
- The red row's words come from a look at the row as the menu opens: a link, a folder or a file. The script looks again, and does nothing if that changed meanwhile.
- A link is removed as a link (`rm`, or .NET's delete of the link), never sent to a trash, so what it points at is never touched, wherever it is.
- Nothing is changed through a folder that is a link: the scripts check every folder on the way down, so a link can't lead a change out of the folder on show. What is inside such a folder is changed from that folder itself (Go into it).
- The folder on show itself, a home, a drive's top and `/` are never renamed or deleted. The panel refuses them, and so do the scripts.
- A name that is already there is never replaced. The panel checks the names it last read, and the script checks again on the disk. A file is made with `set -C` or .NET's `CreateNew`, which refuse a name that is there. A rename in `sh` checks first and then moves, so a name another program makes in between would be replaced; .NET's move refuses it then too.
- On a Mac's disk and a Windows one, a new case of the same name is the same thing: the script is told so, and checks that the two names are one file. A folder on Windows goes by a free name on the way to its new case.
- The menu is another copy of the mod, in a popup, and what it chooses is done by the panel once the popup has gone. Herdr gives the keyboard back to the pane as a popup goes, and a name field that took it earlier would lose it ("Mod code" in the platform doc has why the panel starts the work itself). So the panel gives the keyboard back to itself, or to its find field, then too, when it had it as the menu opened; a press outside the panel while the menu was open says where it goes instead.
- The way down and the box beside it have no hover words while a menu is open, in both windows, nor has a folder's chevron in the transfer window: Herdr kept them drawn over the menu until the pointer moved.
- The panel looks once at what this computer has. On Linux, Show in file manager asks a file manager on the session's bus. With none it runs `xdg-open` on the folder, which a file manager started that way may not outlive: Herdr's `exec` ends what its program started. With neither, the row is not there.
- So on Windows the panel asks the Explorer that runs already, through its `Shell.Application` object, to open the folder and pick the thing: an `explorer.exe` started by the script opened no window.
- PowerShell changes files on Windows even where Git's sh is there. It is on every Windows, it alone reaches the Recycle Bin, and .NET refuses to replace a name in the same step that moves. Git's sh made the same changes in the same folders.

**Changing files in the transfer window**

- The menu is a popup, which Herdr draws over every window overlay. Herdr opens a popup where the last press it heard itself was, and a window overlay keeps its presses from Herdr, so the window gives the place of the right-click.
- Herdr gives the keyboard to the pane as a popup goes, never back to a window overlay. So the window takes it back itself, from a timer of its own once the popup's copy has gone, as the panel does what its menu chose. A press while the menu was open says where the keyboard goes instead: one on the window gives it the keyboard at once, or the field it was on, and one elsewhere is left to do what it did. Esc in the menu is Herdr's own `overlay.close`, which closes it without a word to the menu.
- What a copy under way reads is taken from the arguments hc started its scp with. A copy whose arguments hc can't give is taken to read anything of its machine with the name of its first source.
- Delete can't be chosen the second time until each thing has been looked at, since the red row's words come from each one's kind.

**Picking and carrying rows**

- The window hears every move and every release of the button in Herdr's window, wherever the pointer is, and each move says whether the button is held. That came with herdr-app 0.1.18. So a held row is followed over the rest of Herdr and back.
- A hold ends when the button comes up. Over the transfer window, the element under the pointer says where: a folder's row, a side, or neither. Over the rest of Herdr, nothing is copied. A release outside Herdr's window is not heard: the next move says the button is up, and the hold ends there with nothing copied. A press on a control ends a hold too.
- A release reaches the window twice: once as a release anywhere in Herdr's window, and once from the elements under the pointer. The window does not count on which comes first, and ends a hold that none of the elements ended only a moment later. Where the pointer is comes from the row and the side that hear a move, in whichever order they hear it.
- A press becomes more than a click once the pointer is 5px from where it went down. Down or up first makes it a sweep, sideways first a carry. A row that was picked before the press is carried whichever way the pointer goes, so several picked rows can be taken by any one of them.
- Only a carry let go over the other side copies. A sweep from a row turns into one over there, and a sweep from the empty part of a list never copies.
- Carried rows are never let go on a row of their own side.
- Files dragged in from outside the app reach the window as moves with the button held, with no press before them in Herdr's window. That is how the window tells them from a drag of its own, a press that moves the window included. Herdr says nothing when such a drag leaves the window, so the light goes once nothing was heard of the drag for a while: 1.5 s on macOS and Windows, and 5 s on Linux, where the system tells where such a drag is only when the pointer moves. Held still for longer, the light goes, and comes back at the next move. A drop there still lands where the pointer is.
- A press that a part of the window keeps for itself, such as one on a list's scroll bar, is not heard. A drag from there over the rows may light them as files from outside the app would, and copies nothing.
- Herdr does not say which files are dragged in until they are dropped, so a folder's row lights up even when one of their names is in it. The drop then copies nothing and says so.
- A drop on a folder's row goes to that row alone, not to its side.
- Whether a folder lies inside another is told by their paths, as each machine's `sh` writes them, on Windows in any case. A folder reached through a symbolic link is not seen to be inside the one it links to.
- A list does not scroll by itself during a sweep. For rows out of sight, click the first, scroll, and ⇧-click the last.
- The empty part of a list is an element after its rows that takes the height they leave. A full list has none, and then ⌘-click or a click on the one picked row lets go.
- There is no z-order, so the chip of what is carried is drawn last, over everything else in the window.
- A press on a row or on the empty part of a list is the mod's own, so the window is not dragged from there.

**Direct copies between two machines**

- No machine is given a lasting way into another: no key is installed and no agent is forwarded. The password is asked for each copy.
- scp started on a Windows machine for a direct copy would be given `/bin/echo` to check the other machine's host key, and Windows has none. Such a copy was not tried.
- It needs three things, and the bolt is faint, with the reason on hover, when one is missing:
  - OpenSSH 9 or later on the machine that runs scp.
  - The other machine reached from there, taking `password` or `keyboard-interactive` logins.
  - That machine's host key on record on this computer.
- The other machine is tried at the name this computer's ssh uses for it, then at the address this computer finds for that name. A machine that this computer reaches through a jump host, or by a name only it knows, may be out of reach of the machine that runs scp.
- scp is started where the files are when that machine reaches the other, which is one login whatever is picked. Otherwise the machine they go to fetches them, and scp logs in once for each picked item. The window answers every prompt while it is open, so keep it open until such a copy ends.
- The window types the password only when the prompt is on the screen, by which time ssh has turned echo off, so the terminal never shows it. It types once per prompt.
- A refused login ends the copy before scp can ask again, so one wrong password is one failed login on that machine, not one per item.
- The password is handed to `hc send` as an argument. Whether another program on this computer can read it there was not tried.
- Closing the window forgets the passwords it held. A copy left at a prompt waits until that machine's ssh server gives up on the login (`LoginGraceTime`, two minutes by default) and is then told as failed. Until then its pill's peek takes the password. This wait was not tried.
- A direct copy's terminal belongs to herdr-core on the machine that runs it, and its address starts with that machine's name (`alpha/t7` is terminal t7 on a machine named alpha). So the copy goes on when this computer sleeps. The bar says how it ended once Herdr reaches that machine again.
- The password is that of the machine that is logged in to. When only one of the two can log in to the other, that is the same machine whichever way the files go. When each can, it is the machine the files go to: with nothing picked the field is for the machine on the right, and rows picked on the right turn it to the machine on the left and empty it.

**Limits**

- The launcher pill shows at most four agents.
- The transfer window needs `sh`, `ls`, `scp` and `ssh` on this computer. A Mac and a Linux computer have them. Windows has `scp` and `ssh`, and `sh` and `ls` come with Git for Windows. Without them the window opens and can't list this computer's folders.
- The rail's default must stay labelled. A rail of logos alone did not say which agent was which.
- Only the rail shows a machine's bars. The bar, the Go-to list and the transfer window name machines without them.
- Not built in the Files panel: moving files by dragging them in the tree, undo, permissions, opening a file in an editor, a key for its menu, finding by a folder's name, the rows of a deleted folder, and a watch on another machine's folders.
- Not built: git ahead and behind counts, opening a closed project with every tab it had or with what its agents were doing, moving a project to another machine or a tab to another project, keeping another machine or the display awake, a custom toast, a menu on a sub-agent's row (the peek has keep and close), and in the transfer window moving (a copy that removes the original), renaming several rows at once, picking with the keyboard, carrying rows out of the window, a direct copy by key or forwarded agent, finding in the folders inside a folder, completing a path as it is typed, a path written `machine:path`, a folder on no drive (`\\server\share`), a Windows machine's drives as places (another drive is reached by its path), and reading a Windows machine's folders without an `sh`. Zoom still shows in Herdr's terminal right-click menu for a lone pane, since a layout can only replace that menu whole.
- Built and checked on macOS, first with herdr-app 0.1.15, then 0.1.16, and since with 0.1.18. It needs 0.1.18 or later: the transfer window follows a held row with pointer events that came with that version, and the Files panel's rows are dragged as paths, which came with 0.1.17. The rail reads `checking`, which came with 0.1.16. It also ran on Linux (Ubuntu 26.04 under X11, and under GNOME on Wayland for the window buttons alone) and on Windows 11, with 0.1.18. The Files panel, built last, has run there, and on macOS only as far as `dev/glyph/VERIFIED.md` says: its picking and both right-click menus were played there by stand-ins, with no real click, key or drag.
- On Linux and Windows no real agent was run. The states there came from a script that reports them to Herdr as an agent does.
- Drawn without a graphics card, as on a virtual display, motion costs. One working tab took the app from 7% to 176% of two cores, where Herdr's own layout took 98% with the same tabs.
- Herdr keeps hover words drawn until the pointer moves, over a menu or a list that a press under them opened too. So a tab, the bell, the tick, the usage pill, the cup and the closed projects button have none while what a press on them opened is on show. A project's menu is Herdr's own, and glyph is not told when it closes: hover words on a project can still lie over it.
- The mod runs under any theme, but the hues, the ink on filled tiles and the focus border were picked for a dark one.

## Done when

- `herdr-app check mods/glyph` passes, and `herdr-app status` shows no errors with the layout on show.
- With projects on two machines, each has a line with its name, and machines with nothing running share one dashed row.
- An agent at work shows the turning blue arc. One that needs you pulses peach and raises the bell's count. One that finished wears the green ring and raises the tick's count.
- Clicking the bell lists the tabs that need you under it, in the rail's order. Clicking a row shows that tab and closes the list. Clicking the bell again closes the list. The tick does the same for the tabs that finished.
- With tabs finished, the tick at the end of a row of the tick's list takes that row away and leaves the others, and the two ticks at the list's head empty it and take the tick away from the bar. `hc get` on each of their agents has `herdr.seen` equal to its `turn`.
- On macOS, Herdr's Dock icon wears the bell's count as a badge, and none when the bell is gone. `lsappinfo info -only StatusLabel -app Herdr` reads it back.
- The status line on top has one bead for each tab that has a state: peach for those that need you, then green, blue and grey, with a mark under the bead of the tab on show.
- Hovering a bead makes it taller and lights its tab's row. Clicking it shows that tab.
- When an agent finishes while another tab is on show, its bead turns green and slides to the green ones. Once you look at it, the bead turns grey and slides back to its place among the grey ones.
- Clicking a rail row shows that tab. F2 opens the rename dialog with the agent's own title as its hint.
- An agent that runs `hc run --bg --name helper claude "…"` gets a row named helper under its tab, with the turning arc while the helper works. Clicking the row opens Herdr's peek at it.
- With that peek on show, ⌘W closes it. The helper is still running, and its tab has not turned red.
- Keep in that peek gives the helper a tab. ⌘W on that tab closes it at one press, and the helper is a row under its agent's tab again, still running.
- Dragging a pill moves the tab to where it stood when released.
- ⌘W on a shell closes it. ⌘W on an agent turns its tab red, and a second ⌘W within 3 s closes it.
- With three shells A, B and C in a project and A on show, ⌘T starts a shell beside A. Leave it on show for a few seconds, then C, then A. ⌘W on A shows C, and ⌘W on C shows the new shell, not B.
- With one tab in the project on show, `herdr-app ls` lists a second tab in that project, with no terminal and `settled`. The window shows no sign of it.
- `exit` in the only shell of the project on show leaves the project on show as its empty page, by its name. A tab started there opens in the folder the shell was in.
- Closing a project's last tab leaves its empty page. A tab started there opens in the folder the last tab was in, and takes the page's place on show.
- ⌘W on the page closes the project, and the project after it on the same machine shows its first tab.
- ⌘W on the page of a machine's last project shows the last tab of the project before it on that machine. No project of another machine comes on show.
- Folding a machine hides its projects and shows a status line of their tabs on its line.
- Dragging a project's tile under the next project of its machine and letting go moves it there, in the rail and in `herdr-app ls`. Dragging a machine's name over the machine above it moves the machine and its projects there, and the Go-to list has them in that order too.
- Dragging a tab's row over the first tab of its project and letting go makes it the first, in the rail, in the bar when its project is on show, and in `herdr-app ls`.
- Clicking a project's tile, or the chevron beside it, hides its tabs' rows and shows a status line of them under its name. Clicking it again brings them back. Clicking the project's name shows the project, and clicking a bead of a folded project shows that tab.
- Within a few seconds of the layout showing, the line of a connected machine other than this computer has bars lit and a time after its name. The time is near what `hc exec --on <machine> whoami` takes when timed in a shell.
- When a machine comes back within reach, clicking its round arrow brings back its bars without opening a project or changing a fold.
- Closing a project puts a row for it on top of the list the clock in the rail's foot opens: its tile, its name, its folder and the logo of the agent it ran.
- Clicking that row opens the project again. `herdr-app ls` lists it on its machine, in that folder, with one tab, its tile has the hue it had, and its row is gone from the list.
- ⌘Y opens the same list under the window's top edge, and ⌘Y again closes it.
- Clicking the cup opens a popup under it with On, Agent and Off, and a dot on the way set. Clicking the cup again closes it. ⇧⌘S opens it under the window's top edge, and ⇧⌘S again closes it.
- With On set, the cup is bright, and within a few seconds the system lists a hold of glyph's, and one or two at any time after that. On a Mac `pmset -g assertions` lists a `PreventUserIdleSystemSleep` assertion by `caffeinate`, and on Windows `powercfg /requests` lists `powershell` under SYSTEM. On Linux `systemd-inhibit --list` lists an `idle` lock by Herdr, or in a GNOME session a `sleep` lock by gnome-session. Two minutes after Off is set none of glyph's is listed, and the cup is dim.
- With Agent set, the cup is bright with a blue dot while an agent works on this computer, and dim with a grey dot once none does. An agent at work on another machine changes nothing.
- Within a few seconds of the layout showing, one usage pill sits after the bell and the tick, with the logo of the shown tab's agent. On a tab of another agent it wears that agent's logo and numbers.
- On an Antigravity tab, compare the popup with `agy usage --json`. Each group and window shows `100 - 100 × remaining_fraction` rounded to the nearest percent, with a timer wherever the report gives a future reset time.
- Clicking the logo on the usage pill opens the popup under it with every agent's accounts, and clicking the logo again closes it. `herdr-app do glyph.usage` opens it under the window's top edge, and sent again closes it.
- With `mods/cswap/` in the app's home, a Claude Code account's head in that popup ends in a chevron, and a click on it opens the cswap mod's popup where this one hung. Without it there is no chevron.
- An account recognized on several machines is listed once, with their names and its email where known.
- With a project of another machine on show, the pill is that machine's account, and the popup's first view is named after that machine. On a machine with no account the pill is faint, and the popup opens on "All machines".
- ⌘P opens the Go-to list on the shown tab. An agent's tab nobody named is listed by its agent's title, never by its number. Typing narrows the list, and Enter shows the picked tab.
- In that list every project's tabs stand in under its name, beside a line in the color of its tile that ends at its last tab. The line of the project on show is the brightest.
- The transfer button opens a window with a folder of one machine on each side. Picking a file and pressing the arrow copies it to the other side: a pill turns in the window's head, with scp's percent, speed and time left, and an arc around the bar's button, and a notice says "Copied" with its name once the file is in the other folder.
- Picking a name that is already on the other side turns the arrow red at the first press, and copies at the second.
- ⇧⌘T with the transfer window on show closes it.
- A click on a row and a ⇧-click on another pick every row between them, and the arrow shows how many. Holding a row and moving down the list picks the rows passed.
- Holding a picked row, moving to the other side and letting go there starts the same copy the arrow would. Let go on its own side, nothing is copied.
- Holding a picked row and letting go on a folder's row of the other side copies it into that folder, and that row is lit while the pointer is over it. A row held and moved down and across to the other side is carried by itself.
- Dropping a file from Finder on a folder's row copies it into that folder.
- A click beside the way down shows the folder's whole path in a field. Typing another folder's path and Enter shows that folder, and a file's path shows its folder with the file picked.
- With the pointer over a side, typing a few letters of a name narrows its list to the names that have them, those letters in the accent. Enter opens the first folder found. Esc empties the find, and the next Esc closes the window.
- In the transfer window a right-click on a row opens the menu where it was pressed, its first row copying that row to the other side. With three rows picked, Delete chosen twice moves them to the Trash (the Recycle Bin on Windows), a link among them removed as a link. New file on the empty part of a list, a name and Enter, makes it in that side's folder, picked. Esc in the name field closes the field, and the window stays.
- A folder of more than 150 entries shows 150 rows, and its list ends with "150 of" and how many there are. The end of its way down reads "150 /" and the same number. A file's path typed past those 150 shows that file picked, with its name in the find box.
- The bar's Files button opens the panel on the folder of the pane on show. In a git repo a changed file's name is peach with "M" and a new one green with "A", a deleted one struck through in red, and the folders above them wear a dot in the most urgent color.
- Clicking a folder's row opens it, clicking a file shows it under the tree in color, and typing a few letters lists the files under the folder that have them, from every folder down. Enter shows the first.
- A click beside the way down shows the folder's whole path in a field. Typing another folder's path and Enter shows that folder, and the button back to this pane's folder is lit until it is pressed.
- Dragging a file's row onto a terminal types its path there. Dropping a file from Finder on a folder's row copies it into that folder.
- With the panel on a folder of another machine, picking a file and clicking the download button in the head starts a copy: a ring turns around the button, the row is let go, and a notice says "Downloaded" with the file's name, the machine and `~/Downloads`. The file is in the Downloads folder, and a click on the notice shows it in Finder.
- The same file downloaded again lands beside the first as `name (1)` with its ending, and the notice says under which name.
- Holding a row there and moving it shows "Drop here to download" in the head. Let go on the head, it is downloaded. Let go on the tree, nothing is.
- With the panel on a folder of this computer there is no download button, the menu has Show in Finder and no Download, and the head stays as it is while a row is held.
- In the Files panel a click on a row and a ⇧-click on another pick every row between them, with their number in the panel's head, and nothing opens. Holding a row and moving down the tree picks the rows passed, and nothing opens when it is let go. Holding one of the picked rows and letting go on a terminal types every picked path there.
- With a file made in the folder behind the panel's back, the read-again button lists it. In the transfer window, the button left of the × does the same for both sides.
- A right-click on a file's row opens its menu at the pointer, the row outlined in the accent. New file there, `notes/today.md` typed and Enter, makes `notes` and the file in it, open in the tree. The same name again leaves the field peach with a notice, and nothing changes on the disk.
- Rename on a file on show, a new name and Enter: the file has the new name on the disk, and is still on show under it. Renamed, an open folder stays open.
- Delete on a file of this computer: the row turns red and says it goes to the Trash (the Recycle Bin on Windows). A second choice puts it there, and it can be put back. On another machine the red row says it is deleted for good, and it is. On a link, only the link goes.
- In the Files panel a folder, a file inside it and another file picked, then a right-click on one of them: the menu says "Delete 3 items", Copy paths puts the three paths on the clipboard, and Delete chosen twice moves all three to the Trash, in the same words as the transfer window.
- On a Windows computer with Git for Windows, the transfer window lists this computer's folders from their drive ("C:"). A file with a space in its name and a folder, copied to another folder and back by the window, are the same as before.
- With two other machines on the sides, one of which can log in to the other by password, the head shows a bolt, the other machine's name and a password field. With a file picked and the field empty, the arrow wears a laptop and starts `scp -3` on this computer.
- With the password typed, the arrow wears a bolt and starts scp on one of the two machines (`hc get` on the copy's address, `machine/t…`, shows it), its pill has a bolt, and the file lands on the other machine. A wrong password ends the copy with a notice that names the machine that refused it.
- On Linux or Windows, project names and the letters on tiles are bold, in Nunito Sans. With a second machine, the rail's first line reads "This computer", whole in the 160px rail too.
- On Linux or Windows, right-clicking an agent's tab and choosing Close once leaves "Again to close" and "Ctrl+Shift+W" whole in the menu.
- With another machine attached whose system is not this computer's, a project nobody named at that machine's home has the house and reads "Home".
- In the bar, every tab with a title is the same width. Showing another tab moves none of them, and in a narrower window they all get narrower together.
- In a window too narrow for the bar, the resting tabs are logos, then the launchers are one "+", then the shown tab has no title. No title is cut mid-word while a smaller form would fit.
- With glyph's keys merged, the search button's hover reads "Go to a tab (⌘P)" and the gear's in the rail's foot "Settings (⌘,)". A button no key is bound to, such as Add a machine, has its words alone.
- On Linux or Windows, Ctrl+Shift+T starts a shell and Ctrl+Shift+K opens the Go-to list. The search button's hover reads "Go to a tab (Ctrl+Shift+K)".
