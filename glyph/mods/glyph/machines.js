// The rail and both machine dialogs use the same request, keyed by the saved
// machine name. A host in ssh config may be the target of more than one name.
import { div, svg } from "gpui-kit";
import { checking, closeOverlay, notify, openOverlay, run } from "herdr";
import { connectMachine } from "./data.js";
import { ICON, iconButton } from "./ui.js";
import { screens } from "./screens.js";

let settingsId;
export function openSettings(section) {
  if (!screens.settings) return run("app.settings", section ? { section } : undefined);
  if (settingsId) {
    if (!section) closeOverlay(settingsId);
    return;
  }
  return openOverlay({ mod: "glyph", kind: "dialog", width: 880, props: { role: "settings", section } });
}

export function openAdd() {
  if (!screens.add) return run("mod.open", { name: "machine-add" });
  return openOverlay({ mod: "glyph", kind: "dialog", width: 560, props: { role: "add" } });
}

const machineSettings = () => screens.settings ? { name: "glyph.machines" } : { name: "app.settings", args: { section: "machines" } };

export const reconnecting = new Map();
export function release(owner) {
  for (const [name, part] of reconnecting) if (part === owner) reconnecting.delete(name);
}

export function reconnect(owner, name, cx, done) {
  if (!name || checking() || reconnecting.has(name)) return;
  reconnecting.set(name, owner);
  cx.notify();
  cx.spawn(async (cx) => {
    let state;
    try {
      const reply = await connectMachine(name);
      state = reply.state;
      if (state === "connected") {
        notify({ title: `Connected to ${name}`, level: "success" });
      } else if (state === "connecting") {
        notify({ title: `Still connecting to ${name}`, body: reply.why || "Herdr will keep trying", level: "info" });
      } else {
        const login = state === "needs_login";
        notify({
          title: login ? `${name} needs a login` : `Couldn't reconnect to ${name}`,
          body: login ? `Run hc machine login ${name} in a terminal` : reply.why || state.replace(/_/g, " "),
          level: "warning", action: machineSettings(),
        });
      }
    } catch (e) {
      notify({ title: `Couldn't reconnect to ${name}`, body: String(e?.message ?? e), level: "error" });
    } finally {
      if (reconnecting.get(name) === owner) reconnecting.delete(name);
      await done(state, cx);
      cx.notify();
    }
  });
}

// The rail reads its own list after a dialog changes one. Its timers and
// connection timings belong to its copy, even if the dialog has since gone.
export const changedMachines = new Set();

function button(t, id, tip, busy, onClick) {
  return busy
    ? div().id(id).size(26).flex_none().flex().items_center().justify_center().tooltip(tip)
      .child(svg(ICON("ring")).size(15).text_color(t.working).spin(1300))
    : iconButton(t, { id, icon: "refresh", size: 26, color: t.muted, tip, onClick });
}

export function machineDialog(p, cx) {
  const view = new screens[p.role]();
  if (p.role === "settings") settingsId = p.overlay;
  const reload = () => p.role === "add" ? view.refresh() : view.loadMachines();
  view.glyph = {
    openAdd,
    retry(t, name) {
      const busy = reconnecting.has(name);
      return button(t, `reconnect-${name}`, `${busy ? "Reconnecting" : "Reconnect"} to ${name}`, busy, (_e, cx) => {
        reconnect(view, name, cx, () => {
          changedMachines.add(name);
          return reload();
        });
      });
    },
    refresh(t, readHosts) {
      const busy = view.refreshing || view.machineLoading;
      const tip = readHosts ? "Refresh machines and SSH hosts" : "Refresh machines";
      return button(t, "refresh-machines", tip, busy, (_e, cx) => {
        if (view.refreshing || view.machineLoading) return;
        view.refreshing = true;
        cx.notify();
        cx.spawn(async (cx) => {
          try {
            if (readHosts) await readHosts();
            await reload();
            changedMachines.add(null);
          } catch (e) {
            notify({ title: "Couldn't refresh machines", body: String(e), level: "error" });
          } finally {
            view.refreshing = false;
            cx.notify();
          }
        });
      });
    },
  };
  view.gone = () => {
    if (p.role === "settings" && settingsId === p.overlay) settingsId = null;
    release(view);
    if (p.role === "add" || view.section === "machines") changedMachines.add(null);
  };
  view.init(p, cx);
  return view;
}
