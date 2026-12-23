// Graphiques de la page « Impôts et prélèvements obligatoires ».
// Chaque graphique : métadonnées (titre, source, notes) + fonction plot(rows) qui
// renvoie les options d'Observable Plot. Les données viennent d'un CSV dans /public/data.
import * as Plot from "@observablehq/plot";
import { fmt } from "./format.js";
import { drawTable } from "./treemap.js";
import { reperes, brancherBulle } from "./bulle.js";
import { PAYS, deflateur } from "./depenses-publiques.js";

const TOTAUX = "/data/impots/prelevements-totaux.csv";
const STRUCTURE = "/data/impots/structure.csv";
const ADMINISTRATIONS = "/data/impots/administrations.csv";
const PIB = "/data/depenses-publiques/pib.csv";
const IR_DECILES = "/data/impots/ir-deciles.csv";
const IR_CSG = "/data/impots/ir-csg.csv";
const DECILES = "/data/impots/deciles-menages.csv";
const GUIDE = "/data/impots/guide-taux.csv";
const VINGTIEMES = "/data/impots/vingtiemes-menages.csv";
const DETAIL = "/data/impots/detail-impots.csv";
const IPP = "/data/impots/ipp-hauts-revenus.csv";
const POPULATION = "/data/population/population-france.csv";
const URL_TAXAG = "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_taxag/default/table";
const SOURCE = {
  name: "Eurostat, principaux agrégats fiscaux des administrations publiques (gov_10a_taxag), d'après l'Insee",
  url: URL_TAXAG,
};
const SOURCE_PIB = {
  name: "Eurostat, principaux agrégats fiscaux (gov_10a_taxag) et PIB (nama_10_gdp), d'après l'Insee",
  url: URL_TAXAG,
};

// Grands groupes de prélèvements et leurs couleurs
export const GROUPES = {
  cotisations: "Cotisations sociales",
  revenus: "Impôts sur le revenu et le patrimoine",
  consommation: "Impôts sur la consommation",
  production: "Impôts sur la production",
  capital: "Successions et donations",
};
const COULEURS = {
  cotisations: "#2f8f80", revenus: "#3f6fc9", consommation: "#c98a1e", production: "#8a6a4a", capital: "#7c6fd0",
};

// Catégories (structure.csv), libellés en français
export const CATEGORIES = {
  tva: "TVA",
  "autres-produits": "Autres taxes sur les produits (énergie, tabac, alcool, droits de mutation…)",
  "revenu-menages": "Impôts sur le revenu des ménages (impôt sur le revenu, CSG, CRDS…)",
  societes: "Impôt sur les sociétés",
  "autres-revenus-patrimoine": "Autres impôts courants (taxe d'habitation, impôt sur la fortune…)",
  "cotisations-employeurs": "Cotisations sociales des employeurs",
  "cotisations-salaries": "Cotisations sociales des salariés",
  "cotisations-independants": "Cotisations des indépendants et autres",
  foncier: "Taxes foncières",
  "masse-salariale": "Taxes sur les salaires (versement mobilité, taxe sur les salaires…)",
  "autres-production": "Autres impôts sur la production",
  "successions-donations": "Droits de succession et de donation",
};

// Libellés courts pour les barres (le libellé complet est dans l'infobulle et le tableau)
const CATEGORIES_COURT = {
  tva: "TVA",
  "autres-produits": "Autres taxes sur les produits",
  "revenu-menages": "Impôt sur le revenu, CSG, CRDS",
  societes: "Impôt sur les sociétés",
  "autres-revenus-patrimoine": "Taxe d'habitation, IFI…",
  "cotisations-employeurs": "Cotisations des employeurs",
  "cotisations-salaries": "Cotisations des salariés",
  "cotisations-independants": "Cotisations des indépendants",
  foncier: "Taxes foncières",
  "masse-salariale": "Taxes sur les salaires",
  "autres-production": "Autres impôts sur la production",
  "successions-donations": "Successions et donations",
};

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

// Regroupements de catégories pour le graphique d'évolution
export const PANNEAUX = [
  ["Cotisations sociales des employeurs", ["cotisations-employeurs"]],
  ["Impôts sur le revenu des ménages (dont CSG)", ["revenu-menages"]],
  ["TVA", ["tva"]],
  ["Cotisations des salariés et indépendants", ["cotisations-salaries", "cotisations-independants"]],
  ["Autres taxes sur la consommation", ["autres-produits"]],
  ["Impôts sur la production", ["foncier", "masse-salariale", "autres-production"]],
  ["Impôt sur les sociétés", ["societes"]],
  ["Patrimoine et successions", ["autres-revenus-patrimoine", "successions-donations"]],
];

const COURT_PANNEAUX = {
  "Cotisations sociales des employeurs": "Cotisations employeurs",
  "Impôts sur le revenu des ménages (dont CSG)": "Revenu des ménages (IR, CSG)",
  "Cotisations des salariés et indépendants": "Cotisations salariés, indép.",
  "Autres taxes sur la consommation": "Autres taxes conso.",
  "Impôts sur la production": "Impôts production",
  "Impôt sur les sociétés": "Impôt sociétés",
  "Patrimoine et successions": "Patrimoine, successions",
};
const COULEURS_PANNEAUX = ["#2f8f80", "#3f6fc9", "#c98a1e", "#7fbfb4", "#e0b25c", "#8a6a4a", "#1f4e9c", "#7c6fd0"];

export const ADMINISTRATIONS_NOMS = {
  S1314: "Sécurité sociale",
  S1311: "État et organismes centraux",
  S1313: "Collectivités locales",
  S212: "Union européenne",
};
const COULEURS_ADM = { S1314: "#2f8f80", S1311: "#1f4e9c", S1313: "#c98a1e", S212: "#7c6fd0" };

// Bulles : « 2025 (provisoire) » et parts à une décimale, pour que les colonnes s'alignent
const annee = (r) => `${r.year}${r.status === "p" ? " (provisoire)" : ""}`;
const pc1 = (v) => `${fmt.dec1(v)} %`;

const niceMax = (v, step) => Math.ceil((v * 1.08) / step) * step;

// Total des prélèvements en Md€ courants et constants (euros de l'année de base du déflateur)
export function totalConstant(totaux, pib) {
  const { base, index } = deflateur(pib);
  const rows = totaux
    .filter((r) => r.geo === "FR" && r.unit === "MIO_EUR" && index.has(r.year))
    .map((r) => ({ year: r.year, status: r.status, courant: r.value / 1000, constant: (r.value / 1000) * (100 / index.get(r.year)) }));
  return { base, rows };
}

// Prélèvements par panneau, en % du PIB (PIB le plus récent de pib.csv)
export function panneauxPib(structure, pib) {
  const gdp = new Map(pib.filter((r) => r.unit === "CP_MEUR").map((r) => [r.year, r.value]));
  const years = [...new Set(structure.map((r) => r.year))].filter((y) => gdp.has(y)).sort((a, b) => a - b);
  return PANNEAUX.flatMap(([panneau, cats]) =>
    years.map((year) => {
      const v = structure.filter((r) => r.year === year && cats.includes(r.categorie)).reduce((a, r) => a + r.value, 0);
      return { panneau, year, value: (100 * v) / gdp.get(year) };
    }),
  );
}

// Part de chaque administration dans le total des prélèvements, par année
export function partsAdministrations(adm) {
  const tot = new Map();
  for (const r of adm) tot.set(r.year, (tot.get(r.year) ?? 0) + r.value);
  return adm.map((r) => ({ ...r, nom: ADMINISTRATIONS_NOMS[r.sector], part: (100 * r.value) / tot.get(r.year) }));
}

// Répartition de l'impôt sur le revenu (DGFiP, dixièmes de revenu fiscal de référence par part)
export const GROUPES_IR = [
  { id: "bas50", nom: "Les 50 % aux revenus les plus faibles", court: "50 % les plus modestes", rangs: [1, 2, 3, 4, 5] },
  { id: "milieu40", nom: "Les 40 % suivants", court: "40 % suivants", rangs: [6, 7, 8, 9] },
  { id: "haut10", nom: "Les 10 % aux revenus les plus élevés", court: "10 % les plus aisés", rangs: [10] },
  { id: "haut1", nom: "dont les 1 % aux revenus les plus élevés", court: "dont 1 % les plus aisés", rangs: ["top1"] },
];
export function groupesIR(rows) {
  const nb = rows.find((r) => r.rang === "nb_foyers_millions").borne_inf_k * 1e6;
  const ligne = (rang) => rows.find((r) => String(r.rang) === String(rang));
  const foyers = (rang) => (rang === "top1" ? nb / 100 : nb / 10);
  const somme = (rangs, f) => rangs.reduce((a, k) => a + foyers(k) * f(ligne(k)), 0);
  const deciles = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const rfrTotal = somme(deciles, (r) => r.parts_moyen * r.rfr_moyen_par_part_k);
  const irTotal = somme(deciles, (r) => r.parts_moyen * r.ir_net_moyen_par_part_k);
  return {
    year: rows[0].year,
    foyers: nb,
    groupes: GROUPES_IR.map((g) => {
      const rfr = somme(g.rangs, (r) => r.parts_moyen * r.rfr_moyen_par_part_k);
      const ir = somme(g.rangs, (r) => r.parts_moyen * r.ir_net_moyen_par_part_k);
      return {
        ...g,
        foyers: g.rangs.reduce((a, k) => a + foyers(k), 0),
        // Revenu par part à partir duquel on entre dans le groupe (milliers d'euros)
        seuil: g.id === "bas50" ? null : ligne(g.rangs[0]).borne_inf_k,
        plafond: g.id === "bas50" ? ligne(6).borne_inf_k : null,
        partRevenu: (100 * rfr) / rfrTotal,
        partImpot: (100 * ir) / irTotal,
        tauxMoyen: (100 * ir) / rfr,
      };
    }),
  };
}

// Impôt au barème pour une part (hors décote, réductions et crédits d'impôt), d'après guide-taux.csv
export function bareme(guide) {
  const p = (k) => guide.find((r) => r.impot === "ir" && r.parametre === k).valeur;
  const taux = String(p("taux_tranches")).split(";").map(Number);
  const bornes = [0, p("seuil_tranche_11"), p("seuil_tranche_30"), p("seuil_tranche_41"), p("seuil_tranche_45")];
  const impot = (x) => bornes.reduce((a, b, i) => a + (Math.max(0, Math.min(x, bornes[i + 1] ?? Infinity) - b) * taux[i]) / 100, 0);
  const marginal = (x) => taux[bornes.findLastIndex((b) => x > b)] ?? 0;
  return { taux, bornes, impot, marginal };
}

const POSTES_DECILES = [
  ["production_consommation", "Impôts indirects (consommation et production)"],
  ["revenus_patrimoine", "Impôts directs (revenus et patrimoine)"],
  ["cotisations_sociales", "Cotisations sociales"],
];
const COULEURS_DECILES = ["#c98a1e", "#3f6fc9", "#2f8f80"];

const ACCENT = "var(--accent)";
const MUTED = "var(--muted-mark)";

export const charts = [
  {
    id: "impots-total",
    title: "Prélèvements obligatoires, corrigés de l'inflation",
    subtitle: "Impôts et cotisations sociales obligatoires reçus par l'ensemble des administrations publiques et l'Union européenne, en milliards d'euros constants de la dernière année.",
    data: [TOTAUX, PIB],
    source: SOURCE_PIB,
    notes: "L'inflation est corrigée par l'indice des prix du PIB (déflateur). Les montants non recouvrables sont déduits.",
    plot: ([totaux, pib]) => {
      const { base, rows: d } = totalConstant(totaux, pib);
      return {
        marginLeft: 56,
        marginTop: 28,
        y: { grid: true, label: `Md€ de ${base}`, tickFormat: fmt.int, domain: [0, niceMax(Math.max(...d.map((r) => r.constant)), 200)] },
        x: { label: null, tickFormat: fmt.year },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: "constant", stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.dot([d[0], d.at(-1)], { x: "year", y: "constant", fill: ACCENT, r: 4 }),
          Plot.text(d.slice(-1), { x: "year", y: "constant", text: (r) => fmt.md(r.constant), dy: -14, textAnchor: "end", fontWeight: 600 }),
          Plot.text(d.slice(0, 1), { x: "year", y: "constant", text: (r) => fmt.md(r.constant), dy: -14, textAnchor: "start" }),
        ],
        bulle: { data: d, x: "year", y: "constant", contenu: (r) => ({
          titre: annee(r),
          lignes: [
            { nom: `En euros de ${base}`, valeurs: [fmt.md(r.constant)], fort: true },
            { nom: "En euros courants", valeurs: [fmt.md(r.courant)] },
          ],
        }) },
      };
    },
  },
  {
    id: "impots-pib",
    title: "Prélèvements obligatoires en part du PIB",
    subtitle: "Impôts et cotisations sociales obligatoires, en pourcentage du produit intérieur brut.",
    data: TOTAUX,
    source: SOURCE,
    notes: "Définition d'Eurostat, proche du « taux de prélèvements obligatoires » publié par l'Insee mais pas identique (voir « À propos des données »).",
    plot: (rows) => {
      const d = rows.filter((r) => r.geo === "FR" && r.unit === "PC_GDP");
      const euros = new Map(rows.filter((r) => r.geo === "FR" && r.unit === "MIO_EUR").map((r) => [r.year, r.value]));
      const peak = d.reduce((a, b) => (b.value > a.value ? b : a));
      const min = d.reduce((a, b) => (b.value < a.value ? b : a));
      return {
        marginLeft: 50,
        y: { grid: true, label: null, tickFormat: fmt.pct, domain: [0, 55] },
        x: { label: null, tickFormat: fmt.year },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: "value", stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.dot([min, peak, d.at(-1)], { x: "year", y: "value", fill: ACCENT, r: 4 }),
          Plot.text([peak], { x: "year", y: "value", text: (r) => `${r.year} : ${fmt.pct(r.value)}`, dy: -14 }),
          Plot.text([min], { x: "year", y: "value", text: (r) => `${r.year} : ${fmt.pct(r.value)}`, dy: 18 }),
          Plot.text(d.slice(-1), { x: "year", y: "value", text: (r) => `${r.year} : ${fmt.pct(r.value)}`, dy: 18, textAnchor: "end" }),
        ],
        bulle: { data: d, x: "year", y: "value", contenu: (r) => ({
          titre: annee(r),
          lignes: [
            { nom: "Part du PIB", valeurs: [pc1(r.value)], fort: true },
            { nom: "Montant, en euros courants", valeurs: [fmt.md(euros.get(r.year) / 1000)] },
          ],
        }) },
      };
    },
  },
  {
    id: "impots-europe",
    title: "La France parmi les pays européens",
    subtitle: "Prélèvements obligatoires en pourcentage du PIB.",
    data: TOTAUX,
    source: SOURCE,
    notes: "Le chiffre de l'Irlande est faible en partie parce que son PIB est gonflé par les multinationales qui y sont domiciliées. Les pays où la protection sociale passe davantage par des assurances privées ou des fonds de pension obligatoires gérés hors des administrations publiques ont mécaniquement des prélèvements plus faibles. Certaines valeurs sont provisoires ; la Belgique présente une rupture de série en 2009.",
    controls: [{ key: "vue", options: [["barres", "Dernière année"], ["evolution", "Évolution depuis 1995"]] }],
    plot: (rows, state) => {
      const pc = rows.filter((r) => r.unit === "PC_GDP").map((r) => ({ ...r, pays: PAYS[r.geo] ?? r.geo }));
      const y = Math.max(...pc.filter((r) => r.geo === "FR").map((r) => r.year));
      if (state.vue === "evolution") {
        const autres = pc.filter((r) => r.geo !== "FR" && r.geo !== "EU27_2020");
        const fr = pc.filter((r) => r.geo === "FR"), ue = pc.filter((r) => r.geo === "EU27_2020");
        return {
          marginLeft: 44,
          marginRight: 120,
          height: 440,
          y: { grid: true, label: "% du PIB", tickFormat: (v) => `${v} %`, domain: [15, 55] },
          x: { label: null, tickFormat: fmt.year },
          marks: [
            Plot.lineY(autres, { x: "year", y: "value", z: "geo", stroke: MUTED, strokeWidth: 1.2 }),
            Plot.lineY(ue, { x: "year", y: "value", stroke: "var(--ink-2)", strokeWidth: 2, strokeDasharray: "4 3" }),
            Plot.lineY(fr, { x: "year", y: "value", stroke: ACCENT, strokeWidth: 3 }),
            Plot.text([fr.at(-1), ue.at(-1)], { x: "year", y: "value", text: (r) => `${r.geo === "FR" ? "France" : "UE"} ${fmt.pct(r.value)}`, textAnchor: "start", dx: 6, fontWeight: 600, fill: (r) => (r.geo === "FR" ? ACCENT : "var(--ink-2)") }),
          ],
          bulle: { data: pc, x: "year", y: "value", pointeur: "xy", contenu: (r) => {
            const ref = [["France", fr, ACCENT], ["Union européenne (27)", ue, "var(--ink-2)"]]
              .map(([nom, l, couleur]) => ({ nom, couleur, q: l.find((q) => q.year === r.year) })).filter(({ q }) => q);
            return {
              titre: `${annee(r)}, en % du PIB`,
              lignes: [
                ...(r.geo === "FR" || r.geo === "EU27_2020" ? [] : [{ nom: r.pays, couleur: MUTED, valeurs: [pc1(r.value)], fort: true }]),
                ...ref.map(({ q, ...l }) => ({ ...l, valeurs: [pc1(q.value)], fort: q.geo === r.geo })),
              ],
            };
          } },
        };
      }
      const d = pc.filter((r) => r.year === y);
      const color = (r) => (r.geo === "FR" ? ACCENT : r.geo === "EU27_2020" ? "var(--ink-2)" : MUTED);
      return {
        marginLeft: 160,
        marginRight: 50,
        x: { label: null, axis: null, domain: [0, Math.max(55, ...d.map((r) => r.value))] },
        y: { label: null, domain: d.sort((a, b) => b.value - a.value).map((r) => r.pays) },
        marks: [
          Plot.barX(d, { y: "pays", x: "value", fill: color }),
          Plot.text(d, { y: "pays", x: "value", text: (r) => fmt.pct(r.value), dx: 4, textAnchor: "start" }),
        ],
      };
    },
  },
  {
    id: "impots-categories",
    title: "D'où viennent les prélèvements obligatoires ?",
    subtitle: "Prélèvements obligatoires par catégorie, regroupés par grande famille, dernière année disponible.",
    data: [STRUCTURE, POPULATION, DETAIL],
    source: {
      name: "Eurostat, principaux agrégats fiscaux des administrations publiques (gov_10a_taxag), d'après l'Insee ; Insee, estimations de population (par habitant) et principaux impôts par catégorie, tableau 3.217 (détail au survol)",
      url: URL_TAXAG,
    },
    notes: "Catégories du système européen de comptes (SEC 2010). La CSG et la CRDS y sont des impôts sur le revenu, pas des cotisations sociales. Les montants non recouvrables, déduits du total, ne sont pas représentés. Par habitant : population moyenne de l'année. Au survol, le détail des principaux impôts vient de l'Insee ; l'impôt sur le revenu et l'impôt sur les sociétés y sont comptés avant crédits d'impôt, si bien que leur détail ne s'additionne pas exactement au total.",
    controls: [
      { key: "vue", options: [["barres", "Graphique"], ["tableau", "Tableau"]] },
      { key: "unite", options: [["md", "Md€"], ["hab", "€ par habitant"]] },
    ],
    render: ([structure, pop, detailRows], { width, state }) => {
      const y = Math.max(...structure.map((r) => r.year));
      // Détail au survol : principaux impôts de la catégorie (Insee, tableau 3.217).
      // « Autres » = total de la catégorie moins ces impôts, sauf pour l'impôt sur le revenu et l'impôt sur
      // les sociétés, que l'Insee donne avant crédits d'impôt (la différence n'aurait pas de sens).
      const SANS_RESTE = new Set(["revenu-menages", "societes"]);
      const detail = (r) => {
        const parts = detailRows.filter((x) => x.categorie === r.categorie && x.year === y)
          .map((x) => [x.impot, x.milliards_eur * 1000]).sort((a, b) => b[1] - a[1]);
        if (!parts.length) return [];
        const shown = parts.slice(0, 6);
        if (SANS_RESTE.has(r.categorie)) return shown;
        const reste = r.value - shown.reduce((a, [, v]) => a + v, 0);
        return reste >= 300 ? [...shown, ["Autres", reste]] : shown;
      };
      const p0 = pop.find((r) => r.year === y)?.population_1er_janvier;
      const p1 = pop.find((r) => r.year === y + 1)?.population_1er_janvier ?? p0;
      const population = (p0 + p1) / 2;
      const d = structure.filter((r) => r.year === y && r.groupe in GROUPES && r.value > 0);
      const total = d.reduce((a, r) => a + r.value, 0);
      const conv = state.unite === "hab" ? (v) => (v * 1e6) / population : (v) => v / 1000;
      const format = state.unite === "hab" ? (v) => `${fmt.int(v)} €` : (v) => (v >= 9.95 ? fmt.md(v) : `${fmt.dec1(v)} Md€`);
      const sum = (g) => d.filter((r) => r.groupe === g).reduce((a, r) => a + r.value, 0);
      const groupes = Object.keys(GROUPES).sort((a, b) => sum(b) - sum(a));

      if (state.vue === "tableau") {
        const tree = {
          name: "Total",
          children: groupes.map((g) => ({
            name: GROUPES[g],
            color: COULEURS[g],
            children: d.filter((r) => r.groupe === g).map((r) => ({ name: CATEGORIES[r.categorie], value: conv(r.value) })),
          })),
        };
        return drawTable(tree, {
          format, total: conv(total), labels: { head: "Prélèvement" },
          unitLabel: state.unite === "hab" ? `€ par habitant (${y})` : `Md€ (${y})`,
        });
      }

      // Un petit graphique en barres par famille, sur une échelle commune
      const max = Math.max(...d.map((r) => conv(r.value)));
      const wrap = el("div", "bars-by-group");
      for (const g of groupes) {
        const rows = d.filter((r) => r.groupe === g).sort((a, b) => b.value - a.value)
          .map((r) => ({ nom: CATEGORIES_COURT[r.categorie], v: conv(r.value), complet: CATEGORIES[r.categorie], detail: detail(r), brut: SANS_RESTE.has(r.categorie) }));
        const head = el("div", "bars-group-head");
        const sw = el("i", "tm-swatch");
        sw.style.background = COULEURS[g];
        head.append(sw, el("strong", null, GROUPES[g]), ` · ${format(conv(sum(g)))} · ${fmt.int((100 * sum(g)) / total)} % du total`);
        const etroit = width < 600;
        const mL = etroit ? Math.min(200, width * 0.57) : 230, mR = etroit ? 62 : 70;
        const svg = Plot.plot({
          width,
          height: 12 + rows.length * 28,
          marginLeft: mL,
          marginRight: mR,
          marginTop: 4,
          marginBottom: 4,
          style: { fontSize: width < 600 ? "11px" : "13px" },
          x: { axis: null, domain: [0, max] },
          y: { label: null, tickSize: 0, domain: rows.map((r) => r.nom), padding: 0.25 },
          marks: [
            Plot.barX(rows, { y: "nom", x: "v", fill: COULEURS[g] }),
            Plot.text(rows, { y: "nom", x: "v", text: (r) => format(r.v), dx: 4, textAnchor: "start" }),
            ...reperes({ data: rows, x: "v", y: "nom", pointeur: "y" }),
          ],
        });
        wrap.append(head, svg);
        brancherBulle(wrap, svg, {
          contenu: (r) => ({
            titre: r.complet,
            lignes: [
              { nom: "Montant", valeurs: [format(r.v)], fort: true },
              { nom: "Part des prélèvements", valeurs: [pc1((100 * r.v) / conv(total))] },
              ...(r.detail.length ? [{ intertitre: "Dont" }, ...r.detail.map(([nom, v]) => ({ nom, valeurs: [format(conv(v))] }))] : []),
            ],
            note: r.detail.length && r.brut ? "Détail avant crédits d'impôt : il ne s'additionne pas au montant total." : null,
          }),
        });
      }
      return wrap;
    },
  },
  {
    id: "impots-structure-evolution",
    title: "Comment les prélèvements ont évolué, catégorie par catégorie",
    subtitle: "Prélèvements obligatoires par catégorie, en pourcentage du PIB.",
    data: [STRUCTURE, PIB],
    source: SOURCE_PIB,
    notes: "Les sauts de 1997-1998 et de 2018 entre cotisations des salariés et impôts sur le revenu correspondent au remplacement de cotisations salariales par de la CSG. Survolez une courbe pour lire toutes les valeurs de l'année.",
    plot: ([structure, pib], state, width = 800) => {
      const d = panneauxPib(structure, pib);
      // Écran étroit : légende au-dessus plutôt qu'étiquettes en bout de ligne
      const etroit = width < 600;
      const last = Math.max(...d.map((r) => r.year));
      const fin = d.filter((r) => r.year === last).sort((a, b) => a.value - b.value);
      // Étiquettes en bout de ligne, écartées pour ne pas se chevaucher
      const ecart = 0.42;
      fin.forEach((r, i) => (r.ly = i === 0 ? r.value : Math.max(r.value, fin[i - 1].ly + ecart)));
      const max = Math.max(...d.map((r) => r.value));
      return {
        marginLeft: 44,
        marginRight: etroit ? 16 : 245,
        height: etroit ? 420 : 480,
        y: { grid: true, label: "% du PIB", tickFormat: (v) => `${v} %`, domain: [0, Math.ceil(max + 0.5)] },
        x: { label: null, tickFormat: fmt.year },
        color: { domain: PANNEAUX.map(([p]) => p), range: COULEURS_PANNEAUX, legend: etroit },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: "value", stroke: "panneau", strokeWidth: 2 }),
          Plot.dot(fin, { x: "year", y: "value", fill: "panneau", r: 3 }),
          etroit ? null : Plot.text(fin, { x: "year", y: "ly", text: (r) => `${COURT_PANNEAUX[r.panneau] ?? r.panneau} ${fmt.dec1(r.value)} %`, fill: "panneau", textAnchor: "start", dx: 8, fontSize: 12 }),
        ],
        bulle: { data: d, x: "year", y: "value", pointeur: "xy", contenu: (r) => ({
          titre: `${r.year}, en % du PIB`,
          lignes: d.filter((q) => q.year === r.year).sort((a, b) => b.value - a.value).map((q) => ({
            nom: COURT_PANNEAUX[q.panneau] ?? q.panneau,
            couleur: COULEURS_PANNEAUX[PANNEAUX.findIndex(([p]) => p === q.panneau)],
            valeurs: [pc1(q.value)],
            fort: q.panneau === r.panneau,
          })),
        }) },
      };
    },
  },
  {
    id: "impots-ir-repartition",
    title: "Qui paie l'impôt sur le revenu ?",
    subtitle: "Part des revenus déclarés et part de l'impôt sur le revenu net, par groupe de foyers fiscaux classés selon leur revenu par part.",
    data: IR_DECILES,
    source: {
      name: "DGFiP, impôt sur le revenu par dixième de revenu fiscal de référence par part",
      url: "https://www.impots.gouv.fr/sites/default/files/media/9_statistiques/0_etudes_et_stats/1_statistiques/1_impots_particuliers/ir/nid_25518_ir_deciles_rfr_par_part.xlsx",
    },
    notes: "Revenus : revenu fiscal de référence (RFR). Impôt : impôt sur le revenu net des réductions et crédits d'impôt, y compris prélèvement forfaitaire et contribution sur les hauts revenus ; la CSG n'est pas comptée. La part de l'impôt des foyers les plus modestes est négative : ils reçoivent plus de crédits d'impôt (emploi à domicile, garde d'enfants…) qu'ils ne paient d'impôt.",
    controls: [{ key: "vue", options: [["graphique", "Graphique"], ["tableau", "Tableau"]] }],
    render: (rows, { width, state }) => {
      const { year, groupes } = groupesIR(rows);
      if (state.vue === "tableau") {
        const t = el("table", "tm-table");
        const head = el("tr");
        for (const [h, num] of [["Groupe", false], ["Foyers", true], ["Revenu par part", true], ["Part des revenus", true], ["Part de l'impôt", true], ["Taux moyen", true]]) head.append(el("th", num ? "num" : null, h));
        const thead = el("thead");
        thead.append(head);
        const body = el("tbody");
        for (const g of groupes) {
          const tr = el("tr");
          const seuil = g.seuil != null ? `plus de ${fmt.int(g.seuil * 1000)} €` : `moins de ${fmt.int(g.plafond * 1000)} €`;
          tr.append(el("td", g.id === "haut1" ? "sub" : null, g.nom), el("td", "num", `${fmt.dec1(g.foyers / 1e6)} M`), el("td", "num", seuil),
            el("td", "num", fmt.pct(g.partRevenu)), el("td", "num", fmt.pct(g.partImpot)), el("td", "num", fmt.pct(g.tauxMoyen)));
          body.append(tr);
        }
        t.append(thead, body);
        const wrap = el("div");
        wrap.append(t, el("p", "chart-loading", `Revenus de ${year}. Revenu par part : revenu fiscal de référence divisé par le nombre de parts du foyer (1 pour une personne seule, 2 pour un couple sans enfant).`));
        return wrap;
      }
      const d = groupes.flatMap((g) => [
        { groupe: g.court, mesure: "Part des revenus", v: g.partRevenu },
        { groupe: g.court, mesure: "Part de l'impôt", v: g.partImpot },
      ]);
      return Plot.plot({
        width,
        height: 330,
        marginLeft: width < 600 ? 150 : 190,
        marginRight: 60,
        style: { fontSize: "13px" },
        fy: { label: null, domain: groupes.map((g) => g.court), tickSize: 0 },
        y: { axis: null, domain: ["Part des revenus", "Part de l'impôt"] },
        x: { axis: null, domain: [Math.min(0, ...d.map((r) => r.v)) - 2, Math.max(...d.map((r) => r.v)) + 8] },
        color: { domain: ["Part des revenus", "Part de l'impôt"], range: [MUTED, ACCENT], legend: true },
        marks: [
          Plot.barX(d, { fy: "groupe", y: "mesure", x: "v", fill: "mesure" }),
          Plot.ruleX([0], { stroke: "var(--ink)" }),
          // Étiquette à droite de la barre, ou à droite de zéro pour une valeur négative
          Plot.text(d, { fy: "groupe", y: "mesure", x: (r) => Math.max(0, r.v), text: (r) => fmt.pct(r.v), dx: 4, textAnchor: "start" }),
        ],
      });
    },
  },
  {
    id: "impots-ir-taux",
    title: "Taux marginal et taux moyen de l'impôt sur le revenu",
    subtitle: "Pour une personne seule, selon son revenu imposable annuel, d'après le barème appliqué aux revenus de l'année dernière.",
    data: GUIDE,
    source: {
      name: "Calcul La France en chiffres d'après le barème de l'impôt sur le revenu (economie.gouv.fr)",
      url: "https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mon-impot-sur-le-revenu/comment-calculer-votre-impot-dapres-le-bareme-de-limpot-sur-le-revenu",
    },
    notes: "Barème seul : sans décote (qui réduit l'impôt des petits contribuables), ni réductions et crédits d'impôt, ni contribution sur les hauts revenus. Revenu imposable : pour un salarié, environ 90 % du salaire net déclaré, après l'abattement de 10 % pour frais. Pour un couple, le revenu est divisé en deux parts : les mêmes taux s'appliquent à la moitié du revenu.",
    plot: (guide, state, width = 800) => {
      const b = bareme(guide);
      const max = 250000;
      const xs = Array.from({ length: max / 500 + 1 }, (_, i) => i * 500);
      const moyen = xs.map((x) => ({ x, v: x === 0 ? 0 : (100 * b.impot(x)) / x }));
      const marg = xs.map((x) => ({ x, v: b.marginal(x) }));
      return {
        marginLeft: 44,
        marginRight: 110,
        height: 380,
        y: { grid: true, label: null, tickFormat: (v) => `${v} %`, domain: [0, 50] },
        x: { label: null, tickFormat: (v) => `${fmt.int(v)} €`, ticks: width < 600 ? 3 : 6 },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(marg, { x: "x", y: "v", stroke: "var(--ink-2)", strokeWidth: 1.5, curve: "step-after" }),
          Plot.lineY(moyen, { x: "x", y: "v", stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.text([marg.at(-1), moyen.at(-1)], { x: "x", y: "v", text: (r, i) => (i === 0 ? "Taux marginal" : "Taux moyen"), textAnchor: "start", dx: 6, fill: (r, i) => (i === 0 ? "var(--ink-2)" : ACCENT), fontWeight: 600 }),
        ],
        bulle: { data: moyen, x: "x", y: "v", contenu: (r) => ({
          titre: `Revenu imposable : ${fmt.int(r.x)} €`,
          lignes: [
            { nom: "Impôt", valeurs: [`${fmt.int(b.impot(r.x))} €`], fort: true },
            { nom: "Taux moyen", couleur: ACCENT, valeurs: [pc1(r.v)] },
            { nom: "Taux marginal", couleur: "var(--ink-2)", valeurs: [pc1(b.marginal(r.x))] },
          ],
        }) },
      };
    },
  },
  {
    id: "impots-ir-evolution",
    title: "L'impôt sur le revenu et la CSG depuis 1995",
    subtitle: "Recettes en pourcentage du PIB.",
    data: [IR_CSG, PIB],
    source: {
      name: "Insee, comptes nationaux, principaux impôts par catégorie (tableau 3.217) ; PIB : Eurostat (nama_10_gdp), d'après l'Insee",
      url: "https://www.insee.fr/fr/statistiques/8988845",
    },
    notes: "Dernière année : compte provisoire de l'Insee. Impôt sur le revenu avant crédits d'impôt. La CSG a remplacé une partie des cotisations salariales en 1997-1998 puis en 2018, ce qui explique ses deux sauts.",
    plot: ([ircsg, pib]) => {
      const gdp = new Map(pib.filter((r) => r.unit === "CP_MEUR").map((r) => [r.year, r.value / 1000]));
      const years = [...new Set(ircsg.map((r) => r.year))].filter((y) => gdp.has(y));
      const v = (k, y) => ircsg.filter((r) => r.year === y && k.includes(r.impot)).reduce((a, r) => a + r.milliards_eur, 0);
      const d = [
        ...years.map((y) => ({ serie: "Impôt sur le revenu", year: y, v: (100 * v(["ir"], y)) / gdp.get(y), md: v(["ir"], y) })),
        ...years.map((y) => ({ serie: "CSG et CRDS", year: y, v: (100 * v(["csg", "crds"], y)) / gdp.get(y), md: v(["csg", "crds"], y) })),
      ];
      const fin = d.filter((r) => r.year === years.at(-1));
      return {
        marginLeft: 52,
        marginRight: 185,
        y: { grid: true, label: "% du PIB", tickFormat: (x) => `${x} %`, domain: [0, 7] },
        x: { label: null, tickFormat: fmt.year },
        color: { domain: ["Impôt sur le revenu", "CSG et CRDS"], range: [ACCENT, "#2f8f80"] },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: "v", stroke: "serie", strokeWidth: 2.5 }),
          Plot.text(fin, { x: "year", y: "v", text: (r) => `${r.serie} ${fmt.dec1(r.v)} %`, fill: "serie", textAnchor: "start", dx: 6, fontWeight: 600 }),
        ],
        bulle: { data: d.filter((r) => r.serie === "Impôt sur le revenu"), x: "year", y: "v", contenu: (r) => ({
          titre: r.year,
          colonnes: ["Part du PIB", "Montant"],
          lignes: [["Impôt sur le revenu", ACCENT], ["CSG et CRDS", "#2f8f80"]].map(([nom, couleur]) => {
            const q = d.find((p) => p.serie === nom && p.year === r.year);
            return { nom, couleur, valeurs: [pc1(q.v), fmt.md(q.md)] };
          }),
        }) },
      };
    },
  },
  {
    id: "impots-haut-distribution",
    title: "Tout en haut de l'échelle des revenus",
    subtitle: "Taux d'imposition moyen des plus aisés, selon trois sources qui ne mesurent ni les mêmes impôts, ni le même revenu, ni la même année.",
    data: [VINGTIEMES, IR_DECILES, IPP],
    source: {
      name: "Insee, comptes nationaux distribués (Insee Analyses n° 118, tableau complémentaire) ; DGFiP, impôt sur le revenu par dixième de RFR par part ; IPP, Note n° 92",
      url: "https://www.insee.fr/fr/statistiques/8974371",
    },
    notes: "Insee : tous les prélèvements (y compris TVA, impôt sur les sociétés et cotisations), en % du revenu primaire élargi plus les prestations en argent ; personnes classées par niveau de vie, par vingtième. DGFiP : impôt sur le revenu seul, en % du revenu fiscal de référence ; foyers classés par revenu par part. IPP (étude de recherche, données de 2016) : impôts directs (impôt sur le revenu, CSG, ISF, cotisations non contributives, impôt sur les sociétés des entreprises contrôlées), en % d'un « revenu économique » qui inclut les bénéfices non distribués de ces entreprises ; ni la TVA ni les impôts de production.",
    plot: ([vingt, irdec, ipp]) => {
      const v = (poste, g) => vingt.find((r) => r.poste === poste && r.vingtieme === g).milliards_eur;
      const insee = [17, 18, 19, 20].map((k) => ({
        g: `${(k - 1) * 5}–${k * 5} %`,
        t: (100 * v("prelevements", `V${k}`)) / (v("revenu_primaire_elargi", `V${k}`) + v("prestations_monetaires", `V${k}`)),
        top: k === 20,
      }));
      const nomsDgfip = { 10: "10 %", top1: "1 %", top01: "0,1 %" };
      const dgfip = ["10", "top1", "top01"].map((k) => { const r = irdec.find((x) => String(x.rang) === k); return { g: nomsDgfip[k], t: (100 * r.ir_net_moyen_par_part_k) / r.rfr_moyen_par_part_k, top: k === "top01" }; });
      const ippRows = ipp.map((r) => ({ g: `${String(r.part_foyers_pct).replace(".", ",")} %`, t: r.taux_global_pct, top: r.groupe === "top00002" }));
      const annee = (rows, k) => rows[0][k];
      const panneau = (caption, d) => ({
        caption,
        height: 300,
        marginLeft: 50,
        marginBottom: 30,
        x: { label: null, domain: d.map((r) => r.g), padding: 0.3 },
        y: { grid: true, label: null, domain: [0, 60], tickFormat: (x) => `${x} %` },
        marks: [
          Plot.barY(d, { x: "g", y: "t", fill: (r) => (r.top ? ACCENT : MUTED) }),
          Plot.text(d, { x: "g", y: "t", text: (r) => fmt.pct(r.t), dy: -8, fontWeight: 600 }),
          Plot.ruleY([0]),
        ],
      });
      return [
        panneau(`Insee · tous les prélèvements, ${annee(vingt, "year")} · rang dans l'échelle des niveaux de vie`, insee),
        panneau(`DGFiP · impôt sur le revenu seul, revenus ${annee(irdec, "year")} · les plus aisés`, dgfip),
        panneau(`IPP · impôts directs et impôt sur les sociétés, ${annee(ipp, "annee_revenus")} · les plus aisés`, ippRows),
      ];
    },
  },
  {
    id: "impots-deciles",
    title: "Combien paient les ménages, selon leur niveau de vie",
    subtitle: "Prélèvements supportés par les ménages, par dixième de niveau de vie. Revenu avant prélèvements : revenus d'activité et du patrimoine, plus pensions et allocations.",
    data: DECILES,
    source: {
      name: "Insee, comptes nationaux distribués (Insee Analyses n° 118)",
      url: "https://www.insee.fr/fr/statistiques/8974371",
    },
    notes: "D1 : les 10 % de personnes au niveau de vie le plus faible ; D10 : les 10 % au niveau de vie le plus élevé. Revenu avant prélèvements : revenus d'activité et du patrimoine (y compris les bénéfices des entreprises non distribués), plus les prestations sociales en argent (retraites, allocations chômage, familiales, logement, minima sociaux). Les services publics gratuits (santé, éducation) n'y sont pas comptés. Les impôts indirects (TVA, taxes sur l'énergie, impôts sur la production) sont attribués aux ménages qui les supportent en fin de compte.",
    controls: [{ key: "unite", options: [["pct", "% du revenu"], ["euros", "€ par unité de consommation"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 500;
      const deciles = rows.filter((r) => r.dixieme !== "ensemble");
      // Dénominateur : revenu primaire élargi + prestations sociales monétaires (retraites comprises)
      const val = (poste) => new Map(deciles.filter((r) => r.poste === poste).map((r) => [r.dixieme, r.valeur]));
      const prim = val("revenu_primaire_elargi"), prest = val("prestations_monetaires");
      const revenu = new Map([...prim].map(([dx, v]) => [dx, v + prest.get(dx)]));
      const d = POSTES_DECILES.flatMap(([poste, nom]) =>
        deciles.filter((r) => r.poste === poste).map((r) => ({ dixieme: r.dixieme, nom, euros: r.valeur, pct: (100 * r.valeur) / revenu.get(r.dixieme) })),
      );
      const k = state.unite;
      const totaux = [...revenu.keys()].map((dx) => ({ dixieme: dx, t: d.filter((r) => r.dixieme === dx).reduce((a, r) => a + r[k], 0) }));
      const f = k === "pct" ? (v) => `${fmt.int(v)} %` : (v) => `${fmt.int(v)} €`;
      // Écran étroit : étiquettes sans unité (et en milliers d'euros), l'unité est sur l'axe
      const fe = k === "pct" ? (v) => fmt.int(v) : (v) => fmt.int(v / 1000);
      return {
        marginLeft: 56,
        marginTop: 34,
        height: 420,
        x: { label: null, domain: [...revenu.keys()], padding: 0.25 },
        y: { grid: true, label: k === "pct" ? "% du revenu avant prélèvements" : etroit ? "Milliers d'€ par unité de consommation" : "€ par unité de consommation", tickFormat: etroit ? fe : f },
        color: { domain: POSTES_DECILES.map(([, n]) => n), range: COULEURS_DECILES, legend: true },
        marks: [
          Plot.barY(d, { x: "dixieme", y: k, fill: "nom", order: POSTES_DECILES.map(([, n]) => n) }),
          Plot.text(totaux, { x: "dixieme", y: "t", text: (r) => (etroit ? fe(r.t) : f(r.t)), dy: -8, fontWeight: 600, fontSize: etroit ? 10 : 12 }),
          Plot.ruleY([0]),
        ],
        bulle: { data: totaux, x: "dixieme", y: "t", contenu: ({ dixieme }) => {
          const l = d.filter((r) => r.dixieme === dixieme);
          const cellules = (r) => [pc1(r.pct), `${fmt.int(r.euros)} €`];
          const somme = (c) => l.reduce((a, r) => a + r[c], 0);
          return {
            titre: `${dixieme}${{ D1: ", niveau de vie le plus faible", D10: ", niveau de vie le plus élevé" }[dixieme] ?? ` : ${dixieme.slice(1)}e dixième`}`,
            colonnes: ["Part du revenu", "Montant"],
            lignes: l.map((r) => ({ nom: r.nom.replace(/ \(.*\)/, ""), couleur: COULEURS_DECILES[POSTES_DECILES.findIndex(([, n]) => n === r.nom)], valeurs: cellules(r) })),
            total: { nom: "Ensemble", valeurs: cellules({ pct: somme("pct"), euros: somme("euros") }) },
            note: "Part du revenu avant prélèvements. Montants par unité de consommation.",
          };
        } },
      };
    },
  },
  {
    id: "impots-administrations",
    title: "Qui reçoit les prélèvements obligatoires ?",
    subtitle: "Part de chaque catégorie d'administration dans le total des prélèvements obligatoires.",
    data: ADMINISTRATIONS,
    source: SOURCE,
    notes: "« État et organismes centraux » : l'État et les organismes qui en dépendent (opérateurs, agences). « Sécurité sociale » : régimes de retraite, assurance maladie, Unédic… La part de l'Union européenne correspond aux droits de douane et prélèvements qu'elle reçoit directement ; la contribution de la France au budget européen n'est pas un prélèvement de l'UE.",
    plot: (adm, state, width = 800) => {
      // Écran étroit : noms dans les aires plutôt qu'à droite du graphique
      const etroit = width < 600;
      const d = partsAdministrations(adm);
      const order = Object.keys(ADMINISTRATIONS_NOMS);
      const last = Math.max(...d.map((r) => r.year));
      const labels = d.filter((r) => r.year === last && r.sector !== "S212");
      return {
        marginLeft: 52,
        marginRight: etroit ? 16 : 245,
        y: { grid: true, label: null, tickFormat: (v) => `${v} %`, domain: [0, 100] },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        color: { domain: order.map((s) => ADMINISTRATIONS_NOMS[s]), range: order.map((s) => COULEURS_ADM[s]) },
        marks: [
          Plot.areaY(d, Plot.stackY({ x: "year", y: "part", fill: "nom", order: order.map((s) => ADMINISTRATIONS_NOMS[s]) })),
          Plot.text(labels, Plot.stackY({
            x: "year", y: "part", z: "nom", order: order.map((s) => ADMINISTRATIONS_NOMS[s]),
            text: (r) => `${r.nom} : ${fmt.int(r.part)} %`, textAnchor: etroit ? "end" : "start", dx: etroit ? -10 : 6,
            fill: (r) => (etroit ? "#fff" : COULEURS_ADM[r.sector]), fontWeight: 600,
          })),
          Plot.ruleY([0]),
        ],
        bulle: { data: d.filter((r) => r.sector === order[0]), x: "year", y: () => 50, point: false, contenu: ({ year }) => {
          const l = order.map((s) => d.find((r) => r.sector === s && r.year === year)).filter(Boolean);
          return {
            titre: annee(l[0]),
            colonnes: ["Part", "Montant"],
            lignes: l.map((r) => ({ nom: r.nom, couleur: COULEURS_ADM[r.sector], valeurs: [pc1(r.part), fmt.md(r.value / 1000)] })),
            total: { nom: "Ensemble", valeurs: [pc1(100), fmt.md(l.reduce((a, r) => a + r.value, 0) / 1000)] },
          };
        } },
      };
    },
  },
];
