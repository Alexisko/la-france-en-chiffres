// Rendu côté navigateur : chaque <figure data-chart="id"> reçoit son graphique.
// `controls` : boutons ({ key, options: [[valeur, libellé], …] }) ou liste déroulante
// ({ key, type: "select", label, options }) dont les options peuvent être groupées
// ({ label, options: [[valeur, libellé], …] }) ou calculées depuis les données (options: (rows) => …).
// Un graphique définit soit plot(rows, state) → options Observable Plot (ou liste d'options
// pour des petits multiples), soit render(rows, { width, state }) → élément DOM.
// `data` peut être une URL ou une liste d'URL (rows est alors une liste de tableaux).
import * as Plot from "@observablehq/plot";
import { csvParse, autoType } from "d3-dsv";
import { chartById } from "./registry.js";

// Les URL de données commencent par « /data/… » ; on y ajoute le préfixe du site (GitHub Pages).
const withBase = (url) => (url.startsWith("/") ? import.meta.env.BASE_URL.replace(/\/$/, "") + url : url);
const cache = new Map();
function load(url) {
  if (!cache.has(url)) cache.set(url, fetch(withBase(url)).then((r) => r.text()).then((t) => csvParse(t, autoType)));
  return cache.get(url);
}

// Style maison : pas de petits traits de graduation sur les axes.
function withDefaults(opts) {
  const axis = (a) => (a?.axis === null ? a : { tickSize: 0, ...a });
  return { ...opts, x: axis(opts.x), y: axis(opts.y) };
}

function plotNode(chart, spec, width) {
  const specs = Array.isArray(spec) ? spec : [spec];
  const cellWidth = Array.isArray(spec) ? (width >= 560 ? (width - 24) / 2 : width) : width;
  return specs.map(({ caption, ...opts }) => {
    const svg = Plot.plot({
      width: cellWidth,
      height: chart.height ?? Math.min(420, Math.max(300, width * 0.55)),
      style: { fontSize: "13px" },
      ...withDefaults(opts),
    });
    if (!caption) return svg;
    const wrap = document.createElement("div");
    wrap.className = "chart-cell";
    const h = document.createElement("div");
    h.className = "chart-cell-title";
    h.textContent = caption;
    wrap.append(h, svg);
    return wrap;
  });
}

function draw(el, chart, rows, state) {
  const target = el.querySelector(".chart-plot");
  const width = Math.max(280, target.clientWidth);
  if (chart.render) {
    target.classList.remove("chart-grid");
    target.replaceChildren(chart.render(rows, { width, state }));
    return;
  }
  const spec = chart.plot(rows, state);
  target.classList.toggle("chart-grid", Array.isArray(spec));
  target.replaceChildren(...plotNode(chart, spec, width));
}

const firstValue = (options) => (Array.isArray(options[0]) ? options[0][0] : firstValue(options[0].options));

function select(c, state, redraw) {
  const label = document.createElement("label");
  label.className = "chart-select";
  if (c.label) {
    const span = document.createElement("span");
    span.textContent = c.label;
    label.append(span);
  }
  const sel = document.createElement("select");
  for (const o of c.options) {
    if (Array.isArray(o)) sel.append(new Option(o[1], o[0]));
    else {
      const g = document.createElement("optgroup");
      g.label = o.label;
      for (const [value, text] of o.options) g.append(new Option(text, value));
      sel.append(g);
    }
  }
  sel.value = state[c.key];
  sel.addEventListener("change", () => {
    state[c.key] = sel.value;
    redraw();
  });
  label.append(sel);
  return label;
}

function controls(el, ctrls, state, redraw) {
  if (!ctrls.length) return;
  const bar = document.createElement("div");
  bar.className = "chart-controls";
  for (const c of ctrls) {
    if (c.type === "select") {
      bar.append(select(c, state, redraw));
      continue;
    }
    const group = document.createElement("div");
    group.className = "seg";
    group.setAttribute("role", "group");
    for (const [value, label] of c.options) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.setAttribute("aria-pressed", String(state[c.key] === value));
      b.addEventListener("click", () => {
        state[c.key] = value;
        for (const o of group.children) o.setAttribute("aria-pressed", String(o === b));
        redraw();
      });
      group.append(b);
    }
    bar.append(group);
  }
  el.querySelector(".chart-plot").before(bar);
}

export async function renderAll() {
  for (const el of document.querySelectorAll("figure[data-chart]")) {
    if (el.dataset.rendered) continue;
    el.dataset.rendered = "1";
    const chart = chartById[el.dataset.chart];
    if (!chart) continue;
    try {
      const rows = Array.isArray(chart.data) ? await Promise.all(chart.data.map(load)) : await load(chart.data);
      const ctrls = (chart.controls ?? []).map((c) => ({ ...c, options: typeof c.options === "function" ? c.options(rows) : c.options }));
      const state = Object.fromEntries(ctrls.map((c) => [c.key, c.default ?? firstValue(c.options)]));
      const redraw = () => draw(el, chart, rows, state);
      controls(el, ctrls, state, redraw);
      redraw();
      let w = el.clientWidth;
      new ResizeObserver(() => {
        if (Math.abs(el.clientWidth - w) > 20) { w = el.clientWidth; redraw(); }
      }).observe(el);
    } catch (e) {
      el.querySelector(".chart-plot").textContent = "Le graphique n'a pas pu être chargé.";
      console.error(e);
    }
  }
}
