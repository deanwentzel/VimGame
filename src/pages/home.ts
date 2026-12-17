import type { Page } from "../router";
import { todayCard } from "../ui/timecard";
import { h, button, starsText, keycaps, put } from "../ui/dom";
import { store } from "../app";
import { nextLesson, totalStars } from "../progress";
import { trackById, ALL_LESSONS } from "../data/lessons";
import { commandById } from "../data/commands";
import { dueList, mastered } from "../srs";
import { todayKey } from "../rng";
import { go } from "../router";

const page: Page = {
  mount({ root }) {
    const d = store.data;
    const nl = nextLesson();
    const track = nl ? trackById(nl.trackId) : undefined;
    const due = dueList(d.srs).slice(0, 12);
    const last = d.stats.typing.slice(-10);
    const avgWpm = last.length ? Math.round(last.reduce((a, s) => a + s.netWpm, 0) / last.length) : 0;
    const avgAcc = last.length ? Math.round(last.reduce((a, s) => a + s.accuracy, 0) / last.length) : 0;
    const completed = ALL_LESSONS.filter((l) => d.progress.lessons[l.id]?.completed).length;
    const today = todayKey();
    const dailyDone = d.stats.daily[today]?.done;
    const streak = dailyStreak();
    const daysSinceExport = d.meta.lastExport ? (Date.now() - d.meta.lastExport) / 86400000 : (Date.now() - d.meta.firstVisit) / 86400000;

    put(root, 
      h("div", { class: "hero" },
        h("h1", null, "Learn Neovim. Type code faster."),
        h("p", null, "Lessons in a real Vim-like editor that behaves like default LazyVim, typing tests built from real code, and games to keep it fun.")),
      !d.meta.keyboardChecked ? h("div", { class: "card", style: "margin-bottom:1rem;border-color:var(--accent)" },
        h("div", { class: "row spread" }, h("div", null, h("strong", null, "First time here? "), "Run the 30-second keyboard check so we know which Ctrl shortcuts your browser lets through."),
          h("div", { class: "row" }, h("a", { class: "btn primary", href: "#/keyboard-check" }, "Keyboard check"), button("Skip", () => { store.update("meta", (m) => { m.keyboardChecked = true; }); go("/"); }, "btn ghost")))) : null,
      d.settings.exportReminder && daysSinceExport > 30 && completed > 0 ? h("div", { class: "card", style: "margin-bottom:1rem" },
        h("div", { class: "row spread" }, h("span", null, "Your progress lives only in this browser. It's been a while since your last backup."), h("a", { class: "btn small", href: "#/settings" }, "Export backup"))) : null,
      h("div", { class: "grid" },
        todayCard(),
        h("div", { class: "card stack" },
          h("h2", null, nl ? "Continue" : "All lessons done"),
          nl ? h("div", null, h("div", { class: "dim" }, `Track ${track?.number}: ${track?.title}`), h("div", { style: "font-size:1.2rem;margin:0.2rem 0 0.8rem" }, nl.title),
            h("a", { class: "btn primary", href: `#/lessons/${nl.trackId}/${nl.id}` }, "Continue lesson →")) : h("p", null, "Every lesson is complete. Keep your skills fresh with reviews and games."),
          h("div", { class: "dim" }, `${completed} / ${ALL_LESSONS.length} lessons · ${totalStars()} ★`)),
        h("div", { class: "card stack" },
          h("h2", null, "Daily challenge"),
          h("p", { class: "dim" }, "The same mix of edits and typing for everyone today."),
          h("div", { class: "row" }, h("a", { class: `btn${dailyDone ? "" : " primary"}`, href: "#/games/daily" }, dailyDone ? `Done (${d.stats.daily[today]?.score ?? 0}) · play again` : "Play today's challenge"), streak ? h("span", { class: "pill accent" }, `${streak}-day streak`) : null)),
        h("div", { class: "card stack" },
          h("h2", null, "Quick start"),
          h("div", { class: "row" },
            h("a", { class: "btn", href: "#/practice/typing" }, "Typing test"),
            h("a", { class: "btn", href: "#/practice/vimtest" }, "Vim test"),
            h("a", { class: "btn", href: "#/practice/drill" }, "Drills"),
            h("a", { class: "btn", href: "#/practice/sandbox" }, "Sandbox"),
            h("a", { class: "btn", href: "#/practice/workspace" }, "LazyVim workspace"))),
        h("div", { class: "card stack" },
          h("h2", null, "Review"),
          due.length ? h("div", null, h("p", { class: "dim" }, `${due.length} command${due.length > 1 ? "s" : ""} due for review:`),
            h("div", { class: "row", style: "margin-bottom:0.8rem" }, ...due.slice(0, 8).map((id) => { const c = commandById(id); return c ? keycaps(c.keys) : null; })),
            h("a", { class: "btn primary", href: "#/practice/weak" }, "Start review")) : h("p", { class: "dim" }, "Nothing due. Commands you practise in lessons come back here when it's time to review them."),
          h("div", { class: "dim" }, `${Object.values(d.srs).filter(mastered).length} commands mastered`)),
        h("div", { class: "card stack" },
          h("h2", null, "Recent typing"),
          last.length ? h("div", { class: "row", style: "gap:2rem" },
            h("div", null, h("div", { class: "big" }, String(avgAcc), h("span", { style: "font-size:1rem" }, "%")), h("div", { class: "dim" }, "accuracy (last 10)")),
            h("div", null, h("div", { class: "big" }, String(avgWpm)), h("div", { class: "dim" }, "net WPM (last 10)"))) : h("p", { class: "dim" }, "No typing tests yet."),
          h("a", { class: "btn small", href: "#/stats" }, "All stats")),
        h("div", { class: "card stack" },
          h("h2", null, "Lesson stars"),
          h("div", { class: "stack", style: "--gap:0.2rem" }, ...ALL_LESSONS.filter((l) => d.progress.lessons[l.id]).slice(-5).map((l) => h("div", { class: "row spread" }, h("a", { href: `#/lessons/${l.trackId}/${l.id}` }, l.title), h("span", { class: "stars" }, starsText(d.progress.lessons[l.id]?.stars ?? 0))))),
          Object.keys(d.progress.lessons).length ? null : h("p", { class: "dim" }, "Stars appear here as you finish lessons."))));
  },
};

export function dailyStreak(): number {
  const daily = store.data.stats.daily;
  let n = 0;
  const d = new Date();
  if (!daily[todayKey(d)]?.done) d.setDate(d.getDate() - 1);
  while (daily[todayKey(d)]?.done) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export default page;
