import type { Page } from "../router";
import { h } from "../ui/dom";
import { icon, type IconName } from "../ui/icons";

const MODES: [string, IconName, string, string][] = [
  ["/practice/typing", "keyboard", "Typing test", "Code-first typing tests: brackets, operators, naming styles, shell, snippets. Or words and sentences."],
  ["/practice/vimtest", "terminal", "Vim test", "A set of 10 edit tasks from the lessons you've unlocked. Timed or golf (fewest keys)."],
  ["/practice/drill", "repeat", "Drills", "Pick a command and repeat it 20 times with instant feedback. Includes a 5-minute warm-up."],
  ["/practice/mixed", "shuffle", "Mixed mode", "Type a line, then fix a change request with Vim commands. Trains switching between Insert and Normal mode."],
  ["/practice/quiz", "quiz", "Which command?", "See a before and after, pick the keys that do it. Ten quick questions from your lessons."],
  ["/practice/weak", "target", "Weak spots", "A session built from your weakest commands, keys and letter pairs."],
  ["/practice/sandbox", "pencil", "Sandbox", "A free editor with a register viewer and undo history. No scoring."],
  ["/practice/workspace", "layout", "LazyVim workspace", "Free play in the fake LazyVim: explorer, buffers, splits, pickers."],
];

const page: Page = {
  mount({ root }) {
    root.append(
      h("div", { class: "hero" }, h("h1", null, "Practice"),
        h("p", null, "Tests, drills and free play. Everything here uses the commands you've met in the lessons.")),
      h("div", { class: "grid" }, ...MODES.map(([href, ic, title, desc]) =>
        h("a", { class: "card link", href: "#" + href },
          h("div", { class: "card-title" }, h("span", { class: "icon-tile" }, icon(ic)), h("h3", null, title)),
          h("p", { class: "dim", style: "margin:0" }, desc)))));
  },
};
export default page;
