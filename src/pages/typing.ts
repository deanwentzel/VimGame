// Typing test (spec §8.1, §8.1a): code-first, timed or word count, ghost closers, combo, results.

import type { Page } from "../router";
import type { CodeLang, CodePreset, TextSource, TypingSession } from "../types";
import { h, mount, button, select, toggle, starsText } from "../ui/dom";
import { store, settings, setSetting } from "../app";
import { TypingBox } from "../typing/box";
import { results, type TypingState } from "../typing/engine";
import { recordTyping, updatePbs, sessionFrom, pbKey } from "../typing/stats";
import { codeItems, wordText, sentenceText, numbersText, weakPairText, symbolDrill } from "../typing/textgen";
import { LANG_LABELS, PRESET_LABELS } from "../data/texts/code";
import { mulberry32, uid } from "../rng";
import { comboMultiplier } from "../scoring";
import { lineChart } from "../ui/chart";
import { highlightCodePoints } from "../vim/highlight";
import { onHotkey } from "../hotkeys";
import { sound } from "../ui/sound";

export function generateText(seed: number, approxChars: number, override?: { source?: TextSource | "symbols" }): string {
  return generate(seed, approxChars, override).text;
}

/** The passage, plus a syntax class per character when it is code and highlighting is on. */
function generate(seed: number, approxChars: number, override?: { source?: TextSource | "symbols" }): { text: string; syntax?: string[] } {
  const s = settings();
  const rng = mulberry32(seed);
  const source = override?.source ?? s.textSource;
  const prose = { punctuation: s.punctuation, numbers: s.numbers, capitals: s.capitals };
  const words = Math.max(10, Math.ceil(approxChars / 5.5));
  switch (source) {
    case "code": {
      const out: { text: string; lang?: CodeLang }[] = [];
      let n = 0;
      while (n < approxChars) {
        const batch = codeItems(rng, { preset: s.codePreset, languages: s.languages, multiLine: s.multiLine }, 10);
        for (const t of batch) { out.push(t); n += t.text.length + 1; if (n >= approxChars) break; }
      }
      const text = out.map((t) => t.text).join("\n");
      if (!s.syntaxHighlight) return { text };
      const syntax: string[] = [];
      out.forEach((t, k) => { if (k) syntax.push(""); syntax.push(...highlightCodePoints(t.text, t.lang)); });
      return { text, syntax };
    }
    case "words": return { text: wordText(rng, words, prose) };
    case "sentences": return { text: sentenceText(rng, words, prose) };
    case "numbers": return { text: numbersText(rng, Math.ceil(words * 0.8)) };
    case "weak": return { text: weakPairText(rng, words, store.data.stats) };
    case "symbols": return { text: symbolDrill(rng, Math.ceil(approxChars / 4), store.data.stats) };
  }
}

/** How many lines of text fit between the top of `holder` and the bottom of the window, so the
 *  typing panel uses the screen instead of leaving it empty. Clamped to [min, max]. */
function fitTypingLines(holder: HTMLElement, editorFontSize: number, [min, max]: [number, number]): number {
  const linePx = editorFontSize * 1.6 * 1.7;
  const top = holder.getBoundingClientRect().top + window.scrollY;
  const free = window.innerHeight - top - 120; // panel padding + breathing room at the bottom
  return Math.max(min, Math.min(max, Math.floor(free / linePx)));
}

const page: Page = {
  mount({ root, query }) {
    const symbols = query.get("symbols") === "1";
    let cleanup = () => {};
    const bar = h("div", { class: "stack no-print" });
    const live = h("div", { class: "live-stats", "aria-live": "off" });
    const holder = h("div", { class: "typing-main" });
    const resultsEl = h("div");
    mount(root, h("div", { class: "row spread" }, h("h1", null, symbols ? "Symbols warm-up" : "Typing test"), h("span", { class: "dim" }, "Esc or Alt+R restarts")), bar, live, holder, resultsEl);

    let seed = Date.now() % 1e9;

    function renderBar(): void {
      const s = settings();
      const seg = <T extends string | number>(value: T, opts: [T, string][], onPick: (v: T) => void) =>
        h("div", { class: "seg", role: "group" }, ...opts.map(([v, l]) => h("button", { class: v === value ? "on" : "", type: "button", "aria-pressed": String(v === value), onclick: () => { onPick(v); renderBar(); start(); } }, l)));
      const langBtns = (Object.keys(LANG_LABELS) as CodeLang[]).map((l) => {
        const on = s.languages.includes(l);
        return h("button", { class: on ? "on" : "", type: "button", "aria-pressed": String(on), onclick: () => {
          const cur = settings().languages;
          const next = cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l];
          setSetting("languages", next.length ? next : [l]);
          renderBar(); start();
        } }, LANG_LABELS[l]);
      });
      mount(bar, 
        symbols ? h("p", { class: "dim" }, "60 seconds of symbol bursts, weighted toward the symbols you miss most.") : h("div", { class: "row" },
          seg<TextSource>(s.textSource, [["code", "code"], ["words", "words"], ["sentences", "sentences"], ["numbers", "numbers"], ["weak", "weak pairs"]], (v) => setSetting("textSource", v)),
          seg<"time" | "words">(s.testMode, [["time", "time"], ["words", "words"]], (v) => { setSetting("testMode", v); setSetting("testLength", v === "time" ? 30 : 25); }),
          s.testMode === "time" ? seg<number>(s.testLength, [[15, "15"], [30, "30"], [60, "60"], [120, "120"]], (v) => setSetting("testLength", v))
            : seg<number>(s.testLength, [[10, "10"], [25, "25"], [50, "50"], [100, "100"]], (v) => setSetting("testLength", v))),
        !symbols && s.textSource === "code" ? h("div", { class: "row" },
          select<CodePreset>(s.codePreset, Object.entries(PRESET_LABELS) as [CodePreset, string][], (v) => { setSetting("codePreset", v); start(); }, "Code preset"),
          toggle("Multi-line", s.multiLine, (v) => { setSetting("multiLine", v); start(); }),
          toggle("Auto-close brackets", s.typingAutoPairs, (v) => { setSetting("typingAutoPairs", v); start(); }),
          toggle("Syntax colours", s.syntaxHighlight, (v) => { setSetting("syntaxHighlight", v); start(); }),
          h("div", { class: "seg", role: "group", "aria-label": "Languages" }, ...langBtns)) : null,
        !symbols && (s.textSource === "words" || s.textSource === "sentences") ? h("div", { class: "row" },
          toggle("Punctuation", s.punctuation, (v) => { setSetting("punctuation", v); start(); }),
          toggle("Numbers", s.numbers, (v) => { setSetting("numbers", v); start(); }),
          toggle("Capitals", s.capitals, (v) => { setSetting("capitals", v); start(); })) : null,
        h("div", { class: "row" },
          toggle("Stop on error", s.stopOnError, (v) => { setSetting("stopOnError", v); start(); }),
          toggle("Sudden death", s.suddenDeath, (v) => { setSetting("suddenDeath", v); start(); }),
          toggle("Allow backspace", s.allowBackspace, (v) => { setSetting("allowBackspace", v); start(); }),
          toggle("Live WPM", s.showLiveWpm, (v) => { setSetting("showLiveWpm", v); })));
    }

    function start(newSeed = true): void {
      cleanup();
      if (newSeed) seed = (seed * 7919 + 13) % 1e9;
      resultsEl.replaceChildren();
      const s = settings();
      const timed = symbols || s.testMode === "time";
      const seconds = symbols ? 60 : s.testLength;
      const approx = timed ? Math.max(600, seconds * 25) : s.testLength * 6;
      const gen = generate(seed, approx, symbols ? { source: "symbols" } : undefined);
      let text = gen.text;
      if (!timed && s.textSource !== "code") text = text.split(" ").slice(0, s.testLength).join(" ");
      const code = !symbols && s.textSource === "code";
      let timer = 0;
      let endAt = 0;
      let lastTier = 1;
      const box = new TypingBox(text, {
        stopOnError: s.stopOnError, suddenDeath: s.suddenDeath, allowBackspace: s.allowBackspace,
        autoPairs: code && s.typingAutoPairs, autoIndent: !s.typeIndentation,
      }, {
        caret: s.caretStyle, syntax: gen.syntax, lines: fitTypingLines(holder, s.editorFontSize, s.multiLine && code ? [5, 10] : [3, 6]),
        onStart: () => {
          if (timed) {
            endAt = performance.now() + seconds * 1000;
            timer = window.setInterval(tick, 200);
          } else timer = window.setInterval(tick, 500);
        },
        onKey: (st, ok) => {
          if (!ok && st.keystrokes[st.keystrokes.length - 1]?.correct === false) sound("error"); else sound("click");
          const tier = comboMultiplier(st.combo);
          if (tier > lastTier) { sound("combo"); comboPop(); }
          lastTier = tier;
          if (timed && st.target.length - st.pos < 200) {
            const more = generate(seed + st.pos, 600, symbols ? { source: "symbols" } : undefined);
            box.extend("\n" + more.text, more.syntax ? ["", ...more.syntax] : undefined);
          }
          renderLive(st);
        },
        onFinish: (st) => done(st),
        onEscape: () => start(),
      });
      const tick = () => {
        const st = box.st;
        if (timed && performance.now() >= endAt) { box.stop(); done(st); return; }
        renderLive(st);
      };
      const comboEl = h("span", { class: "combo" });
      const comboPop = () => { if (!settings().comboFlash) return; comboEl.classList.remove("pop"); void comboEl.offsetWidth; comboEl.classList.add("pop"); };
      function renderLive(st: TypingState): void {
        const now = performance.now();
        const parts: (HTMLElement | string)[] = [];
        if (timed && st.startedAt !== null) parts.push(h("span", null, String(Math.max(0, Math.ceil((endAt - now) / 1000)))));
        else if (!timed) parts.push(h("span", null, `${st.pos}/${st.chars.length}`));
        if (settings().showLiveWpm && st.startedAt !== null) {
          const r = results(st, now - st.startedAt);
          parts.push(h("span", null, `${Math.round(r.netWpm)} wpm`), h("span", null, `${Math.round(r.accuracy)}%`));
        }
        comboEl.textContent = st.combo >= 10 ? `${st.combo} combo ×${comboMultiplier(st.combo)}` : "";
        parts.push(comboEl);
        live.replaceChildren(...parts);
      }
      let finished = false;
      function done(st: TypingState): void {
        if (finished) return;
        finished = true;
        clearInterval(timer);
        const elapsed = timed ? Math.min(seconds * 1000, (st.endedAt ?? performance.now()) - (st.startedAt ?? 0)) : undefined;
        const r = results(st, elapsed);
        if (st.keystrokes.length < 5) { resultsEl.replaceChildren(h("p", { class: "dim" }, "Test ended before you typed much. Press Esc to try again.")); return; }
        const sess: TypingSession = sessionFrom(r, {
          id: uid(), createdAt: Date.now(), kind: "typing", source: symbols ? "code" : s.textSource,
          preset: code ? s.codePreset : symbols ? "punctuation" : undefined,
          lang: code ? (s.languages.length === 1 ? s.languages[0] : "mixed") : undefined,
          mode: timed ? "time" : "words", length: timed ? seconds : s.testLength,
        } as Parameters<typeof sessionFrom>[1]);
        let pb = { speed: false, accurate: false };
        store.update("stats", (stats) => { recordTyping(stats, st, sess); pb = updatePbs(stats, sess); });
        if (pb.speed || pb.accurate) sound("level");
        showResults(st, r, sess, pb);
      }
      holder.replaceChildren(box.el);
      renderLive(box.st);
      setTimeout(() => box.focus(), 20);
      cleanup = () => clearInterval(timer);
    }

    function showResults(st: TypingState, r: ReturnType<typeof results>, sess: TypingSession, pb: { speed: boolean; accurate: boolean }): void {
      const miss = new Map<string, number>();
      for (const e of st.errors) { const k = `${e.expected === "\n" ? "↵" : e.expected === " " ? "␣" : e.expected}→${e.typed === "\n" ? "↵" : e.typed === " " ? "␣" : e.typed}`; miss.set(k, (miss.get(k) ?? 0) + 1); }
      const errPerSec = new Array(r.wpmSeries.length).fill(0);
      for (const k of st.keystrokes) if (!k.correct && st.startedAt !== null) { const i = Math.floor((k.t - st.startedAt) / 1000); if (i >= 0 && i < errPerSec.length) errPerSec[i]++; }
      const best = store.data.stats.pbs[pbKey(sess)];
      resultsEl.replaceChildren(h("section", { class: "card results", "aria-live": "polite" },
        h("div", { class: "stack" },
          h("div", null, h("div", { class: "big" }, `${Math.round(r.accuracy)}%`), h("div", { class: "dim" }, "accuracy", pb.accurate ? h("span", { class: "pill accent", style: "margin-left:0.4rem" }, "best ≥97%") : null)),
          h("div", null, h("div", { class: "big" }, String(Math.round(r.netWpm))), h("div", { class: "dim" }, "net WPM", pb.speed ? h("span", { class: "pill accent", style: "margin-left:0.4rem" }, "personal best") : null)),
          st.failed ? h("div", { class: "bad" }, `Sudden death: ${st.pos} of ${st.chars.length} characters`) : null,
          h("dl", { class: "kv" },
            h("dt", null, "gross WPM"), h("dd", null, String(Math.round(r.grossWpm))),
            h("dt", null, "chars/min"), h("dd", null, String(Math.round(r.cpm))),
            h("dt", null, "consistency"), h("dd", null, `${Math.round(r.consistency)}%`),
            h("dt", null, "errors"), h("dd", null, String(r.rawErrors)),
            h("dt", null, "corrected"), h("dd", null, String(r.correctedErrors)),
            h("dt", null, "transpositions"), h("dd", null, String(r.transpositions)),
            h("dt", null, "best combo"), h("dd", null, String(r.maxCombo)),
            best ? h("dt", null, "best here") : null, best ? h("dd", null, `${Math.round(best.wpm)} wpm`) : null)),
        h("div", { class: "stack" },
          lineChart(r.wpmSeries, { errors: errPerSec, label: "WPM per second", xLabels: r.wpmSeries.map((_, i) => String(i + 1)) }),
          miss.size ? h("div", null, h("h3", null, "Mistyped"), h("div", { class: "row" }, ...[...miss].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, n]) => h("span", { class: "pill mono" }, `${k} ×${n}`)))) : h("p", { class: "good" }, "No mistakes " + starsText(3)),
          h("div", { class: "row" }, button("Next test", () => start(), "btn primary"), button("Retry same text", () => start(false), "btn")))));
      (resultsEl.querySelector(".btn.primary") as HTMLElement | null)?.focus();
    }

    renderBar();
    start();
    const off = onHotkey("reset", () => start());
    return () => { cleanup(); off(); };
  },
};

export default page;
