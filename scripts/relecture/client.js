// Outil de commentaires de l'aperçu de relecture (servi par serveur.mjs, absent du site publié).
// L'interface vit dans un shadow DOM pour ne pas toucher aux styles de la page ; les passages
// commentés sont surlignés avec l'API CSS Custom Highlight, sans modifier le HTML.
import { ordonner } from "/__relecture/texte.mjs";

const API = "/__relecture";
const main = document.querySelector("main");

async function appel(methode, chemin, corps) {
  const r = await fetch(API + chemin, {
    method: methode,
    headers: { "Content-Type": "application/json" },
    body: methode === "GET" ? undefined : JSON.stringify(corps ?? {}),
  });
  const json = await r.json();
  if (!r.ok) throw new Error(json.erreur);
  return json;
}

function el(tag, props = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...enfants.filter((x) => x != null && x !== false));
  return e;
}

// --- Repérage d'un passage : texte de la page avec les blancs réduits, et retour vers le DOM ---

const HORS_TEXTE = "script, style, .chart-plot, .relecture-bouton";
function indexer() {
  const marcheur = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement.closest(HORS_TEXTE) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  let texte = "";
  const places = []; // places[i] = [nœud, décalage] du i-ième caractère de `texte`
  for (let n; (n = marcheur.nextNode()); ) {
    for (let i = 0; i < n.data.length; i++) {
      const blanc = /\s/.test(n.data[i]);
      if (blanc && (texte === "" || texte.endsWith(" "))) continue;
      texte += blanc ? " " : n.data[i];
      places.push([n, i]);
    }
  }
  return { texte, places };
}

// Citation et contexte (40 caractères de chaque côté, pour distinguer deux passages identiques)
function decrire(range) {
  const { texte, places } = indexer();
  const dedans = ([n, i]) => range.comparePoint(n, i) === 0 && !(n === range.endContainer && i === range.endOffset);
  let debut = places.findIndex(dedans);
  if (debut < 0) return null;
  let fin = debut;
  while (fin < places.length && dedans(places[fin])) fin++;
  while (texte[debut] === " " && debut < fin) debut++;
  while (texte[fin - 1] === " " && fin > debut) fin--;
  if (debut === fin) return null;
  return { citation: texte.slice(debut, fin), avant: texte.slice(Math.max(0, debut - 40), debut), apres: texte.slice(fin, fin + 40) };
}

function retrouver({ citation, avant = "", apres = "" }, { texte, places }) {
  let meilleur = -1, score = -1;
  for (let i = texte.indexOf(citation); i >= 0; i = texte.indexOf(citation, i + 1)) {
    let s = 0;
    while (s < avant.length && texte[i - 1 - s] === avant[avant.length - 1 - s]) s++;
    const f = i + citation.length;
    let t = 0;
    while (t < apres.length && texte[f + t] === apres[t]) t++;
    if (s + t > score) { score = s + t; meilleur = i; }
  }
  if (meilleur < 0) return null;
  const range = document.createRange();
  range.setStart(...places[meilleur]);
  const [n, i] = places[meilleur + citation.length - 1];
  range.setEnd(n, i + 1);
  return range;
}

// Dernier titre de section situé avant un point de la page
function sectionDe(noeud) {
  let titre = "";
  for (const h of main.querySelectorAll("h2, h3:not(.chart-title)")) {
    if (h.contains(noeud) || h.compareDocumentPosition(noeud) & Node.DOCUMENT_POSITION_FOLLOWING) {
      const num = h.querySelector(".num")?.textContent.trim();
      const reste = [...h.childNodes].filter((n) => !n.classList?.contains("num")).map((n) => n.textContent).join("").replace(/\s+/g, " ").trim();
      titre = num ? `${num} ${reste}` : reste;
    }
  }
  return titre;
}

// Vue affichée par un graphique à boutons, listes ou tri
const vueDe = (figure) =>
  [...figure.querySelectorAll('.chart-plot button[aria-pressed="true"], .chart-controls button[aria-pressed="true"], .chart-controls select, .chart-controls input')]
    .map((e) => (e.tagName === "SELECT" ? e.selectedOptions[0]?.textContent : e.tagName === "INPUT" ? e.value : e.textContent).trim())
    .filter(Boolean).join(", ");

const hautDe = (x) => Math.round(x.getBoundingClientRect().top + scrollY);

const STYLE = `
:host { all: initial; }
* { box-sizing: border-box; }
.ui { font: 15px/1.45 "Inter", system-ui, -apple-system, "Segoe UI", sans-serif; color: #1b1f24; }
button, textarea { font: inherit; color: inherit; }
button { cursor: pointer; border: 1px solid #cfd5dd; background: #fff; border-radius: 8px; padding: 0.4rem 0.8rem; }
button:hover { border-color: #1f4e9c; }
button:focus-visible, textarea:focus-visible, a:focus-visible, .carte-corps:focus-visible { outline: 2px solid #1f4e9c; outline-offset: 2px; }
button:disabled { opacity: 0.5; cursor: default; }
.plein { background: #1f4e9c; border-color: #1f4e9c; color: #fff; font-weight: 600; }
.plein:hover { background: #183f80; }
.discret { border-color: transparent; background: none; color: #4a5360; padding: 0.2rem 0.4rem; font-size: 0.87em; text-decoration: underline; }
[hidden] { display: none !important; }
.pastille { position: fixed; right: 20px; bottom: 20px; z-index: 1000; border-radius: 99px; padding: 0.6rem 1.1rem; box-shadow: 0 4px 16px rgb(0 0 0 / 0.22); }
.surgissant { position: absolute; z-index: 1001; box-shadow: 0 4px 16px rgb(0 0 0 / 0.22); }
.saisie { position: absolute; z-index: 1002; width: min(360px, calc(100vw - 24px)); background: #fff; border: 1px solid #cfd5dd; border-radius: 10px; padding: 0.8rem; box-shadow: 0 8px 28px rgb(0 0 0 / 0.22); }
.cible { margin: 0 0 0.5rem; color: #4a5360; font-size: 0.87em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
textarea { display: block; width: 100%; min-height: 90px; resize: vertical; border: 1px solid #cfd5dd; border-radius: 8px; padding: 0.5rem 0.6rem; background: #fff; }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: flex-end; margin-top: 0.6rem; }
.panneau { position: fixed; z-index: 1003; inset: 0 0 0 auto; width: min(380px, 100vw); background: #fff; border-left: 1px solid #cfd5dd; box-shadow: -6px 0 24px rgb(0 0 0 / 0.12); display: flex; flex-direction: column; }
.tete { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.9rem 1rem; border-bottom: 1px solid #e3e6ea; }
h2 { font-size: 1.1rem; margin: 0; }
h3 { font-size: 0.87em; margin: 1rem 0 0.4rem; color: #4a5360; }
.corps { flex: 1; overflow-y: auto; padding: 0.4rem 1rem 1rem; }
.pied { border-top: 1px solid #e3e6ea; padding: 0.8rem 1rem; display: grid; gap: 0.5rem; }
.carte { border: 1px solid #e3e6ea; border-radius: 8px; padding: 0.6rem 0.7rem; margin-bottom: 0.6rem; }
.carte-corps { cursor: pointer; border-radius: 4px; }
.carte p { margin: 0; overflow-wrap: anywhere; }
.carte .texte { white-space: pre-wrap; }
.carte .actions { margin-top: 0.3rem; }
.absent { color: #8a4b00; font-size: 0.87em; }
.aide { color: #4a5360; }
.erreur { color: #a4161a; margin: 0.5rem 0 0; }
.erreur:empty { display: none; }
a.plein { display: block; text-align: center; border-radius: 8px; padding: 0.5rem 0.8rem; text-decoration: none; }
.resultat { min-height: 220px; font-size: 0.87em; }
`;

async function demarrer() {
  document.head.append(el("style", { textContent: `
::highlight(relecture) { background: #ffe58a; color: #1b1f24; }
::highlight(relecture-encours) { background: #ffd23f; color: #1b1f24; }
.relecture-bouton { float: right; margin: 0 0 0.4rem 0.8rem; font: 600 0.82rem/1.4 "Inter", system-ui, sans-serif; color: #1f4e9c; background: #fff; border: 1px solid #1f4e9c; border-radius: 8px; padding: 0.25rem 0.6rem; cursor: pointer; }
.relecture-bouton:hover { background: #eef3fb; }
` }));
  const hote = el("div", { id: "relecture" });
  const ui = el("div", { className: "ui", lang: "fr" });
  hote.attachShadow({ mode: "open" }).append(el("style", { textContent: STYLE }), ui);
  document.body.append(hote);

  const page = location.pathname;
  let { nom, fil, commentaires } = await appel("GET", "/commentaires");
  let plages = new Map(); // id du commentaire → Range dans la page
  let saisie = null; // { racine, champ, initial }

  const pastille = el("button", { className: "pastille plein", type: "button", onclick: () => ouvrir() });
  const commenter = el("button", { className: "surgissant plein", type: "button", textContent: "Commenter", hidden: true });
  const panneau = el("aside", { className: "panneau", hidden: true, "aria-label": "Relecture" });
  ui.append(pastille, commenter, panneau);

  const surligner = (nomSurlignage, ranges) => {
    if (!globalThis.Highlight) return;
    CSS.highlights.set(nomSurlignage, new Highlight(...ranges));
  };

  const boutons = [...main.querySelectorAll("figure[data-chart]")].map((figure) => {
    const b = el("button", { className: "relecture-bouton", type: "button", onclick: () => ouvrirSaisie(cibleGraphique(figure), b) });
    (figure.querySelector("figcaption") ?? figure).prepend(b);
    return [figure, b];
  });

  function actualiser() {
    const n = commentaires.length;
    pastille.textContent = n ? `Relecture : ${n} commentaire${n > 1 ? "s" : ""}` : "Relecture";
    const index = indexer();
    plages = new Map();
    for (const c of commentaires) {
      const r = c.page === page && c.type === "texte" && retrouver(c, index);
      if (r) plages.set(c.id, r);
    }
    surligner("relecture", plages.values());
    for (const [figure, b] of boutons) {
      const k = commentaires.filter((c) => c.page === page && c.graphique === figure.dataset.chart).length;
      b.textContent = k ? `Commenter ce graphique (${k})` : "Commenter ce graphique";
    }
    if (!panneau.hidden) dessinerListe();
  }

  const commun = (noeud) => ({ page, titrePage: main.querySelector("h1")?.textContent.replace(/\s+/g, " ").trim() || document.title, section: sectionDe(noeud) });
  const cibleGraphique = (figure) => ({
    ...commun(figure), type: "graphique", graphique: figure.dataset.chart, vue: vueDe(figure), position: hautDe(figure),
    titreGraphique: figure.querySelector(".chart-title")?.textContent.trim() ?? figure.dataset.chart,
  });

  // --- Sélection de texte ---
  let selection = null;
  function surSelection() {
    const s = getSelection();
    commenter.hidden = true;
    if (saisie || !s.rangeCount || s.isCollapsed) return;
    const range = s.getRangeAt(0);
    if (!main.contains(range.commonAncestorContainer)) return;
    selection = range.cloneRange();
    const rects = range.getClientRects();
    const r = rects[rects.length - 1] ?? range.getBoundingClientRect();
    commenter.hidden = false;
    commenter.style.left = `${Math.max(8, Math.min(r.right + scrollX - 50, scrollX + document.documentElement.clientWidth - commenter.offsetWidth - 8))}px`;
    commenter.style.top = `${r.bottom + scrollY + 8}px`;
  }
  let attente;
  document.addEventListener("selectionchange", () => { clearTimeout(attente); attente = setTimeout(surSelection, 150); });
  commenter.addEventListener("mousedown", (e) => e.preventDefault()); // garder la sélection
  commenter.addEventListener("click", () => {
    const range = selection;
    const noeud = range.startContainer;
    const parent = noeud.nodeType === 1 ? noeud : noeud.parentElement;
    const figure = parent.closest("figure[data-chart]");
    const passage = decrire(range);
    commenter.hidden = true;
    if (passage) {
      const cible = { ...commun(noeud), type: "texte", ...passage, position: hautDe(range) };
      if (figure) Object.assign(cible, { graphique: figure.dataset.chart, titreGraphique: figure.querySelector(".chart-title")?.textContent.trim(), vue: vueDe(figure) });
      ouvrirSaisie(cible, range, range);
    } else if (figure) ouvrirSaisie(cibleGraphique(figure), range);
  });

  // Cliquer sur un passage surligné rouvre son commentaire
  main.addEventListener("click", (e) => {
    if (saisie || !getSelection().isCollapsed || e.target.closest("a, button, input, select")) return;
    for (const [id, range] of plages) {
      if ([...range.getClientRects()].some((r) => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom)) {
        const c = commentaires.find((x) => x.id === id);
        return ouvrirSaisie(c, range, range);
      }
    }
  });

  // --- Saisie d'un commentaire (nouveau si la cible n'a pas d'id) ---
  function fermerSaisie() {
    saisie?.racine.remove();
    saisie = null;
    surligner("relecture-encours", []);
  }
  const nonEnregistre = () => saisie && saisie.champ.value.trim() !== saisie.initial.trim();

  function ouvrirSaisie(cible, ancre, range) {
    if (nonEnregistre()) { saisie.erreur.textContent = "Enregistrez ou annulez d'abord ce commentaire."; saisie.champ.focus(); return; }
    fermerSaisie();
    commenter.hidden = true;
    const initial = cible.id ? cible.texte : "";
    const champ = el("textarea", { value: initial, "aria-label": "Votre commentaire", placeholder: "Votre commentaire" });
    const erreur = el("p", { className: "erreur", role: "alert" });
    const enregistrer = async () => {
      if (!champ.value.trim()) return champ.focus();
      ok.disabled = true;
      try {
        if (cible.id) Object.assign(commentaires.find((c) => c.id === cible.id), await appel("PUT", `/commentaires/${cible.id}`, { texte: champ.value }));
        else commentaires.push(await appel("POST", "/commentaires", { ...cible, texte: champ.value }));
        fermerSaisie();
        getSelection().removeAllRanges();
        actualiser();
      } catch {
        ok.disabled = false;
        erreur.textContent = "Le commentaire n'a pas été enregistré : l'aperçu ne répond plus. Copiez votre texte avant de recharger la page.";
      }
    };
    const ok = el("button", { className: "plein", type: "button", textContent: "Enregistrer", title: "⌘ + Entrée", onclick: enregistrer });
    const racine = el("div", { className: "saisie", role: "dialog", "aria-label": "Commentaire" },
      el("p", { className: "cible", textContent: cible.citation ? `« ${cible.citation} »` : cible.titreGraphique ?? "Toute la page" }),
      champ, erreur,
      el("div", { className: "actions" },
        cible.id && el("button", { type: "button", textContent: "Supprimer", onclick: () => supprimer(cible.id) }),
        el("button", { type: "button", textContent: "Annuler", onclick: fermerSaisie }), ok));
    racine.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); enregistrer(); }
      if (e.key === "Escape" && !nonEnregistre()) fermerSaisie();
    });
    ui.append(racine);
    const r = ancre.getBoundingClientRect();
    const large = innerWidth - (panneau.hidden ? 0 : panneau.offsetWidth);
    racine.style.left = `${scrollX + Math.max(12, Math.min(r.left, large - racine.offsetWidth - 12))}px`;
    racine.style.top = `${scrollY + r.bottom + 8}px`;
    saisie = { racine, champ, erreur, initial };
    if (range) surligner("relecture-encours", [range]);
    champ.focus({ preventScroll: true });
    racine.scrollIntoView({ block: "nearest" });
  }

  async function supprimer(id) {
    try {
      await appel("DELETE", `/commentaires/${id}`);
    } catch {
      return alerter("Le commentaire n'a pas été supprimé : l'aperçu ne répond plus.");
    }
    commentaires = commentaires.filter((c) => c.id !== id);
    fermerSaisie();
    actualiser();
  }
  const alerter = (message) => { for (const p of ui.querySelectorAll(".erreur")) p.textContent = message; };

  addEventListener("beforeunload", (e) => { if (nonEnregistre()) e.preventDefault(); });

  // --- Panneau : liste, confirmation, résultat ---
  const tete = (titre) => el("div", { className: "tete" }, el("h2", { textContent: titre }), el("button", { type: "button", textContent: "Fermer", onclick: fermer }));
  // Sur un écran assez large, la page se décale pour rester lisible à côté du panneau
  const decaler = () => { document.documentElement.style.paddingRight = !panneau.hidden && innerWidth >= 1100 ? `${panneau.offsetWidth}px` : ""; };
  addEventListener("resize", decaler);
  function fermer() { panneau.hidden = true; decaler(); pastille.hidden = false; pastille.focus(); }
  async function ouvrir() {
    try { ({ commentaires } = await appel("GET", "/commentaires")); } catch { /* la liste déjà chargée reste affichée */ }
    panneau.hidden = false;
    pastille.hidden = true;
    decaler();
    actualiser();
    panneau.querySelector("button").focus();
  }

  function allerA(c) {
    if (c.page !== page) { location.href = `${c.page}#relecture-${c.id}`; return; }
    const figure = c.graphique && boutons.find(([f]) => f.dataset.chart === c.graphique)?.[0];
    const range = plages.get(c.id);
    const cible = range ? range.startContainer.parentElement : figure;
    if (cible) cible.scrollIntoView({ block: range ? "center" : "start" });
    else if (c.type === "page") scrollTo(0, 0);
  }

  function carte(c) {
    const absent = c.page === page && ((c.type === "texte" && !plages.has(c.id)) || (c.type === "graphique" && !boutons.some(([f]) => f.dataset.chart === c.graphique)));
    const aller = () => allerA(c);
    const modifier = () => {
      allerA(c);
      if (c.page === page) ouvrirSaisie(c, plages.get(c.id) ?? boutons.find(([f]) => f.dataset.chart === c.graphique)?.[1] ?? main, plages.get(c.id));
    };
    return el("div", { className: "carte" },
      el("div", { className: "carte-corps", role: "button", tabIndex: 0, onclick: aller, onkeydown: (e) => { if (e.key === "Enter") aller(); } },
        el("p", { className: "cible", textContent: c.citation ? `« ${c.citation} »` : c.titreGraphique ?? "Toute la page" }),
        el("p", { className: "texte", textContent: c.texte }),
        absent && el("p", { className: "absent", textContent: "Ce passage a changé depuis votre commentaire." })),
      el("div", { className: "actions" },
        el("button", { className: "discret", type: "button", textContent: c.page === page ? "Modifier" : "Ouvrir la page", onclick: modifier }),
        el("button", { className: "discret", type: "button", textContent: "Supprimer", onclick: () => supprimer(c.id) })));
  }

  function dessinerListe() {
    const corps = el("div", { className: "corps" });
    if (!commentaires.length) corps.append(el("p", { className: "aide", textContent: "Sélectionnez un passage pour le commenter, ou utilisez le bouton de chaque graphique. Vos commentaires restent en brouillon sur cet ordinateur tant que vous n'avez pas terminé la relecture." }));
    let courante;
    for (const c of ordonner(commentaires)) {
      if (c.page !== courante) corps.append(el("h3", { textContent: c.titrePage }));
      courante = c.page;
      corps.append(carte(c));
    }
    corps.append(el("p", { className: "erreur", role: "alert" }));
    const general = el("button", { type: "button", textContent: "Commenter toute la page", onclick: () => ouvrirSaisie({ ...commun(main), section: "", type: "page", position: 0 }, { getBoundingClientRect: () => ({ left: 12, bottom: 60 }) }) });
    panneau.replaceChildren(tete(`Relecture « ${nom} »`), corps,
      el("div", { className: "pied" }, general, el("button", { className: "plein", type: "button", textContent: "Terminer la relecture", disabled: !commentaires.length, onclick: dessinerFin })));
  }

  function dessinerFin() {
    if (nonEnregistre()) { saisie.erreur.textContent = "Enregistrez ou annulez d'abord ce commentaire."; saisie.champ.focus(); return; }
    fermerSaisie();
    const n = commentaires.length;
    const remarque = el("textarea", { "aria-label": "Remarque générale", placeholder: "Remarque générale (facultatif)" });
    const erreur = el("p", { className: "erreur", role: "alert" });
    const valider = async () => {
      ok.disabled = true;
      const reponse = appel("POST", "/terminer", { remarque: remarque.value });
      // Copie demandée pendant le clic : Safari la refuse après une attente.
      let copie = false;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": reponse.then((r) => new Blob([r.texte], { type: "text/plain" })) })]);
        copie = true;
      } catch { /* le bouton « Copier » de l'écran suivant prend le relais */ }
      try {
        const { texte } = await reponse;
        commentaires = [];
        actualiser();
        dessinerResultat(texte, copie);
      } catch {
        ok.disabled = false;
        erreur.textContent = "La relecture n'a pas été terminée : l'aperçu ne répond plus. Vos commentaires restent en brouillon.";
      }
    };
    const ok = el("button", { className: "plein", type: "button", textContent: "Terminer et copier", onclick: valider });
    panneau.replaceChildren(tete("Terminer la relecture"),
      el("div", { className: "corps" },
        el("p", { textContent: `${n > 1 ? `Vos ${n} commentaires seront réunis` : "Votre commentaire sera placé"} dans un seul message, à coller dans la conversation avec Claude.` }),
        remarque, erreur),
      el("div", { className: "pied" }, ok, el("button", { type: "button", textContent: "Continuer la relecture", onclick: dessinerListe })));
    remarque.focus();
  }

  function dessinerResultat(texte, copie) {
    const zone = el("textarea", { className: "resultat", value: texte, readOnly: true, "aria-label": "Message à coller" });
    const etat = el("p", { role: "status", textContent: copie ? "Le message est copié. Collez-le dans la conversation avec Claude pour l'envoyer." : "Copiez ce message, puis collez-le dans la conversation avec Claude pour l'envoyer." });
    const copier = async () => {
      try { await navigator.clipboard.writeText(texte); etat.textContent = "Le message est copié. Collez-le dans la conversation avec Claude pour l'envoyer."; }
      catch { zone.focus(); zone.select(); etat.textContent = "Le message est sélectionné : copiez-le avec ⌘ + C."; }
    };
    panneau.replaceChildren(tete("Relecture terminée"), el("div", { className: "corps" }, etat, zone),
      el("div", { className: "pied" },
        fil && el("a", { className: "plein", href: fil, target: "_blank", rel: "noopener", textContent: "Ouvrir la conversation" }),
        el("button", { type: "button", className: fil ? "" : "plein", textContent: "Copier de nouveau", onclick: copier })));
  }

  actualiser();
  const vise = commentaires.find((c) => location.hash === `#relecture-${c.id}`);
  if (vise) { await ouvrir(); allerA(vise); }
}

if (main && window.top === window) demarrer();
