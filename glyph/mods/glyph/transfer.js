// The transfer window: files from one machine to another, without typing scp.
// Two sides, each a machine and a folder on it. On top of a side: its machine among the
// others, then places to jump to (home, the root, each project there as its tile), then
// the way down to the folder on show, with the find box at its end. Click a part of the way
// down to go back up, the last part to read the folder again. Click beside the parts to
// type a path there, as in a file manager's address bar: the field holds the folder's
// whole path, Enter goes there once that machine has read it (a file's path goes to its
// folder and picks that file), and Esc goes nowhere. A folder opens by its chevron or a
// double-click.
// The find box narrows a side's list to the names that have the characters typed, in that
// order (find.js), best first, with those letters in the accent. Enter takes the first
// row: a folder opens, a file is picked alone.
// A side draws at most ROWS rows. While it draws fewer than it has, how many of how many is
// at the end of the way down, and at the list's foot. The rest are reached by name: the
// find box goes through every entry read.
// A Windows side, whose folders its sh writes with their drive ("C:/Users/me"), has the
// top of that drive where another side has "/".
// Typing while the window itself holds the keyboard goes to the side under the pointer,
// else to the side last pressed on: `/` or `~` starts a path, any other character a find,
// whose field then takes the keyboard. Backspace takes a character off the find, or goes up
// a folder. Esc undoes one thing at a time, and closes the window once nothing is left. A
// press on a list gives the window the keyboard back.
// The button left of the window's ×, or F5, reads both sides again in place.
// Picking is as in a file manager. Click a row to pick it alone; Shift-click for every row
// from the last one clicked to this one; Cmd-click (Ctrl elsewhere) for one more, or one
// fewer. Hold a row and move down or up the list to sweep the rows on the way. Click the
// one picked row, or the empty part of a list, to let go.
// With something picked, the arrow in the middle points at the other side, whose list takes
// the accent border. A press on the arrow starts the copy, and so does carrying the picked
// rows over: hold one of them, move to the other side, let go there. Let go on a folder's
// row there, they go into that folder. A row held and swept along the list is carried by
// itself once the pointer reaches the other side.
// When a picked name is already there, the first press (or the carry) only turns the arrow
// red, and a press on it, in time, replaces. Files dropped on a side from outside the app
// are copied into its folder, or into the folder of the row they are dropped on. A drop on
// a folder's row is one gesture, and replaces nothing. While rows are carried, or files are
// dragged in, the folder's row or the list they would land in is lit.
// A folder never goes into itself, nor into a folder inside it.
// Copies under way sit in the window's head: a turning ring, what, and where to. Click one
// to peek at scp's own meter. One that failed stays there in peach: hover for why, click to
// dismiss. copy.js does the copying, and the bar says how each copy ended.
// With two other machines on show, a copy passes through this computer, unless you give it
// a password. The window asks whether one of the two can log in to the other (hops in
// copy.js): one way is enough, since that machine can send the files or fetch them. If so,
// a field in the head asks for the password of the machine that is logged in to. With one
// typed, the copy is started on one of the two and goes directly to the other: the window
// types the password into scp's prompt there, and keeps it only until that is done.
// Which way a copy between two other machines goes is on show: a bolt for a direct copy, this
// computer's laptop for through here, on the arrow before the copy and in its pill after.
// Opened as a window with props { role: "transfer" }. The left side opens where you are,
// the right where it was left.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle } from "gpui-base";
import { theme, props, run, shared, setShared, notify, closeOverlay, settings, window as win } from "herdr";
import { model, fleet, tilde, placeOf, says, ARM } from "./data.js";
import { copies, listing, startCopy, dropCopy, meter, bytes, what, base, join, plain, drive, nameOf, wayOf, through, hops, hopFor, feed, endCopy, shownTransfer, goneTransfer, typedPath, within, quietFor } from "./copy.js";
import { rank, runs, words, chars } from "./find.js";
import { ICON, INK, DISPLAY, alpha, mix, danger, orb, tile, iconButton, textWidth } from "./ui.js";

// Where the right side was left: { on, path }.
const SIDE = "glyph.side";
// What was last learned of the direct way between two machines: { "a\nb": { hops, at } },
// for the newest KEPT pairs. A window that opens shows it at once, and asks again behind
// it when it is older than FRESH. It holds how ssh reaches a machine and its host key as
// this computer has it on record, and no password.
const ROUTES = "glyph.routes", KEPT = 20;
// What a copy wears in its orb, where a tab wears its program's logo.
const ARROW = { icon: ICON("arrow-right"), tint: true };
// A copy that goes directly from one machine to the other wears a bolt, and one that
// passes through this computer on its way between two others wears its laptop.
const BOLT = { icon: ICON("bolt"), tint: true };
const HERE = { icon: ICON("laptop"), tint: true };
// ms an answer to "can one of these two log in to the other" is kept.
const FRESH = 300000;
// ms a prompt that was just typed into may still be the last thing on its screen.
const TYPED = 5000;
// How often, and how many times, a direct copy that just started is looked at for its prompt.
const SOON = 500, LOOKS = 60;
// How far, in pixels, a held row has to move before the press is more than a click.
const SLACK = 5;
// The most rows a side draws. Herdr cuts a draw off after 50 ms. In its engine a row took
// about 0.05 ms to build, and 0.1 with the letters a find found in the accent, so two sides
// of 1000 rows could not be drawn at all. Both sides on a big folder, the window took 36 to
// 52 ms to draw with 300 rows a side and was cut off with a find on both sides, and 23 to
// 28 ms with 150, 34 to 38 with a find on both (tools/speed.sh, 2026-11-27).
const ROWS = 150;

export class Transfer {
  constructor(cx) {
    this.machines = []; // fleet(): every machine's state and how ssh reaches it
    this.armed = 0;     // when the arrow was pressed once, over names that are already there
    this.meters = {};   // copy id -> how far scp says it is
    this.seen = null;   // the copies there were at the last tick
    this.hold = null;   // a row under a held button, and what the press has become: see press()
    // What the pointer is over, for where something let go would land: a side and a row
    // there (null: neither), and the point where that was heard. See move().
    this.under = { side: null, name: null, x: NaN, y: NaN };
    this.down = false;  // a press in Herdr's window whose release has not come yet
    this.outside = 0;   // when files dragged in from outside the app were last heard: see move()
    this.quieting = false; // a look due at whether that drag is over: see quiet()
    this.overlay = props()?.overlay ?? null;
    shownTransfer(this.overlay);
    // Which field has the keyboard: { kind: "path", "find" or "secret", side }, or null for
    // none, when the window itself has it (or nothing does). Each field says so as it gets
    // the keyboard and as it loses it: see heard().
    this.keyboard = null;
    this.last = 0; // the side last pressed on, which typing goes to when the pointer is over neither
    // A window does not take the keyboard when it opens, so keys would still go to the
    // terminal behind it. The window takes it as it starts, and once more a moment later,
    // for an overlay that was not ready to hold it at once, unless a field has it by then.
    this.handle = cx.focus_handle();
    this.handle.focus();
    cx.timer.after(300, () => {
      if (!this.keyboard && !this.sides.some((s) => s.editing || s.finding)) this.handle.focus();
    });
    this.routes = new Map(); // "a\nb" (two other machines, by name) -> { asking, hops, at }: see scout()
    // The password of a direct copy under way, for scp's prompts: copy id -> { secret,
    // armed, left }. It is here and nowhere else, and goes once the last prompt has it.
    this.keys = new Map();
    this.fed = new Map(); // copy id -> when its prompt was last typed into
    this.keyOf = null;    // the machine the password field is for
    this.secret = InputState.new({ placeholder: "password" });
    this.secret.set_masked(true);
    this.secret.on("change", (_e, cx) => cx.notify());
    this.secret.on("submit", (_e, cx) => this.send(cx));
    this.secret.on("focus", (_e, cx) => this.heard("secret", null, true, cx));
    this.secret.on("blur", (_e, cx) => this.heard("secret", null, false, cx));
    const m = model();
    const s = m.active;
    const left = { on: s?.machine ?? null, path: s ? plain(placeOf(s)) : "" };
    const was = shared(SIDE);
    // The first time: this computer, or from this computer, the first other machine.
    const other = left.on === null ? m.groups.find((g) => g.name !== null && g.state === "connected")?.name ?? null : null;
    const right = typeof was?.path === "string" ? { on: was.on ?? null, path: was.path } : { on: other, path: "" };
    this.sides = [left, right].map((at) => ({
      on: at.on, path: at.path, home: "", entries: [], more: false, picked: new Set(), loading: false, error: null, seq: 0,
      anchor: null, // the row a Shift-click counts from: the last one clicked
      // A folder that is gone by now (the one remembered) gives way to home, once.
      lenient: true,
      find: "",       // what is typed in the find box
      finding: false, // the find box is a field though it is empty: it was just opened, or has the keyboard
      view: null,     // the rows on show, as last worked out: see sift()
      editing: false, // the way down is a field, for a path to be typed: see edit()
      bad: false,     // the path last tried there could not be read
      again: false,   // read again by hand, and not answered yet: see refresh()
      tries: 0,       // counts the paths tried there, so that only the last one goes anywhere
      address: InputState.new({ placeholder: "Path" }),
      finder: InputState.new({ placeholder: "Find" }),
      scroll: ScrollHandle.new(),
    }));
    this.sides.forEach((s, i) => {
      s.address.on("submit", (_e, cx) => this.reach(i, cx));
      // Typed over a path that could not be read: the field is no longer peach.
      s.address.on("change", (_e, cx) => {
        if (!s.bad) return;
        s.bad = false;
        cx.notify();
      });
      s.address.on("focus", (_e, cx) => this.heard("path", i, true, cx));
      s.address.on("blur", (_e, cx) => this.heard("path", i, false, cx));
      s.finder.on("change", (_e, cx) => {
        s.find = s.finder.value();
        this.sift(i);
        s.scroll.scroll_to_item(0);
        cx.notify();
      });
      s.finder.on("submit", (_e, cx) => this.take(i, cx));
      s.finder.on("focus", (_e, cx) => this.heard("find", i, true, cx));
      s.finder.on("blur", (_e, cx) => this.heard("find", i, false, cx));
    });
    for (const [key, r] of Object.entries(shared(ROUTES) ?? {})) if (Array.isArray(r?.hops)) this.routes.set(key, { asking: false, hops: r.hops, at: Number(r.at) || 0 });
    this.sides.forEach((_s, i) => this.sift(i));
    this.guard();
    this.load(0, cx);
    this.load(1, cx);
    this.learn(cx);
    // The two that repeat end with the window (gone()).
    this.learning = cx.timer.every(20000, (cx) => this.learn(cx));
    this.ticking = cx.timer.every(1500, (cx) => this.tick(cx));
  }

  learn(cx) {
    cx.spawn(async (cx) => {
      const all = await fleet();
      if (!all || JSON.stringify(all) === JSON.stringify(this.machines)) return;
      this.machines = all;
      this.scout(cx);
      cx.notify();
    });
  }

  // The two other machines on show, by name, when they are two.
  pair() {
    const [a, b] = this.sides.map((s) => s.on);
    return a !== null && b !== null && a !== b ? [a, b].sort() : null;
  }

  // Asks, once in a while, whether one of the two machines on show can log in to the other.
  scout(cx) {
    const p = this.pair();
    if (!p || !this.machines.length) return;
    const key = p.join("\n"), was = this.routes.get(key);
    if (was && (was.asking || Date.now() - was.at < FRESH)) return;
    this.routes.set(key, { asking: true, hops: was?.hops ?? null, at: Date.now() });
    cx.spawn(async (cx) => {
      let list;
      try {
        list = await hops(p[0], p[1], this.machines);
      } catch (e) {
        list = [{ on: p[0], far: p[1], why: String(e?.message ?? e) }];
      }
      this.routes.set(key, { asking: false, hops: list, at: Date.now() });
      const known = [...this.routes].filter(([, r]) => r.hops && !r.asking).sort((x, y) => y[1].at - x[1].at).slice(0, KEPT);
      setShared(ROUTES, Object.fromEntries(known.map(([k, r]) => [k, { hops: r.hops, at: r.at }])));
      this.guard();
      cx.notify();
    });
  }

  // The direct way for what is picked now, if there is one: see hopFor in copy.js. With
  // nothing picked it is the way a copy from the left side would take, so that the field
  // is there, and says whose password it wants, before any row is picked.
  hop(plan = this.plan()) {
    const p = this.pair();
    return p ? hopFor(this.routes.get(p.join("\n"))?.hops, (plan?.src ?? this.sides[0]).on) : null;
  }

  // A password typed for one machine is never left in the field for another.
  guard() {
    const far = this.hop()?.far ?? null;
    if (far === this.keyOf) return;
    this.keyOf = far;
    if (this.secret.value()) this.secret.set_value("");
  }

  // The window is closing: what it held of passwords goes with it, and its timers end. A copy
  // still waiting at a prompt can be typed into from its peek, in the window opened again.
  gone() {
    goneTransfer(this.overlay);
    this.learning?.cancel();
    this.ticking?.cancel();
    this.hold = null;
    this.outside = 0;
    this.keys.clear();
    if (this.secret.value()) this.secret.set_value("");
  }

  // Reads a side's folder. `quiet`: once more, in place (something may have landed there).
  // A side read again by hand (`again`, see refresh()) says so when it can't be read.
  load(i, cx, quiet = false) {
    const s = this.sides[i];
    const seq = (s.seq += 1);
    if (!quiet) {
      s.loading = true;
      s.error = null;
    }
    cx.spawn(async (cx) => {
      let got = null, error = "";
      try {
        got = await listing(s.on, s.path);
      } catch (e) {
        error = String(e?.message ?? e);
      }
      if (s.seq !== seq) return;
      if (!got && s.lenient && s.path) {
        s.lenient = false;
        s.path = "";
        this.load(i, cx);
        return;
      }
      s.lenient = false;
      s.loading = false;
      const asked = s.again;
      s.again = false;
      if (got) this.show(i, got);
      else if (!quiet || asked) {
        s.entries = [];
        s.error = error;
        this.sift(i);
      }
      cx.notify();
    });
  }

  // The refresh button, or F5: both sides read again in place. What is picked or found stays
  // as far as its rows are still there. The button turns until both have answered.
  refresh(cx) {
    this.sides.forEach((s, i) => {
      if (s.loading) return;
      s.again = true;
      this.load(i, cx, true);
    });
    cx.notify();
  }

  // A folder that was read, now on show on side i. What was picked there stays, as far as it
  // is still in it. Where the right side is, is kept for the next window.
  show(i, got) {
    const s = this.sides[i];
    Object.assign(s, { path: got.path, home: got.home, entries: got.entries, more: got.more, error: null });
    const there = new Set(got.entries.map((e) => e.name));
    for (const n of [...s.picked]) if (!there.has(n)) s.picked.delete(n);
    this.sift(i);
    const was = shared(SIDE);
    if (i === 1 && (was?.on !== s.on || was?.path !== s.path)) setShared(SIDE, { on: s.on, path: s.path });
  }

  // What side i shows, worked out where its entries or the words in its find box change, and
  // never while the window is drawn: the window is drawn at each move of the pointer while a
  // row is held, and a draw has 50 ms. `total` is how many rows there are: every entry, or
  // with words in the find box, those whose names have them, best first. `rows` are the
  // first ROWS of them, the rows on show, and `runs` each of their names in runs of the
  // letters found and the others.
  sift(i) {
    const s = this.sides[i];
    const finding = words(s.find).length > 0;
    const found = finding ? rank(s.entries, s.find) : null;
    const shown = finding ? found.slice(0, ROWS) : null;
    s.view = {
      entries: s.entries, find: s.find, finding, total: finding ? found.length : s.entries.length,
      rows: finding ? shown.map((r) => r.item) : s.entries.slice(0, ROWS),
      runs: finding ? new Map(shown.map((r) => [r.item.name, runs(r.item.name, r.hits)])) : null,
    };
    return s.view;
  }

  // The rows on show on side i, in the order on show, as sift() last worked them out. A draw
  // that finds them out of date works them out itself, which no change of entries or words
  // should leave it to do.
  view(i) {
    const s = this.sides[i];
    return s.view?.entries === s.entries && s.view.find === s.find ? s.view : this.sift(i);
  }

  go(i, on, path, cx) {
    const s = this.sides[i];
    // Another folder, or another machine: what was found by name goes, and a path being typed
    // for this one goes with it.
    if (on !== s.on || (path || s.home) !== s.path) this.clear(i, cx);
    this.shut(i, cx);
    Object.assign(s, { on, path, entries: [], more: false, anchor: null, again: false });
    s.picked.clear();
    this.sift(i);
    this.hold = null;
    this.armed = 0;
    this.load(i, cx);
    this.guard();
    this.scout(cx);
    cx.notify();
  }

  // A field got the keyboard (`on`) or lost it. A path field that loses it gives the way
  // down back, and goes nowhere. An empty find field that loses it is the button again.
  // A field that loses it after another one got it leaves that one's keyboard alone.
  heard(kind, i, on, cx) {
    const had = this.keyboard?.kind === kind && this.keyboard.side === i;
    if (on) this.keyboard = { kind, side: i };
    else if (had) this.keyboard = null;
    if (!on && kind === "path") this.shut(i, cx);
    if (kind === "find") this.sides[i].finding = on;
    cx?.notify();
  }

  // The side typing goes to: the one under the pointer, else the one last pressed on.
  target() {
    return this.under.side ?? this.last;
  }

  // A key, while the window or one of its fields holds the keyboard. In a field a key is the
  // field's own, the password's included, except Esc: a field lets it through once it has
  // nothing of its own to dismiss, and it then ends what that field is doing. With the
  // window's own keyboard, see the header. Keys with Cmd or Ctrl are left to Herdr.
  key(e, cx) {
    const k = e?.modifiers ?? {}, f = this.keyboard;
    if (e?.key === "escape") {
      if (f?.kind === "path") this.shut(f.side, cx);
      else if (f?.kind === "find") this.clear(f.side, cx, true);
      else if (f || !this.undo(cx)) closeOverlay(this.overlay);
      cx.stop_propagation();
      return;
    }
    // F5 reads both sides again, from a field too: none of them takes it. Alt is let be: F5
    // sent to Herdr on Linux (xdotool, under Xvfb) arrived with it.
    if (e?.key === "f5" && !k.platform && !k.control) {
      this.refresh(cx);
      cx.stop_propagation();
      return;
    }
    if (f || !this.handle.is_focused()) return;
    const i = this.target(), s = this.sides[i], ch = e?.key_char ?? "";
    // A character typed with neither Cmd, Ctrl nor Alt. A space starts nothing: it only parts
    // words once there is one.
    const typed = ch && !k.platform && !k.control && !k.alt && !/[\u0000-\u001f\u007f]/.test(ch) && (s.find || ch.trim());
    if (e?.key === "backspace") {
      if (s.find) this.seek(i, chars(s.find).slice(0, -1).join(""), cx);
      else this.parent(i, cx);
    } else if (e?.key === "enter") {
      if (!this.view(i).finding) return;
      this.take(i, cx);
    } else if (typed) {
      if (ch === "/" || ch === "~") this.edit(i, ch, cx);
      else {
        this.seek(i, s.find + ch, cx);
        this.look(i, cx);
      }
    } else return;
    cx.stop_propagation();
  }

  // Esc with the window's own keyboard: one thing undone, if there is one. A path field that
  // is open closes, else what the side typing goes to finds is emptied, else what the other
  // side finds. False: nothing was left, and the window closes.
  undo(cx) {
    const order = [this.target(), 1 - this.target()];
    const open = order.find((j) => this.sides[j].editing);
    if (open !== undefined) {
      this.shut(open, cx);
      return true;
    }
    const finding = order.find((j) => this.sides[j].find || this.sides[j].finding);
    if (finding === undefined) return false;
    this.clear(finding, cx, true);
    return true;
  }

  // The way down to side i's folder becomes a field holding `text`, with the keyboard: the
  // folder's whole path as that machine writes it, all of it picked so that what is typed
  // replaces it, or the character typed to start a path, the caret after it.
  edit(i, text, cx, all = false) {
    const s = this.sides[i];
    s.tries += 1;
    Object.assign(s, { editing: true, bad: false });
    s.address.set_value(text);
    if (all) s.address.set_selected_range({ start: 0, end: text.length });
    s.address.focus();
    this.last = i;
    cx.notify();
  }

  // Side i's path field gives way to the way down, and what was typed goes nowhere, a path
  // still being read included. The window takes the keyboard back if the field had it.
  shut(i, cx) {
    const s = this.sides[i];
    s.tries += 1;
    if (!s.editing) return;
    Object.assign(s, { editing: false, bad: false });
    if (this.keyboard?.kind === "path" && this.keyboard.side === i) this.handle.focus();
    cx?.notify();
  }

  // Enter in side i's path field. What was typed is read on that machine first, and the side
  // stays as it is meanwhile. Once read, the side shows it and the field closes: a folder, or
  // a file's folder with that file picked alone and scrolled into sight, its name in the find
  // box when it would be past the rows the side draws. The folder on show,
  // typed again, is read again, and keeps what is picked and found there. A path that can't
  // be read leaves the side on its folder and the field open, in peach, and a notice says
  // why. Only the last path tried counts, and none once the field has closed.
  reach(i, cx) {
    const s = this.sides[i], on = s.on;
    const path = typedPath(s.address.value(), s.path || s.home);
    if (path === null) return;
    const seq = (s.tries += 1);
    cx.spawn(async (cx) => {
      let got = null, why = "";
      try {
        got = await listing(on, path);
      } catch (e) {
        why = String(e?.message ?? e);
      }
      if (s.tries !== seq) return;
      if (!got) {
        s.bad = true;
        notify({ title: `${base(path) || path} can't be read`, body: `${why}.`, level: "warning" });
        cx.notify();
        return;
      }
      const same = got.path === s.path;
      // A folder that was still being read there is not wanted any more.
      s.seq += 1;
      Object.assign(s, { loading: false, lenient: false });
      if (!same) {
        s.picked.clear();
        s.anchor = null;
        this.hold = null;
        this.armed = 0;
      }
      this.show(i, got);
      const file = got.file && got.entries.some((e) => e.name === got.file) ? got.file : null;
      if (file) {
        const other = this.sides[1 - i];
        other.picked.clear();
        other.anchor = null;
        s.picked.clear();
        s.picked.add(file);
        s.anchor = file;
        this.armed = 0;
      }
      // What was found by name goes with its folder, and when it would hide the file. A file
      // that is still not on show, past the rows a side draws, is found by its name.
      const shown = () => this.view(i).rows.findIndex((e) => e.name === file);
      if (!same || (file && shown() < 0)) this.clear(i, cx);
      if (file && shown() < 0 && words(file).length) this.seek(i, file, cx);
      if (file && shown() >= 0) s.scroll.scroll_to_item(shown());
      this.shut(i, cx);
      this.guard();
      this.scout(cx);
      cx.notify();
    });
  }

  // Side i's find box opens as a field, with the keyboard.
  look(i, cx) {
    this.sides[i].finding = true;
    this.sides[i].finder.focus();
    this.last = i;
    cx.notify();
  }

  // What side i finds, set from here: its field shows it, and the first row found comes into
  // sight. (A field told its text says nothing of it, so the window updates itself.)
  seek(i, text, cx) {
    const s = this.sides[i];
    s.find = text;
    if (s.finder.value() !== text) s.finder.set_value(text);
    this.sift(i);
    s.scroll.scroll_to_item(0);
    cx?.notify();
  }

  // Side i finds nothing any more. Its box is the button again, unless its field has the
  // keyboard and keeps it; `release`: the window takes the keyboard back from that field.
  clear(i, cx, release = false) {
    const s = this.sides[i], had = this.keyboard?.kind === "find" && this.keyboard.side === i;
    if (s.find) this.seek(i, "", cx);
    if (!had || release) s.finding = false;
    if (had && release) this.handle.focus();
    cx?.notify();
  }

  // Enter on what side i finds: the first row found. A folder opens, a file is picked alone.
  take(i, cx) {
    const s = this.sides[i], v = this.view(i), first = v.finding ? v.rows[0] : null;
    if (!first) return;
    if (first.dir) this.go(i, s.on, join(s.path, first.name), cx);
    else {
      this.hold = null;
      s.picked.clear();
      this.pick(i, first.name, cx);
    }
  }

  // Backspace with nothing found on side i: the folder above, if there is one. The top is
  // "/", or on a Windows side the top of the drive ("C:/").
  parent(i, cx) {
    const s = this.sides[i], top = drive(s.path) ?? "/";
    if (!s.path || s.path === top) return;
    const up = s.path.replace(/\/+$/, "").replace(/\/[^/]*$/, "");
    this.go(i, s.on, up.length < top.length ? top : up, cx);
  }

  // Picks one more row, or lets it go. What is picked is on one side: the other side takes it.
  pick(i, name, cx) {
    const s = this.sides[i], other = this.sides[1 - i];
    other.picked.clear();
    other.anchor = null;
    if (!s.picked.delete(name)) s.picked.add(name);
    s.anchor = name;
    this.armed = 0;
    this.guard();
    cx.notify();
  }

  // The rows of side i from one name to another, both included, of those on show and in the
  // order on show: rows the find box hides, and those past the ROWS a side draws, are left out.
  span(i, a, b) {
    const rows = this.view(i).rows;
    const x = rows.findIndex((e) => e.name === a), y = rows.findIndex((e) => e.name === b);
    if (y < 0) return [];
    if (x < 0) return [b];
    return rows.slice(Math.min(x, y), Math.max(x, y) + 1).map((e) => e.name);
  }

  // A press on a row. Plain: that row alone. With Shift: every row from the last one
  // clicked to this one, in place of what was picked (with Cmd too: added to it). With
  // Cmd, or Ctrl: this row too, or no longer.
  // A plain press may be the start of more, so the row is held until the button comes up:
  // see move() and up(). A row that was picked already is left as it is for now, so that
  // several picked rows can be carried by any one of them.
  press(i, name, ev, cx) {
    const s = this.sides[i], k = ev?.modifiers ?? {};
    const more = Boolean(k.platform || k.control);
    this.hold = null;
    if (k.shift && s.anchor !== null && s.anchor !== name && this.view(i).rows.some((e) => e.name === s.anchor)) {
      const other = this.sides[1 - i];
      other.picked.clear();
      other.anchor = null;
      if (!more) s.picked.clear();
      for (const n of this.span(i, s.anchor, name)) s.picked.add(n);
      this.armed = 0;
      this.guard();
      cx.notify();
    } else if (more) this.pick(i, name, cx);
    else {
      const was = s.picked.has(name);
      if (!was) {
        s.picked.clear();
        this.pick(i, name, cx);
      } else s.anchor = name;
      const at = ev?.position ?? { x: 0, y: 0 };
      this.hold = { side: i, name, was, x: at.x, y: at.y, kind: null, to: name, px: null, py: null };
    }
  }

  // A press on the empty part of a list lets go of what is picked there. Held and moved up
  // over the rows, it sweeps them from the last one.
  blank(i, ev, cx) {
    const s = this.sides[i], k = ev?.modifiers ?? {};
    this.hold = null;
    if (k.shift || k.platform || k.control) return;
    const at = ev?.position ?? { x: 0, y: 0 };
    this.hold = { side: i, name: null, was: false, x: at.x, y: at.y, kind: null, to: null, px: null, py: null };
    if (!s.picked.size) return;
    s.picked.clear();
    s.anchor = null;
    this.armed = 0;
    this.guard();
    cx.notify();
  }

  // The pointer moved: over a row (`name`, on side `i`), over a side (`name` null), or
  // anywhere in Herdr's window (both null: the window-wide event, whose `local_position`
  // is against this window's box). Every move in Herdr's window is heard, and says whether
  // the left button is held. A held row is followed while it is, and a move without it ends
  // a hold whose release was not heard (the button came up outside Herdr's window).
  // With the button held, no hold of the window's own and no press heard in Herdr's window,
  // files are being dragged in from outside the app.
  move(i, name, ev, cx) {
    const at = ev?.position ?? { x: NaN, y: NaN };
    const left = ev?.pressed_button === "left";
    const before = this.sight();
    // What is under the pointer. A row and a side say so for themselves. Whatever else hears
    // a move takes the pointer to be over neither, unless a row or a side said where it is at
    // this very point. So it comes out the same whichever of them hears the move first.
    const u = this.under, here = u.x === at.x && u.y === at.y;
    if (name !== null) this.under = { side: i, name, x: at.x, y: at.y };
    else if (i !== null) this.under = { side: i, name: here && u.side === i ? u.name : null, x: at.x, y: at.y };
    else if (!here) this.under = { side: null, name: null, x: at.x, y: at.y };
    const h = this.hold;
    let changed = false;
    if (h && !left) this.hold = null;
    else if (h) changed = this.follow(h, i, name, ev);
    else if (left && !this.down) {
      const fresh = !this.outside;
      this.outside = Date.now();
      if (fresh) this.quiet(cx);
    }
    if (!left) {
      this.down = false;
      this.outside = 0;
    }
    if (changed || this.sight() !== before) cx.notify();
  }

  // A held row, with the button down. Once the pointer is SLACK away from the press, the
  // press becomes one of two things. Up or down first: a sweep, which picks every row from
  // the held one to the one under the pointer. Sideways first, or from a row that was picked
  // before the press: a carry, which takes what is picked along, to be let go over the other
  // side. A sweep that began on a row becomes a carry of that row alone once the pointer is
  // over the other side. True when what is picked changed.
  follow(h, i, name, ev) {
    const p = ev?.position;
    // Where the pointer is in this window, for the chip drawn by what is carried.
    if (i === null && name === null) {
      const at = ev?.local_position ?? (p && ev?.bounds ? { x: p.x - ev.bounds.x, y: p.y - ev.bounds.y } : null);
      if (at && (h.px === null || Math.abs(at.x - h.px) + Math.abs(at.y - h.py) >= 2)) {
        h.px = at.x;
        h.py = at.y;
      }
    }
    let changed = false;
    if (!h.kind) {
      if (!p) return false;
      const dx = Math.abs(p.x - h.x), dy = Math.abs(p.y - h.y);
      if (Math.max(dx, dy) < SLACK) return false;
      h.kind = h.name === null || (!h.was && dy >= dx) ? "sweep" : "carry";
    }
    const s = this.sides[h.side];
    if (h.kind === "sweep" && h.name !== null && this.under.side === 1 - h.side) {
      s.picked.clear();
      s.picked.add(h.name);
      s.anchor = h.name;
      h.kind = "carry";
      this.armed = 0;
      this.guard();
      changed = true;
    }
    if (h.kind === "sweep") {
      if (i !== h.side || name === null || name === h.to) return false;
      const shown = this.view(h.side).rows;
      const from = h.name ?? shown[shown.length - 1]?.name ?? name;
      const rows = this.span(h.side, from, name);
      s.picked.clear();
      for (const n of rows) s.picked.add(n);
      s.anchor = from;
      h.to = name;
      this.armed = 0;
      this.guard();
      return true;
    }
    return changed;
  }

  // What a move can change in the picture: what a hold has become, where the chip of what is
  // carried is, and where that, or what is dragged in, would land.
  sight() {
    const h = this.hold, a = this.aim();
    return `${h ? h.kind ?? "held" : "-"} ${h?.kind === "carry" ? `${h.px} ${h.py}` : ""} ${a ? `${a.side} ${a.into ?? ""}` : "-"}`;
  }

  // Where what is carried, or dragged in from outside the app, would land if let go now:
  // { side, into }, `into` being the folder's row under the pointer (null: the side's own
  // folder). Null when it would land nowhere: carried rows land only on the other side.
  aim() {
    const u = this.under, h = this.hold;
    const carry = h?.kind === "carry";
    if (u.side === null || (!carry && !this.outside)) return null;
    const s = this.sides[u.side];
    const into = this.folder(u.side, u.name);
    if (!carry) return s.loading || s.error ? null : { side: u.side, into };
    const p = this.plan(into);
    return p?.ready && p.from === h.side && p.to === u.side ? { side: u.side, into } : null;
  }

  // The name of row `name` on side `i` when it is a folder's on show, else null.
  folder(i, name) {
    return name !== null && this.sides[i] && this.view(i).rows.some((e) => e.name === name && e.dir) ? name : null;
  }

  // Files dragged in from outside the app: when such a drag leaves the window nothing says
  // so, so it is over once nothing was heard of it for QUIET, or STILL on Linux.
  quiet(cx) {
    if (this.quieting) return;
    this.quieting = true;
    const wait = quietFor();
    const look = (cx) => {
      const left = wait - (Date.now() - this.outside);
      if (this.outside && left > 0) return cx.timer.after(left, look);
      this.quieting = false;
      if (!this.outside) return;
      this.outside = 0;
      cx.notify();
    };
    cx.timer.after(wait, look);
  }

  // The button came up over a row (`name`, on side `i`), over a side (`name` null), or
  // elsewhere in this window (both null). The element under the pointer hears it first, then
  // the ones around it, and the first to hear it ends the hold: a row before its list and
  // its side. A carry let go over the other side is the arrow pressed: the copy starts, or,
  // with a picked name already there, the arrow turns red and waits for a press of its own.
  // Let go on a folder's row there, it goes into that folder (see land()). A row that was
  // picked, pressed and let go in place, is then the only one picked, or, if it was the
  // only one, no longer picked.
  up(i, name, cx) {
    const h = this.hold;
    if (!h) return;
    this.hold = null;
    const s = this.sides[h.side];
    if (h.kind === "carry") {
      if (i === 1 - h.side) this.send(cx, this.folder(i, name));
    } else if (!h.kind && h.was && i === h.side) {
      if (s.picked.size > 1) {
        s.picked.clear();
        s.picked.add(h.name);
      } else {
        s.picked.delete(h.name);
        s.anchor = null;
      }
      this.armed = 0;
      this.guard();
    }
    cx.notify();
  }

  // The left button came up anywhere in Herdr's window. Over this window, its elements end
  // the hold in up(). Elsewhere none of them hears it, and the hold is over with nothing
  // copied. Which of the two hears the release first is not counted on: the hold is let go
  // here only after both have.
  loose(cx) {
    this.down = false;
    if (this.outside) {
      this.outside = 0;
      cx.notify();
    }
    const h = this.hold;
    if (!h) return;
    cx.timer.after(0, (cx) => {
      if (this.hold !== h) return;
      this.hold = null;
      cx.notify();
    });
  }

  // What the arrow would do now: which side gives and which takes, whether it can, and
  // which of the picked names are already there. `into`: the folder of a row on the side
  // that takes, in place of the side's own.
  plan(into = null) {
    const from = this.sides.findIndex((s) => s.picked.size > 0);
    if (from < 0) return null;
    const src = this.sides[from], dst = this.sides[1 - from];
    const names = [...src.picked];
    const dir = into === null ? dst.path : join(dst.path, into);
    const there = new Set(dst.entries.map((e) => e.name));
    const same = src.on === dst.on && within(src.path, dir) && within(dir, src.path);
    // On one machine, a picked folder can't go into itself, nor into a folder inside it.
    const inside = !same && src.on === dst.on && names.some((n) => within(dir, join(src.path, n)));
    const ready = !same && !inside && !dst.loading && !dst.error;
    return { from, to: 1 - from, src, dst, dir, into, names, same, inside, ready, clash: ready && into === null ? names.filter((n) => there.has(n)) : [] };
  }

  // The arrow pressed, or carried rows let go over the other side. `into`: let go on that
  // folder's row, which is one gesture and replaces nothing (land()).
  send(cx, into = null) {
    const p = this.plan(into);
    if (!p?.ready) return;
    if (into !== null) {
      const rows = [p.from, p.src.on, p.src.path, ...p.names].join("\n");
      this.land(p.to, into, p.names, (cx) => {
        const q = this.plan(into);
        // Still the same rows, from the same folder.
        if (q?.ready && [q.from, q.src.on, q.src.path, ...q.names].join("\n") === rows) this.ship(q, cx);
      }, cx);
      return;
    }
    const now = Date.now();
    if (p.clash.length && now - this.armed >= ARM) {
      const press = (this.armed = now);
      cx.timer.after(ARM, (cx) => {
        if (this.armed !== press) return;
        this.armed = 0;
        cx.notify();
      });
      cx.notify();
      return;
    }
    this.ship(p, cx);
  }

  // Starts the copy a plan is for. With a password typed, directly to the other machine. The
  // field is emptied at once.
  ship(p, cx) {
    this.armed = 0;
    const one = p.names.length === 1 && !p.src.entries.find((e) => e.name === p.names[0])?.dir;
    const job = { from: p.src.on, paths: p.names.map((n) => join(p.src.path, n)), to: p.dst.on, dir: p.dir };
    const hop = this.hop(p), secret = hop ? this.secret.value() : "";
    if (this.secret.value()) this.secret.set_value("");
    p.src.picked.clear();
    p.src.anchor = null;
    this.guard();
    this.start(job, one, cx, secret ? hop : null, secret);
    cx.notify();
  }

  // Into the folder of a row (`into`, on side `i`): a gesture with no second press to ask
  // for, so it never replaces anything. That folder is read first. When one of `names` is
  // already in it, or it can't be read, nothing is copied and a notice says why. Else `go`
  // starts the copy, unless the side shows another folder by then.
  land(i, into, names, go, cx) {
    const s = this.sides[i], on = s.on, path = s.path;
    cx.spawn(async (cx) => {
      let got;
      try {
        got = await listing(on, join(path, into));
      } catch (e) {
        notify({ title: `${into} can't be read`, body: `${String(e?.message ?? e)}. Nothing was copied.`, level: "warning" });
        return;
      }
      const there = new Set(got.entries.map((e) => e.name));
      const clash = names.filter((n) => there.has(n));
      if (clash.length) {
        notify({ title: `${clash[0]} is already in ${into}`, body: "Nothing was copied. Open the folder and use the arrow to replace it.", level: "warning" });
        return;
      }
      if (s.on !== on || s.path !== path) return;
      go(cx);
    });
  }

  start(job, one, cx, hop = null, secret = "") {
    cx.spawn(async (cx) => {
      try {
        const id = await startCopy(job, this.machines, one, hop);
        if (hop) {
          // Files that come from the far machine are a login each.
          this.keys.set(id, { secret, armed: true, left: hop.on === job.from ? 1 : job.paths.length });
          this.hurry(id, 0, cx);
        }
      } catch (e) {
        notify({ title: "The copy did not start", body: String(e?.message ?? e), level: "error" });
      }
      cx.notify();
    });
  }

  // A direct copy that just started is looked at often, until its first prompt has the password.
  hurry(id, n, cx) {
    const k = this.keys.get(id);
    if (!k || this.fed.has(id) || n >= LOOKS) return;
    this.watch(id, cx);
    cx.timer.after(SOON, (cx) => this.hurry(id, n + 1, cx));
  }

  // Looks at a copy's screen: how far it is, and whether it stands at a password prompt.
  // A prompt gets the password this window holds for that copy, once: it is not typed
  // again until the screen has moved on, and never after a login was refused, which ends
  // the copy instead.
  watch(id, cx) {
    cx.spawn(async (cx) => {
      let far;
      try {
        far = await meter(id);
      } catch {
        return;
      }
      const k = this.keys.get(id);
      if (k && far.denied) {
        this.keys.delete(id);
        endCopy(id).catch(() => {});
      } else if (k && !far.ask) k.armed = true;
      else if (k?.armed) {
        k.armed = false;
        k.left -= 1;
        if (k.left <= 0) this.keys.delete(id);
        this.fed.set(id, Date.now());
        feed(id, k.secret).catch(() => {});
      }
      // Asking, with nothing here to answer: the pill says so, and its peek takes the typing.
      const asking = far.ask && !this.keys.has(id) && Date.now() - (this.fed.get(id) ?? 0) > TYPED;
      const was = this.meters[id];
      if (far.line === was?.line && asking === Boolean(was?.asking)) return;
      this.meters[id] = { ...far, asking };
      cx.notify();
    });
  }

  // Files dropped on a side from outside the app (this computer's) go into its folder, and
  // dropped on a folder's row (`into`), into that folder. A drop is one gesture, with no
  // second press to ask for, so it never replaces anything.
  drop(i, dropped, cx, into = null) {
    const s = this.sides[i];
    this.outside = 0;
    cx.notify();
    // Windows names dropped files with "\", which the window writes as "/" (plain()).
    const paths = (dropped ?? []).map(plain);
    if (!paths.length || s.loading || s.error) return;
    const dir = into === null ? s.path : join(s.path, into);
    // A folder of this computer can't go into itself, nor into a folder inside it.
    const self = s.on === null ? paths.find((p) => within(dir, p.replace(/\/+$/, ""))) : null;
    if (self) {
      notify({ title: `${base(self)} can't be copied into itself`, body: "Nothing was copied.", level: "warning" });
      return;
    }
    if (into !== null) {
      this.land(i, into, paths.map(base), (cx) => this.start({ from: null, paths, to: s.on, dir }, false, cx), cx);
      return;
    }
    const there = new Set(s.entries.map((e) => e.name));
    const clash = paths.map(base).filter((n) => there.has(n));
    if (clash.length) {
      notify({ title: `${clash[0]} is already there`, body: "Nothing was copied. Pick it on the other side to replace it.", level: "warning" });
      return;
    }
    this.start({ from: null, paths, to: s.on, dir: s.path }, false, cx);
  }

  // Every so often: a copy that started or ended may have changed a folder on show, and
  // the ones under way say how far they are.
  tick(cx) {
    const list = copies();
    const now = list.map((c) => c.id + (c.failed ? "!" : "")).join(" ");
    if (this.seen !== null && now !== this.seen) this.sides.forEach((s, i) => { if (!s.loading) this.load(i, cx, true); });
    this.seen = now;
    const live = (id) => list.some((c) => c.id === id && !c.failed);
    for (const id of Object.keys(this.meters)) if (!live(id)) delete this.meters[id];
    // A copy that ended takes its password with it.
    for (const id of [...this.keys.keys()]) if (!live(id)) this.keys.delete(id);
    for (const id of [...this.fed.keys()]) if (!live(id)) this.fed.delete(id);
    for (const c of list) if (!c.failed) this.watch(c.id, cx);
    this.scout(cx);
  }

  render() {
    const t = theme();
    const p = props() ?? {};
    const m = model(this.machines.filter((k) => !k.temporary));
    const red = danger(t);
    const plan = this.plan();
    const armed = Boolean(plan?.clash.length) && Date.now() - this.armed < ARM;
    // Two other machines on show: what is known of the direct way between them, the one
    // the picked rows would take, and whether a password is typed for it.
    const two = this.pair();
    const route = two ? this.routes.get(two.join("\n")) : null;
    const hop = this.hop(plan);
    const typed = Boolean(hop) && this.secret.value().length > 0;
    // Rows being carried to the other side, and where the pointer has them.
    const held = this.hold;
    const carry = held?.kind === "carry" && plan?.from === held.side ? held : null;
    // Where they, or files dragged in from outside the app, would land if let go now.
    const aim = this.aim();
    // A press on a control is its own: it does not move the window, and ends any hold.
    const mine = (_e, cx) => {
      this.hold = null;
      this.down = true;
      cx.stop_propagation();
    };
    // A press on a control of side i is that side's too: typing goes there while the pointer
    // is over neither side.
    const own = (i) => (ev, cx) => {
      this.last = i;
      mine(ev, cx);
    };

    // A machine among the others: the one a side shows is raised.
    const chip = (i, g) => {
      const on = this.sides[i].on === g.name;
      const there = g.state === "connected", login = g.state === "needs_login";
      return h_flex().id(`m${i}-${g.name ?? "local"}`).h(24).flex_none().pl(7).pr(9).gap(5).items_center().rounded(12)
        .text_color(on ? t.foreground : login ? t.blocked : t.muted)
        .when(on, (el) => el.bg(t.raised))
        .when(!on && there, (el) => el.cursor_pointer().hover((x) => x.bg(t.hover).text_color(t.foreground)))
        .when(!there, (el) => el.opacity(0.5).tooltip(login ? `${g.name} needs a login: run hc machine login ${g.name}` : `${g.name}: ${(g.why ?? g.state).replace(/_/g, " ")}`))
        .on_mouse_down("left", own(i))
        .on_click((_e, cx) => { if (there && !on) this.go(i, g.name, "", cx); })
        .child(svg(ICON(g.name === null ? "laptop" : "server")).size(13).flex_none())
        .child(div().max_w(130).truncate().text_size(12).font_family(DISPLAY).font_semibold().child(nameOf(g.name)));
    };

    // Places to jump to on a side's machine: home, the root, and each project there. On a
    // Windows side the root is the top of the drive the folder on show is on ("C:").
    const places = (i) => {
      const s = this.sides[i];
      const spot = (id, path, o) => tile(t, {
        id: `p${i}-${id}`, size: 22, ...o, active: Boolean(s.home) && s.path === (path || s.home),
        onClick: (_e, cx) => this.go(i, s.on, path, cx), onPress: own(i),
      });
      // A project at home is drawn as a house, which the first tile already is.
      const mineOf = (m.groups.find((g) => g.name === s.on)?.spaces ?? []).filter((sp) => sp.name !== "~");
      const top = drive(s.path || s.home);
      return h_flex().flex_none().h(24).min_w(0).gap(5).items_center().overflow_x_hidden()
        .child(spot("home", "", { name: "~", tip: "Home" }))
        .child(top ? spot("root", top, { name: top, sign: top.slice(0, 2), tip: `The top of drive ${top.slice(0, 2)}` })
          : spot("root", "/", { name: "/", sign: "/", tip: "The top folder, /" }))
        .children(mineOf.map((sp) => {
          // Herdr writes a Windows folder with "\", the window with "/".
          const at = plain(placeOf(sp));
          return spot(sp.id, at, { name: sp.name, hue: sp.hue, tip: `${sp.label}, ${tilde(at) || "~"}` });
        }));
    };

    // The way down to the folder on show: from home when it is under home, else from the top,
    // which is "/", or on a Windows side the drive ("C:").
    const crumbs = (i) => {
      const s = this.sides[i];
      const home = s.home.length > 1 ? s.home.replace(/\/+$/, "") : "";
      const under = Boolean(home) && within(s.path, home);
      const disk = drive(s.path);
      const from = under ? home : disk ? disk.slice(0, 2) : "";
      const rest = (s.path || "").slice(from.length).split("/").filter(Boolean);
      const top = under || !s.path ? { home: true, label: "~", path: "" } : disk ? { label: disk.slice(0, 2), path: disk } : { label: "/", path: "/" };
      const all = [top, ...rest.map((seg, k) => ({ label: seg, path: `${from}/${rest.slice(0, k + 1).join("/")}` }))];
      // A long way shows its end: the dots stand for the rest, and lead back to it. Short of
      // room, as when the find box is open, the parts before the folder on show give way
      // first, and the folder's own name is cut only past 120px.
      const shown = all.length > 4 ? [{ ...all[all.length - 4], label: "…" }, ...all.slice(-3)] : all;
      const keep = (c) => (c.home ? 20 : Math.min(Math.ceil(textWidth(c.label, 12)) + 8, 120));
      return h_flex().flex_shrink(1).h(20).min_w(0).gap(1).items_center().overflow_x_hidden().text_size(12)
        .children(shown.flatMap((c, k) => {
          const last = k === shown.length - 1;
          const part = h_flex().id(`c${i}-${k}`).flex_shrink(last ? 1 : 4).min_w(last ? keep(c) : 0).h(20).px(4).items_center().rounded(5).cursor_pointer()
            .text_color(last ? t.foreground : t.muted)
            .hover((x) => x.bg(t.hover).text_color(t.foreground))
            .tooltip(last ? "Read this folder again" : c.home ? "Home" : tilde(c.path))
            .on_mouse_down("left", own(i))
            .on_click((_e, cx) => (last ? this.load(i, cx) : this.go(i, s.on, c.path, cx)))
            // Home is a house here too, as on its tile.
            .child(c.home ? svg(ICON("home")).size(12).flex_none() : div().min_w(0).truncate().line_height("20px").child(c.label));
          return k ? [svg(ICON("chevron-right")).size(9).flex_none().text_color(t.dim), part] : [part];
        }));
    };

    // The way down, in a box that takes a path, as a file manager's address bar does: a
    // click beside its parts makes it a field holding the folder's whole path. Hovered, it
    // shows its edge. A path that could not be read leaves the field in peach.
    const way = (i) => {
      const s = this.sides[i];
      const box = h_flex().id(`path${i}`).flex_1().min_w(0).h(22).items_center().rounded(6).border_1();
      if (s.editing) {
        return box.px(6).bg(t.background).border_color(s.bad ? t.blocked : t.accent)
          // A press in the field is the field's: it does not move the window.
          .on_mouse_down("left", own(i))
          .child(Input.new(s.address).flex_1().h_full().text_size(12).text_color(t.foreground));
      }
      return box.border_color(alpha(t.border, "00")).hover((x) => x.border_color(t.border))
        .child(crumbs(i))
        .child(div().id(`type${i}`).flex_1().h_full().cursor_text().tooltip("Type a path")
          .on_mouse_down("left", own(i))
          .on_click((_e, cx) => this.edit(i, s.path || s.home, cx, true)));
    };

    // The find box at the end of the way down: a magnifier, which opens into a field. The
    // field stays for as long as it holds something, or has the keyboard.
    const finder = (i) => {
      const s = this.sides[i];
      if (!s.find && !s.finding) {
        return div().id(`find${i}`).flex_none().size(22).rounded(6).flex().items_center().justify_center().cursor_pointer()
          .text_color(t.dim).hover((x) => x.bg(t.hover).text_color(t.foreground))
          .tooltip("Find by name")
          .on_mouse_down("left", own(i))
          .on_click((_e, cx) => this.look(i, cx))
          .child(svg(ICON("search")).size(13));
      }
      const keyed = this.keyboard?.kind === "find" && this.keyboard.side === i;
      return h_flex().id(`find${i}`).flex_none().w(150).h(22).pl(6).pr(2).gap(5).items_center().rounded(6).bg(t.background).border_1()
        .border_color(keyed ? t.accent : t.border)
        // A press anywhere in the box gives the field the keyboard.
        .on_mouse_down("left", (ev, cx) => {
          own(i)(ev, cx);
          s.finder.focus();
        })
        .child(svg(ICON("search")).size(12).flex_none().text_color(keyed ? t.accent : t.dim))
        .child(Input.new(s.finder).flex_1().h_full().text_size(12).text_color(t.foreground))
        .when(Boolean(s.find), (el) => el.child(div().id(`unfind${i}`).flex_none().size(16).rounded(4).flex().items_center().justify_center().cursor_pointer()
          .text_color(t.dim).hover((x) => x.bg(t.hover).text_color(t.foreground))
          .tooltip("Clear")
          .on_mouse_down("left", own(i))
          .on_click((_e, cx) => this.clear(i, cx))
          .child(svg(ICON("x")).size(10))));
    };

    // While a side draws fewer rows than it has, how many of how many, where it is seen at
    // once: the list's foot says it too, but is out of sight until the list is scrolled to it.
    // A folder of more entries than are read has a + on that, and the rest can't be found by
    // name: a path typed reaches them.
    const cut = (i) => {
      const s = this.sides[i], v = this.view(i);
      if (v.rows.length >= v.total) return null;
      return div().id(`cut${i}`).flex_none().px(2).text_size(11).text_color(t.dim)
        .tooltip(s.more ? "Find by name or type a path for the rest" : "Find by name for the rest")
        .child(`${v.rows.length} / ${v.total}${s.more ? "+" : ""}`);
    };

    const list = (i) => {
      const s = this.sides[i], v = this.view(i);
      // With something picked on the other side, this is where it would land.
      const taking = plan?.to === i && plan.ready ? plan : null;
      // Aimed at a folder's row here, nothing in this folder would be replaced.
      const hits = new Set(aim?.side === i && aim.into !== null ? [] : taking?.clash);
      // Let go now, what is carried or dragged in would land in this side's folder.
      const aimed = aim?.side === i && aim.into === null;
      const ink = aimed && carry && armed ? red : t.accent;
      const row = (e, k) => {
        const on = s.picked.has(e.name);
        // A picked name that is already here: this is what the copy would replace.
        const hit = hits.has(e.name);
        // A folder that would take what is let go over it.
        const into = aim?.side === i && aim.into === e.name;
        // With something typed in the find box, the first row found is the one Enter takes.
        const first = v.finding && k === 0;
        const edge = hit || into || first;
        const open = (_e, cx) => this.go(i, s.on, join(s.path, e.name), cx);
        const letters = hit && armed ? red : on || !e.name.startsWith(".") ? t.foreground : t.dim;
        return h_flex().id(`e${i}-${e.name}`).h(26).flex_none().pl(edge ? 6 : 7).pr(edge ? 2 : 3).gap(7).items_center().rounded(7).cursor_pointer()
          .when(on, (el) => el.bg(alpha(t.accent, "33")))
          .when(hit && !armed && !into, (el) => el.border_1().border_dashed().border_color(t.muted))
          .when(hit && armed && !into, (el) => el.border_1().border_color(alpha(red, "00")).bg(alpha(red, "33")))
          .when(into, (el) => el.border_1().border_color(t.accent).bg(mix(t.background, t.accent, 0.15)))
          .when(first && !hit && !into, (el) => el.border_1().border_color(t.input))
          .when(!on && !hit && !held, (el) => el.hover((x) => x.bg(t.hover)))
          // The rows being carried stay in their place, faint.
          .when(on && Boolean(carry), (el) => el.opacity(0.5).cursor_grabbing())
          .on_mouse_down("left", (ev, cx) => {
            cx.stop_propagation();
            this.down = true;
            // Typing after a press here goes to this side, whichever field had the keyboard.
            this.last = i;
            this.handle.focus();
            if (ev.click_count === 2) {
              this.hold = null;
              if (e.dir) open(ev, cx);
            } else this.press(i, e.name, ev, cx);
          })
          .on_mouse_move((ev, cx) => this.move(i, e.name, ev, cx))
          .on_mouse_up("left", (_e, cx) => this.up(i, e.name, cx))
          // Files from outside the app dropped here go into this folder. The row takes the
          // drop, so the side around it does not hear it.
          .when(e.dir, (el) => el.on_drop((ev, cx) => this.drop(i, ev.paths, cx, e.name)))
          .child(svg(ICON(e.dir ? "folder" : "file")).size(14).flex_none().text_color(into ? t.accent : hit && armed ? red : e.dir ? t.muted : t.dim))
          // A name found by what was typed: the letters found are in the accent. The letters
          // are runs of their own, and the last run is cut short when the name is too long.
          .child(v.finding
            ? h_flex().flex_1().min_w(0).overflow_x_hidden().text_size(12.5).text_color(letters)
              .children(v.runs.get(e.name).map((r, n, all) => (n < all.length - 1 ? div().flex_none() : div().min_w(0).flex_shrink(1).truncate()).child(r.text)
                .when(r.hit && !(hit && armed), (el) => el.text_color(t.accent))))
            : div().flex_1().min_w(0).truncate().text_size(12.5).text_color(letters).child(e.name))
          .when(e.size !== null, (el) => el.child(div().flex_none().pr(5).text_size(11).text_color(t.dim).child(bytes(e.size))))
          .when(e.dir, (el) => el.child(div().id(`in${i}-${e.name}`).flex_none().size(20).rounded(6).flex().items_center().justify_center()
            .text_color(t.dim).hover((x) => x.bg(t.input).text_color(t.foreground))
            .tooltip("Open")
            .on_mouse_down("left", (ev, cx) => {
              own(i)(ev, cx);
              this.handle.focus();
            })
            .on_click(open)
            .child(svg(ICON("chevron-right")).size(10))));
      };
      const note = (ink, words) => div().flex_none().p(8).text_size(12).text_color(ink).child(words);
      return v_flex().id(`list${i}`).flex_1().min_h(0).p(4).gap(1).rounded(10).border_1()
        .bg(aimed ? mix(t.background, ink, 0.1) : t.background)
        .border_color(aimed ? alpha(ink, "ff") : taking ? alpha(armed ? red : t.accent, "99") : t.border)
        .overflow_y_scrollbar().track_scroll(s.scroll)
        // The button coming up between the rows is heard here too, as Herdr's own lists hear it.
        .on_mouse_up("left", (_e, cx) => this.up(i, null, cx))
        .children(v.rows.map(row))
        .when(s.loading && !s.entries.length, (el) => el.child(h_flex().flex_none().h(40).justify_center()
          .child(svg(ICON("ring")).size(16).flex_none().text_color(t.working).spin(1300))))
        .when(Boolean(s.error), (el) => el.child(note(t.blocked, s.error)))
        .when(v.finding && !v.rows.length && s.entries.length > 0, (el) => el.child(note(t.dim, "Nothing by that name")))
        // Not every row is on show: how many are, of how many there are. A folder of more
        // entries than are read has a + on that.
        .when(v.rows.length > 0 && (v.rows.length < v.total || s.more), (el) => el.child(note(t.dim, `${v.rows.length} of ${v.total}${s.more ? "+" : ""} shown`)))
        .when(!s.loading && !s.error && !s.entries.length, (el) => el.child(note(t.dim, "Empty")))
        // The empty part under the rows: a press there lets go of what is picked, and gives
        // the window the keyboard back, as a press on a row does.
        .child(div().id(`blank${i}`).flex_1().min_h(0).on_mouse_down("left", (ev, cx) => {
          cx.stop_propagation();
          this.down = true;
          this.last = i;
          this.handle.focus();
          this.blank(i, ev, cx);
        }));
    };

    const side = (i) => v_flex().id(`side${i}`).flex_1().min_w(0).h_full().gap(6)
      .on_drop((e, cx) => this.drop(i, e.paths, cx))
      // Where the pointer is over this side, and where the button comes up. A press that no
      // control kept still says which side typing goes to.
      .on_mouse_move((ev, cx) => this.move(i, null, ev, cx))
      .on_mouse_up("left", (_e, cx) => this.up(i, null, cx))
      .on_mouse_down("left", () => { this.last = i; })
      .child(h_flex().flex_none().flex_wrap().gap(3).children(m.groups.map((g) => chip(i, g))))
      .child(places(i))
      .child(h_flex().flex_none().h(22).min_w(0).gap(4).items_center().child(way(i)).children([cut(i)].filter(Boolean)).child(finder(i)))
      .child(list(i));

    // The arrow: dashed while nothing is picked, then pointing where the picked rows go.
    const many = (n) => `${n} item${n === 1 ? "" : "s"}`;
    const go = Boolean(plan?.ready);
    // The arrow has words only for a press that would not copy, or would replace. What it
    // would copy, and where to, is in the picked rows and the border of the side that takes.
    const tip = !plan ? null
      : plan.same ? "Both sides show the same folder"
      : plan.inside ? "A folder can't be copied into itself"
      : !go ? "The other side can't be read yet"
      : armed ? `Again to replace ${many(plan.clash.length)}`
      : null;
    const arrow = div().id("send").flex_none().size(38).rounded_full().flex().items_center().justify_center()
      .when(!plan, (el) => el.border_1().border_dashed().border_color(t.input).text_color(t.dim))
      .when(Boolean(plan) && !go, (el) => el.bg(t.raised).text_color(t.dim))
      .when(go && !armed, (el) => el.bg(t.accent).text_color(INK).cursor_pointer().hover((x) => x.opacity(0.88)))
      .when(go && armed, (el) => el.bg(red).text_color(INK).cursor_pointer().loop("opacity", { from: 0.6, to: 1, period: 700 }))
      .when(Boolean(tip), (el) => el.tooltip(tip))
      .on_mouse_down("left", mine)
      .on_click((_e, cx) => this.send(cx))
      .child(svg(ICON(!plan ? "transfer" : plan.from === 0 ? "arrow-right" : "arrow-left")).size(plan ? 18 : 16));
    // How many rows are picked, when more than one: some may be out of sight.
    const count = plan && plan.names.length > 1 ? plan.names.length : 0;
    // Between two other machines, which way the copy would go: a bolt for a direct copy
    // (a password is typed), this computer's laptop for through here.
    const via = two && go ? (typed ? "bolt" : "laptop") : null;
    const middle = div().relative().flex_none()
      .child(arrow)
      .when(Boolean(via), (el) => el.child(h_flex().id("send-way").absolute().bottom(-7).right(-7).size(16).justify_center().items_center().rounded_full()
        .bg(t.chrome).border_1().border_color(armed ? red : typed ? t.accent : t.input).text_color(armed ? red : typed ? t.accent : t.muted)
        .tooltip(typed ? `Direct copy from ${plan.src.on} to ${plan.dst.on}` : "Through this computer")
        .child(svg(ICON(via)).size(10).flex_none())))
      .when(count > 0, (el) => el.child(h_flex().id("send-count").absolute().top(-7).right(-7).h(16).min_w(16).px(4).justify_center().items_center().rounded_full()
        .bg(t.chrome).border_1().border_color(armed ? red : t.accent).text_color(armed ? red : t.accent)
        .text_size(10).font_family(DISPLAY).font_bold().child(String(count))));

    // What is carried, drawn last so that it is on top: the first picked name and how many
    // more, a little off the pointer.
    const lifted = () => {
      const zoom = settings()?.zoom || 1;
      const first = plan.names[0];
      const dir = Boolean(plan.src.entries.find((e) => e.name === first)?.dir);
      const ink = aimedAt && armed ? red : t.accent;
      return h_flex().id("carried").absolute().left(carry.px / zoom + 12).top(carry.py / zoom + 14).h(26).pl(7).pr(9).gap(6).items_center().rounded(8)
        .bg(mix(t.chrome, ink, 0.3)).border_1().border_color(alpha(ink, "b3")).shadow_md()
        .child(svg(ICON(dir ? "folder" : "file")).size(14).flex_none())
        .child(div().max_w(180).truncate().text_size(12.5).child(first))
        .when(plan.names.length > 1, (el) => el.child(div().flex_none().text_size(11.5).font_family(DISPLAY).font_bold().text_color(ink).child(`+${plan.names.length - 1}`)));
    };

    // A direct copy between the two machines on show. A turning ring while it is being asked
    // about; then a bolt, faint when neither can log in to the other. When one can: the
    // machine whose password a copy takes, and the field for it.
    const direct = () => {
      const able = Boolean(route?.hops?.some((h) => h.ok));
      // Which of the two logs in to the other for this copy, and what the field is for.
      const tip = !route?.hops ? "Checking if direct copy is available"
        : !able ? says("No direct copy", ...route.hops.map((h) => `${h.on} → ${h.far}: ${h.why}`))
        : says(`${hop.on} logs in to ${hop.far}`, `Enter ${hop.user}@${hop.far}'s password to enable direct copy`);
      return h_flex().id("direct").flex_none().h(26).gap(6).items_center()
        .child(h_flex().id("direct-way").flex_none().h(24).px(4).gap(5).items_center().rounded(7).tooltip(tip)
          .text_color(typed ? t.accent : t.muted)
          .when(Boolean(route?.hops) && !able, (el) => el.opacity(0.45))
          .child(route?.hops ? svg(ICON("bolt")).size(14).flex_none() : svg(ICON("ring")).size(13).flex_none().text_color(t.working).spin(1300))
          .when(Boolean(hop), (el) => el
            .child(svg(ICON("server")).size(12).flex_none().text_color(t.dim))
            // Whose password: the user scp logs in as, and the machine it logs in to.
            .child(h_flex().id("direct-who").flex_none().items_center().text_size(12).font_family(DISPLAY).font_semibold()
              .child(div().max_w(100).truncate().text_color(t.muted).child(hop.user))
              .child(div().flex_none().text_color(t.dim).child("@"))
              .child(div().max_w(110).truncate().text_color(t.foreground).child(hop.far)))))
        .when(Boolean(hop), (el) => el.child(h_flex().id("direct-key").flex_none().w(150).h(24).px(7).items_center().rounded(7).bg(t.background)
          .border_1().border_color(typed ? t.accent : t.border)
          // A press anywhere in the box gives the field the keyboard: the window has none
          // until it is asked for.
          .on_mouse_down("left", (ev, cx) => {
            mine(ev, cx);
            this.secret.focus();
          })
          .child(Input.new(this.secret).flex_1().h_full().text_size(12).text_color(t.foreground))));
    };

    // A copy under way, or one that failed.
    const pill = (c) => {
      const far = this.meters[c.id];
      // At a password prompt, with nothing in this window to answer it.
      const asking = !c.failed && Boolean(far?.asking);
      const about = `${what(c)}: ${wayOf(c)}, into ${tilde(c.dir)}`;
      return h_flex().id(`copy-${c.id}`).h(26).flex_none().pl(1).pr(9).gap(5).items_center().rounded(13).cursor_pointer()
        .hover((x) => x.bg(t.hover))
        .tooltip(c.failed ? says(about, c.failed, "Click to dismiss")
          : asking ? says(about, `Click to type ${c.direct ? `${c.direct}'s` : "its"} password`)
          : says(about, far?.line))
        .on_mouse_down("left", mine)
        .on_click((_e, cx) => {
          if (c.failed) {
            dropCopy(c.id);
            cx.notify();
          } else run("terminal.peek", { terminal: c.id });
        })
        .child(orb(t, { size: 16, program: c.direct ? BOLT : through(c) ? HERE : ARROW, status: c.failed || asking ? "blocked" : "working" }))
        .child(div().max_w(150).truncate().text_size(12).text_color(c.failed || asking ? t.blocked : t.foreground).child(what(c)))
        .child(svg(ICON(c.to === null ? "laptop" : "server")).size(12).flex_none().text_color(t.dim))
        .child(div().max_w(90).truncate().text_size(11.5).text_color(t.dim).child(nameOf(c.to)))
        .when(Boolean(c.one) && !c.failed && far?.pct != null, (el) => el.child(div().flex_none().text_size(11.5).font_family(DISPLAY).font_semibold().text_color(t.working).child(`${far?.pct}%`)))
        // scp's own speed, for any copy. Its time left is the file's it is on, so it is
        // shown for a single file only, like the percent.
        .when(!c.failed && Boolean(far?.speed), (el) => el.child(div().id(`speed-${c.id}`).flex_none().text_size(11.5).text_color(t.muted).child(far.speed)))
        .when(!c.failed && Boolean(far?.stalled), (el) => el.child(div().flex_none().text_size(11.5).text_color(t.blocked).child("stalled")))
        .when(Boolean(c.one) && !c.failed && !far?.stalled && Boolean(far?.eta), (el) => el.child(div().flex_none().text_size(11.5).text_color(t.muted).child(`${far?.eta} left`)));
    };

    const aimedAt = Boolean(carry) && aim?.side === plan.to && aim.into === null;
    return v_flex().id("transfer").track_focus(this.handle).relative().size_full().min_h(0).bg(t.chrome).text_color(t.foreground)
      // The window holds the keyboard, so no key reaches the terminal behind. Typing finds
      // or starts a path, and Esc undoes one thing at a time: see key().
      .on_key_down((e, cx) => this.key(e, cx))
      // Every move and every release of the left button in Herdr's window, wherever the
      // pointer is: a held row is followed there, and so are files dragged in from outside
      // the app (see move() and loose()).
      .on_window_mouse_move((ev, cx) => this.move(null, null, ev, cx))
      .on_window_mouse_up("left", (_e, cx) => this.loose(cx))
      .on_mouse_up("left", (_e, cx) => this.up(null, null, cx))
      // A press that no control kept, which moves the window, and a press anywhere else in
      // Herdr's window: a move with the button down is then no drag from outside the app.
      // The press goes on, so that the window can still be moved.
      .on_mouse_down("left", () => { this.down = true; })
      .on_mouse_down_out(() => { this.down = true; })
      .when(Boolean(carry), (el) => el.cursor_grabbing())
      // The head: the window is dragged by it, or by any other spot that is not a control.
      .child(h_flex().flex_none().h(40).pl(14).pr(7).gap(8).items_center()
        .child(svg(ICON("transfer")).size(15).flex_none().text_color(t.dim))
        .child(h_flex().id("copies").flex_1().min_w(0).h_full().gap(2).items_center().overflow_x_hidden().children(copies().map(pill)))
        .when(Boolean(two), (el) => el.child(direct()))
        // Both sides read again, now: the arrows turn until both have answered.
        .child(div().id("transfer-refresh").flex_none().size(28).rounded(8).flex().items_center().justify_center().cursor_pointer()
          .text_color(t.dim).hover((x) => x.bg(t.hover).text_color(t.foreground))
          .tooltip("Read both sides again")
          .on_mouse_down("left", mine)
          .on_click((_e, cx) => this.refresh(cx))
          .child(svg(ICON("refresh")).size(14).flex_none().when(this.sides.some((s) => s.loading || s.again), (el) => el.spin(900))))
        .child(iconButton(t, { id: "transfer-close", icon: "x", tip: "Close", glyph: 13, onClick: () => closeOverlay(p.overlay) })))
      .child(h_flex().flex_1().min_h(0).px(12).pb(12).gap(8)
        .child(side(0))
        .child(middle)
        .child(side(1)))
      .when(Boolean(carry) && carry.px !== null, (el) => el.child(lifted()));
  }
}
