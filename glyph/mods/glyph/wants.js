// The tabs in one state: the list the bar's bell (they need you) and tick (they finished)
// open under themselves. A row is a tab as the Go-to list has it, its logo with its state's
// ring and its words, and under them its project and machine. At its end is how long the
// tab has been in that state. The rows stand in the rail's order, top to bottom, which is
// also the order of their beads in the status line.
// Click a row, or pick it with up and down and press Enter, to go to that tab. Esc leaves.
// It opens on the first tab after the one on show, from the top again after the last.
// It follows the tabs as they change state, and closes once none is left in it.
// A row of the tick's list ends in a tick that marks its tab as read (markRead in data.js):
// the tab comes to rest as if it had been looked at, and the list stays open. The list's head
// has one button, a double tick, that does so for every tab in it.
// Opened as a popup with props { role: "wants", status } (openWants in data.js; the bar
// closes it instead when it is already there).

import { div, svg } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import { theme, props, closeOverlay, notify, hc, checking } from "herdr";
import { model, goTab, tabTip, since, duration, shownWants, goneWants, markRead, repeat } from "./data.js";
import { ICON, orb, tile, iconButton } from "./ui.js";

const MOST = 440; // the tallest the list gets before it scrolls
// How tall a row is, and the tick's list's head. The list is given its height from them: a
// scrolling area has none of its own.
const H = 44;
const HEAD = 30;
const LOOK = 250; // ms between looks at whether any tab is left in the list
// ms a tab marked as read may stay in the list with its tick faint: its row leaves once Herdr
// has heard of the label, and after this long it can be marked again.
const HOLD = 2500;

export class Wants {
  constructor(cx) {
    const p = props() ?? {};
    this.status = p.status === "done" ? "done" : "blocked";
    this.pick = null; // the picked tab's id; null until the first look
    this.at = 0;      // and where it stood in the list
    this.done = false; // it went somewhere, or is gone: nothing more to do
    // The tabs being marked as read, by id: until when a press on their tick does nothing.
    // Infinity while hc is at it, then HOLD ms more: see read().
    this.marking = new Map();
    this.times = new Map(); // "<terminal> <state>" -> since when, as herdr-core says: see date()
    shownWants(p.overlay, this.status);
    this.scroll = ScrollHandle.new();
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.scroll.scroll_to_item(this.list().sel ? this.at : 0);
    // A popup takes the keyboard a moment after it opens, and is laid out by then.
    cx.timer.after(600, () => {
      this.handle.focus();
      this.scroll.scroll_to_item(this.at);
    });
    repeat(this, cx, LOOK, (cx) => {
      if (!this.done && !this.list().rows.length) this.leave();
      else this.date(cx);
      // A tab that stayed finished past its hold has its tick back.
      const now = Date.now();
      let back = false;
      for (const [id, until] of this.marking) if (until <= now) back = this.marking.delete(id);
      if (back) cx.notify();
    });
    this.date(cx);
  }

  // The tabs in the list's state, and the picked one. A picked tab that leaves the list
  // hands over to the row that takes its place.
  list() {
    const m = model();
    const rows = m.flat.filter((c) => c.status === this.status);
    let at = rows.findIndex((c) => c.id === this.pick);
    if (at < 0 && this.pick === null) {
      const shown = m.flat.findIndex((c) => c.shown);
      at = rows.findIndex((c) => m.flat.indexOf(c) > shown);
    } else if (at < 0) at = Math.min(this.at, rows.length - 1);
    this.at = Math.max(0, at);
    this.pick = rows[this.at]?.id ?? null;
    return { rows, sel: rows[this.at] ?? null };
  }

  // Since when a row's tab has been in its state, when Herdr does not say: its own tab times
  // start empty when the app starts. herdr-core keeps when a terminal's state last changed
  // (`status_ms` in `hc get`), so the tab's leading agent is asked, once for each row. Under
  // `herdr-app check` nothing is asked.
  date(cx) {
    if (checking()) return;
    for (const c of this.list().rows) {
      const address = c.lead?.terminal, key = `${address} ${c.status}`;
      if (!address || since(c) || this.times.has(key)) continue;
      this.times.set(key, null);
      cx.spawn(async (cx) => {
        try {
          const r = await hc(["get", address, "--json"]);
          const rec = JSON.parse(r.stdout);
          const word = typeof rec?.status === "string" ? rec.status : rec?.status?.state;
          // Herdr shows an agent in error as needing you.
          const same = word === c.status || (c.status === "blocked" && word === "error");
          if (r.code !== 0 || !same || typeof rec.status_ms !== "number") return;
          this.times.set(key, rec.status_ms);
          cx.notify();
        } catch {}
      });
    }
  }

  leave() {
    this.done = true;
    goneWants(props()?.overlay, true);
    closeOverlay(props()?.overlay);
  }

  // It is closed, by itself or from outside (a press beside it, Esc, its pill again).
  gone() {
    goneWants(props()?.overlay);
  }

  go(c) {
    if (!c || this.done) return;
    this.leave();
    goTab(c);
  }

  // Whether a tab is being marked as read, or was a moment ago and has not left the list yet.
  busy(c) {
    return this.marking.get(c.id) > Date.now();
  }

  // Marks a tab as read, or without `one` every tab in the list. A row leaves as Herdr hears
  // of it, and the list closes once none is left. Until then the tab's tick is faint and a
  // press on it does nothing. A tab that could not be marked (its machine out of reach) stays,
  // with its tick as before, and a notice names it.
  read(cx, one) {
    if (this.done) return;
    const rows = (one ? [one] : this.list().rows).filter((c) => !this.busy(c));
    if (!rows.length) return;
    for (const c of rows) this.marking.set(c.id, Infinity);
    cx.spawn(async (cx) => {
      const failed = await markRead(rows);
      const until = Date.now() + HOLD;
      for (const c of rows) {
        if (failed.includes(c)) this.marking.delete(c.id);
        else this.marking.set(c.id, until);
      }
      if (failed.length) notify({ title: `Glyph could not mark ${failed.length === 1 ? "a tab" : `${failed.length} tabs`} as read`, body: failed.map((c) => c.label).join(", "), level: "error" });
      cx.notify();
    });
  }

  render() {
    const t = theme();
    const now = Date.now();
    const { rows, sel } = this.list();
    const finished = this.status === "done";

    const row = (c) => {
      const on = c === sel;
      const s = c.space;
      const at = since(c) ?? this.times.get(`${c.lead?.terminal} ${c.status}`);
      return h_flex().id(`want-${c.id}`).h(H).flex_none().pl(6).pr(finished ? 2 : 10).gap(9).items_center().rounded(10).cursor_pointer()
        .when(on, (el) => el.bg(t.selected))
        .when(!on, (el) => el.hover((x) => x.bg(t.hover)))
        .tooltip(tabTip(c, now))
        .on_click(() => this.go(c))
        .child(orb(t, { program: c.program, status: c.status, current: c.shown, subs: c.subs, backdrop: on ? t.selected : t.popover }))
        .child(v_flex().flex_1().min_w(0)
          .child(div().h(18).line_height("18px").truncate().text_size(13).text_color(c.status === "blocked" ? t.blocked : t.foreground).child(c.label))
          // Whose it is: its project, and its machine when that is another one.
          .child(h_flex().h(16).gap(5).items_center().text_size(11.5).text_color(t.muted)
            .child(tile(t, { name: s.name, hue: s.hue, active: s.active, size: 14 }))
            .child(div().flex_shrink(1).min_w(0).truncate().child(s.label))
            .when(Boolean(s.machine), (el) => el
              .child(svg(ICON("server")).size(11).flex_none().ml(3))
              .child(div().flex_none().max_w(110).truncate().child(s.machine)))))
        .child(div().flex_none().text_size(11).text_color(t.dim).child(at ? duration(now - at) : ""))
        // A finished tab's own tick marks it as read, under the head's two. The press is the
        // tick's alone: the row's click, which goes to the tab, does not hear it. Under the
        // pointer its fill is one that shows on a row that is lit or picked.
        .when(finished, (el) => el.child(iconButton(t, {
          id: `read-${c.id}`, icon: "check", size: 26, glyph: 14, tip: "Mark as read", color: this.busy(c) ? t.dim : t.done, over: t.input,
          onClick: (_e, cx) => {
            cx.stop_propagation();
            this.read(cx, c);
          },
        })));
    };

    // The tick's list: a head whose one button marks them all as read.
    const head = h_flex().h(HEAD).flex_none().pr(2).items_center().justify_end()
      .child(iconButton(t, { id: "read-all", icon: "check-double", size: 26, glyph: 16, tip: "Mark all as read", color: rows.every((c) => this.busy(c)) ? t.dim : t.done, onClick: (_e, cx) => this.read(cx) }));

    return v_flex().id("wants").track_focus(this.handle).w_full().min_h(0).p(6).bg(t.popover)
      .on_key_down((e, cx) => {
        const k = e.key;
        if (k === "escape") this.leave();
        else if ((k === "down" || k === "up") && rows.length) {
          this.at = (this.at + (k === "up" ? rows.length - 1 : 1)) % rows.length;
          this.pick = rows[this.at].id;
          this.scroll.scroll_to_item(this.at);
        } else if (k === "enter") this.go(sel);
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .when(finished, (el) => el.child(head))
      .child(v_flex().id("want-list").h(Math.min(MOST, rows.length * H)).flex_shrink(1).min_h(0).overflow_y_scrollbar().track_scroll(this.scroll)
        .children(rows.map(row)));
  }
}
