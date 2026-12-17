import type { Page } from "../router";
import { h } from "../ui/dom";
import { cheatsheetView } from "./cheatsheet-view";

const page: Page = {
  mount({ root }) {
    const v = cheatsheetView();
    root.append(h("div", { class: "row spread no-print" }, h("h1", null, "Cheat sheet"),
      h("span", { class: "dim" }, "Tip: pin this tab. ", h("kbd", null, "/"), " search · ", h("kbd", null, "j"), h("kbd", null, "k"), " move · ", h("kbd", null, "Enter"), " details")), v.el);
    setTimeout(() => v.focusSearch(), 20);
    return () => v.destroy();
  },
};
export default page;
