// Minimal inline-SVG charts (spec §14): line chart with optional second series and error dots,
// bar chart, and a calendar heat strip. No chart library.

const NS = "http://www.w3.org/2000/svg";

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

export interface LineOpts { width?: number; height?: number; series2?: number[]; errors?: number[]; label?: string; yMax?: number; xLabels?: string[] }

export function lineChart(series: number[], o: LineOpts = {}): SVGSVGElement {
  const W = o.width ?? 600, H = o.height ?? 180, pl = 34, pb = 20, pt = 8, pr = 8;
  const svg = el("svg", { class: "chart", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.label ?? "Chart" });
  const all = [...series, ...(o.series2 ?? [])];
  const max = o.yMax ?? Math.max(10, Math.ceil(Math.max(...all, 0) / 10) * 10);
  const n = Math.max(2, series.length);
  const x = (i: number) => pl + ((W - pl - pr) * i) / (n - 1);
  const y = (v: number) => H - pb - ((H - pb - pt) * Math.min(v, max)) / max;
  for (let k = 0; k <= 4; k++) {
    const v = (max * k) / 4;
    svg.append(el("line", { class: "axis", x1: pl, x2: W - pr, y1: y(v), y2: y(v), "stroke-opacity": k ? 0.4 : 1 }), el("text", { x: pl - 4, y: y(v) + 3, "text-anchor": "end" }, String(Math.round(v))));
  }
  const path = (s: number[]) => s.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  if (o.series2?.length) svg.append(el("path", { class: "line2", d: path(o.series2) }));
  if (series.length) svg.append(el("path", { class: "line", d: path(series) }));
  if (o.errors) o.errors.forEach((e, i) => { if (e > 0) svg.append(el("circle", { class: "err", cx: x(i), cy: H - pb - 4, r: Math.min(5, 1.5 + e) }, undefined)); });
  if (o.xLabels) {
    const step = Math.max(1, Math.ceil(o.xLabels.length / 8));
    o.xLabels.forEach((l, i) => { if (i % step === 0) svg.append(el("text", { x: x(i), y: H - 5, "text-anchor": "middle" }, l)); });
  }
  return svg;
}

export function barChart(items: [string, number][], o: { width?: number; height?: number; label?: string } = {}): SVGSVGElement {
  const W = o.width ?? 600, H = o.height ?? 160, pb = 22, pt = 8;
  const svg = el("svg", { class: "chart", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.label ?? "Bar chart" });
  const max = Math.max(1, ...items.map((i) => i[1]));
  const bw = W / Math.max(1, items.length);
  items.forEach(([label, v], i) => {
    const bh = ((H - pb - pt) * v) / max;
    svg.append(el("rect", { class: "bar", x: i * bw + bw * 0.15, y: H - pb - bh, width: bw * 0.7, height: Math.max(0, bh), rx: 2 }),
      el("text", { x: i * bw + bw / 2, y: H - 6, "text-anchor": "middle" }, label));
  });
  return svg;
}

/** Calendar heat strip of minutes per day for the last `days` days. */
export function heatStrip(values: Record<string, number>, days = 91, label = "Practice minutes per day"): SVGSVGElement {
  const cols = Math.ceil(days / 7), cell = 12, gap = 3;
  const svg = el("svg", { class: "chart", viewBox: `0 0 ${cols * (cell + gap)} ${7 * (cell + gap)}`, role: "img", "aria-label": label, style: "max-width:720px" });
  const max = Math.max(1, ...Object.values(values));
  const d = new Date();
  d.setDate(d.getDate() - (days - 1));
  for (let i = 0; i < days; i++) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const v = values[key] ?? 0;
    const r = el("rect", { x: Math.floor(i / 7) * (cell + gap), y: (i % 7) * (cell + gap), width: cell, height: cell, rx: 2, fill: v ? "var(--accent)" : "var(--bg-alt)", "fill-opacity": v ? 0.25 + (0.75 * v) / max : 1, stroke: "var(--border)", "stroke-width": 0.5 });
    r.append(el("title", {}, `${key}: ${Math.round(v)} min`));
    svg.append(r);
    d.setDate(d.getDate() + 1);
  }
  return svg;
}
