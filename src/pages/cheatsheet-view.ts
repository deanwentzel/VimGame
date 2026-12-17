// Cheat sheet component (spec §13), shared by the full page and the overlay.

import type { Command, CommandCategory } from "../types";
import { h, keycaps, button, select, toggle, toast } from "../ui/dom";
import { COMMANDS, CATEGORY_LABELS } from "../data/commands";
import { searchCommands } from "../cheatsheet/search";
import { store } from "../app";
import { isLessonComplete, recordLookup } from "../progress";
import { uid } from "../rng";
import { go } from "../router";

export function allCommands(): Command[] {
  return [...COMMANDS, ...store.data.cheatsheet.custom.map((c) => ({ ...c, custom: true }))];
}

export interface CsView { el: HTMLElement; focusSearch(): void; destroy(): void }

export function cheatsheetView(opts: { compact?: boolean; onNavigate?: () => void } = {}): CsView {
  const cs = store.data.cheatsheet;
  const f = { cat: cs.lastFilters["cat"] ?? "", ctx: cs.lastFilters["ctx"] ?? "", mode: cs.lastFilters["mode"] ?? "", learned: cs.lastFilters["learned"] === "1", ref: cs.lastFilters["ref"] === "1", starred: cs.lastFilters["starred"] === "1" };
  const search = h("input", { type: "search", placeholder: "Search: \"delete word\", dw, <Space>bd, quit without saving…", "aria-label": "Search commands", value: cs.lastQuery });
  const list = h("div", { class: "cs-results", "aria-live": "polite" });
  const count = h("span", { class: "dim" });
  let results: Command[] = [];
  let sel = -1;
  const expanded = new Set<string>();
  let lookupTimer = 0;

  const saveFilters = () => store.update("cheatsheet", (c) => {
    c.lastQuery = search.value;
    c.lastFilters = { cat: f.cat, ctx: f.ctx, mode: f.mode, learned: f.learned ? "1" : "", ref: f.ref ? "1" : "", starred: f.starred ? "1" : "" };
  });

  function filtered(): Command[] {
    const stars = new Set(store.data.cheatsheet.stars);
    let l = allCommands().filter((c) =>
      (!f.cat || c.category === f.cat) &&
      (!f.ctx || (f.ctx === "vim" ? c.context === "vim" : c.context !== "vim")) &&
      (!f.mode || c.mode === f.mode) &&
      (!f.starred || stars.has(c.id)) &&
      (!f.ref || !c.lessonId) &&
      (!f.learned || (c.lessonId && isLessonComplete(c.lessonId)) || !!store.data.srs[c.id]));
    l = searchCommands(l, search.value);
    return l;
  }

  function item(c: Command, i: number): HTMLElement {
    const starred = store.data.cheatsheet.stars.includes(c.id);
    const open = expanded.has(c.id);
    const starBtn = h("button", { class: `star${starred ? " on" : ""}`, title: starred ? "Unstar" : "Star", "aria-label": starred ? "Unstar" : "Star", "aria-pressed": String(starred) }, starred ? "★" : "☆");
    starBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      store.update("cheatsheet", (d) => { d.stars = d.stars.includes(c.id) ? d.stars.filter((x) => x !== c.id) : [...d.stars, c.id]; });
      render();
    });
    const el = h("div", { class: `cs-item${i === sel ? " sel" : ""}`, "data-id": c.id },
      h("div", { class: "cs-head" }, keycaps(c.keys), h("span", { class: "row", style: "gap:0.3rem" },
        c.context === "lazyvim" ? h("span", { class: "pill accent" }, "LazyVim") : null,
        c.context === "lazyvim-extra" ? h("span", { class: "pill", title: "Needs an extra; not in default LazyVim" }, "extra (not in default LazyVim)") : null,
        c.custom ? h("span", { class: "pill" }, "custom") : null,
        c.mode !== "normal" ? h("span", { class: "pill" }, c.mode) : null, starBtn)),
      h("div", { class: "cs-name" }, c.name),
      h("div", { class: "cs-desc" }, c.description),
      c.lazyvimNote ? h("div", { class: "lv" }, "In LazyVim: " + c.lazyvimNote) : null,
      open ? details(c) : null);
    el.addEventListener("click", () => toggleOpen(c));
    return el;
  }

  function details(c: Command): HTMLElement {
    const note = store.data.cheatsheet.notes[c.id] ?? "";
    const ta = h("textarea", { rows: 2, placeholder: "Your note…", "aria-label": `Note for ${c.name}` }, note);
    ta.addEventListener("click", (e) => e.stopPropagation());
    ta.addEventListener("change", () => store.update("cheatsheet", (d) => { if (ta.value.trim()) d.notes[c.id] = ta.value; else delete d.notes[c.id]; }));
    const box = h("div", { style: "margin-top:0.5rem", class: "stack" },
      c.example ? h("div", null, h("div", { class: "dim" }, "Example ", keycaps(c.example.keys)), h("div", { class: "row" }, h("div", { class: "goal" }, c.example.before), "→", h("div", { class: "goal" }, c.example.after))) : null,
      c.tip ? h("div", { class: "dim" }, "Tip: " + c.tip) : null,
      ta,
      h("div", { class: "row" },
        c.lessonId ? button("Practise this", () => { opts.onNavigate?.(); go(`/practice/drill?cmd=${encodeURIComponent(c.id)}`); }, "btn small") : null,
        c.custom ? button("Delete entry", () => { store.update("cheatsheet", (d) => { d.custom = d.custom.filter((x) => x.id !== c.id); }); render(); }, "btn small danger") : null));
    box.addEventListener("click", (e) => e.stopPropagation());
    return box;
  }

  function toggleOpen(c: Command): void {
    if (expanded.has(c.id)) expanded.delete(c.id);
    else {
      expanded.add(c.id);
      clearTimeout(lookupTimer);
      lookupTimer = window.setTimeout(() => recordLookup(c.id), 800);
    }
    render();
  }

  function render(): void {
    results = filtered();
    if (sel >= results.length) sel = results.length - 1;
    count.textContent = `${results.length} of ${allCommands().length}`;
    const max = opts.compact ? 120 : 1000;
    if (!search.value.trim() && !opts.compact && !f.starred) {
      const groups = new Map<CommandCategory, Command[]>();
      for (const c of results) { if (!groups.has(c.category)) groups.set(c.category, []); groups.get(c.category)!.push(c); }
      let i = 0;
      list.replaceChildren(...[...groups].map(([cat, cmds]) => h("section", { class: "cs-group" }, h("h2", null, CATEGORY_LABELS[cat] ?? cat), h("div", { class: "cs-list" }, ...cmds.map((c) => item(c, i++))))));
    } else {
      list.replaceChildren(h("div", { class: "cs-list" }, ...results.slice(0, max).map((c, i) => item(c, i))));
    }
  }

  search.addEventListener("input", () => { sel = -1; render(); saveFilters(); });
  search.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && search.value) { e.preventDefault(); e.stopPropagation(); search.value = ""; render(); saveFilters(); }
    else if (e.key === "ArrowDown" || e.key === "Enter") { e.preventDefault(); sel = Math.max(0, sel); render(); list.querySelector<HTMLElement>(".cs-item.sel")?.focus(); el.focus(); }
  });

  const filters = h("div", { class: "cs-tools" },
    select(f.cat, [["", "All categories"], ...Object.entries(CATEGORY_LABELS) as [string, string][]], (v) => { f.cat = v; render(); saveFilters(); }, "Category"),
    select(f.ctx, [["", "Vim + LazyVim"], ["vim", "Vim only"], ["lazyvim", "LazyVim only"]], (v) => { f.ctx = v; render(); saveFilters(); }, "Context"),
    select(f.mode, [["", "All modes"], ["normal", "Normal"], ["insert", "Insert"], ["visual", "Visual"], ["command", "Command line"], ["explorer", "Explorer"], ["picker", "Picker"]], (v) => { f.mode = v; render(); saveFilters(); }, "Mode"),
    toggle("Learned", f.learned, (v) => { f.learned = v; render(); saveFilters(); }),
    toggle("Reference only", f.ref, (v) => { f.ref = v; render(); saveFilters(); }),
    toggle("★ My sheet", f.starred, (v) => { f.starred = v; render(); saveFilters(); }),
    count);

  const el = h("div", { class: "cheatsheet", tabindex: -1 },
    h("div", { class: "cs-tools" }, search, opts.compact ? null : button("Add entry", addEntry, "btn small no-print"), opts.compact ? null : button("Print", () => window.print(), "btn small no-print")),
    filters, list);

  // keyboard: j/k/arrows move, Enter expands, / focuses search, Esc clears
  el.addEventListener("keydown", (e) => {
    if (e.target === search || (e.target as HTMLElement).tagName === "TEXTAREA" || (e.target as HTMLElement).tagName === "SELECT" || (e.target as HTMLElement).tagName === "INPUT") return;
    if (e.key === "/") { e.preventDefault(); search.focus(); search.select(); }
    else if (e.key === "j" || e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(results.length - 1, sel + 1); render(); scrollSel(); }
    else if (e.key === "k" || e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); render(); scrollSel(); }
    else if (e.key === "Enter" && results[sel]) { e.preventDefault(); toggleOpen(results[sel]!); scrollSel(); }
    else if (e.key === "Escape" && search.value) { e.preventDefault(); e.stopPropagation(); search.value = ""; render(); saveFilters(); search.focus(); }
  });
  const scrollSel = () => list.querySelector(".cs-item.sel")?.scrollIntoView?.({ block: "nearest" });

  function addEntry(): void {
    const keys = h("input", { type: "text", placeholder: "Keys, e.g. <Space>gg", "aria-label": "Keys" });
    const name = h("input", { type: "text", placeholder: "Name", "aria-label": "Name" });
    const desc = h("input", { type: "text", placeholder: "Description", "aria-label": "Description", style: "width:100%" });
    let cat: CommandCategory = "misc";
    const form = h("div", { class: "stack" }, h("div", { class: "row" }, keys, name), desc,
      select<string>(cat, Object.entries(CATEGORY_LABELS) as [string, string][], (v) => { cat = v as CommandCategory; }, "Category"),
      button("Save entry", () => {
        if (!keys.value.trim() || !name.value.trim()) { toast("Keys and name are required", "bad"); return; }
        const id = `custom:${uid()}`;
        store.update("cheatsheet", (d) => {
          d.custom.push({ id, keys: keys.value.trim(), seq: [], name: name.value.trim(), description: desc.value.trim(), keywords: [], category: cat, context: "vim", mode: "normal", lessonId: null, tier: 4, custom: true });
        });
        form.replaceWith(h("p", { class: "good" }, "Saved."));
        render();
      }, "btn primary"));
    void import("../ui/dom").then(({ modal }) => modal("Add a cheat sheet entry", form));
  }

  render();
  return { el, focusSearch: () => { search.focus(); search.select(); }, destroy: () => clearTimeout(lookupTimer) };
}
