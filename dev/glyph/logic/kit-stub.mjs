// Stand-ins for gpui-kit / gpui-base: every builder call is recorded on a plain node,
// so a test can find an element by id and call the handlers the mod gave it.
// `props` keeps the last call of each builder, and `all` every call of it, in order: an
// element may be given a transition for each of several properties.
function el(kind, arg) {
  const node = { kind, arg, id: null, props: {}, all: {}, handlers: {}, children: [] };
  const proxy = new Proxy(node, {
    get(target, key) {
      if (key === "__node") return target;
      if (typeof key !== "string") return undefined;
      return (...args) => {
        if (key === "when") return args[0] ? args[1](proxy) : proxy;
        if (key === "child") { target.children.push(args[0]); return proxy; }
        if (key === "children") { target.children.push(...args[0]); return proxy; }
        if (key === "id") { target.id = args[0]; return proxy; }
        if (key === "hover") return proxy;
        if (key.startsWith("on_")) {
          const name = key + (typeof args[0] === "string" ? ":" + args[0] : "");
          target.handlers[name] = args[args.length - 1];
          return proxy;
        }
        target.props[key] = args;
        (target.all[key] ??= []).push(args);
        return proxy;
      };
    },
  });
  return proxy;
}
export const div = () => el("div"), svg = (p) => el("svg", p), image = (p) => el("image", p);
export const h_flex = () => el("h_flex"), v_flex = () => el("v_flex");
// Who holds the keyboard: a text field's state, a focus handle from focusHandle(), or
// nobody. Giving it to one takes it from the one before, and a field hears "focus" and
// "blur" as it comes and goes, with FOCUS.cx as its cx. The app tells a field so at its
// next draw; here it is told at once.
export const FOCUS = { owner: null, cx: { notify() {}, stop_propagation() {}, timer: { after() {}, every() {} }, spawn(fn) { return Promise.resolve().then(() => fn(FOCUS.cx)); } } };
function take(next) {
  const was = FOCUS.owner;
  if (was === next) return;
  FOCUS.owner = next;
  was?.__hear?.("blur");
  next?.__hear?.("focus");
}
// A focus handle, as cx.focus_handle() gives one. `also`: called at each focus().
export const focusHandle = (also) => {
  const h = { focus() { also?.(); take(h); }, is_focused: () => FOCUS.owner === h, release: () => true };
  return h;
};
// What the kit keeps between renders: a text field's state and a scroll area's position.
// A test types with state.type(text, cx), presses Enter in the field with state.submit(cx),
// reads whether the field hides its text in state.masked, how often it was given the
// keyboard in state.focused, whether it has it in state.has(), what is selected in
// state.selected_range(), and which rows the mod asked to see in handle.asked.
// set_value(), as in the app, says nothing of the change and puts the caret at the end.
export const InputState = {
  new: (o = {}) => {
    const on = {};
    let value = o.value ?? "", range = { start: value.length, end: value.length };
    return {
      placeholder: o.placeholder ?? "",
      masked: false,
      focused: 0,
      value: () => value,
      set_value(next) { value = next; range = { start: next.length, end: next.length }; },
      selected_range: () => ({ ...range }),
      set_selected_range(r) { range = { start: r.start, end: r.end }; },
      replace(text) { value = value.slice(0, range.start) + text + value.slice(range.end); range = { start: range.start + text.length, end: range.start + text.length }; },
      set_masked(masked) { this.masked = masked; },
      on: (name, fn) => { on[name] = fn; return true; },
      focus() { this.focused += 1; take(this); },
      blur() { if (FOCUS.owner === this) take(null); },
      has() { return FOCUS.owner === this; },
      __hear(name) { on[name]?.({}, FOCUS.cx); },
      type(text, cx) { value = text; range = { start: text.length, end: text.length }; on.change?.({}, cx); },
      submit(cx) { on.submit?.({}, cx); },
    };
  },
};
export const Input = { new: (state) => el("Input", state) };
// A code view's state: what it was made with, and whether it was let go (release()).
export const EditorState = {
  new: (o = {}) => ({ options: o, released: false, value: () => o.value ?? "", release() { this.released = true; return true; }, set_soft_wrap() {}, focus() {}, blur() {} }),
};
export const Editor = { new: (state) => el("Editor", state) };
export const ScrollHandle = { new: () => ({ asked: [], scroll_to_item(i) { this.asked.push(i); } }) };
export class View {}
export function walk(root, fn) {
  const node = root?.__node;
  if (!node) return;
  fn(node);
  for (const c of node.children) walk(c, fn);
}
export function byId(root, id) {
  let found = null;
  walk(root, (n) => { if (n.id === id) found = n; });
  return found;
}
