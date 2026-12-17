import type { Page } from "../router";
import { h } from "../ui/dom";

const MODES: [string, string, string][] = [
  ["/practice/typing", "Typing test", "Code-first typing tests: brackets, operators, naming styles, shell, snippets. Or words and sentences."],
  ["/practice/vimtest", "Vim test", "A set of 10 edit tasks from the lessons you've unlocked. Timed or golf (fewest keys)."],
  ["/practice/drill", "Drills", "Pick a command and repeat it 20 times with instant feedback. Includes a 5-minute warm-up."],
  ["/practice/mixed", "Mixed mode", "Type a line, then fix a change request with Vim commands. Trains switching between Insert and Normal mode."],
  ["/practice/quiz", "Which command?", "See a before and after, pick the keys that do it. Ten quick questions from your lessons."],
  ["/practice/weak", "Weak spots", "A session built from your weakest commands, keys and letter pairs."],
  ["/practice/sandbox", "Sandbox", "A free editor with a register viewer and undo history. No scoring."],
  ["/practice/workspace", "LazyVim workspace", "Free play in the fake LazyVim: explorer, buffers, splits, pickers."],
];

const page: Page = {
  mount({ root }) {
    root.append(h("h1", null, "Practice"), h("div", { class: "grid" }, ...MODES.map(([href, title, desc]) =>
      h("a", { class: "card link", href: "#" + href }, h("h3", null, title), h("p", { class: "dim", style: "margin:0" }, desc)))));
  },
};
export default page;
