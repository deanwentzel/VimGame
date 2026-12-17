// Hash router (spec §4). Pages are loaded on demand so each becomes its own chunk.

export interface PageCtx { root: HTMLElement; params: string[]; query: URLSearchParams }
export interface Page { mount(ctx: PageCtx): void | (() => void) }
type Loader = () => Promise<{ default: Page }>;

const routes: [RegExp, Loader][] = [];
let cleanup: (() => void) | void;
let seq = 0;

export function route(pattern: RegExp, load: Loader): void {
  routes.push([pattern, load]);
}

export function currentPath(): string {
  return (location.hash.replace(/^#/, "").split("?")[0] || "/");
}

export function go(path: string): void {
  if (location.hash === "#" + path) void render();
  else location.hash = path;
}

export async function render(): Promise<void> {
  const root = document.getElementById("app")!;
  const [path, qs] = location.hash.replace(/^#/, "").split("?");
  const p = path || "/";
  const my = ++seq;
  for (const [re, load] of routes) {
    const m = re.exec(p);
    if (!m) continue;
    const mod = await load();
    if (my !== seq) return;
    if (typeof cleanup === "function") cleanup();
    cleanup = undefined;
    root.replaceChildren();
    root.scrollTop = 0;
    window.scrollTo?.(0, 0);
    cleanup = mod.default.mount({ root, params: m.slice(1), query: new URLSearchParams(qs ?? "") });
    document.dispatchEvent(new CustomEvent("routechange", { detail: p }));
    return;
  }
  go("/");
}
