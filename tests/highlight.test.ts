import { test } from "node:test";
import assert from "node:assert/strict";
import { highlightLines, highlightCodePoints, langForFile, looksLikeCode, type SynLang } from "../src/vim/highlight";
import { CODE_LINES, CODE_SNIPPETS } from "../src/data/texts/code";

/** "word:class" pairs for every non-plain run of one line, for compact assertions. */
function runs(line: string, lang: SynLang, all: string[] = [line], n = 0): string[] {
  const toks = highlightLines(all, lang)[n]!;
  const out: string[] = [];
  let i = 0;
  while (i < line.length) {
    let j = i;
    while (j < line.length && toks[j] === toks[i]) j++;
    if (toks[i]) out.push(`${line.slice(i, j)}:${toks[i]!.slice(2)}`);
    i = j;
  }
  return out;
}

test("highlight: JS keywords, strings, numbers, calls, types, comments", () => {
  const r = runs('const user = await getUser(42, "x"); // done', "js");
  assert.ok(r.includes("const:kw") && r.includes("await:kw"));
  assert.ok(r.includes("getUser:fn"));
  assert.ok(r.includes("42:num"));
  assert.ok(r.includes('"x":str'));
  assert.ok(r.includes("// done:com"));
  assert.ok(runs("new Map()", "js").includes("Map:fn"));
  assert.ok(runs("let m: Map<string, number>", "ts").includes("Map:type"));
  assert.ok(runs("let m: Map<string, number>", "ts").includes("string:type"));
  assert.ok(runs("obj.key = MAX_LEN", "js").includes("key:prop"));
  assert.ok(runs("obj.key = MAX_LEN", "js").includes("MAX_LEN:const"));
});

test("highlight: block comments and template strings carry over lines", () => {
  const lines = ["a = 1; /* start", "still comment", "end */ b = 2;", "s = `one", "two`;"];
  const t = highlightLines(lines, "js");
  assert.ok(t[1]!.every((c) => c === "s-com"));
  assert.equal(t[2]![0], "s-com");
  assert.equal(t[2]![t[2]!.length - 2], "s-num"); // the 2 in b = 2
  assert.ok(t[4]!.slice(0, 4).every((c) => c === "s-str"));
});

test("highlight: Python, Lua, Bash, SQL specifics", () => {
  assert.ok(runs("def add(a, b):", "python").includes("def:kw"));
  assert.ok(runs('name = f"hi {x}"  # note', "python").includes('f"hi {x}":str'));
  assert.ok(runs('name = f"hi {x}"  # note', "python").includes("# note:com"));
  assert.ok(runs("@dataclass", "python").includes("@dataclass:fn"));
  assert.ok(runs("local x = nil -- comment", "lua").includes("-- comment:com"));
  assert.ok(runs("if a ~= b then", "lua").includes("then:kw"));
  const sh = runs('rm -rf "$HOME/tmp" && echo ${USER} # bye', "bash");
  assert.ok(sh.includes("-rf:attr") && sh.includes("${USER}:var") && sh.includes("# bye:com"));
  assert.ok(!runs("echo $#", "bash").some((r) => r.endsWith(":com")), "$# is not a comment");
  const sql = runs("SELECT id FROM users WHERE name = 'a' -- q", "sql");
  assert.ok(sql.includes("SELECT:kw") && sql.includes("FROM:kw") && sql.includes("'a':str") && sql.includes("-- q:com"));
});

test("highlight: HTML, CSS, JSON, Markdown", () => {
  const html = runs('<a href="/x" class="btn">Go</a>', "html");
  assert.ok(html.includes("a:tag") && html.includes("href:attr") && html.includes('"/x":str'));
  const css = runs(".btn:hover { color: #fff; margin: 0 4px; }", "css");
  assert.ok(css.includes(".btn:type") && css.includes(":hover:kw") && css.includes("color:prop") && css.includes("#fff:num") && css.includes("4px:num"));
  assert.ok(runs("  --gap: 1rem;", "css").includes("--gap:var"));
  const json = runs('{ "port": 8080, "debug": false, "host": "x" }', "json");
  assert.ok(json.includes('"port":prop') && json.includes("8080:num") && json.includes("false:const") && json.includes('"x":str'));
  assert.deepEqual(runs("# Title", "markdown"), ["# Title:head"]);
  assert.ok(runs("Use `npm run dev` now", "markdown").includes("`npm run dev`:str"));
});

test("highlight: language from file name, prose stays plain", () => {
  assert.equal(langForFile("src/app.ts", []), "ts");
  assert.equal(langForFile("init.lua", []), "lua");
  assert.equal(langForFile("COMMIT_EDITMSG", []), "commit");
  assert.equal(langForFile("practice.txt", ["first", "second", "third"]), null);
  assert.equal(langForFile("practice.txt", ["the quick brown fox"]), null);
  assert.equal(langForFile("practice.txt", ["print(oldValue)"]), "generic");
  assert.equal(langForFile("practice.txt", ["x = 1; // todo"]), "generic");
  assert.ok(looksLikeCode(["if (ok) {", "  a();", "}"]));
});

test("highlight: one class per code point, and every bundled passage tokenizes", () => {
  const cp = highlightCodePoints('s = "😀"', "python");
  assert.equal(cp.length, [...'s = "😀"'].length);
  for (const c of [...CODE_LINES, ...CODE_SNIPPETS]) {
    const lines = c.text.split("\n");
    const t = highlightLines(lines, c.lang);
    lines.forEach((l, i) => assert.equal(t[i]!.length, l.length, `${c.lang}: ${l}`));
    assert.equal(highlightCodePoints(c.text, c.lang).length, [...c.text].length);
  }
});
