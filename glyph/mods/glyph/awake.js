// Keeping this computer awake: what the cup in the bar does, and the popup it opens. There
// are three ways, kept in shared AWAKE, so every copy is drawn again when it changes and it
// outlives a restart:
//   off    the default: a layout does not change how a computer sleeps until asked to
//   agent  awake while an agent on this computer is working, each agent by itself: the one
//          in any pane of a tab, or a sub-agent of one
//   on     awake all the time
// Only this computer is kept awake: one that sleeps does not stop the agents on another.
// It is held by a heartbeat that fails safe. A mod's exec gives no way to end a program it
// started, so nothing is started that could outlive the wish: while awake is wanted, the bar
// starts a program on this computer that holds the system awake for HOLD and then ends by
// itself, and the next one a BEAT later, so two overlap and no gap is left. Once it is not
// wanted, nothing more is started and the last hold lapses by itself. So it does when Herdr
// quits, another layout takes the window or the mod loads again. See pulse().
// Each system has its programs for it, tried in order until one holds (see holders()): a Mac
// and Windows one each, Linux two. Each keeps the system from sleeping while it is idle.
// The popup: a head that says the state now, then the three ways, a dot on the one set.
// Click one, or pick it with up and down and press Enter, to set it. Esc leaves. Opened as
// a popup with props { role: "awake" } (openAwake, which closes it instead when it is there).

import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, shared, setShared, panes, exec, checking, openOverlay, closeOverlay, settings, window as win } from "herdr";
import { model, here, keyFor, withKey, ask, unasked } from "./data.js";

export const AWAKE = "glyph.awake";
export const MODES = ["on", "agent", "off"]; // in the popup's order
export const HOLD = 120000; // ms one hold keeps the system awake, after which its program ends by itself
export const BEAT = 60000;  // ms from the start of one hold to the next, or to the next try after a failure
export const FAST = 5000;   // ms a hold has to run to have held: one that ends sooner failed
const SPARE = 15000;        // ms past HOLD that exec waits before it ends a hold itself
const W = 300;              // how wide the popup is
const MOST = 120;           // the most letters a failure's reason is given in
const LOOK = 500;           // ms between the popup's looks at whether the state changed

// What this computer is called in a sentence: "this Mac", "this computer".
const local = () => {
  const h = here();
  return h[0].toLowerCase() + h.slice(1);
};
// The first line a program said, or "".
const first = (text) => String(text ?? "").split(/[\r\n]+/).map((l) => l.trim()).find(Boolean) ?? "";
// A reason cut to MOST letters: a refusal can say a paragraph on one line.
const cap = (text) => (text.length > MOST ? `${text.slice(0, MOST - 1).trimEnd()}…` : text);

// The way set. Anything else reads as off.
export function mode() {
  const k = shared(AWAKE);
  return MODES.includes(k) ? k : "off";
}

// Sets the way, and nothing for a word that is none. Setting one, even the one set, clears a
// failure and tries again at once, from the system's first program.
export function setAwake(k) {
  if (!MODES.includes(k)) return;
  if (beat.failed) {
    beat.failed = null;
    beat.next = 0;
    beat.using = 0;
    beat.round += 1;
  }
  if (shared(AWAKE) !== k) setShared(AWAKE, k);
}

// How many agents are working on this computer, each counted by itself: the agent in each
// pane of its projects' tabs, by the pane's own state, and each sub-agent of theirs. A tab's
// state is its most urgent agent's, so a tab where one agent works and another needs you
// reads as needing you, though an agent works there. `m` is model().
export function busy(m) {
  const mine = new Map(); // tab id -> tab, of this computer's projects
  for (const s of m.spaces) if (s.machine === null) for (const c of s.tabs) mine.set(c.id, c);
  let n = 0;
  for (const p of panes()) if (p.terminal && p.status === "working" && mine.has(p.tab)) n += 1;
  for (const c of mine.values()) for (const k of c.subs.list) if (k.status === "working") n += 1;
  return n;
}

// The heartbeat, kept at module level: copies of a mod share its modules, so two bars never
// double it. `holds`: those started and not heard to end, each { at, ok }, `ok` once it has
// run FAST. `next`: when the next one is due. `failed`: why the last program tried did not
// hold, until one does. `using`: which of the system's programs is in use, the one that held
// or the one being tried. `round`: counts the times the list was started over, so a hold of
// an earlier round that fails changes nothing.
const beat = { holds: new Set(), next: 0, failed: null, using: 0, round: 0 };

// The state the parts draw: the way set (`mode`), whether awake is `wanted` now, whether it
// is `held` (a hold that started well is running now, and awake is wanted), why it `failed`
// (null when it did not), and how many agents are `busy` here. `m` is model(), which is
// asked for only when the way set is agent.
export function awake(m, now = Date.now()) {
  const k = mode();
  const n = k === "agent" ? busy(m ?? model()) : 0;
  const wanted = k === "on" || n > 0;
  const failed = k === "off" ? null : beat.failed;
  const held = wanted && !failed && [...beat.holds].some((h) => now - h.at < HOLD);
  return { mode: k, wanted, held, failed, busy: n };
}

// Windows: PowerShell runs this script, given encoded (UTF-16LE, then base64) so that no
// quoting stands between the script and the program. The thread that asks Windows to stay
// up has to live on for the hold, so the script sleeps through it. Without progress records
// on stderr, the first line there is what went wrong.
//   $ErrorActionPreference = 'Stop'
//   $ProgressPreference = 'SilentlyContinue'
//   Add-Type -Namespace Glyph -Name Awake -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
//   [void][Glyph.Awake]::SetThreadExecutionState([uint32]2147483649)
//   Start-Sleep -Seconds 120
export const POWERSHELL = "JABFAHIAcgBvAHIAQQBjAHQAaQBvAG4AUAByAGUAZgBlAHIAZQBuAGMAZQAgAD0AIAAnAFMAdABvAHAAJwAKACQAUAByAG8AZwByAGUAcwBzAFAAcgBlAGYAZQByAGUAbgBjAGUAIAA9ACAAJwBTAGkAbABlAG4AdABsAHkAQwBvAG4AdABpAG4AdQBlACcACgBBAGQAZAAtAFQAeQBwAGUAIAAtAE4AYQBtAGUAcwBwAGEAYwBlACAARwBsAHkAcABoACAALQBOAGEAbQBlACAAQQB3AGEAawBlACAALQBNAGUAbQBiAGUAcgBEAGUAZgBpAG4AaQB0AGkAbwBuACAAJwBbAEQAbABsAEkAbQBwAG8AcgB0ACgAIgBrAGUAcgBuAGUAbAAzADIALgBkAGwAbAAiACkAXQAgAHAAdQBiAGwAaQBjACAAcwB0AGEAdABpAGMAIABlAHgAdABlAHIAbgAgAHUAaQBuAHQAIABTAGUAdABUAGgAcgBlAGEAZABFAHgAZQBjAHUAdABpAG8AbgBTAHQAYQB0AGUAKAB1AGkAbgB0ACAAZgBsAGEAZwBzACkAOwAnAAoAWwB2AG8AaQBkAF0AWwBHAGwAeQBwAGgALgBBAHcAYQBrAGUAXQA6ADoAUwBlAHQAVABoAHIAZQBhAGQARQB4AGUAYwB1AHQAaQBvAG4AUwB0AGEAdABlACgAWwB1AGkAbgB0ADMAMgBdADIAMQA0ADcANAA4ADMANgA0ADkAKQAKAFMAdABhAHIAdAAtAFMAbABlAGUAcAAgAC0AUwBlAGMAbwBuAGQAcwAgADEAMgAwAA==";

// The programs that hold this computer awake for HOLD and then end, on each system, in the
// order they are tried, each as { command, args }. None while Herdr has not said which system
// this is. Each keeps the system from sleeping while it is idle.
//   macOS: caffeinate -i, which every Mac has. It lets the display sleep, and a sleep someone
//     asks for. Seen holding in the real app.
//   Windows: PowerShell (POWERSHELL above), with no window of its own. ES_SYSTEM_REQUIRED
//     lets the display sleep. Seen holding on a Windows 11 VM (2026-11-27).
//   Linux: two, as GNOME's own idle suspend and logind go by different locks.
//     gnome-session-inhibit asks GNOME's session not to suspend: GNOME's power daemon goes by
//       the session's inhibitors for its own idle suspend, not by logind's. Outside a GNOME
//       session it ends at once with an error and runs nothing, and the next one is tried.
//       Run in the session of an Ubuntu 26.04 VM's login screen (2026-11-27), it set that
//       session's suspend flag for as long as it ran, and gnome-session held logind's sleep
//       lock meanwhile as block-weak, which by systemd's source does not refuse the person's
//       own suspend. It has not been run from a logged-in desktop.
//     systemd-inhibit takes logind's idle lock, which polkit grants to anyone. It held, beat
//       after beat, on an Ubuntu 26.04 VM (GNOME 50, systemd 259, 2026-11-27), from outside a
//       desktop session. No lock on sleep is asked for: polkit refused one there outside a
//       local session, and one that is granted makes logind refuse a suspend asked for by
//       hand, which a hold must never do. What KDE or another desktop does with logind's idle
//       lock was not looked at.
export function holders(system) {
  const s = String(HOLD / 1000), why = "Glyph keeps this computer awake";
  if (system === "macos") return [{ command: "caffeinate", args: ["-i", "-t", s] }];
  if (system === "linux") return [
    { command: "gnome-session-inhibit", args: ["--inhibit", "suspend", "--reason", why, "sleep", s] },
    { command: "systemd-inhibit", args: ["--what=idle", "--who=Herdr", `--why=${why}`, "sleep", s] },
  ];
  if (system === "windows") return [{ command: "powershell", args: ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand", POWERSHELL] }];
  return [];
}

// One look of the heartbeat, which the bar takes once a second (wake() in bar.js). While
// awake is wanted, a hold starts when none is running, and the next one a BEAT after the last
// one started, with the program in use. After a failure the next try waits for that BEAT
// too: it is not made at every look. A hold that has run FAST clears a failure. Under
// `herdr-app check` nothing is started.
export function pulse(m, now, cx) {
  if (checking()) return;
  for (const h of beat.holds) {
    // A hold whose end was never heard is over all the same.
    if (now - h.at >= HOLD + SPARE) beat.holds.delete(h);
    else if (!h.ok && now - h.at >= FAST) {
      h.ok = true;
      beat.failed = null;
    }
  }
  if (!awake(m, now).wanted) return;
  if (now < beat.next && (beat.failed || [...beat.holds].some((h) => now - h.at < HOLD))) return;
  const list = holders(win()?.platform);
  if (list.length) start(list, Math.min(beat.using, list.length - 1), now, cx);
}

// Starts one hold on this computer, with program `i` of the system's `list`. It held unless
// the program could not start, ended with an error or ended within FAST, and a program that
// held stays the one in use. One that did not hold hands over to the next in the list at
// once, from here: nothing has failed yet, and the cup goes on as it was. When awake is no
// longer wanted by then, the next one is only the one tried next time. Only when the last
// one has not held has awake failed, saying why: the program's name and the first line it
// said about it, cut to MOST letters. The next try, a BEAT after that one started, begins at
// the first program again. `cx` is drawn again once the hold is over.
function start(list, i, now, cx) {
  const what = list[i];
  const h = { at: now, ok: false, round: beat.round };
  beat.holds.add(h);
  beat.next = now + BEAT;
  beat.using = i;
  cx.spawn(async (cx) => {
    let why = "";
    try {
      const r = await exec(what.command, what.args, { timeout: HOLD + SPARE });
      if (r.code !== 0) why = first(r.stderr) || `ended with code ${r.code}`;
      else if (Date.now() - h.at < FAST) why = first(r.stderr) || "ended at once";
    } catch (e) {
      why = first(e?.message ?? e) || "could not start";
    }
    beat.holds.delete(h);
    if (!why) {
      if (!h.ok) {
        h.ok = true;
        beat.failed = null;
      }
    } else if (h.round !== beat.round || beat.using !== i) {
      // A program no longer in use: another has taken over since, or the list started over.
    } else if (i + 1 < list.length) {
      if (awake().wanted) start(list, i + 1, Date.now(), cx);
      else beat.using = i + 1;
    } else {
      beat.failed = cap(`${what.command}: ${why}`);
      beat.using = 0;
      beat.round += 1;
    }
    cx.notify();
  });
}

// What the cup says on hover: what it does now, and the key that opens the popup.
export function awakeTip(s) {
  const where = local(), n = s.busy;
  const said = s.failed ? `Can't keep ${where} awake: ${s.failed}`
    : s.mode === "on" ? `Keeping ${where} awake`
    : s.mode === "agent" && s.held ? `Keeping ${where} awake while ${n} ${n === 1 ? "agent works" : "agents work"}`
    : s.mode === "agent" ? `Awake while an agent works on ${where}`
    : `Keep ${where} awake`;
  return withKey(said, keyFor("glyph.awake"));
}

// The grey of a dot that says awake follows the agents, while none works here.
export const quiet = (t) => t.idle;

// The popup hangs under the bar, centered on `x`, where the cup was pressed (the window's
// pixels), as the bell's list does (openWants in data.js), and Herdr moves it to fit the
// window. Without `x` (the key) it opens under the window's top edge, as the Go-to list does.
// Asked for again while it shows, it closes. `waking` is the popup on show, which it tells of
// itself as it comes and goes, and `woke` when it last went: see awakeShown(). `cx`: the call
// of the cup's click, which the popup opens under (ask() in data.js).
let waking = null, woke = 0;
export function openAwake(x, cx) {
  if (waking) {
    closeOverlay(waking);
    return;
  }
  const zoom = settings()?.zoom || 1;
  const at = x == null ? { at: "top", offset: 40 } : { at: { x: Math.max(0, x - (W / 2) * zoom), y: 40 * zoom } };
  const id = openOverlay({ mod: "glyph", kind: "popup", ...at, width: W, props: { role: "awake" } });
  if (cx) ask("awake", id, cx);
}
export function closeAwake() {
  if (waking) closeOverlay(waking);
}
// Whether the popup is on show, or was until a moment ago. Herdr closes a popup at a press
// beside it, the press on the cup too, and that may reach the popup (its close()) before or
// after it reaches the cup: either way the press found it on show.
export function awakeShown() {
  return Boolean(waking) || Date.now() - woke < 400;
}
export function shownAwake(id) {
  waking = id ?? null;
}
// `self`: the popup closed itself (a way was set, Esc), which no press on the cup did.
export function goneAwake(id, self) {
  unasked(id);
  if (waking !== id) return;
  if (!self) woke = Date.now();
  waking = null;
}

const NAME = { on: "On", agent: "Agent", off: "Off" };

export class Awake {
  constructor(cx) {
    this.at = MODES.indexOf(mode()); // the picked row: the way set, as it opens
    this.done = false; // a way was set, or it left
    this.drawn = "";   // the state it drew last
    shownAwake(props()?.overlay);
    this.handle = cx.focus_handle();
    this.handle.focus();
    // Its timers, which it ends as it goes (gone()). Before herdr-app 0.1.18 they gave nothing back.
    this.tasks = [
      // A popup takes the keyboard a moment after it opens.
      cx.timer.after(600, () => this.handle.focus()),
      // The head follows the state: a hold that starts or fails, an agent here that stops.
      cx.timer.every(LOOK, (cx) => {
        if (JSON.stringify(awake()) !== this.drawn) cx.notify();
      }),
    ];
  }

  leave() {
    this.done = true;
    goneAwake(props()?.overlay, true);
    closeOverlay(props()?.overlay);
  }

  // It is closed, by itself or from outside (a press beside it, Esc, the key again).
  gone() {
    goneAwake(props()?.overlay);
    for (const task of this.tasks) task?.cancel?.();
  }

  choose(k) {
    if (this.done) return;
    setAwake(k);
    this.leave();
  }

  render() {
    const t = theme();
    const s = awake();
    this.drawn = JSON.stringify(s);
    const where = local();
    const what = { on: `Keep ${where} awake`, agent: `Awake while an agent works on ${where}`, off: "Let it sleep as usual" };
    // The state now: lit while held, peach when it can't be, grey otherwise.
    const lit = s.failed ? t.blocked : s.held ? (s.mode === "agent" ? t.working : t.foreground) : quiet(t);

    const head = h_flex().id("awake-head").h(30).flex_none().px(8).gap(6).items_center()
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child("Keep computer awake"))
      .child(div().flex_none().size(6).rounded_full().bg(lit))
      .child(div().flex_none().text_size(12).text_color(t.muted).child(`${NAME[s.mode]}, ${s.held ? "active" : "inactive"}`));

    const row = (k, i) => {
      const on = i === this.at;
      return h_flex().id(`awake-${k}`).flex_none().py(5).pr(10).items_center().rounded(10).cursor_pointer()
        .when(on, (el) => el.bg(t.selected))
        .when(!on, (el) => el.hover((x) => x.bg(t.hover)))
        .on_click(() => this.choose(k))
        // The way set: a dot in the column before the words.
        .child(h_flex().w(26).flex_none().justify_center()
          .when(k === s.mode, (el) => el.child(div().size(6).rounded_full().bg(t.foreground))))
        .child(v_flex().flex_1().min_w(0)
          .child(div().line_height("18px").text_size(13).text_color(t.foreground).child(NAME[k]))
          .child(div().line_height("16px").text_size(11.5).text_color(t.muted).child(what[k])));
    };

    return v_flex().id("awake-menu").track_focus(this.handle).w_full().p(6).bg(t.popover)
      .on_key_down((e, cx) => {
        const k = e.key;
        if (k === "escape") this.leave();
        else if (k === "down" || k === "up") this.at = (this.at + (k === "up" ? MODES.length - 1 : 1)) % MODES.length;
        else if (k === "enter") this.choose(MODES[this.at]);
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(head)
      .child(div().flex_none().mx(8).mb(4).h(1).bg(t.border))
      .children(MODES.map(row))
      // Why it can't be kept awake, while that is so.
      .when(Boolean(s.failed), (el) => el.child(div().id("awake-why").px(8).pt(6).pb(2).line_height("16px").text_size(11.5).text_color(t.blocked).child(s.failed)));
  }
}
