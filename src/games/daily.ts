// Daily challenge (spec §12.4): 5 items (3 vim tasks + 2 typing passages) chosen from the local
// date with a seeded PRNG, so the set is the same all day. SRS has no influence (deterministic).

import { h } from "../ui/dom";
import { store } from "../app";
import { TypingBox } from "../typing/box";
import { results } from "../typing/engine";
import { recordTyping, sessionFrom } from "../typing/stats";
import { mulberry32, seedFromString, shuffle, todayKey, uid } from "../rng";
import { codeTexts, sentenceText } from "../typing/textgen";
import { TASKS } from "../data/tasks/index";
import { efficiency } from "../scoring";
import { TaskPlayer } from "../pages/taskplayer";
import { recordSrs } from "../pages/vimtest";
import type { Task } from "../types";
import type { GameCtx } from "./common";

export type DailyItem = { kind: "task"; task: Task } | { kind: "type"; text: string };

export function dailySet(day = todayKey()): DailyItem[] {
  const rng = mulberry32(seedFromString("vimtype:" + day));
  const pool = TASKS.filter((t) => !t.goalEvents && !t.goalCursor && /^t[2-5]-/.test(t.lessonId)).sort((a, b) => a.id.localeCompare(b.id));
  const tasks = shuffle(rng, [...pool]).slice(0, 3);
  const code = codeTexts(rng, { preset: "mixed", languages: ["js", "ts", "python", "bash", "lua"], multiLine: false }, 2).join("\n");
  const prose = sentenceText(rng, 22, { punctuation: true, numbers: false, capitals: true });
  return [{ kind: "task", task: tasks[0]! }, { kind: "type", text: code }, { kind: "task", task: tasks[1]! }, { kind: "type", text: prose }, { kind: "task", task: tasks[2]! }];
}

export function daily(ctx: GameCtx): () => void {
  const day = todayKey();
  const items = dailySet(day);
  let i = 0, score = 0, accSum = 0, stopped = false;
  const outs: Parameters<typeof recordSrs>[0] = [];
  const hud = h("div", { class: "row spread" });
  const area = h("div", { class: "card stack" });
  ctx.root.replaceChildren(h("div", { class: "stack" }, hud, area));
  const next = () => {
    if (stopped) return;
    const item = items[i];
    if (!item) { finish(); return; }
    hud.replaceChildren(h("span", null, `${day} · item ${i + 1} / ${items.length}`), h("span", null, `score ${score}`));
    i++;
    if (item.kind === "task") {
      const p = new TaskPlayer(item.task, { onDone: (o) => {
        outs.push(o);
        const e = o.failed ? 0 : efficiency(item.task.par, o.keystrokes);
        score += Math.round(200 * e); accSum += e * 100;
        setTimeout(next, 300);
      } });
      area.replaceChildren(p.el);
      p.focus();
    } else {
      const box = new TypingBox(item.text, { stopOnError: false, suddenDeath: false, allowBackspace: true, autoPairs: false, autoIndent: true }, {
        lines: 3,
        onFinish: (st) => {
          const r = results(st);
          score += Math.round(r.netWpm * (r.accuracy / 100) * 3); accSum += r.accuracy;
          store.update("stats", (s) => recordTyping(s, st, sessionFrom(r, { id: uid(), createdAt: Date.now(), kind: "typing", source: "code", mode: "words", length: item.text.split(" ").length } as Parameters<typeof sessionFrom>[1])));
          setTimeout(next, 300);
        },
      });
      area.replaceChildren(h("p", { class: "dim" }, "Type this passage."), box.el);
      box.focus();
    }
  };
  const finish = () => {
    recordSrs(outs);
    const prev = store.data.stats.daily[day];
    store.update("stats", (s) => { s.daily[day] = { score: Math.max(prev?.score ?? 0, score), done: true }; });
    ctx.end(score, accSum / items.length, h("p", null, prev?.done ? `Your best today: ${Math.max(prev.score, score)}.` : "Today's challenge is done. Come back tomorrow to keep the streak."));
  };
  next();
  return () => { stopped = true; };
}
