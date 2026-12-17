// Survival "Overflow" (spec §12.2): junk lines and junk words keep landing in a buffer; clean
// them with Vim before the buffer overflows. Every 5th wave is a boss: a multi-step task with par.

import { h, keycaps } from "../ui/dom";
import { settings } from "../app";
import { gameLoop, pausable, shake, DIFF_SPEED, type GameCtx } from "./common";
import { mulberry32, pick } from "../rng";
import { Editor } from "../vim/render";
import { createState } from "../vim/engine";
import { defaultOptions } from "../vim/profile";
import { sound } from "../ui/sound";
import { TASKS } from "../data/tasks/index";
import { TaskPlayer } from "../pages/taskplayer";
import { vimOverrides } from "../pages/lesson";

const CODE = [
  "function total(items) {",
  "  let sum = 0;",
  "  for (const item of items) {",
  "    sum += item.price * item.qty;",
  "  }",
  "  return sum;",
  "}",
];
const JUNK_LINES = ["// DELETE ME", "console.log(\"DELETE ME\");", "debugger; // DELETE ME", "// DELETE ME: old code", "let tmp = 1; // DELETE ME"];
export const LIMIT = 18;

export function junkCount(lines: string[]): number {
  let n = 0;
  for (const l of lines) { if (l.includes("DELETE ME")) n++; else n += (l.match(/\bJUNK\b/g) ?? []).length; }
  return n;
}
export function goodLines(lines: string[]): number {
  return lines.filter((l) => l.trim() && !l.includes("DELETE ME")).length;
}

export function overflowGame(ctx: GameCtx): () => void {
  const rng = mulberry32(Date.now() % 1e9);
  const speed = DIFF_SPEED[ctx.difficulty];
  const st = createState(CODE.join("\n"), { ...defaultOptions("lazyvim"), ...vimOverrides(), profile: "lazyvim" }, [0, 0], "cart.js");
  const hud = h("div", { class: "game-hud" });
  const meter = h("div", { class: "fall-bar overflow-meter" }, h("div"));
  const holder = h("div", { style: "padding:0.6rem" });
  const help = h("p", { class: "dim", style: "margin:0.4rem 0.6rem" }, "Delete lines with ", keycaps("dd"), " and stray JUNK words with ", keycaps("daw"), ". Undo is disabled. Don't delete real code.");
  const area = h("div", { class: "game-area" }, hud, meter, holder, help);
  let score = 0, cleaned = 0, mistakes = 0, wave = 1, timer = 3, elapsed = 0, over = false, boss: TaskPlayer | null = null;
  let bossWave = 0;
  let lastJunk = 0, lastGood = goodLines(st.lines);
  const ed = new Editor(st, {
    rows: LIMIT, keyOverlay: settings().keyOverlay, allowArrows: settings().allowArrows, label: "Overflow buffer",
    beforeKey: (t) => {
      if (over || loop.paused()) return false;
      if (st.mode === "normal" && !st.keybuf.length && (t === "u" || t === "<C-r>" || t === "U")) { ed.flash("Undo is off in Overflow"); return false; }
    },
    onKey: () => check(),
  });
  const check = () => {
    const j = junkCount(ed.state.lines), g = goodLines(ed.state.lines);
    if (j < lastJunk) { const n = lastJunk - j; cleaned += n; score += n * 25 * wave; sound("hit"); if (cleaned % 8 === 0) { wave++; sound("level"); } }
    if (g < lastGood) { mistakes++; score = Math.max(0, score - 50); shake(area); sound("error"); ed.flash("That was real code! -50"); }
    lastJunk = j; lastGood = g;
  };
  const drop = () => {
    const s = ed.state;
    if (s.mode !== "normal" || s.keybuf.length) { timer = 0.5; return; }
    const lines = s.lines;
    if (rng() < 0.6 || !lines.some((l) => l.trim())) {
      const at = Math.floor(rng() * (lines.length + 1));
      lines.splice(at, 0, (lines[Math.max(0, at - 1)]?.match(/^\s*/)?.[0] ?? "") + pick(rng, JUNK_LINES));
      if (at <= s.cursor.line) s.cursor.line++;
    } else {
      const idx = lines.map((l, i) => [l, i] as const).filter(([l]) => l.trim() && !l.includes("DELETE ME"));
      const [line, i] = pick(rng, idx);
      const words = line.split(" ");
      const k = 1 + Math.floor(rng() * Math.max(1, words.length - 1));
      words.splice(Math.min(k, words.length), 0, "JUNK");
      lines[i] = words.join(" ");
    }
    lastJunk = junkCount(lines);
    ed.render();
    if (lines.length > LIMIT) { over = true; finish("The buffer overflowed!"); }
  };
  const bossRound = () => {
    const pool = TASKS.filter((t) => !t.goalEvents && !t.goalCursor && t.par >= 6 && /^t[3-6]-/.test(t.lessonId));
    const task = pick(rng, pool);
    boss = new TaskPlayer(task, { label: "Boss task", onDone: (o) => {
      if (!o.failed) { score += Math.round(300 * Math.min(1, task.par / o.keystrokes)); sound("level"); } else { mistakes++; sound("error"); }
      boss = null; wave++;
      holder.replaceChildren(ed.el); help.hidden = false;
      setTimeout(() => ed.focus(), 20);
    } });
    help.hidden = true;
    holder.replaceChildren(h("p", { class: "accent", style: "margin:0 0 0.5rem;font-weight:600" }, `Boss! Par ${task.par}.`), boss.el);
    boss.focus();
  };
  const update = (dt: number) => {
    if (over) return;
    elapsed += dt;
    if (boss) return;
    timer -= dt;
    if (timer <= 0) {
      drop();
      timer = Math.max(1.2, 4.5 - wave * 0.35) / speed;
      if (wave % 5 === 0 && bossWave !== wave && !over) { bossWave = wave; bossRound(); }
    }
  };
  const render = () => {
    const fill = Math.min(1, ed.state.lines.length / LIMIT);
    const inner = meter.firstChild as HTMLElement;
    inner.style.width = `${fill * 100}%`;
    inner.style.background = fill > 0.8 ? "var(--error)" : "var(--accent)";
    hud.replaceChildren(h("span", null, `wave ${wave}`), h("span", null, `score ${score}`), h("span", null, `${ed.state.lines.length}/${LIMIT} lines`), h("span", null, `${cleaned} cleaned`), h("span", null, `${Math.floor(elapsed)} s`), pause.el);
  };
  const finish = (why: string) => {
    loop.stop();
    ctx.end(score, cleaned + mistakes ? (cleaned / (cleaned + mistakes)) * 100 : 0, h("p", null, `${why} You cleaned ${cleaned} pieces of junk in ${Math.floor(elapsed)} s and reached wave ${wave}.`));
  };
  const loop = gameLoop(update, render);
  const pause = pausable(area, loop, () => (boss ? boss.focus() : ed.focus()));
  holder.replaceChildren(ed.el);
  ctx.root.replaceChildren(area);
  setTimeout(() => ed.focus(), 20);
  return pause.cleanup;
}
