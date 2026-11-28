#!/bin/sh
# speed.sh: how long the transfer window's own work takes in Herdr's script engine, which
# cuts a call off when it runs too long: 50 ms for a render, 500 ms for an event handler, a
# timer, a task or a mod's file as it loads ("Mod code" in the platform doc). It stages
# throwaway mods under .local/speed/ beside this checkout's find.js, copy.js, data.js and
# ui.js, runs `herdr-app check --print-spec` on each, and prints what they timed:
#   - ranking 1000 names of the kind a folder holds (rank in find.js) for a few words: the
#     first call, on names the matcher has not seen, and the same call again; then 1000
#     names with accents and emoji, which no quick path takes;
#   - reading a listing of 1000 names (parse in copy.js), which sorts them, once;
#   - building 300 and 600 rows of the shape transfer.js's list draws, in a render: plain,
#     and with the letters a find found;
#   - the window's own render with both sides on a folder of 1200 entries, and with a word
#     in both find boxes that nearly every name has (harness/check.sh with LISTED=1
#     BIG=0,1 TIMED=1, and FIND);
#   - for the Files panel (files.js): ranking 5000 names, as many as its find goes through;
#     building 200 and 300 rows of the shape its tree draws, three levels down with a guide
#     line for each; and its own render on a folder of 1200 entries, of which it draws 200,
#     with a file on show under them, with a find whose 150 rows have their letters marked,
#     and with all 1000 rows read picked and carried by one of them (harness/check.sh files
#     with LISTED=1 TOP=… SHOW=…, FIND=… or PICK=* CARRY=…, and TIMED=1).
# Each is a check of its own. Ranking and reading are timed while the mod's file loads,
# which has 500 ms, the rows in the first render, which has 50 ms: a call that runs past
# its time is cut off, and its line says "interrupted". Times are Date.now()'s, to the
# millisecond. Nothing is installed and the Herdr window is not touched. Run it with the
# sandbox off.
S=$(cd "$(dirname "$0")/.." && pwd)
L=$(cd "$S/../../glyph" && pwd)
D=$S/.local/speed
rm -rf "$D"; mkdir -p "$D"
# A throwaway mod: this checkout's modules, and a main.js of its own.
stage() {
  mkdir -p "$D/$1/mods/glyph"
  cp "$L/mods/glyph/find.js" "$L/mods/glyph/copy.js" "$L/mods/glyph/data.js" "$L/mods/glyph/ui.js" "$D/$1/"
  cp -R "$L/mods/glyph/icons" "$D/$1/mods/glyph/icons"
  echo '{ "place": "none" }' > "$D/$1/mod.json"
  cat > "$D/$1/main.js"
}
# What a check printed: the lines the mod drew, or why it failed.
report() {
  out=$(herdr-app check "$D/$1" --print-spec 2>&1)
  if printf '%s\n' "$out" | grep -q "check passed"; then
    printf '%s\n' "$out" | sed -n 's/^ *text "\(.*\)"$/\1/p' | sed 's/\\"/"/g' | grep "$2"
  else
    echo "$3: $(printf '%s\n' "$out" | grep -m1 -i "interrupt\|error" | cut -c1-200)"
  fi
}
# Names of the kind a folder holds, 1000 of them; k gives them other numbers, so that each
# list is new to the matcher.
NAMES='
const STEMS = ["report", "invoice", "readme", "notes", "data-export", "screenshot", "backup", "config", "main", "index", "test_utils", "Makefile", "summary final", "IMG", "archive"];
const EXTS = [".txt", ".md", ".csv", ".json", ".png", ".tar.gz", ".py", ".rs", ".log", ""];
const names = (k, stems = STEMS) => Array.from({ length: 1000 }, (_, i) => `${stems[i % stems.length]}-${2020 + (i % 7)}-${String(i + 1000 * k).padStart(5, "0")}${EXTS[i % EXTS.length]}`);
'

# Ranking: one check for each word, the first call on names the matcher has not seen and
# the same call again. Then names with accents and emoji, which no quick path takes.
ACCENTED='["été", "Café", "Ölfass", "résumé", "naïve", "Señor", "Ærø", "日本語", "🎉party", "👩‍💻dev", "Zürich", "façade", "crème brûlée", "smörgåsbord", "🇫🇷 piñata"]'
ranked() {
  stage "$1" <<JS
import { View, div } from "gpui-kit";
import { rank } from "./find.js";
$NAMES
const list = names($2, $4).map((name) => ({ name }));
const t0 = Date.now(), found = rank(list, "$3").length, t1 = Date.now();
rank(list, "$3");
const line = \`rank 1000 $5 "$3": first \${t1 - t0} ms, again \${Date.now() - t1} ms, \${found} found\`;
export default class Speed extends View {
  render() { return div().child(line); }
}
JS
}
k=0
for w in r re rdm "rep 21" readme zzzz; do k=$((k + 1)); ranked "rank$k" $k "$w" STEMS names; done
for w in e caf zzzz; do k=$((k + 1)); ranked "rank$k" $k "$w" "$ACCENTED" "names with accents"; done
# Reading a listing as a machine's sh prints it for copy.js, one name in nine a folder.
stage parse <<JS
import { View, div } from "gpui-kit";
import { parse } from "./copy.js";
$NAMES
const all = names(20);
const out = \`/home/me/big\0/home/me\0\0\${all.map((n, i) => \`\${i % 9 ? "f" : "d"}\0\${n}\0\`).join("")}\0total 8\n\${all.map((n, i) => (i % 9 ? \`-rw-r--r--  1 501  20  \${i * 37} Nov 14 02:38 \${n}\` : \`drwxr-xr-x  3 501  20  96 Nov 14 02:38 \${n}\`)).join("\n")}\n\`;
const t0 = Date.now(), got = parse(out);
const line = \`parse a listing of 1000 names: \${Date.now() - t0} ms, \${got.entries.length} read\`;
export default class Speed extends View {
  render() { return div().child(line); }
}
JS

# Rows as the list in transfer.js draws them (row() in its render), N of them, one in nine a
# folder; FOUND: each name in runs of the letters found and the others, as with a find.
rows() {
  F=false; [ -n "$2" ] && F=true
  stage "rows$1$2" <<JS
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme } from "herdr";
import { ICON, alpha, mix } from "./ui.js";
import { bytes } from "./copy.js";
$NAMES
const N = $1, FOUND = $F;
const entries = names(30).map((name, k) => ({ name, dir: k % 9 === 0, size: k % 9 ? k * 37 : null }));
const picked = new Set([entries[3].name]);
// The letters "re" would find, at the start and in the middle of each name.
const runs = (name) => [{ text: name.slice(0, 1), hit: true }, { text: name.slice(1, 4), hit: false }, { text: name.slice(4, 5), hit: true }, { text: name.slice(5), hit: false }];
export default class Speed extends View {
  render() {
    const t = theme();
    const hits = new Set(), armed = false, held = null, carry = null, red = t.blocked;
    const at = Date.now();
    const row = (e, k) => {
      const on = picked.has(e.name), hit = hits.has(e.name), into = false, first = FOUND && k === 0, edge = hit || into || first;
      const letters = hit && armed ? red : on || !e.name.startsWith(".") ? t.foreground : t.dim;
      return h_flex().id(\`e0-\${e.name}\`).h(26).flex_none().pl(edge ? 6 : 7).pr(edge ? 2 : 3).gap(7).items_center().rounded(7).cursor_pointer()
        .when(on, (el) => el.bg(alpha(t.accent, "33")))
        .when(hit && !armed && !into, (el) => el.border_1().border_dashed().border_color(t.muted))
        .when(hit && armed && !into, (el) => el.border_1().border_color(alpha(red, "00")).bg(alpha(red, "33")))
        .when(into, (el) => el.border_1().border_color(t.accent).bg(mix(t.background, t.accent, 0.15)))
        .when(first && !hit && !into, (el) => el.border_1().border_color(t.input))
        .when(!on && !hit && !held, (el) => el.hover((x) => x.bg(t.hover)))
        .when(on && Boolean(carry), (el) => el.opacity(0.5).cursor_grabbing())
        .on_mouse_down("left", (ev, cx) => { cx.stop_propagation(); })
        .on_mouse_move((ev, cx) => {})
        .on_mouse_up("left", (_e, cx) => {})
        .when(e.dir, (el) => el.on_drop((ev, cx) => {}))
        .child(svg(ICON(e.dir ? "folder" : "file")).size(14).flex_none().text_color(into ? t.accent : hit && armed ? red : e.dir ? t.muted : t.dim))
        .child(FOUND
          ? h_flex().flex_1().min_w(0).overflow_x_hidden().text_size(12.5).text_color(letters)
            .children(runs(e.name).map((r, n, all) => (n < all.length - 1 ? div().flex_none() : div().min_w(0).flex_shrink(1).truncate()).child(r.text)
              .when(r.hit && !(hit && armed), (el) => el.text_color(t.accent))))
          : div().flex_1().min_w(0).truncate().text_size(12.5).text_color(letters).child(e.name))
        .when(e.size !== null, (el) => el.child(div().flex_none().pr(5).text_size(11).text_color(t.dim).child(bytes(e.size))))
        .when(e.dir, (el) => el.child(div().id(\`in0-\${e.name}\`).flex_none().size(20).rounded(6).flex().items_center().justify_center()
          .text_color(t.dim).hover((x) => x.bg(t.input).text_color(t.foreground))
          .tooltip("Open")
          .on_mouse_down("left", (ev, cx) => {})
          .on_click(() => {})
          .child(svg(ICON("chevron-right")).size(10))));
    };
    const built = entries.concat(entries).slice(0, N).map(row);
    return v_flex().child(div().child(\`\${N} rows\${FOUND ? " with the letters found" : ""}: \${Date.now() - at} ms\`)).children(built);
  }
}
JS
}
rows 300; rows 600; rows 300 found; rows 600 found

# The Files panel: its find ranks up to 5000 names, while a handler runs (500 ms).
stage rank5000 <<JS
import { View, div } from "gpui-kit";
import { rank } from "./find.js";
$NAMES
const list = [0, 1, 2, 3, 4].flatMap((k) => names(40 + k)).map((name) => ({ name }));
const t0 = Date.now(), found = rank(list, "rep").length, t1 = Date.now();
rank(list, "repo");
const line = \`rank 5000 names "rep": first \${t1 - t0} ms, "repo" after it \${Date.now() - t1} ms, \${found} found\`;
export default class Speed extends View {
  render() { return div().child(line); }
}
JS
# Rows as the Files panel's tree draws them (row() in files.js), N of them three levels down,
# each with a guide line for each level, one in nine a folder, one in five with git's letter,
# one in four picked. At rest no row is a source of paths: only a row being carried is.
tree() {
  stage "tree$1" <<JS
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme } from "herdr";
import { ICON, alpha, mix } from "./ui.js";
$NAMES
const N = $1;
const rows = names(50).map((name, k) => ({ name, path: "/home/me/p/a/b/c/" + name, dir: k % 9 === 0, depth: 3, state: k % 5 ? null : "changed", dot: k % 9 === 0 && k % 2 ? "added" : null }));
const picked = new Set(rows.filter((_, k) => k % 4 === 0).map((r) => r.path));
export default class Speed extends View {
  render() {
    const t = theme(), at = Date.now();
    const guides = (depth) => Array.from({ length: depth }, (_, l) => div().absolute().top(0).bottom(0).left(8 + l * 14 + 5).w(1).bg(t.border));
    const row = (r) => h_flex().id(\`files-\${r.path}\`).relative().h(26).flex_none().pl(8 + r.depth * 14).pr(8).gap(5).items_center().rounded(7)
      .when(picked.has(r.path), (x) => x.bg(alpha(t.accent, "33")))
      .cursor_pointer().when(!picked.has(r.path), (x) => x.hover((s) => s.bg(t.hover)))
      .children(guides(r.depth))
      .child(r.dir ? svg(ICON("chevron-right")).size(12).flex_none().text_color(t.dim) : div().w(12).flex_none())
      .child(svg(ICON(r.dir ? "folder" : "file")).size(14).flex_none().text_color(r.dir ? t.muted : t.dim))
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(r.state ? t.blocked : t.foreground).child(r.name))
      .when(Boolean(r.dot), (x) => x.child(div().flex_none().size(6).mr(3).rounded_full().bg(t.ansi2)))
      .when(Boolean(r.state), (x) => x.child(div().flex_none().w(10).text_size(11).text_color(t.blocked).child("M")))
      .on_mouse_move(() => {}).on_drop(() => {})
      .on_mouse_down("left", () => {}).on_mouse_down("right", () => {}).on_click(() => {});
    const built = rows.concat(rows).slice(0, N).map(row);
    return v_flex().child(div().child(\`\${N} tree rows: \${Date.now() - at} ms\`)).children(built);
  }
}
JS
}
tree 200; tree 300

i=0
for w in r re rdm "rep 21" readme zzzz e caf zzzz; do i=$((i + 1)); report "rank$i" "rank" "rank 1000 names \"$w\""; done
report parse "parse" "parse a listing of 1000 names"
report rows300 "rows" "300 rows"
report rows600 "rows" "600 rows"
report rows300found "rows" "300 rows with the letters found"
report rows600found "rows" "600 rows with the letters found"
report rank5000 "rank" "rank 5000 names"
report tree200 "tree rows" "200 tree rows"
report tree300 "tree rows" "300 tree rows"
# The window itself, drawn by the harness with both sides on a big folder: as read, and with
# "e" in both find boxes, which nearly every name there has.
window() {
  env LISTED=1 BIG=0,1 TIMED=1 ${2:+FIND=$2} sh "$S/harness/check.sh" transfer p3 256 "speed-$1" sp2 >/dev/null 2>&1
  o=$S/.local/harness/out/speed-$1.txt
  if grep -q "check passed" "$o" 2>/dev/null; then
    took=$(sed -n 's/^ *text "render \(.*\)"$/\1/p' "$o")
    echo "the window, both sides on 1200 entries$3: ${took:-no time drawn (check.sh has no TIMED hook)}"
  else
    echo "the window, both sides on 1200 entries$3: $(grep -m1 -i "interrupt\|error" "$o" | cut -c1-200)"
  fi
}
window window "" ""
window window-found "0:e|1:e" ', "e" found on both'
# The Files panel, drawn by the harness on a folder of 1200 entries, of which 1000 are read and
# 200 drawn, with a file on show under them; and with "e" found, which nearly every name there
# has, so that each of the 150 rows drawn has its letters marked.
panel() {
  env LISTED=1 TOP=/Users/me/archive TIMED=1 $2 sh "$S/harness/check.sh" files p3 256 "speed-$1" sp2 >/dev/null 2>&1
  o=$S/.local/harness/out/speed-$1.txt
  if grep -q "check passed" "$o" 2>/dev/null; then
    echo "the Files panel on 1200 entries$3: $(sed -n 's/^ *text "render \(.*\)"$/\1/p' "$o")"
  else
    echo "the Files panel on 1200 entries$3: $(grep -m1 -i "interrupt\|error" "$o" | cut -c1-200)"
  fi
}
panel files SHOW=note-0002.txt ", 200 rows drawn and a file on show"
panel files-found FIND=e ", \"e\" found, 150 rows drawn"
panel files-carry "PICK=* CARRY=note-0002.txt" ", all 1000 rows picked and carried"
