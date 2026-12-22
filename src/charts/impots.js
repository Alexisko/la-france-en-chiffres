// Graphiques de la page « Impôts et prélèvements obligatoires ».
// Chaque graphique : métadonnées (titre, source, notes) + fonction plot(rows) qui
// renvoie les options d'Observable Plot. Les données viennent d'un CSV dans /public/data.
import * as Plot from "@observablehq/plot";
import { fmt } from "./format.js";
import { drawTable } from "./treemap.js";
import { PAYS, deflateur } from "./depenses-publiques.js";

const TOTAUX = "/data/impots/prelevements-totaux.csv";
const STRUCTURE = "/data/impots/structure.csv";
const ADMINISTRATIONS = "/data/impots/administrations.csv";
const PIB = "/data/depenses-publiques/pib.csv";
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
          Plot.tip(d, Plot.pointerX({ x: "year", y: "constant", title: (r) => `${r.year}\n${fmt.md(r.constant)} en euros de ${base}\n${fmt.md(r.courant)} en euros courants` })),
        ],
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
          Plot.tip(d, Plot.pointerX({ x: "year", y: "value", title: (r) => `${r.year}\n${fmt.pct(r.value)} du PIB` })),
        ],
      };
    },
  },
  {
    id: "impots-europe",
    title: "La France parmi les pays européens",
    subtitle: "Prélèvements obligatoires en pourcentage du PIB, dernière année disponible.",
    data: TOTAUX,
    source: SOURCE,
    notes: "Le chiffre de l'Irlande est faible en partie parce que son PIB est gonflé par les multinationales qui y sont domiciliées. Les pays où la protection sociale passe davantage par des assurances privées ou des fonds de pension obligatoires gérés hors des administrations publiques ont mécaniquement des prélèvements plus faibles. Certaines valeurs sont provisoires.",
    plot: (rows) => {
      const y = Math.max(...rows.filter((r) => r.geo === "FR" && r.unit === "PC_GDP").map((r) => r.year));
      const d = rows
        .filter((r) => r.unit === "PC_GDP" && r.year === y)
        .map((r) => ({ ...r, pays: PAYS[r.geo] ?? r.geo }));
      const color = (r) => (r.geo === "FR" ? ACCENT : r.geo === "EU27_2020" ? "var(--ink-2)" : MUTED);
      return {
        marginLeft: 150,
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
    data: [STRUCTURE, POPULATION],
    source: {
      name: "Eurostat, principaux agrégats fiscaux des administrations publiques (gov_10a_taxag), d'après l'Insee ; Insee, estimations de population (par habitant)",
      url: URL_TAXAG,
    },
    notes: "Catégories du système européen de comptes (SEC 2010). La CSG et la CRDS y sont des impôts sur le revenu, pas des cotisations sociales. Les montants non recouvrables, déduits du total, ne sont pas représentés. Par habitant : population moyenne de l'année.",
    controls: [
      { key: "vue", options: [["barres", "Graphique"], ["tableau", "Tableau"]] },
      { key: "unite", options: [["md", "Md€"], ["hab", "€ par habitant"]] },
    ],
    render: ([structure, pop], { width, state }) => {
      const y = Math.max(...structure.map((r) => r.year));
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
          .map((r) => ({ nom: CATEGORIES_COURT[r.categorie], v: conv(r.value), complet: CATEGORIES[r.categorie] }));
        const head = el("div", "bars-group-head");
        const sw = el("i", "tm-swatch");
        sw.style.background = COULEURS[g];
        head.append(sw, el("strong", null, GROUPES[g]), ` · ${format(conv(sum(g)))} · ${fmt.int((100 * sum(g)) / total)} % du total`);
        const svg = Plot.plot({
          width,
          height: 12 + rows.length * 28,
          marginLeft: width < 600 ? 150 : 230,
          marginRight: 70,
          marginTop: 4,
          marginBottom: 4,
          style: { fontSize: "13px" },
          x: { axis: null, domain: [0, max] },
          y: { label: null, tickSize: 0, domain: rows.map((r) => r.nom), padding: 0.25 },
          marks: [
            Plot.barX(rows, { y: "nom", x: "v", fill: COULEURS[g] }),
            Plot.text(rows, { y: "nom", x: "v", text: (r) => format(r.v), dx: 4, textAnchor: "start" }),
            Plot.tip(rows, Plot.pointerY({ y: "nom", x: "v", title: (r) => `${r.complet}\n${format(r.v)} · ${fmt.pct((100 * r.v) / conv(total))} des prélèvements` })),
          ],
        });
        wrap.append(head, svg);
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
    notes: "Les sauts de 1998 et de 2018 entre cotisations des salariés et impôts sur le revenu correspondent au remplacement de cotisations salariales par de la CSG. Survolez le graphique pour lire les valeurs d'une année.",
    plot: ([structure, pib]) => {
      const d = panneauxPib(structure, pib);
      const last = Math.max(...d.map((r) => r.year));
      const fin = d.filter((r) => r.year === last).sort((a, b) => a.value - b.value);
      // Étiquettes en bout de ligne, écartées pour ne pas se chevaucher
      const ecart = 0.42;
      fin.forEach((r, i) => (r.ly = i === 0 ? r.value : Math.max(r.value, fin[i - 1].ly + ecart)));
      const max = Math.max(...d.map((r) => r.value));
      return {
        marginLeft: 44,
        marginRight: 215,
        height: 480,
        y: { grid: true, label: "% du PIB", tickFormat: (v) => `${v} %`, domain: [0, Math.ceil(max + 0.5)] },
        x: { label: null, tickFormat: fmt.year },
        color: { domain: PANNEAUX.map(([p]) => p), range: COULEURS_PANNEAUX },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: "value", stroke: "panneau", strokeWidth: 2 }),
          Plot.dot(fin, { x: "year", y: "value", fill: "panneau", r: 3 }),
          Plot.text(fin, { x: "year", y: "ly", text: (r) => `${COURT_PANNEAUX[r.panneau] ?? r.panneau} ${fmt.dec1(r.value)} %`, fill: "panneau", textAnchor: "start", dx: 8, fontSize: 12 }),
          Plot.tip(d, Plot.pointer({ x: "year", y: "value", stroke: "panneau", title: (r) => `${r.panneau}\n${r.year} : ${fmt.pct(r.value)} du PIB` })),
        ],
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
    plot: (adm) => {
      const d = partsAdministrations(adm);
      const order = Object.keys(ADMINISTRATIONS_NOMS);
      const last = Math.max(...d.map((r) => r.year));
      const labels = d.filter((r) => r.year === last && r.sector !== "S212");
      return {
        marginLeft: 44,
        marginRight: 150,
        y: { grid: true, label: null, tickFormat: (v) => `${v} %`, domain: [0, 100] },
        x: { label: null, tickFormat: fmt.year },
        color: { domain: order.map((s) => ADMINISTRATIONS_NOMS[s]), range: order.map((s) => COULEURS_ADM[s]) },
        marks: [
          Plot.areaY(d, Plot.stackY({ x: "year", y: "part", fill: "nom", order: order.map((s) => ADMINISTRATIONS_NOMS[s]) })),
          Plot.text(labels, Plot.stackY({
            x: "year", y: "part", z: "nom", order: order.map((s) => ADMINISTRATIONS_NOMS[s]),
            text: (r) => `${r.nom} : ${fmt.int(r.part)} %`, textAnchor: "start", dx: 6, fill: (r) => COULEURS_ADM[r.sector], fontWeight: 600,
          })),
          Plot.ruleY([0]),
          Plot.tip(d, Plot.pointerX(Plot.stackY({
            x: "year", y: "part", z: "nom", order: order.map((s) => ADMINISTRATIONS_NOMS[s]),
            title: (r) => `${r.year} · ${r.nom}\n${fmt.pct(r.part)} des prélèvements\n${fmt.md(r.value / 1000)}`,
          }))),
        ],
      };
    },
  },
];
