// Finding a name by a few of its letters (find.js), as the transfer window's find box does.
// Run: sh logic/run.sh find-test.mjs
import { match, rank, runs, chars, words } from "./find.mjs";

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
// The names that match, best first.
const order = (names, query) => rank(names.map((name) => ({ name })), query).map((r) => r.item.name);
// A name with the letters found in brackets.
const marked = (name, query) => { const m = match(name, query); return m ? runs(name, m.hits).map((r) => (r.hit ? `[${r.text}]` : r.text)).join("") : null; };

// What has to match: every character typed, in that order, in any case.
eq(marked("README.md", "rm"), "[R]EADME.[m]d", "two letters apart, each where a run is best: the start, and after a dot");
eq(marked("readme.md", "READ"), "[read]me.md", "capitals typed find small letters");
eq(marked("README.md", "readme"), "[README].md", "and small letters typed find capitals");
eq(match("README.md", "mr"), null, "the letters in another order: no match");
eq(match("notes.txt", "zz"), null, "a letter that is not in the name: no match");
eq(match("ab", "abc"), null, "more letters than the name has: no match");
eq(order(["alpha", "beta"], "q"), [], "nothing matches: nothing is listed");

// Words: a space parts two words, which each have to match, anywhere.
eq(order(["report-2026.csv", "report.csv", "2026-notes.md"], "rep 26"), ["report-2026.csv"], "each word has to be in the name");
eq(marked("report-2026.csv", "26 rep"), "[rep]ort-20[26].csv", "in any order: the letters of both are found");
eq(words("  rep   26 "), [["r", "e", "p"], ["2", "6"]], "spaces around and between words are only spaces");
eq(order(["b", "a", "c"], "   "), ["b", "a", "c"], "nothing but spaces: every name, in the list's order");
eq(match("x", "   ")?.hits, [], "and nothing found in any of them");

// The scoring order. First: the whole word found as one run beats scattered letters, wherever
// the run is.
eq(order(["p-o-r-t.txt", "export.txt"], "port"), ["export.txt", "p-o-r-t.txt"], "a word found whole beats one scattered over the starts of words");
eq(order(["l-o-g.txt", "catalog"], "log"), ["catalog", "l-o-g.txt"], "even inside a word");
// Then where a run starts: at the start of the name, after a separator, inside a word.
eq(order(["catalog.txt", "app-log.txt", "log.txt"], "log"), ["log.txt", "app-log.txt", "catalog.txt"], "the start, then after a separator, then inside a word");
eq(order(["blog.txt", "a.log", "a_log", "a log", "a-log"], "log"), ["a.log", "a_log", "a log", "a-log", "blog.txt"], "a dot, an underscore, a space and a dash are separators alike");
eq(order(["applog.txt", "appLog.txt"], "log"), ["appLog.txt", "applog.txt"], "a capital after a small letter starts a word too");
eq(order(["APPLOG.TXT", "app-log"], "log"), ["app-log", "APPLOG.TXT"], "a capital after a capital does not");
eq(order(["xrxm", "README.md"], "rm"), ["README.md", "xrxm"], "scattered too: letters at the starts of words beat letters inside them");
// Then gaps: fewer, then shorter.
eq(order(["axbxcxd", "abxcd"], "abcd"), ["abxcd", "axbxcxd"], "one gap beats three");
eq(order(["axxxb", "axb-yyy"], "ab"), ["axb-yyy", "axxxb"], "a shorter gap beats a longer one, even in a longer name");
eq(marked("abxab", "ab"), "[ab]xab", "of two places as good, the first");
// Then a shorter name.
eq(order(["ab.json", "ab.txt"], "ab"), ["ab.txt", "ab.json"], "among equals, the shorter name");
eq(order(["xb", "xa", "xc"], "x"), ["xb", "xa", "xc"], "and among names as long, the list's own order");
{
  const m = [match("log.txt", "log"), match("app-log.txt", "log"), match("catalog.txt", "log"), match("l-o-g.txt", "log")].map((x) => x.score);
  ok(m[0] > m[1] && m[1] > m[2] && m[2] > m[3], `the scores say the same: ${m}`);
}

// Whole characters: an emoji, a flag and an accented letter are one character each.
eq(chars("a👍🏽b"), ["a", "👍🏽", "b"], "a skin tone goes with its emoji");
eq(chars("👩‍💻x"), ["👩‍💻", "x"], "characters joined by a zero-width joiner are one");
eq(chars("🇫🇷🇩🇪"), ["🇫🇷", "🇩🇪"], "a flag is two letters of its own");
eq(chars("été"), ["é", "t", "é"], "an accent goes with its letter");
eq(marked("🎉party.txt", "🎉"), "[🎉]party.txt", "an emoji outside the basic plane is found whole");
eq([marked("🎉party.txt", "pt"), match("🎉party.txt", "pt").hits], ["🎉[p]arty.[t]xt", [1, 7]], "and the letters after it are counted past it, not half-way into it");
eq(match("x🎉y", "🎉").hits, [1], "its place is one character");
eq(marked("dev👩‍💻notes", "no"), "dev👩‍💻[no]tes", "a joined emoji before the letters found stays whole");
eq(match("👩‍💻", "👩"), null, "half of a joined emoji is not that emoji");
eq(marked("café.txt", "café"), "[café].txt", "a name that keeps its accent apart (as a Mac may) is found by the accented letter typed");
eq([marked("aq̇b", "b"), marked("aq̇b", "a")], ["aq̇[b]", "[a]q̇b"], "a letter with an accent of its own (no single character has both) stays whole beside the letters found");
eq(order(["Ölfass", "olive"], "öl"), ["Ölfass"], "a capital with an accent is found by its small letter");

// rank: the items of a list, each with its score and the letters found.
{
  const list = [{ name: "fixtures", dir: true }, { name: "src", dir: true }, { name: "README.md", dir: false }, { name: "stock-2026-11.parquet", dir: false }];
  const r = rank(list, "re");
  eq(r.map((x) => x.item.name), ["README.md", "fixtures", "stock-2026-11.parquet"], "best first, a file before a folder when it matches better");
  ok(r[0].item === list[2], "each row is the item itself");
  eq(r.map((x) => x.hits), [[0, 1], [5, 6], [16, 19]], "with the places of the letters found");
  eq(rank(list, "").map((x) => [x.item.name, x.hits]), list.map((x) => [x.name, []]), "nothing typed: every item as it is");
  eq(rank(["b", "ab"], "b", (x) => x).map((x) => x.item), ["b", "ab"], "a name can be had another way");
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
