// Stats and progress dashboard (spec §14).

import type { Page } from "../router";
import { todayCard } from "../ui/timecard";
import { achievementsSection } from "../ui/achievements-view";
import { h, mount, keycaps, starsText, fmtMs } from "../ui/dom";
import { store } from "../app";
import { lineChart, barChart, heatStrip } from "../ui/chart";
import { weakBigrams, weakKeys, SYMBOLS } from "../typing/stats";
import { mastered } from "../srs";
import { commandById } from "../data/commands";
import { TRACKS, ALL_LESSONS } from "../data/lessons";
import { LANG_LABELS, PRESET_LABELS } from "../data/texts/code";
import { dailyStreak } from "./home";

const ROWS: Record<string, string[]> = {
  qwerty: ["1234567890-=", "qwertyuiop[]", "asdfghjkl;'", "zxcvbnm,./"],
  dvorak: ["1234567890[]", "',.pyfgcrl/=", "aoeuidhtns-", ";qjkxbmwvz"],
  colemak: ["1234567890-=", "qwfpgjluy;[]", "arstdhneio'", "zxcvbkm,./"],
};

function heatColor(rate: number): string {
  if (rate <= 0) return "var(--bg-alt)";
  const pct = Math.min(100, Math.round(rate * 400));
  return `color-mix(in srgb, var(--error) ${pct}%, var(--bg-alt))`;
}

const page: Page = {
  mount({ root }) {
    let range = 30;
    const render = () => {
      const s = store.data.stats;
      const since = range ? Date.now() - range * 86400000 : 0;
      const typing = s.typing.filter((t) => t.createdAt >= since);
      const vim = s.vim.filter((v) => v.createdAt >= since);
      const minutes = Object.fromEntries(Object.entries(s.days).map(([k, d]) => [k, d.minutes]));
      const totalMin = Object.values(s.days).reduce((a, d) => a + d.minutes, 0);
      const pbs = Object.entries(s.pbs).filter(([k]) => !k.endsWith("|acc97")).sort((a, b) => b[1].wpm - a[1].wpm).slice(0, 12);
      const layout = store.data.settings.keyboardLayout;
      const keyAgg = (k: string) => s.keys[k] ?? s.keys[k.toUpperCase()];
      const confusions = Object.entries(s.confusions).sort((a, b) => b[1] - a[1]);
      const symbolConf = confusions.filter(([k]) => SYMBOLS.includes(k.split("→")[0]!)).slice(0, 10);
      const transpositions = Object.entries(s.bigrams).filter(([, b]) => b.trans > 0).sort((a, b) => b[1].trans - a[1].trans).slice(0, 10);
      const srsItems = Object.entries(store.data.srs);
      const weakCmds = Object.entries(s.commandStats).filter(([, c]) => c.attempts >= 2).sort((a, b) => a[1].success / a[1].attempts - b[1].success / b[1].attempts).slice(0, 8);
      const lookups = new Map<string, number>();
      for (const l of s.lookups) if (l.at >= since) lookups.set(l.cmd, (lookups.get(l.cmd) ?? 0) + 1);
      const topLookups = [...lookups].sort((a, b) => b[1] - a[1]).slice(0, 8);
      const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
      const ec = s.errorClasses;

      const rangeSeg = h("div", { class: "seg", role: "group", "aria-label": "Time range" }, ...([[7, "7 days"], [30, "30 days"], [0, "All"]] as [number, string][]).map(([v, l]) =>
        h("button", { class: range === v ? "on" : "", type: "button", onclick: () => { range = v; render(); } }, l)));

      // per-track average solve time from attempts
      const att = store.data.progress.attempts.filter((a) => a.createdAt >= since);
      const trackTimes = TRACKS.map((t) => {
        const xs = att.filter((a) => a.taskId.startsWith(t.id + "-")).map((a) => a.ms);
        return [`T${t.number}`, Math.round(avg(xs) / 1000)] as [string, number];
      });
      const effSeries = vim.slice(-40).map((v) => (v.par && v.keystrokes ? Math.min(100, Math.round((v.par / v.keystrokes) * 100)) : 0));

      mount(root,
        h("div", { class: "row spread" }, h("h1", null, "Stats"), rangeSeg),
        h("div", { style: "margin-bottom:1rem" }, todayCard()),
        h("div", { style: "margin-bottom:1rem" }, achievementsSection()),
        h("div", { class: "grid small", style: "margin-bottom:1rem" },
          h("div", { class: "card" }, h("div", { class: "big" }, String(typing.length)), h("div", { class: "dim" }, "typing tests")),
          h("div", { class: "card" }, h("div", { class: "big" }, `${Math.round(avg(typing.map((t) => t.accuracy)))}%`), h("div", { class: "dim" }, "avg accuracy")),
          h("div", { class: "card" }, h("div", { class: "big" }, String(Math.round(avg(typing.map((t) => t.netWpm))))), h("div", { class: "dim" }, `avg WPM · best ${Math.round(Math.max(0, ...typing.map((t) => t.netWpm)))}`)),
          h("div", { class: "card" }, h("div", { class: "big" }, String(Math.round(avg(typing.map((t) => t.consistency))))), h("div", { class: "dim" }, "avg consistency")),
          h("div", { class: "card" }, h("div", { class: "big" }, fmtMs(totalMin * 60000)), h("div", { class: "dim" }, "total practice")),
          h("div", { class: "card" }, h("div", { class: "big" }, String(dailyStreak())), h("div", { class: "dim" }, "daily streak"))),
        h("section", { class: "card stack", style: "margin-bottom:1rem" }, h("h2", null, "Typing over time"),
          typing.length >= 2 ? lineChart(typing.map((t) => t.netWpm), { series2: typing.map((t) => t.accuracy), label: "Net WPM (solid) and accuracy (dashed) per test" }) : h("p", { class: "dim" }, "Take a couple of typing tests to see a graph."),
          h("p", { class: "dim", style: "margin:0" }, "Solid: net WPM. Dashed: accuracy %.")),
        h("div", { class: "grid", style: "margin-bottom:1rem" },
          h("section", { class: "card stack" }, h("h2", null, "Keyboard heatmap"),
            h("div", { class: "kbd-map", "aria-label": "Error rate per key" }, ...(ROWS[layout] ?? ROWS["qwerty"]!).map((row, ri) => h("div", { class: "krow", style: `margin-left:${ri * 0.7}rem` }, ...[...row].map((k) => {
              const a = keyAgg(k);
              const rate = a && a.n ? a.err / a.n : 0;
              const lat = a && a.latN ? Math.round(a.latSum / a.latN) : 0;
              return h("div", { class: "k", style: `background:${heatColor(rate)}`, title: a ? `${k}: ${Math.round(rate * 100)}% errors, ${lat} ms, ${a.n} presses` : `${k}: no data` }, k);
            })))),
            h("div", { class: "dim" }, "Worst keys: ", h("span", { class: "mono" }, weakKeys(s, 8).map((k) => `${k.key === " " ? "␣" : k.key} ${Math.round(k.rate * 100)}%`).join("  ") || "—")),
            h("div", { class: "dim" }, "Worst pairs: ", h("span", { class: "mono" }, weakBigrams(s, 8).map((b) => `${b.bg.replace(" ", "␣")} ${Math.round(b.rate * 100)}%`).join("  ") || "—"))),
          h("section", { class: "card stack" }, h("h2", null, "Code typing"),
            h("div", { class: "kbd-map" }, h("div", { class: "krow", style: "flex-wrap:wrap" }, ...SYMBOLS.map((k) => {
              const a = s.keys[k];
              const rate = a && a.n ? a.err / a.n : 0;
              return h("div", { class: "k", style: `background:${heatColor(rate)}`, title: a ? `${k}: ${Math.round(rate * 100)}% errors in ${a.n}` : `${k}: no data` }, k);
            }))),
            h("dl", { class: "kv" },
              h("dt", null, "missed shift"), h("dd", null, String(ec["missed-shift"] ?? 0)),
              h("dt", null, "extra shift"), h("dd", null, String(ec["extra-shift"] ?? 0)),
              h("dt", null, "transpositions"), h("dd", null, String(ec.transposition ?? 0)),
              h("dt", null, "wrong / missing / extra"), h("dd", null, `${ec.wrong ?? 0} / ${ec.missing ?? 0} / ${ec.extra ?? 0}`)),
            symbolConf.length ? h("div", null, h("div", { class: "dim" }, "Symbol confusions"), h("div", { class: "row" }, ...symbolConf.map(([k, n]) => h("span", { class: "pill mono" }, `${k} ×${n}`)))) : null,
            transpositions.length ? h("div", null, h("div", { class: "dim" }, "Transposition errors"), h("div", { class: "row" }, ...transpositions.map(([bg, b]) => h("span", { class: "pill mono" }, `${bg}→${bg[1]}${bg[0]} ×${b.trans}`)))) : null),
          h("section", { class: "card stack" }, h("h2", null, "Personal bests"),
            pbs.length ? h("table", { class: "tbl" }, h("tbody", null, ...pbs.map(([k, v]) => {
              const [src, preset, lang, mode, len] = k.split("|");
              const label = [src, preset && preset !== "-" ? PRESET_LABELS[preset as keyof typeof PRESET_LABELS] ?? preset : "", lang && lang !== "-" ? LANG_LABELS[lang as keyof typeof LANG_LABELS] ?? lang : "", `${len}${mode === "time" ? "s" : "w"}`].filter(Boolean).join(" · ");
              const acc = s.pbs[k + "|acc97"];
              return h("tr", null, h("td", null, label), h("td", { class: "mono" }, `${Math.round(v.wpm)} wpm`), h("td", { class: "mono dim" }, acc ? `${Math.round(acc.wpm)} @97%` : ""));
            }))) : h("p", { class: "dim" }, "No personal bests yet."))),
        h("div", { class: "grid", style: "margin-bottom:1rem" },
          h("section", { class: "card stack" }, h("h2", null, "Vim"),
            h("dl", { class: "kv" },
              h("dt", null, "lessons completed"), h("dd", null, `${ALL_LESSONS.filter((l) => store.data.progress.lessons[l.id]?.completed).length} / ${ALL_LESSONS.length}`),
              h("dt", null, "commands mastered"), h("dd", null, `${srsItems.filter(([, i]) => mastered(i)).length} / ${srsItems.length} practised`),
              h("dt", null, "tests & drills"), h("dd", null, String(vim.length))),
            effSeries.length >= 2 ? lineChart(effSeries, { yMax: 100, height: 120, label: "Efficiency per session (%)" }) : null,
            h("div", null, h("div", { class: "dim" }, "Average solve time per track (s)"), barChart(trackTimes, { height: 120, label: "Average solve time per track" }))),
          h("section", { class: "card stack" }, h("h2", null, "Lessons"),
            ...TRACKS.map((t) => h("div", { class: "row spread" }, h("span", null, `${t.number}. ${t.title}`),
              h("span", { class: "stars" }, t.lessons.map((l) => store.data.progress.lessons[l.id]?.completed ? starsText(store.data.progress.lessons[l.id]!.stars).replace(/☆/g, "") || "★" : "·").join(" "))))),
          h("section", { class: "card stack" }, h("h2", null, "Weakest commands"),
            weakCmds.length ? h("div", { class: "stack", style: "--gap:0.3rem" }, ...weakCmds.map(([id, c]) => h("div", { class: "row spread" }, keycaps(commandById(id)?.keys ?? id), h("span", { class: "dim" }, `${Math.round((c.success / c.attempts) * 100)}% of ${c.attempts}`)))) : h("p", { class: "dim" }, "Not enough data yet."),
            h("h3", null, "Most looked up"),
            topLookups.length ? h("div", { class: "row" }, ...topLookups.map(([id, n]) => h("span", { class: "row", style: "gap:0.2rem" }, keycaps(commandById(id)?.keys ?? id), h("span", { class: "dim" }, `×${n}`)))) : h("p", { class: "dim" }, "No lookups yet."))),
        h("section", { class: "card stack" }, h("h2", null, "Activity"), heatStrip(minutes), h("p", { class: "dim", style: "margin:0" }, "Practice minutes per day, last 13 weeks.")));
    };
    render();
  },
};

export default page;
