import type { Page } from "../router";
import { todayCard } from "../ui/timecard";
import { h, button, starsText, keycaps, put } from "../ui/dom";
import { icon } from "../ui/icons";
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
      !d.meta.keyboardChecked ? h("div", { class: "card banner accent" },
        h("div", { class: "row spread" }, h("div", null, h("strong", null, "First time here? "), "Run the 30-second keyboard check so we know which Ctrl shortcuts your browser lets through."),
          h("div", { class: "row" }, h("a", { class: "btn primary", href: "#/keyboard-check" }, "Keyboard check"), button("Skip", () => { store.update("meta", (m) => { m.keyboardChecked = true; }); go("/"); }, "btn ghost")))) : null,
      d.settings.exportReminder && daysSinceExport > 30 && completed > 0 ? h("div", { class: "card banner" },
        h("div", { class: "row spread" }, h("span", null, "Your progress lives only in this browser. It's been a while since your last backup."), h("a", { class: "btn small", href: "#/settings" }, "Export backup"))) : null,
      h("section", { class: "card continue-card" },
        h("div", { class: "continue-main" },
          h("div", { class: "continue-text" },
            h("div", { class: "dim" }, nl ? `Continue · Track ${track?.number}: ${track?.title}` : "All lessons done"),
            h("h2", { class: "continue-title" }, nl ? nl.title : "Every lesson is complete"),
            nl ? null : h("p", { class: "dim" }, "Keep your skills fresh with reviews and games."),
            h("div", { class: "row continue-progress" },
              h("div", { class: "meter", role: "progressbar", "aria-label": "Lessons completed", "aria-valuemin": "0", "aria-valuemax": String(ALL_LESSONS.length), "aria-valuenow": String(completed) },
                h("i", { style: `width:${(completed / Math.max(1, ALL_LESSONS.length)) * 100}%` })),
              h("span", { class: "dim" }, `${completed} / ${ALL_LESSONS.length} lessons · ${totalStars()} ★`))),
          nl ? h("a", { class: "btn primary big-btn", href: `#/lessons/${nl.trackId}/${nl.id}` }, "Continue lesson", icon("arrowRight")) : h("a", { class: "btn primary big-btn", href: "#/games" }, "Play a game", icon("arrowRight"))),
        h("div", { class: "quick-start" },
          h("span", { class: "dim" }, "Quick start"),
          h("a", { class: "btn small", href: "#/practice/typing" }, icon("keyboard"), "Typing test"),
          h("a", { class: "btn small", href: "#/practice/vimtest" }, icon("terminal"), "Vim test"),
          h("a", { class: "btn small", href: "#/practice/drill" }, icon("repeat"), "Drills"),
          h("a", { class: "btn small", href: "#/practice/sandbox" }, icon("pencil"), "Sandbox"),
          h("a", { class: "btn small", href: "#/practice/workspace" }, icon("layout"), "LazyVim workspace"))),
      h("div", { class: "grid home-grid" },
        todayCard("today-card"),
        h("div", { class: "card stack" },
          h("h2", null, "Daily challenge"),
          h("p", { class: "dim" }, "The same mix of edits and typing for everyone today."),
          h("div", { class: "row card-foot" }, h("a", { class: `btn${dailyDone ? "" : " primary"}`, href: "#/games/daily" }, dailyDone ? `Done (${d.stats.daily[today]?.score ?? 0}) · play again` : "Play today's challenge"), streak ? h("span", { class: "pill accent" }, `${streak}-day streak`) : null)),
        h("div", { class: "card stack" },
          h("h2", null, "Review"),
          due.length ? h("div", null, h("p", { class: "dim" }, `${due.length} command${due.length > 1 ? "s" : ""} due for review:`),
            h("div", { class: "row" }, ...due.slice(0, 8).map((id) => { const c = commandById(id); return c ? keycaps(c.keys) : null; })))
            : h("p", { class: "dim" }, "Nothing due. Commands you practise in lessons come back here when it's time to review them."),
          h("div", { class: "row spread card-foot" },
            due.length ? h("a", { class: "btn primary", href: "#/practice/weak" }, "Start review") : h("a", { class: "btn", href: "#/lessons" }, "Go to lessons"),
            h("span", { class: "dim" }, `${Object.values(d.srs).filter(mastered).length} mastered`))),
        h("div", { class: "card stack" },
          h("h2", null, "Recent typing"),
          last.length ? h("div", { class: "row", style: "gap:2rem" },
            h("div", null, h("div", { class: "big" }, String(avgAcc), h("span", { class: "big-unit" }, "%")), h("div", { class: "dim" }, "accuracy (last 10)")),
            h("div", null, h("div", { class: "big" }, String(avgWpm)), h("div", { class: "dim" }, "net WPM (last 10)")))
            : h("p", { class: "dim" }, "No typing tests yet. A 30-second test is enough to get a baseline."),
          h("div", { class: "row card-foot" },
            last.length ? h("a", { class: "btn", href: "#/stats" }, "All stats") : h("a", { class: "btn primary", href: "#/practice/typing" }, icon("keyboard"), "Take a typing test"))),
        h("div", { class: "card stack" },
          h("h2", null, "Lesson stars"),
          Object.keys(d.progress.lessons).length
            ? h("div", { class: "stack", style: "--gap:0.2rem" }, ...ALL_LESSONS.filter((l) => d.progress.lessons[l.id]).slice(-5).map((l) => h("div", { class: "row spread" }, h("a", { href: `#/lessons/${l.trackId}/${l.id}` }, l.title), h("span", { class: "stars" }, starsText(d.progress.lessons[l.id]?.stars ?? 0)))))
            : h("p", { class: "dim" }, "Stars appear here as you finish lessons. Solve tasks at par for three."),
          h("div", { class: "row card-foot" }, h("a", { class: "btn", href: "#/lessons" }, "All lessons")))));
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
