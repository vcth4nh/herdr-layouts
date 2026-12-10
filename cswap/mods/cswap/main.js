// cswap: the Claude Code accounts that claude-swap (cswap) keeps on your machines, how much of
// its plan each has used, and a click that has a machine use another one. A popup, opened with
// `mod.open {name: "cswap"}` (a key, the command palette, another mod), in two views where
// Herdr lists more than this computer:
//   "here"  the machine whose project is on show: its accounts as cswap lists them there, the
//           one in use filled. A click on another switches that machine to it.
//   "all"   every account once, with its usage and a chip for each machine that keeps it: the
//           chip is filled where the account is in use. A click on another chip switches that
//           machine to it.
// A state is a fill, a color or a motion, and the words are the names: an email, a plan, a
// machine. Hover anything for what a click on it does. data.js asks cswap and keeps its answers.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, machines, closeOverlay, shared, setShared } from "herdr";
import { look, refresh, gone, switchTo, shownOn, named, accountsOn, everyone, missing, standing, state, working } from "./data.js";

const ICON = (name) => `mods/cswap/icons/${name}.svg`;
const MANY = 6;   // the accounts past which the list scrolls, in a room MOST tall
const MOST = 520;
const LOOK = 500; // ms between looks at whether what it shows changed, and at which machine is due
const OLD = 0.55; // how faint numbers are that cswap could not read now and kept from before
const TIME_FORMAT = "glyph.usage.timeFormat"; // the same Herdr preference as the usage pill
const NEXT_FORMAT = { left: "local", local: "utc", utc: "left" };
const TIME_COLUMN = { left: 64, local: 88, utc: 112 };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
let copies = 0;   // how many popups there were: each is told from the others by its number

function timeFormat() {
  const saved = shared(TIME_FORMAT);
  return saved === "local" || saved === "utc" ? saved : "left";
}

function cycleTime() {
  setShared(TIME_FORMAT, NEXT_FORMAT[timeFormat()]);
}

export default class Cswap extends View {
  init(_props, cx) {
    this.me = copies += 1;
    this.chosen = null; // the view someone picked, "here" or "all": null until then
    this.drawn = "";    // what it drew last
    this.handle = cx.focus_handle();
    this.handle.focus();
    look(cx, this.view(), this.me);
    // Its timers, which it ends as it goes (close()).
    this.tasks = [
      // A popup takes the keyboard a moment after it opens.
      cx.timer.after(600, () => this.handle.focus()),
      // It follows what was read, the project on show, and the times left, which change by the minute.
      cx.timer.every(LOOK, (cx) => {
        look(cx, this.view(), this.me);
        if (JSON.stringify(this.shown(Date.now())) !== this.drawn) cx.notify();
      }),
    ];
  }

  // Whether there are two views to pick from, and the one on show: the machine's own until
  // someone picks.
  two() {
    return machines().some((k) => k.name);
  }
  view() {
    return this.two() ? this.chosen ?? "here" : "here";
  }

  // What it shows at `now`: { two, on, view, busy }, and for "here" { how, why, rows }: how the
  // machine on show stands (standing()), why its last asking failed, and its accounts; for
  // "all" { rows, out }: every account, and the machines that list none.
  shown(now) {
    const on = shownOn(), view = this.view(), base = { two: this.two(), on, view, busy: working(view) };
    return view === "here"
      ? { ...base, how: standing(on), why: state(on).failed ?? "", rows: accountsOn(on, now) }
      : { ...base, rows: everyone(now), out: missing() };
  }

  leave() {
    closeOverlay(props()?.overlay);
  }

  // It is closed, by itself or from outside (a press beside it, Esc, the key again).
  async close() {
    gone(this.me);
    for (const task of this.tasks ?? []) task?.cancel?.();
  }

  render() {
    const t = theme();
    const s = this.shown(Date.now());
    this.drawn = JSON.stringify(s);
    const place = named(s.on);
    const format = timeFormat();
    const machine = (on) => (on ? "server" : "laptop");
    const ring = (size, ink) => svg(ICON("ring")).size(size).flex_none().text_color(ink).spin(900);

    // The top row: the two views, the one on show filled, or the machine's name where there is
    // one view. At its end, the button that asks cswap again, a ring while it is being asked.
    const part = (k, label, icon) => {
      const on = s.view === k, ink = on ? t.foreground : t.muted;
      return h_flex().id(`cswap-view-${k}`).h(24).flex_1().min_w(0).px(8).gap(6).justify_center().items_center().rounded(8).cursor_pointer()
        .when(on, (el) => el.bg(t.selected))
        .when(!on, (el) => el.hover((x) => x.bg(t.hover)))
        .on_click((_e, cx) => {
          this.chosen = k;
          look(cx, k, this.me);
          cx.notify();
        })
        .when(Boolean(icon), (el) => el.child(svg(ICON(icon)).size(13).flex_none().text_color(ink)))
        .child(div().min_w(0).truncate().text_size(12).text_color(ink).child(label));
    };
    const again = h_flex().id("cswap-refresh").size(24).flex_none().justify_center().items_center().rounded(8).cursor_pointer()
      .hover((x) => x.bg(t.hover))
      .tooltip(s.busy ? "Asking cswap" : "Ask cswap again")
      .on_click((_e, cx) => {
        refresh(s.view);
        look(cx, s.view, this.me);
        cx.notify();
      })
      .child(s.busy ? ring(13, t.working) : svg(ICON("refresh")).size(13).flex_none().text_color(t.muted));
    const top = h_flex().id("cswap-views").h(28).flex_none().mb(2).gap(4).items_center()
      .when(s.two, (el) => el.child(part("here", place, machine(s.on))).child(part("all", "All machines", null)))
      .when(!s.two, (el) => el.child(h_flex().flex_1().min_w(0).px(8).gap(6).items_center()
        .child(svg(ICON(machine(s.on))).size(13).flex_none().text_color(t.muted))
        .child(div().min_w(0).truncate().text_size(12).text_color(t.muted).child(place))))
      .child(again);

    // A line of words where there is nothing to list: with a ring while cswap is being asked,
    // a mark where it failed.
    const words = (id, text, how, tip) => h_flex().id(id).h(28).flex_none().px(8).gap(7).items_center()
      .when(Boolean(tip), (el) => el.tooltip(tip))
      .when(how === "reading", (el) => el.child(ring(13, t.working)))
      .when(how === "failed", (el) => el.child(svg(ICON("bang")).size(13).flex_none().text_color(t.blocked)))
      .child(div().min_w(0).truncate().text_size(12).text_color(t.muted).child(text));
    const SAYS = {
      reading: (name) => `Asking cswap on ${name}`,
      none: (name) => `cswap is not installed on ${name}`,
      failed: (name) => `cswap did not answer on ${name}`,
      empty: (name) => `cswap keeps no account on ${name}`,
    };

    // An account's head: its slot there in a tile (the view of one machine), its email, its
    // alias and its plan, and at the end how it stands: a ring while the machine switches to
    // it, what is wrong with its login, else a tick where it is in use and how old its numbers
    // are.
    const head = (a, slot) => h_flex().h(28).flex_none().px(8).gap(7).items_center()
      .when(slot, (el) => el.child(h_flex().size(18).flex_none().justify_center().items_center().rounded(6).bg(a.active ? t.accent : t.raised)
        .text_size(11).text_color(a.active ? t.accent_foreground : t.muted).child(String(a.number))))
      .child(div().flex_shrink(1).min_w(0).truncate().text_size(13).text_color(t.foreground).child(a.email))
      .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.muted).child([a.alias, a.plan].filter(Boolean).join(", ")))
      .when(Boolean(a.switching), (el) => el.child(ring(13, t.working)))
      .when(!a.switching && Boolean(a.note), (el) => el
        .child(svg(ICON("bang")).size(12).flex_none().text_color(t.blocked))
        .child(div().flex_none().text_size(11.5).text_color(t.blocked).child(a.note)))
      .when(!a.switching && !a.note && Boolean(a.active) && slot, (el) => el.child(svg(ICON("check")).size(13).flex_none().text_color(t.done)))
      .when(!a.switching && !a.note && Boolean(a.age), (el) => el.child(div().flex_none().text_size(11.5).text_color(t.muted).child(a.age)));
    // A limit: its name, a meter that ticks how much of its window has passed, the percent and
    // when it starts over.
    const meter = (l) => div().relative().w_full().h(4).flex_none().rounded_full().bg(t.border)
      .child(div().h_full().w(`${Math.round(l.used * 10) / 10}%`).rounded_full().bg(l.hot ? t.blocked : t.muted).when(l.used > 0, (el) => el.min_w(2)))
      .when(l.pace !== null, (el) => el.child(div().absolute().top(-2).left(`${Math.round(l.pace * 1000) / 10}%`).w(1).h(8).bg(t.muted)));
    // The column absorbs a miss beside the label so a timer click can't switch accounts.
    const stop = (_e, cx) => cx.stop_propagation();
    const timer = (id, l) => {
      const cell = h_flex().id(`${id}-column`).min_w(TIME_COLUMN[format]).h_full().flex_none().items_center().justify_end()
        .cursor_default().on_mouse_down("left", stop).on_click(stop);
      if (!l.left) return cell.tooltip("Reset time unavailable");
      const d = new Date(l.resets), two = (n) => String(n).padStart(2, "0");
      const local = `${d.getDate()} ${MONTHS[d.getMonth()]} ${two(d.getHours())}:${two(d.getMinutes())}`;
      const utc = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
      return cell.child(h_flex().id(id).h(18).px(3).flex_none().items_center().rounded(4)
        .text_size(11.5).text_color(t.muted).cursor_pointer()
        .hover((el) => el.bg(t.selected).text_color(t.foreground))
        .tooltip(`${l.left} left. ${local} local, ${utc}. Click or press T to cycle time formats.`)
        .on_click(cycleTime).child({ left: l.left, local, utc }[format]));
    };
    const row = (a, l, id) => h_flex().h(22).flex_none().px(8).items_center()
      .when(a.old, (el) => el.opacity(OLD))
      .child(div().w(64).flex_none().truncate().text_size(12).text_color(t.muted).child(l.name))
      .child(div().flex_1().min_w(0).child(meter(l)))
      .child(h_flex().w(38).flex_none().justify_end().text_size(12).text_color(l.hot ? t.blocked : t.foreground).child(l.text))
      .child(timer(id, l));

    // The view of one machine: each account a block, the one in use filled. A click on another
    // that can be used switches the machine to it.
    const block = (a) => v_flex().id(`cswap-account-${a.number}`).flex_none().py(2).rounded(8)
      .tooltip(a.tip)
      .when(a.active, (el) => el.bg(t.selected))
      .when(a.can, (el) => el.cursor_pointer().hover((x) => x.bg(t.hover))
        .on_click((_e, cx) => {
          switchTo(s.on, a.id, cx, this.me);
          cx.notify();
        }))
      .child(head(a, true))
      .children(a.limits.map((l, i) => row(a, l, `cswap-time-here-${a.number}-${i}`)));

    // The view of every machine: each account with a chip for each machine that keeps it, a
    // laptop for this computer and a server for another: filled where the account is in use,
    // outlined where a click switches that machine to it, and in the blocked color with a mark
    // where its login there no longer works.
    const chip = (a, n, p) => h_flex().id(`cswap-place-${n}-${p.on || "here"}`).h(22).flex_none().px(7).gap(5).items_center().rounded(6).border_1()
      .border_color(p.active ? t.selected : t.border)
      .tooltip(p.tip)
      .when(p.active, (el) => el.bg(t.selected))
      .when(p.can, (el) => el.cursor_pointer().hover((x) => x.bg(t.hover))
        .on_click((_e, cx) => {
          switchTo(p.on, a.id, cx, this.me);
          cx.notify();
        }))
      .child(p.switching ? ring(12, t.working) : svg(ICON(p.note ? "bang" : machine(p.on))).size(12).flex_none().text_color(p.note ? t.blocked : p.active ? t.foreground : t.muted))
      .child(div().text_size(11.5).text_color(p.note ? t.blocked : p.active ? t.foreground : t.muted).child(p.name));
    // The machines with no account to list, in one row after the accounts: a ring while one is
    // asked, a mark where one never answered, and faint where cswap is not installed or keeps
    // nothing. The words are in its hover.
    const out = (m) => h_flex().id(`cswap-out-${m.on || "here"}`).h(22).flex_none().px(7).gap(5).items_center().rounded(6)
      .tooltip(m.why ? `${SAYS[m.how](m.name)}: ${m.why}` : SAYS[m.how](m.name))
      .when(m.how === "none" || m.how === "empty", (el) => el.opacity(OLD))
      .child(m.how === "reading" ? ring(12, t.working) : svg(ICON(m.how === "failed" ? "bang" : machine(m.on))).size(12).flex_none().text_color(m.how === "failed" ? t.blocked : t.muted))
      .child(div().text_size(11.5).text_color(m.how === "failed" ? t.blocked : t.muted).child(m.name));
    const everywhere = (a, n) => v_flex().id(`cswap-all-${n}`).flex_none().py(2)
      .child(head(a, false))
      .children(a.limits.map((l, i) => row(a, l, `cswap-time-all-${n}-${i}`)))
      .child(h_flex().flex_wrap().px(8).pt(3).pb(2).gap(4).children(a.places.map((p) => chip(a, n, p))));

    const parts = [];
    if (s.view === "here") {
      if (s.how !== "listed") parts.push(words("cswap-none", SAYS[s.how](place), s.how, s.why));
      else parts.push(...s.rows.map(block));
    } else {
      s.rows.forEach((a, n) => {
        if (n > 0) parts.push(div().flex_none().mx(8).my(4).h(1).bg(t.border));
        parts.push(everywhere(a, n));
      });
      if (s.rows.length && s.out.length) parts.push(div().flex_none().mx(8).my(4).h(1).bg(t.border));
      if (s.out.length) parts.push(h_flex().id("cswap-outs").flex_none().flex_wrap().px(8).py(2).gap(4).children(s.out.map(out)));
    }

    return v_flex().id("cswap").track_focus(this.handle).w_full().p(6).bg(t.popover)
      .on_key_down((e, cx) => {
        if (e.key === "escape") this.leave();
        else if (s.two && ["left", "right", "tab"].includes(e.key)) {
          this.chosen = s.view === "here" ? "all" : "here";
          look(cx, this.chosen, this.me);
        } else if (e.key === "r") {
          refresh(s.view);
          look(cx, s.view, this.me);
        } else if (e.keystroke === "t" && !e.is_held && s.rows.some((a) => a.limits.some((l) => l.left))) {
          cycleTime();
        } else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(top)
      .when(s.rows.length <= MANY, (el) => el.child(v_flex().id("cswap-list").gap(2).children(parts)))
      .when(s.rows.length > MANY, (el) => el.child(v_flex().id("cswap-list").h(MOST).flex_shrink(1).min_h(0).gap(2).overflow_y_scrollbar().children(parts)));
  }
}
