// Tiny DOM helpers. No framework: pages build elements with h() and re-render their own parts.

type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> & { class?: string; style?: string };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
      else if (k === "class") el.className = String(v);
      else if (k === "style") el.setAttribute("style", String(v));
      else if (k === "html") el.innerHTML = String(v);
      else if (k in el && typeof v !== "string") (el as unknown as Record<string, unknown>)[k] = v;
      else el.setAttribute(k, v === true ? "" : String(v));
    }
  }
  append(el, children);
  return el;
}

export function append(el: Node, children: Child[]): void {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  }
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function mount(el: Element, ...children: Child[]): void {
  clear(el);
  append(el, children);
}

/** Render a key string like "ci\"<Esc>" as keycaps. */
export function keycaps(keys: string): HTMLElement {
  const wrap = h("span", { class: "keys" });
  const parts = keys.match(/<[^<>]+>|\{[^}]+\}|[^<{]+|[<{]/g) ?? [];
  for (const p of parts) {
    if (p.startsWith("<") && p.length > 1) wrap.appendChild(h("kbd", null, p.slice(1, -1).replace(/^Space$/, "Space").replace(/^CR$/, "Enter")));
    else wrap.appendChild(h("kbd", { class: "seq" }, p));
  }
  return wrap;
}

/** Inline text where `code` spans become keycaps. */
export function richText(text: string): HTMLElement {
  const p = h("span");
  const parts = text.split(/(`[^`]+`)/g);
  for (const part of parts) {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) p.appendChild(keycaps(part.slice(1, -1)));
    else if (part) p.appendChild(document.createTextNode(part));
  }
  return p;
}

let toastTimer = 0;
export function toast(text: string, kind: "info" | "good" | "bad" = "info", ms = 2600): void {
  let el = document.getElementById("toast");
  if (!el) { el = h("div", { id: "toast", role: "status", "aria-live": "polite" }); document.body.appendChild(el); }
  el.textContent = text;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove("show"), ms);
}

/** A modal dialog. Returns a close function. Esc closes it unless an editor inside has focus. */
export function modal(title: string, body: Node, opts: { wide?: boolean; onClose?: () => void } = {}): () => void {
  const prev = document.activeElement as HTMLElement | null;
  const closeBtn = h("button", { class: "btn ghost", "aria-label": "Close" }, "✕");
  const box = h("div", { class: `modal${opts.wide ? " wide" : ""}`, role: "dialog", "aria-modal": "true", "aria-label": title },
    h("div", { class: "modal-head" }, h("h2", null, title), closeBtn), body);
  const back = h("div", { class: "modal-back" }, box);
  const close = () => { back.remove(); document.removeEventListener("keydown", onKey, true); opts.onClose?.(); prev?.focus?.(); };
  const onKey = (e: KeyboardEvent) => {
    const a = document.activeElement as HTMLElement | null;
    if (e.key !== "Escape" || a?.closest?.(".editor, .typing-area, .ws, .game-area")) return;
    if (a instanceof HTMLInputElement && a.type === "search" && a.value) return; // Esc clears the search first
    e.preventDefault(); e.stopPropagation(); close();
  };
  closeBtn.addEventListener("click", close);
  back.addEventListener("mousedown", (e) => { if (e.target === back) close(); });
  document.addEventListener("keydown", onKey, true);
  document.body.appendChild(back);
  (box.querySelector("input, button, [tabindex]") as HTMLElement | null)?.focus();
  return close;
}

export function fmtMs(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}

export function starsText(n: number, of = 3): string {
  return "★".repeat(n) + "☆".repeat(Math.max(0, of - n));
}

export function button(label: string, onClick: () => void, cls = "btn", extra: Props = {}): HTMLButtonElement {
  return h("button", { class: cls, type: "button", onclick: onClick, ...extra }, label);
}

export function select<T extends string | number>(value: T, options: [T, string][], onChange: (v: T) => void, label?: string): HTMLSelectElement {
  const s = h("select", { "aria-label": label ?? "" });
  for (const [v, l] of options) s.appendChild(h("option", { value: String(v), selected: v === value }, l));
  s.addEventListener("change", () => {
    const raw = s.value;
    const found = options.find(([v]) => String(v) === raw);
    if (found) onChange(found[0]);
  });
  return s;
}

export function toggle(label: string, value: boolean, onChange: (v: boolean) => void, title?: string): HTMLLabelElement {
  const input = h("input", { type: "checkbox", checked: value });
  input.addEventListener("change", () => onChange(input.checked));
  return h("label", { class: "toggle", title: title ?? "" }, input, h("span", null, label));
}

/** Focus trap helper for text inputs: is the event target an input-like element? */
export function isTextInput(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || !!t.closest(".editor, .typing-area, .game-area");
}

/** Element.append that skips null/false children. */
export function put(el: Element, ...children: Child[]): void {
  append(el, children);
}
