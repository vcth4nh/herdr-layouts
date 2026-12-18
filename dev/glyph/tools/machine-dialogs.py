"""Make Glyph's local copies of the installed Herdr machine dialogs."""
from pathlib import Path
import sys

HOME = Path.home() / ".config/herdr-app"
GLYPH = Path(__file__).resolve().parents[3] / "glyph/mods/glyph"


def change(source, old, new, count=1):
    if source.count(old) != count:
        raise ValueError(f"expected {count} occurrence(s) of {old!r}")
    return source.replace(old, new)


def settings(source):
    # The platform is available when a view starts, not at module load.
    source = change(source, "const SECTIONS = [", "const sections = () => [")
    source = change(source, "SECTIONS.", "sections().", 2)
    # Only the frame can query unavailable layout options. Glyph declares none.
    source = change(source, "layoutOptions, unavailableLayoutOptions, layouts", "layoutOptions, layouts")
    source = change(source, "const unavailable = unavailableLayoutOptions();", "const unavailable = {};")
    source = change(source, '.child(text)\n      .when(count',
                    '.child(text)\n      .when(text === "Machines", el => el.child(this.glyph.refresh(t)))\n      .when(count')
    update = 'if (this.olderCore(m.version, localVersion))'
    source = change(source, update, 'controls.child(this.glyph.retry(t, m.name));\n      ' + update)
    return change(source, 'run("mod.open", { name: "machine-add" })', 'this.glyph.openAdd()', 2)


def add(source):
    hosts = 'this.hosts = await parseConfig(await readTextFile(`${home()}/.ssh/config`).catch(() => null));'
    source = change(source, hosts, 'await this.readHosts();')
    source = change(source, 'async refresh() {', 'async readHosts() {\n    ' + hosts + '\n  }\n\n  async refresh() {')
    esc = '.child(div().id("ma-esc")'
    source = change(source, esc, '.child(this.glyph.refresh(t, () => this.readHosts()))' + esc)
    # Use the saved row itself. Two machines can have the same target.
    source = change(source, 'this.row(t, m.target, m.name, m.target)', 'this.row(t, m.target, m.name, m.target, m)')
    source = change(source, 'row(t, target, label, sub) {', 'row(t, target, label, sub, saved) {')
    source = change(source, 'const machine = this.added.find(', 'const machine = saved ?? this.added.find(')
    source = change(source, 'div().flex_none().text_size(13).text_color(t.foreground).child(label)',
                    'div().min_w(0).truncate().text_size(13).text_color(t.foreground).child(label)')
    return change(source, '.child(right),', '.child(right.flex_none())\n          .when(Boolean(saved), el => el.child(this.glyph.retry(t, saved.name))),')


def put(path, source):
    if path.is_file() and path.read_text(encoding="utf-8") == source:
        return
    temp = path.with_suffix(".tmp")
    temp.write_text(source, encoding="utf-8")
    temp.replace(path)
    print("updated", path.name)


def install(dest):
    # Prepare both before linking either. Herdr restores its originals at startup.
    try:
        st = settings((HOME / "frame/settings/main.js").read_text(encoding="utf-8"))
        ma = add((HOME / "mods/machine-add/main.js").read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        print(f"Using Herdr's original dialogs. Could not extend this version ({e}).", file=sys.stderr)
        put(dest / "screens.js", (GLYPH / "screens.js").read_text(encoding="utf-8"))
        return
    for name, source in [("settings", st), ("add", ma)]:
        source = 'import { repeat } from "./data.js";\n' + source.replace("cx.timer.every(", "repeat(this, cx, ")
        put(dest / f"screen-{name}.js", source.replace(" \u00b7 ", ", "))
    put(dest / "screens.js", '''import settings from "./screen-settings.js";
import add from "./screen-add.js";
export const screens = { settings, add };
''')


if __name__ == "__main__":
    install(Path(sys.argv[1]) if len(sys.argv) > 1 else HOME / "mods/glyph")
