// Dev-only content validation page (spec §19): #/validate. Same checks as `npm run validate`.

import type { Page } from "../router";
import { h } from "../ui/dom";
import { validateAll, contentCounts } from "../validate";

const page: Page = {
  mount({ root }) {
    const t0 = performance.now();
    const errors = validateAll();
    const ms = Math.round(performance.now() - t0);
    const c = contentCounts();
    root.append(h("h1", null, "Content validation"),
      h("p", { class: errors.length ? "bad" : "good" }, errors.length ? `${errors.length} error(s)` : `All ${c.tasks} tasks valid (${ms} ms)`),
      h("ul", null, ...errors.map((e) => h("li", { class: "mono" }, e))),
      h("details", null, h("summary", null, "Tasks per lesson"), h("ul", null, ...[...c.perLesson].map(([k, n]) => h("li", null, `${k}: ${n}`)))));
  },
};
export default page;
