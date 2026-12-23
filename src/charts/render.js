// Rendu côté navigateur : chaque <figure data-chart="id"> reçoit son graphique.
// `controls` : boutons ({ key, options: [[valeur, libellé], …] }) ou liste déroulante
// ({ key, type: "select", label, options }) dont les options peuvent être groupées
// ({ label, options: [[valeur, libellé], …] }) ou calculées depuis les données (options: (rows) => …).
// `type: "search"` : même format d'options, mais une liste filtrée au fil de la saisie (combobox) ;
// un troisième élément facultatif [valeur, libellé, mots-clés] élargit la recherche.
// Un graphique définit soit plot(rows, state) → options Observable Plot (ou liste d'options
// pour des petits multiples), soit render(rows, { width, state }) → élément DOM.
// `legendeTri` (renvoyée par plot()) : légende cliquable qui trie le graphique,
// { key, options: [{ valeur, nom, couleur, anneau }] } ; plot() lit le choix dans state[key].
// `data` peut être une URL ou une liste d'URL (rows est alors une liste de tableaux).
import * as Plot from "@observablehq/plot";
import { csvParse, autoType } from "d3-dsv";
import { chartById } from "./registry.js";
import { reperes, brancherBulle } from "./bulle.js";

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
  return specs.map(({ caption, bulle, legendeTri, ...opts }) => {
    if (bulle) opts.marks = [...opts.marks, ...reperes(bulle)];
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

// Légende dont chaque entrée est un bouton : cliquer trie le graphique selon cette série.
function legendeTriable({ key, options }, state, redraw) {
  const bar = document.createElement("div");
  bar.className = "legende-tri";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Trier par");
  const titre = document.createElement("span");
  titre.textContent = "Trier par :";
  bar.append(titre);
  for (const { valeur, nom, couleur, anneau } of options) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.valeur = valeur;
    b.setAttribute("aria-pressed", String(state[key] === valeur));
    const point = document.createElement("span");
    point.className = anneau ? "legende-point legende-anneau" : "legende-point";
    point.style.color = couleur;
    b.append(point, nom);
    b.addEventListener("click", () => {
      state[key] = valeur;
      const cible = bar.parentElement;
      redraw();
      cible.querySelector(`.legende-tri [data-valeur="${valeur}"]`)?.focus({ preventScroll: true });
    });
    bar.append(b);
  }
  return bar;
}

function draw(el, chart, rows, state) {
  const target = el.querySelector(".chart-plot");
  const width = Math.max(280, target.clientWidth);
  if (chart.render) {
    target.classList.remove("chart-grid");
    target.replaceChildren(chart.render(rows, { width, state }));
    return;
  }
  const spec = chart.plot(rows, state, width);
  target.classList.toggle("chart-grid", Array.isArray(spec));
  const nodes = plotNode(chart, spec, width);
  target.replaceChildren(...nodes);
  if (spec.legendeTri) target.prepend(legendeTriable(spec.legendeTri, state, () => draw(el, chart, rows, state)));
  [].concat(spec).forEach((s, i) => { if (s.bulle) brancherBulle(target, nodes[i], s.bulle); });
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

// Recherche sans accents ni majuscules : « sante » trouve « Santé »
const norm = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
let comboCount = 0;

// Liste déroulante avec recherche (motif combobox de l'ARIA APG) : chaque mot saisi doit
// apparaître dans le libellé, le groupe ou les mots-clés de l'option.
function search(c, state, redraw) {
  const uid = `combo-${++comboCount}`;
  const items = c.options.flatMap((o) => (Array.isArray(o) ? [{ o, group: "" }] : o.options.map((x) => ({ o: x, group: o.label }))))
    .map(({ o: [value, text, keywords = ""], group }, i) => ({ value, text, group, id: `${uid}-${i}`, hay: norm(`${text} ${group} ${keywords}`) }));
  const labelOf = (v) => items.find((it) => it.value === v)?.text ?? "";

  const wrap = document.createElement("div");
  wrap.className = "chart-select chart-search";
  const lab = document.createElement("label");
  lab.htmlFor = `${uid}-input`;
  lab.textContent = c.label ?? "";
  const box = document.createElement("div");
  box.className = "combo";
  const input = document.createElement("input");
  Object.assign(input, { id: `${uid}-input`, type: "text", autocomplete: "off", spellcheck: false, placeholder: c.placeholder ?? "Rechercher…" });
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", `${uid}-list`);
  const list = document.createElement("ul");
  list.id = `${uid}-list`;
  list.className = "combo-list";
  list.setAttribute("role", "listbox");
  if (c.label) list.setAttribute("aria-label", c.label);
  list.hidden = true;
  box.append(input, list);
  wrap.append(lab, box);

  let shown = [];
  let active = -1;
  input.value = labelOf(state[c.key]);

  const setActive = (i) => {
    active = i;
    for (const li of list.querySelectorAll("[role=option]")) li.setAttribute("aria-selected", String(li.id === shown[i]?.id));
    if (i >= 0) {
      input.setAttribute("aria-activedescendant", shown[i].id);
      document.getElementById(shown[i].id)?.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  };

  const open = (query) => {
    const words = norm(query).split(/\s+/).filter(Boolean);
    shown = items.filter((it) => words.every((w) => it.hay.includes(w)));
    const nodes = [];
    let group = null;
    for (const it of shown) {
      if (it.group && it.group !== group) {
        group = it.group;
        const g = document.createElement("li");
        g.className = "combo-group";
        g.setAttribute("role", "presentation");
        g.textContent = group;
        nodes.push(g);
      }
      const li = document.createElement("li");
      li.id = it.id;
      li.className = "combo-option";
      li.setAttribute("role", "option");
      if (it.value === state[c.key]) li.classList.add("is-current");
      li.textContent = it.text;
      li.addEventListener("mousedown", (e) => e.preventDefault()); // garder le focus dans le champ
      li.addEventListener("click", () => pick(it));
      nodes.push(li);
    }
    if (!shown.length) {
      const li = document.createElement("li");
      li.className = "combo-empty";
      li.setAttribute("role", "presentation");
      li.textContent = "Aucun résultat";
      nodes.push(li);
    }
    list.replaceChildren(...nodes);
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    const cur = shown.findIndex((it) => it.value === state[c.key]);
    setActive(words.length ? (shown.length ? 0 : -1) : cur);
  };

  const close = () => {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  };

  const pick = (it) => {
    input.value = it.text;
    close();
    if (state[c.key] === it.value) return;
    state[c.key] = it.value;
    redraw();
  };

  input.addEventListener("focus", () => { input.select(); open(""); });
  input.addEventListener("click", () => { if (list.hidden) open(""); });
  input.addEventListener("input", () => open(input.value));
  input.addEventListener("blur", () => { close(); input.value = labelOf(state[c.key]); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (list.hidden) return open("");
      if (!shown.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive(active < 0 ? (step > 0 ? 0 : shown.length - 1) : (active + step + shown.length) % shown.length);
    } else if (e.key === "Enter") {
      if (!list.hidden && active >= 0) { e.preventDefault(); pick(shown[active]); }
    } else if (e.key === "Escape") {
      if (!list.hidden) { e.preventDefault(); close(); input.value = labelOf(state[c.key]); input.select(); }
    }
  });
  return wrap;
}

function controls(el, ctrls, state, redraw) {
  if (!ctrls.length) return;
  const bar = document.createElement("div");
  bar.className = "chart-controls";
  for (const c of ctrls) {
    if (c.type === "select" || c.type === "search") {
      bar.append((c.type === "search" ? search : select)(c, state, redraw));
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
