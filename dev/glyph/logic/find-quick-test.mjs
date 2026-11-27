// The find box's quick paths (find.js) against the matcher as it was before them, which
// read every name by whole characters with no quick path and kept nothing between searches.
// The same names and words have to give the same answers: what matches, the scores, the
// order and the letters found. The names have capitals, separators, digits, accents kept
// with their letters and apart from them, emoji with skin tones and joiners, and flags.
// Run: sh logic/run.sh find-quick-test.mjs
import { match, rank, runs, chars } from "./find.mjs";

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; if (failed <= 20) console.log("FAIL:", what); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The matcher as it was (glyph/mods/glyph/find.js before its quick paths), word for word.
const was = (() => {
  const WHOLE = 100000, START = 2000, EDGE = 1000, OPEN = 30, STEP = 1;
  const BONUS = [0, EDGE, START];
  const SEPARATORS = new Set([".", "-", "_", " "]);

  const nfc = (text) => {
    try {
      return String(text ?? "").normalize("NFC");
    } catch {
      return String(text ?? "");
    }
  };
  // What goes with the character before it: accents, variation selectors, skin tones, tags,
  // and the character after a zero-width joiner.
  const mark = (c) => (c >= 0x300 && c <= 0x36f) || (c >= 0x1ab0 && c <= 0x1aff) || (c >= 0x1dc0 && c <= 0x1dff) || (c >= 0x20d0 && c <= 0x20ff)
    || (c >= 0xfe00 && c <= 0xfe0f) || (c >= 0xfe20 && c <= 0xfe2f) || (c >= 0x1f3fb && c <= 0x1f3ff) || (c >= 0xe0020 && c <= 0xe007f) || c === 0x200d;
  const flag = (c) => c >= 0x1f1e6 && c <= 0x1f1ff;

  // A text as the characters a person sees in it.
  function chars(text) {
    const out = [];
    let joined = false, half = false;
    for (const ch of String(text ?? "")) {
      const c = ch.codePointAt(0);
      if (out.length && (joined || mark(c) || (half && flag(c)))) {
        out[out.length - 1] += ch;
        half = false;
      } else {
        out.push(ch);
        half = flag(c);
      }
      joined = c === 0x200d;
    }
    return out;
  }

  const lower = (ch) => ch.toLowerCase();
  const small = (ch) => ch !== ch.toUpperCase() && ch === ch.toLowerCase();
  const capital = (ch) => ch !== ch.toLowerCase();

  // The words typed, each as its characters in small letters. No word: nothing to find.
  function words(query) {
    return nfc(query).split(/\s+/).filter(Boolean).map((w) => chars(w).map(lower));
  }

  // How good a place a run starting at character j is: 2 at the start of the name, 1 after a
  // separator or at a capital after a small letter, 0 inside a word.
  function edges(name) {
    return name.map((ch, j) => (j === 0 ? 2 : SEPARATORS.has(name[j - 1]) || (small(name[j - 1]) && capital(ch)) ? 1 : 0));
  }

  // One word in a name: its score and the characters it matched, or null.
  function one(low, at, w) {
    const n = low.length, m = w.length;
    if (m > n) return null;
    // Found whole: the best place it starts at, the first among equals.
    let best = -1;
    for (let j = 0; j + m <= n; j++) {
      let k = 0;
      while (k < m && low[j + k] === w[k]) k++;
      if (k === m && (best < 0 || at[j] > at[best])) best = j;
    }
    if (best >= 0) return { score: WHOLE + BONUS[at[best]], hits: Array.from({ length: m }, (_, k) => best + k) };
    // Scattered: the best way to take its characters in order. `prev[j]` is the best score of
    // the characters so far with the last of them at j, and `from[i][j]` where the one before
    // it was. A run that goes on costs nothing; one that starts after a gap costs OPEN and
    // STEP for each character skipped, and earns its place's bonus.
    let prev = low.map((ch, j) => (ch === w[0] ? BONUS[at[j]] : -Infinity));
    const from = [null];
    for (let i = 1; i < m; i++) {
      const cur = new Array(n).fill(-Infinity), back = new Array(n).fill(-1);
      let reach = -Infinity, reachAt = -1; // best prev[k] + STEP * k over k <= j - 2
      for (let j = 1; j < n; j++) {
        if (j >= 2 && prev[j - 2] + STEP * (j - 2) > reach) {
          reach = prev[j - 2] + STEP * (j - 2);
          reachAt = j - 2;
        }
        if (low[j] !== w[i]) continue;
        const on = prev[j - 1], jump = reach - OPEN - STEP * (j - 1) + BONUS[at[j]];
        if (on > -Infinity && on >= jump) {
          cur[j] = on;
          back[j] = j - 1;
        } else if (jump > -Infinity) {
          cur[j] = jump;
          back[j] = reachAt;
        }
      }
      from.push(back);
      prev = cur;
    }
    let end = -1;
    for (let j = 0; j < n; j++) if (prev[j] > -Infinity && (end < 0 || prev[j] > prev[end])) end = j;
    if (end < 0) return null;
    const hits = [end];
    for (let i = m - 1; i > 0; i--) hits.unshift(from[i][hits[0]]);
    return { score: prev[end], hits };
  }

  // A name against what was typed: { score, hits } with `hits` the places in chars(name) of
  // the characters that matched, in order; null when a word does not match. `query` is the
  // text typed, or its words().
  function match(name, query) {
    const ws = typeof query === "string" ? words(query) : query;
    const text = chars(nfc(name));
    const low = text.map(lower), at = edges(text);
    let sum = 0;
    const hits = new Set();
    for (const w of ws) {
      const m = one(low, at, w);
      if (!m) return null;
      sum += m.score;
      for (const h of m.hits) hits.add(h);
    }
    return { score: sum * 1000 - Math.min(text.length, 999), hits: [...hits].sort((a, b) => a - b) };
  }

  // A name in runs of matched characters and the others: [{ text, hit }].
  function runs(name, hits) {
    const on = new Set(hits), out = [];
    chars(nfc(name)).forEach((ch, i) => {
      const last = out[out.length - 1];
      if (last && last.hit === on.has(i)) last.text += ch;
      else out.push({ text: ch, hit: on.has(i) });
    });
    return out;
  }

  // The items of a list whose names match what was typed, best first, in the list's own
  // order among equals: [{ item, score, hits }]. With no word typed, every item, as it is.
  function rank(list, query, nameOf = (x) => x.name) {
    const ws = words(query);
    if (!ws.length) return list.map((item) => ({ item, score: 0, hits: [] }));
    const out = [];
    list.forEach((item, at) => {
      const m = match(nameOf(item), ws);
      if (m) out.push({ item, score: m.score, hits: m.hits, at });
    });
    out.sort((a, b) => b.score - a.score || a.at - b.at);
    return out.map(({ item, score, hits }) => ({ item, score, hits }));
  }
  return { match, rank, runs, chars };
})();

// Names made of pieces: a fixed sequence of choices, so that every run tries the same names.
let seed = 7;
const pick = (list) => { seed = (seed * 1103515245 + 12345) % 2147483648; return list[seed % list.length]; };
const PIECES = ["report", "Report", "REPORT", "readMe", "ReadMe", "README", "notes", "Notes", "rm", "re", "x", "ab", "abxab", "log", "appLog", "app-log", "a_b",
  "2026", "11", "007", "v2", "café", "cafe\u0301", "Ölfass", "ölfass", "naïve", "e\u0301te\u0301", "İstanbul", "\u212a", "ß", "ẞ", "aq\u0307b", "日本語", "Ærø",
  "👍🏽", "👩‍💻", "🇫🇷", "🇩🇪", "🎉", "x\ufe0f", ""];
const JOINS = ["", "", ".", "-", "_", " ", "  "];
const names = [];
for (let i = 0; i < 1500; i++) {
  let n = "";
  const parts = 1 + (i % 4);
  for (let k = 0; k < parts; k++) n += (k ? pick(JOINS) : "") + pick(PIECES);
  names.push(n + pick(["", ".txt", ".md", ".CSV", ".tar.gz", ""]));
}
names.push("", " ", "a", "A", "aA", "Aa", "a.A", "..", "--x", "x--");
// What may go with a character, in every order: a joiner at the start, at the end or twice,
// an accent first, a flag after an accent or a joiner, three halves of flags, tags, lone halves.
names.push("\u200dx", "\u200d\u200dxy", "x\u200d", "x\u200d\u200d", "x\u200d\u200dy", "\u0301e", "e\u0301\u0301x", "🇫\u0301🇷", "🇫\u200d🇷🇩", "🇫🇷🇩", "🇫🇷🇩🇪🇫",
  "🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}x", "a\ud800b", "\udc00a", "a\ud83d", "x\ufe0f\u20e3y", "👍🏽\u200d🎉", "a\u200d🇫🇷🇩🇪", "Σ", "ΣΑΣ", "aΣ b");
const WORDS = ["r", "re", "rm", "RE", "readme", "rep", "rep 26", "26 rep", "log", "lg", "ab", "abc", "xab", "a b", "a.b", ".", "..", "-", "_", "2026", "07", "v2",
  "café", "cafe", "caf", "e\u0301", "é", "öl", "ol", "Öl", "i", "İ", "k", "\u212a", "ss", "ß", "ẞ", "q", "q\u0307", "日本", "本", "ærø", "æ", "🎉", "👍", "👍🏽", "👩", "👩‍💻", "🇫🇷", "🇫",
  "x", "txt", "md", "csv", "tar gz", "zzzz", "rrr", "eee", "ReMe", "nts", "rt rt", "  re  "];

// Every name against every word.
let checked = 0;
for (const w of WORDS) for (const n of names) {
  const got = match(n, w), want = was.match(n, w);
  ok(same(got, want), `match(${JSON.stringify(n)}, ${JSON.stringify(w)}): got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  checked += 1;
}
// Every word over the whole list, twice: the second time from what was kept of the names.
const list = names.map((name, i) => ({ name, i }));
const order = (r) => r.map((x) => [x.item.i, x.score, x.hits]);
for (const w of WORDS) {
  const want = order(was.rank(list, w));
  ok(same(order(rank(list, w)), want), `rank over the list for ${JSON.stringify(w)}`);
  ok(same(order(rank(list, w)), want), `rank again for ${JSON.stringify(w)}, from what was kept`);
}
// The runs a row draws, and the characters of a name.
for (const n of names) {
  ok(same(chars(n), was.chars(n)), `chars(${JSON.stringify(n)})`);
  const m = was.match(n, "re");
  if (m) ok(same(runs(n, m.hits), was.runs(n, m.hits)), `runs(${JSON.stringify(n)})`);
}
// More names than the search keeps: once it starts afresh, the answers stay the same.
const many = Array.from({ length: 6000 }, (_, i) => ({ name: `${pick(PIECES)}${i}${pick(JOINS)}${pick(PIECES)}`, i }));
for (const w of ["re", "café", "2", "👍"]) ok(same(order(rank(many, w)), order(was.rank(many, w))), `rank over 6000 names for ${JSON.stringify(w)}`);
ok(same(order(rank(list, "readme")), order(was.rank(list, "readme"))), "and the first list again after that");
ok(checked > 90000, `every name against every word: ${checked}`);

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
