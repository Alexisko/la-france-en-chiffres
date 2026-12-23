// Bulle d'information mise en forme (HTML), partagée par tous les graphiques Plot.
// Un graphique la déclare dans les options renvoyées par plot() :
//   bulle: {
//     data, x, y,               // points survolables, mêmes canaux que les marques
//     contenu: (d) => ({
//       titre: "2023",
//       colonnes: ["Part du PIB", "Montant"],             // facultatif : en-têtes des colonnes de valeurs
//       lignes: [{ nom, couleur, valeurs: ["…", "…"], fort }], // couleur : pastille ; fort : ligne en gras
//       //  { intertitre: "Dont" } dans `lignes` ouvre une sous-partie, séparée par un filet
//       total: { nom, valeurs },                          // facultatif : ligne finale, séparée par un filet
//       note: "…",                                        // facultatif : précision sous le tableau
//     }),
//     pointeur: "x" | "y" | "xy",   // « x » par défaut : l'année la plus proche du curseur
//     point: false,             // facultatif : trait vertical seul (aires empilées)
//   }
import * as Plot from "@observablehq/plot";

const POINTEURS = { x: Plot.pointerX, y: Plot.pointerY, xy: Plot.pointer };

// Repère affiché au survol : un point sur la valeur lue et, en lecture par année, un trait vertical.
export function reperes({ data, x, y, pointeur = "x", point = true }) {
  const p = POINTEURS[pointeur];
  return [
    pointeur === "x" ? Plot.ruleX(data, p({ x, py: y, stroke: "var(--ink)", strokeOpacity: 0.35 })) : null,
    Plot.dot(data, p({ x, y, r: 4, fill: "var(--ink)", stroke: "var(--bg)", strokeWidth: 1.5, opacity: point ? 1 : 0, className: "bulle-repere" })),
  ];
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

// Écrit le contenu (voir le format en tête de fichier) dans une bulle.
export function remplir(bulle, { titre, colonnes, lignes, total, note }) {
  const table = el("table");
  if (colonnes) {
    const tr = el("tr");
    tr.append(el("td"), ...colonnes.map((c) => el("th", null, c)));
    table.append(tr);
  }
  const ligne = ({ nom, couleur, valeurs, fort, intertitre }, cls) => {
    if (intertitre) {
      const tr = el("tr", "bulle-inter"), td = el("td", null, intertitre);
      td.colSpan = 1 + (colonnes?.length ?? 1);
      tr.append(td);
      return tr;
    }
    const tr = el("tr", cls ?? (fort ? "bulle-fort" : null));
    const td = el("td", "bulle-nom");
    if (couleur) {
      const s = el("span", "bulle-pastille");
      s.style.background = couleur;
      td.append(s);
    }
    td.append(nom);
    tr.append(td, ...valeurs.map((v) => el("td", "bulle-val", v)));
    return tr;
  };
  table.append(...lignes.map((l) => ligne(l)));
  if (total) table.append(ligne(total, "bulle-total"));
  bulle.replaceChildren(el("div", "bulle-titre", titre), table);
  if (note) bulle.append(el("div", "bulle-note", note));
}

// À côté du point s'il y a la place ; sinon au-dessus (ou en dessous), sans jamais sortir de la zone du graphique.
function placer(bulle, cible, repere) {
  const z = cible.getBoundingClientRect(), r = repere.getBoundingClientRect();
  const x = r.left + r.width / 2 - z.left, y = r.top + r.height / 2 - z.top;
  const l = bulle.offsetWidth, h = bulle.offsetHeight, ecart = 14;
  const borner = (v, max) => Math.max(0, Math.min(v, max));
  let gauche, haut;
  if (x + ecart + l <= z.width) gauche = x + ecart;
  else if (x - ecart - l >= 0) gauche = x - ecart - l;
  if (gauche != null) haut = borner(y - h / 2, z.height - h);
  else {
    gauche = borner(x - l / 2, z.width - l);
    haut = y - h - ecart >= 0 ? y - h - ecart : y + ecart;
  }
  bulle.style.left = `${gauche}px`;
  bulle.style.top = `${haut}px`;
}

// Branche la bulle sur un graphique Plot déjà dessiné, ou sur l'élément qui le contient
// (Plot émet « input » quand le point survolé change). `cible` doit être en position: relative.
export function brancherBulle(cible, figure, { contenu }) {
  const bulle = el("div", "bulle");
  bulle.hidden = true;
  cible.append(bulle);
  figure.addEventListener("input", ({ target }) => {
    // Attendre que tous les repères soient redessinés avant de lire leur position
    requestAnimationFrame(() => {
      const repere = figure.querySelector(".bulle-repere circle");
      if (target.value == null || !repere) { bulle.hidden = true; return; }
      remplir(bulle, contenu(target.value));
      bulle.hidden = false;
      placer(bulle, cible, repere);
    });
  });
}
