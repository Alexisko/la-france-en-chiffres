// Treemap hiérarchique (2 niveaux) dessiné en HTML (les libellés se coupent proprement),
// avec infobulle, et vue « tableau » équivalente.
import { hierarchy, treemap, treemapSquarify } from "d3-hierarchy";

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

/**
 * @param {object} tree   { name, children: [{ name, color, children: [{ name, value }] }] }
 * @param {object} opts   { width, format: (v) => string, total, labels }
 * labels (facultatif) : { value, share } pour l'infobulle ; par défaut, libellés des dépenses.
 */
const LABELS = { value: "Dépense", share: "Part de toutes les dépenses", head: "Fonction" };

export function drawTreemap(tree, { width, format, total, labels = {} }) {
  const lab = { ...LABELS, ...labels };
  const height = width < 600 ? 640 : Math.round(Math.max(440, Math.min(720, width * 0.68)));
  const root = hierarchy(tree)
    .sum((d) => (d.children ? 0 : Math.max(0, d.value)))
    .sort((a, b) => b.value - a.value);
  treemap()
    .tile(treemapSquarify.ratio(1.15))
    .size([width, height])
    .paddingOuter(0)
    .paddingInner((d) => (d.depth === 0 ? 4 : 1))
    .paddingTop((d) => (d.depth === 1 && d.y1 - d.y0 > 50 && d.x1 - d.x0 > 90 ? 24 : 0))
    .round(true)(root);

  const wrap = el("div", "tm");
  wrap.style.height = `${height}px`;
  const tip = el("div", "tm-tip");
  tip.hidden = true;

  for (const g of root.children ?? []) {
    const gw = g.x1 - g.x0, gh = g.y1 - g.y0;
    const box = el("div", "tm-group");
    Object.assign(box.style, { left: `${g.x0}px`, top: `${g.y0}px`, width: `${gw}px`, height: `${gh}px` });
    box.style.setProperty("--c", g.data.color);
    if (gw > 90 && gh > 50) {
      const head = el("div", "tm-head");
      head.append(el("span", "tm-head-name", g.data.name), el("span", "tm-head-val", ` ${format(g.value)}`));
      box.append(head);
    }
    wrap.append(box);

    for (const l of g.leaves()) {
      const w = l.x1 - l.x0, h = l.y1 - l.y0;
      const leaf = el("div", "tm-leaf");
      Object.assign(leaf.style, { left: `${l.x0}px`, top: `${l.y0}px`, width: `${w}px`, height: `${h}px` });
      leaf.style.setProperty("--c", g.data.color);
      if (w < 30 || h < 20) leaf.classList.add("tm-tiny");
      if (w > 64 && h > 52) {
        leaf.append(el("div", "tm-name", l.data.name), el("div", "tm-val", format(l.value)));
        if (w > 120 && h > 70) leaf.classList.add("tm-big");
      } else if (w > 46 && h > 22) {
        leaf.append(el("div", "tm-val", format(l.value)));
      }
      leaf.addEventListener("pointermove", (ev) => {
        tip.replaceChildren(
          el("div", "tm-tip-title", l.data.name),
          row(lab.value, format(l.value)),
          row(lab.share, `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format((100 * l.value) / total)} %`),
          row(`${g.data.name}, total`, format(g.value), g.data.color),
        );
        tip.hidden = false;
        const r = wrap.getBoundingClientRect();
        const x = ev.clientX - r.left, y = ev.clientY - r.top;
        const tw = tip.offsetWidth, th = tip.offsetHeight;
        tip.style.left = `${Math.min(Math.max(0, x - tw / 2), width - tw)}px`;
        tip.style.top = `${y - th - 14 < 0 ? y + 18 : y - th - 14}px`;
      });
      leaf.addEventListener("pointerleave", () => (tip.hidden = true));
      wrap.append(leaf);
    }
  }
  wrap.append(tip);
  return wrap;
}

function row(label, value, swatch) {
  const r = el("div", "tm-tip-row");
  const lab = el("span", "tm-tip-label");
  if (swatch) {
    const s = el("i", "tm-swatch");
    s.style.background = swatch;
    lab.append(s);
  }
  lab.append(label);
  r.append(lab, el("strong", null, value));
  return r;
}

export function drawTable(tree, { format, total, unitLabel, labels = {} }) {
  const lab = { ...LABELS, ...labels };
  const t = el("table", "tm-table");
  const head = el("tr");
  head.append(el("th", null, lab.head), el("th", "num", unitLabel), el("th", "num", "Part du total"));
  const thead = el("thead");
  thead.append(head);
  t.append(thead);
  const body = el("tbody");
  const pct = (v) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format((100 * v) / total)} %`;
  const sum = (n) => (n.children ? n.children.reduce((a, c) => a + sum(c), 0) : n.value);
  const groups = [...tree.children].sort((a, b) => sum(b) - sum(a));
  for (const g of groups) {
    const gv = sum(g);
    const tr = el("tr", "tm-table-group");
    const name = el("td");
    const s = el("i", "tm-swatch");
    s.style.background = g.color;
    name.append(s, g.name);
    tr.append(name, el("td", "num", format(gv)), el("td", "num", pct(gv)));
    body.append(tr);
    for (const c of [...g.children].sort((a, b) => b.value - a.value)) {
      const r = el("tr");
      r.append(el("td", "sub", c.name), el("td", "num", format(c.value)), el("td", "num", pct(c.value)));
      body.append(r);
    }
  }
  t.append(body);
  return t;
}
