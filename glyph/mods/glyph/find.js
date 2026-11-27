// Finding a name by a few of its letters, as the transfer window's find box does. Every
// character typed has to be in the name, in that order and in any case, but not necessarily
// next to each other. A space parts words, which each have to match, anywhere in the name.
// A match is scored, from what weighs most to what weighs least:
//   - the whole word found as one run of letters, rather than scattered;
//   - where each run starts: at the start of the name, after a separator (". - _" or a
//     space) or where a small letter is followed by a capital, or else inside a word;
//   - fewer gaps between the letters, then shorter ones;
//   - a shorter name.
// A name is taken by whole characters: an emoji, a flag, or a letter with its accents is
// one, so a match never cuts one in two. Names and words are compared in the same Unicode
// form, since a Mac may keep a name's accents apart from their letters.
// A folder shows up to 1000 names, and Herdr cuts a handler off after 500 ms (the platform
// doc), so the search is quick. A name is read once into one letter for each of its
// characters, and kept by its name for the next letter typed. A name that lacks a word's
// letters in that order is passed over before any scoring. A name of plain ASCII, as nearly
// all are, is read and searched by the engine's own string methods.
// No imports: this is plain text work, which the tests run as it is.

// What a score is made of. A word found whole outweighs any scattered one; where a run
// starts outweighs every gap a name can have; and the score of a name is its words' sum
// times 1000, less its length, so that a shorter name wins only among equals.
const WHOLE = 100000, START = 2000, EDGE = 1000, OPEN = 30, STEP = 1;
const BONUS = [0, EDGE, START];
const SEPARATORS = new Set([".", "-", "_", " "]);
// How many names are kept as they were read before the search starts afresh: two folders
// of 1000 and a few more.
const KEEP = 5000;
// Plain ASCII: the same in every Unicode form, one character for each letter, and the same
// length in small letters.
const ASCII = /^[\x00-\x7f]*$/;

const nfc = (text) => {
  try {
    const s = String(text ?? "");
    return ASCII.test(s) ? s : s.normalize("NFC");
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
export function chars(text) {
  const s = String(text ?? "");
  if (ASCII.test(s)) return s.split("");
  const out = [];
  let joined = false, half = false;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    // No mark and no flag comes before U+0300.
    if (out.length && (joined || (c >= 0x300 && (mark(c) || (half && flag(c)))))) {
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

// A character in small letters, and whether it is a small letter or a capital. An ASCII
// character is told by its code.
const one7 = (ch) => ch.length === 1 && ch.charCodeAt(0) < 0x80;
const lower = (ch) => ch.toLowerCase();
const small = (ch) => (one7(ch) ? ch >= "a" && ch <= "z" : ch !== ch.toUpperCase() && ch === ch.toLowerCase());
const capital = (ch) => (one7(ch) ? ch >= "A" && ch <= "Z" : ch !== ch.toLowerCase());

// The words typed, each as its characters in small letters. No word: nothing to find.
export function words(query) {
  return nfc(query).split(/\s+/).filter(Boolean).map((w) => chars(w).map(lower));
}

// How good a place a run starting at character j is: 2 at the start of the name, 1 after a
// separator or at a capital after a small letter, 0 inside a word.
function edges(name) {
  return name.map((ch, j) => (j === 0 ? 2 : SEPARATORS.has(name[j - 1]) || (small(name[j - 1]) && capital(ch)) ? 1 : 0));
}

// The search reads a name and a word as strings of one letter for each character, so that
// finding a word whole, or its letters in order, is the engine's indexOf. An ASCII
// character is its own letter. Any other character, in small letters, gets one of its own,
// from 0x80 on and past the surrogates: the same character is always the same letter, and
// two characters are never one.
const LETTERS = new Map();
let next = 0x80;
function letter(ch) {
  if (one7(ch)) return ch;
  let l = LETTERS.get(ch);
  if (l === undefined) {
    if (next === 0xd800) next = 0xe000;
    l = String.fromCharCode(next++);
    LETTERS.set(ch, l);
  }
  return l;
}
const spell = (w) => w.map(letter).join("");

// A name as the search reads it: `low`, its characters in small letters, one letter each,
// and `at`, how good a place each is for a run to start (edges()). A name of plain ASCII is
// in small letters as it is, and its places are told from the name itself (place()).
const FORMS = new Map();
function form(name) {
  let f = FORMS.get(name);
  if (f) return f;
  if (ASCII.test(name)) f = { name, low: name.toLowerCase(), at: null };
  else {
    const text = chars(nfc(name));
    f = { name, low: text.map((ch) => letter(lower(ch))).join(""), at: edges(text) };
  }
  FORMS.set(name, f);
  return f;
}
// What was read of names and characters goes once there is much of it, before a search.
function fresh() {
  if (FORMS.size <= KEEP && next < 0x8000) return;
  FORMS.clear();
  LETTERS.clear();
  next = 0x80;
}
// How good a place character j of a name is for a run to start, as edges() says: for a name
// of plain ASCII, from its character codes. The separators are . - _ and the space.
function place(f, j) {
  if (f.at) return f.at[j];
  if (j === 0) return 2;
  const b = f.name.charCodeAt(j - 1);
  if (b === 46 || b === 45 || b === 95 || b === 32) return 1;
  if (b < 97 || b > 122) return 0;
  const c = f.name.charCodeAt(j);
  return c >= 65 && c <= 90 ? 1 : 0;
}

// Whether a name has the letters of a word in that order, as any match of it needs.
function inOrder(low, w) {
  let at = 0;
  for (let k = 0; k < w.length; k++) {
    at = low.indexOf(w[k], at) + 1;
    if (at === 0) return false;
  }
  return true;
}

// Room the scattered search uses, kept from one name to the next: the scores of two steps,
// the way back from each step, and the name's letters as numbers.
let prev = new Float64Array(64), cur = new Float64Array(64), back = new Int32Array(1024), codes = new Int32Array(64);

// One word in a name: its score and the characters it matched, or null.
function one(f, w) {
  const low = f.low, n = low.length, m = w.length;
  if (m > n) return null;
  // Found whole: the best place it starts at, the first among equals. None beats the start
  // of the name.
  let best = low.indexOf(w);
  if (best >= 0) {
    let good = place(f, best);
    for (let j = low.indexOf(w, best + 1); j >= 0 && good < 2; j = low.indexOf(w, j + 1)) {
      const p = place(f, j);
      if (p > good) {
        best = j;
        good = p;
      }
    }
    const hits = new Array(m);
    for (let k = 0; k < m; k++) hits[k] = best + k;
    return { score: WHOLE + BONUS[good], hits };
  }
  // Scattered: the best way to take its characters in order. `prev[j]` is the best score of
  // the characters so far with the last of them at j, and `back[i * n + j]` where the one
  // before it was. A run that goes on costs nothing; one that starts after a gap costs OPEN
  // and STEP for each character skipped, and earns its place's bonus.
  if (n > prev.length) {
    prev = new Float64Array(2 * n);
    cur = new Float64Array(2 * n);
    codes = new Int32Array(2 * n);
  }
  if (n * m > back.length) back = new Int32Array(2 * n * m);
  for (let j = 0; j < n; j++) codes[j] = low.charCodeAt(j);
  const first = w.charCodeAt(0);
  for (let j = 0; j < n; j++) prev[j] = codes[j] === first ? BONUS[place(f, j)] : -Infinity;
  for (let i = 1; i < m; i++) {
    const c = w.charCodeAt(i), row = i * n;
    cur.fill(-Infinity, 0, n);
    let reach = -Infinity, reachAt = -1; // best prev[k] + STEP * k over k <= j - 2
    for (let j = 1; j < n; j++) {
      if (j >= 2 && prev[j - 2] + STEP * (j - 2) > reach) {
        reach = prev[j - 2] + STEP * (j - 2);
        reachAt = j - 2;
      }
      if (codes[j] !== c) continue;
      const on = prev[j - 1], jump = reach - OPEN - STEP * (j - 1) + BONUS[place(f, j)];
      if (on > -Infinity && on >= jump) {
        cur[j] = on;
        back[row + j] = j - 1;
      } else if (jump > -Infinity) {
        cur[j] = jump;
        back[row + j] = reachAt;
      }
    }
    const was = prev;
    prev = cur;
    cur = was;
  }
  let end = -1;
  for (let j = 0; j < n; j++) if (prev[j] > -Infinity && (end < 0 || prev[j] > prev[end])) end = j;
  if (end < 0) return null;
  const hits = new Array(m);
  hits[m - 1] = end;
  for (let i = m - 1; i > 0; i--) hits[i - 1] = back[i * n + hits[i]];
  return { score: prev[end], hits };
}

// A name against words spelled as the search reads them: { score, hits }, or null.
function scored(name, ws) {
  const f = form(name);
  for (const w of ws) if (!inOrder(f.low, w)) return null;
  let sum = 0;
  const all = [];
  for (const w of ws) {
    const m = one(f, w);
    if (!m) return null;
    sum += m.score;
    for (const h of m.hits) all.push(h);
  }
  return { score: sum * 1000 - Math.min(f.low.length, 999), hits: ws.length === 1 ? all : [...new Set(all)].sort((a, b) => a - b) };
}

// A name against what was typed: { score, hits } with `hits` the places in chars(name) of
// the characters that matched, in order; null when a word does not match. `query` is the
// text typed, or its words().
export function match(name, query) {
  fresh();
  const ws = typeof query === "string" ? words(query) : query;
  return scored(String(name ?? ""), ws.map(spell));
}

// A name in runs of matched characters and the others: [{ text, hit }].
export function runs(name, hits) {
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
export function rank(list, query, nameOf = (x) => x.name) {
  const ws = words(query);
  if (!ws.length) return list.map((item) => ({ item, score: 0, hits: [] }));
  fresh();
  const spelled = ws.map(spell);
  const out = [];
  list.forEach((item, at) => {
    const m = scored(String(nameOf(item) ?? ""), spelled);
    if (m) out.push({ item, score: m.score, hits: m.hits, at });
  });
  out.sort((a, b) => b.score - a.score || a.at - b.at);
  return out.map(({ item, score, hits }) => ({ item, score, hits }));
}
