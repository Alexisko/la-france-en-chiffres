// Graphiques de la page « Dépenses publiques ».
// Chaque graphique : métadonnées (titre, source, notes) + fonction plot(rows) qui
// renvoie les options d'Observable Plot. Les données viennent d'un CSV dans /public/data.
import * as Plot from "@observablehq/plot";
import { fmt } from "./format.js";
import { drawTreemap, drawTable } from "./treemap.js";
import { reperes, brancherBulle } from "./bulle.js";

const DATA = "/data/depenses-publiques/cofog.csv";
const DETAIL = "/data/depenses-publiques/cofog-detail.csv";
const GROUPES = "/data/depenses-publiques/cofog-groupes.csv";
const TOTALES = "/data/depenses-publiques/depenses-totales.csv";
const PIB = "/data/depenses-publiques/pib.csv";
const POPULATION = "/data/population/population-france.csv";
const SOURCE = {
  name: "Eurostat, dépenses des administrations publiques par fonction (gov_10a_exp), d'après l'Insee",
  url: "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table",
};
// Dépense totale : jeu de données principal, mis à jour en avril et octobre (plus récent que gov_10a_exp)
const SOURCE_TOTAL = {
  name: "Eurostat, principaux agrégats des administrations publiques (gov_10a_main), d'après l'Insee",
  url: "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_main/default/table",
};
const SOURCE_FN_PIB = {
  name: "Eurostat, dépenses des administrations publiques par fonction (gov_10a_exp) et PIB (nama_10_gdp), d'après l'Insee",
  url: "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table",
};
const SOURCE_CONSTANT = {
  name: "Eurostat, principaux agrégats des administrations publiques (gov_10a_main) et PIB (nama_10_gdp), d'après l'Insee",
  url: "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_main/default/table",
};

export const FONCTIONS = {
  GF10: "Protection sociale",
  GF07: "Santé",
  GF01: "Services généraux (dont intérêts de la dette)",
  GF04: "Affaires économiques",
  GF09: "Enseignement",
  GF02: "Défense",
  GF03: "Ordre et sécurité publics",
  GF08: "Loisirs, culture et culte",
  GF06: "Logement et équipements collectifs",
  GF05: "Protection de l'environnement",
};

// Couleur de chaque grande fonction (treemap)
export const COULEURS = {
  GF10: "#3f6fc9", GF07: "#c9574d", GF01: "#6b6f78", GF04: "#c98a1e", GF09: "#7c6fd0",
  GF02: "#3c8a46", GF03: "#b24a76", GF08: "#2f8f80", GF06: "#8a6a4a", GF05: "#5f9a3c",
};

// Sous-fonctions (groupes COFOG), libellés courts en français
export const SOUS_FONCTIONS = {
  GF0101: "Pouvoirs publics, finances et affaires étrangères", GF0102: "Aide au développement",
  GF0103: "Services généraux de l'administration", GF0104: "Recherche fondamentale",
  GF0105: "R&D services généraux", GF0106: "Autres services généraux", GF0107: "Intérêts de la dette",
  GF0108: "Transferts entre administrations",
  GF0201: "Défense militaire", GF0202: "Défense civile", GF0203: "Aide militaire à l'étranger",
  GF0204: "R&D défense", GF0205: "Autres dépenses de défense",
  GF0301: "Police et gendarmerie", GF0302: "Pompiers et secours", GF0303: "Justice (tribunaux)",
  GF0304: "Prisons", GF0305: "R&D sécurité", GF0306: "Autres dépenses de sécurité",
  GF0401: "Économie générale, commerce et emploi", GF0402: "Agriculture, forêt et pêche", GF0403: "Énergie",
  GF0404: "Industrie et construction", GF0405: "Transports", GF0406: "Communications",
  GF0407: "Autres secteurs (tourisme, commerce…)", GF0408: "Recherche appliquée", GF0409: "Autres affaires économiques",
  GF0501: "Gestion des déchets", GF0502: "Eaux usées", GF0503: "Lutte contre la pollution",
  GF0504: "Biodiversité et paysages", GF0505: "R&D environnement", GF0506: "Autres dépenses d'environnement",
  GF0601: "Logement", GF0602: "Aménagement urbain et rural", GF0603: "Eau potable", GF0604: "Éclairage public",
  GF0605: "R&D logement", GF0606: "Autres équipements collectifs",
  GF0701: "Médicaments et matériel médical", GF0702: "Soins de ville", GF0703: "Hôpitaux", GF0704: "Santé publique",
  GF0705: "R&D santé", GF0706: "Autres dépenses de santé",
  GF0801: "Sports et loisirs", GF0802: "Culture", GF0803: "Audiovisuel et édition", GF0804: "Cultes et vie associative",
  GF0805: "R&D culture", GF0806: "Autres loisirs et culture",
  GF0901: "Maternelle et primaire", GF0902: "Collèges et lycées", GF0903: "Post-bac non supérieur",
  GF0904: "Enseignement supérieur", GF0905: "Enseignement sans niveau défini",
  GF0906: "Services annexes (cantine, transport scolaire…)", GF0907: "R&D enseignement", GF0908: "Autres dépenses d'enseignement",
  GF1001: "Maladie et invalidité", GF1002: "Vieillesse (retraites, dépendance…)", GF1003: "Survivants (pensions de réversion)",
  GF1004: "Famille et enfants", GF1005: "Chômage", GF1006: "Aides au logement",
  GF1007: "Exclusion sociale (RSA, minima sociaux…)", GF1008: "R&D protection sociale", GF1009: "Autres prestations sociales",
};

// Libellés plus courts pour les bandeaux du treemap
const FONCTIONS_COURT = { GF01: "Services généraux", GF03: "Ordre et sécurité", GF06: "Logement, équipements", GF08: "Culture, loisirs", GF05: "Environnement" };

export const PAYS = {
  FR: "France", DE: "Allemagne", IT: "Italie", ES: "Espagne", NL: "Pays-Bas", BE: "Belgique",
  AT: "Autriche", FI: "Finlande", DK: "Danemark", SE: "Suède", PL: "Pologne", PT: "Portugal",
  IE: "Irlande", EL: "Grèce", CZ: "Tchéquie", EU27_2020: "Union européenne (27)",
};

const fr = (rows, unit, cofog) =>
  rows.filter((d) => d.geo === "FR" && d.unit === unit && d.cofog === cofog);
const lastYear = (rows) => Math.max(...rows.map((d) => d.year));
const niceMax = (v, step) => Math.ceil((v * 1.08) / step) * step;

// Déflateur du PIB (base 100 = dernière année) : { annee: indice }, et l'année de base
export function deflateur(pib) {
  const rows = pib.filter((r) => r.unit.startsWith("DEFLATEUR_"));
  return { base: +rows[0].unit.slice("DEFLATEUR_".length), index: new Map(rows.map((r) => [r.year, r.value])) };
}

// Dépense par fonction en % du PIB, recalculée avec le PIB le plus récent (pib.csv) : la colonne
// PC_GDP de gov_10a_exp peut reposer sur un PIB plus ancien et différer de la dépense totale (gov_10a_main).
export function partDuPib(cofog, pib) {
  const gdp = new Map(pib.filter((r) => r.unit === "CP_MEUR").map((r) => [r.year, r.value]));
  return cofog
    .filter((r) => r.geo === "FR" && r.unit === "MIO_EUR" && gdp.has(r.year))
    .map((r) => ({ cofog: r.cofog, year: r.year, status: r.status, value: (100 * r.value) / gdp.get(r.year), md: r.value / 1000 }));
}

// Dépense totale de la France en Md€ courants et en Md€ constants (euros de l'année de base du déflateur)
export function totalConstant(totales, pib) {
  const { base, index } = deflateur(pib);
  const rows = totales
    .filter((r) => r.geo === "FR" && r.unit === "MIO_EUR" && index.has(r.year))
    .map((r) => ({ year: r.year, status: r.status, courant: r.value / 1000, constant: (r.value / 1000) * (100 / index.get(r.year)) }));
  return { base, rows };
}

// Mots-clés de recherche de l'explorateur, pour les mots courants absents des libellés
const MOTS_CLES = {
  GF0107: "dette", GF0201: "armée militaires", GF0301: "policiers gendarmes", GF0303: "tribunaux magistrats",
  GF0405: "routes trains SNCF transports en commun", GF0703: "hôpital", GF0702: "médecins généralistes",
  GF0901: "école écoles", GF0902: "secondaire", GF0904: "université universités", GF1001: "arrêts maladie handicap",
  GF1002: "retraite pensions", GF1004: "allocations familiales crèches", GF1005: "emploi indemnisation",
  GF1006: "APL", GF1007: "pauvreté",
};

// Options du sélecteur de l'explorateur : une liste par grande fonction (la fonction entière,
// puis ses sous-fonctions qui ont des dépenses)
function optionsFonctions(groupes) {
  const avecDepense = new Set(groupes.filter((r) => r.value > 0).map((r) => r.cofog));
  return Object.entries(FONCTIONS).map(([code, label]) => ({
    label,
    options: [
      [code, `${label.replace(/ \(.*\)/, "")} : toute la fonction`],
      ...Object.keys(SOUS_FONCTIONS)
        .filter((g) => g.startsWith(code) && avecDepense.has(g))
        .map((g) => [g, SOUS_FONCTIONS[g], MOTS_CLES[g]]),
    ],
  }));
}

// Montants : Md€ au-dessus de 1 Md€, M€ en dessous ; parts : une décimale, deux sous 1 %
const nf = (d) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const montant = (md) => (md >= 100 ? `${nf(0).format(md)} Md€` : md >= 1 ? `${nf(1).format(md)} Md€` : `${nf(0).format(md * 1000)} M€`);
const part = (p) => `${nf(p >= 1 ? 1 : 2).format(p)} %`;
const signe = (x, f) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${f(Math.abs(x))}`;

// Bulles : « 2025 (provisoire) » et parts à une décimale, pour que les colonnes s'alignent
const annee = (r) => `${r.year}${r.status === "p" ? " (provisoire)" : ""}`;
const pc1 = (v) => `${fmt.dec1(v)} %`;

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

const ACCENT = "var(--accent)";
const MUTED = "var(--muted-mark)";

export const charts = [
  {
    id: "depenses-publiques-total",
    title: "Dépenses publiques totales, corrigées de l'inflation",
    subtitle: "Dépenses de l'ensemble des administrations publiques (État, sécurité sociale, collectivités locales), en milliards d'euros constants de la dernière année.",
    data: [TOTALES, PIB],
    source: SOURCE_CONSTANT,
    notes: "L'inflation est corrigée par l'indice des prix du PIB (déflateur), qui suit les prix de l'ensemble de la production et pas seulement ceux de la consommation. Les dernières années sont provisoires.",
    plot: ([totales, pib]) => {
      const { base, rows: d } = totalConstant(totales, pib);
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
    id: "depenses-publiques-pib",
    title: "Dépenses publiques en part du PIB",
    subtitle: "Dépenses de l'ensemble des administrations publiques, en pourcentage du produit intérieur brut.",
    data: TOTALES,
    source: SOURCE_TOTAL,
    notes: "Le pic de 2020 reflète à la fois la hausse des dépenses liées au Covid-19 (chômage partiel, fonds de solidarité) et la chute du PIB.",
    plot: (rows) => {
      const d = rows.filter((r) => r.geo === "FR" && r.unit === "PC_GDP");
      const euros = new Map(rows.filter((r) => r.geo === "FR" && r.unit === "MIO_EUR").map((r) => [r.year, r.value]));
      const peak = d.reduce((a, b) => (b.value > a.value ? b : a));
      return {
        marginLeft: 50,
        y: { grid: true, label: null, tickFormat: fmt.pct, domain: [0, 65] },
        x: { label: null, tickFormat: fmt.year },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: "value", stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.dot([peak, d.at(-1)], { x: "year", y: "value", fill: ACCENT, r: 4 }),
          Plot.text([peak], { x: "year", y: "value", text: (r) => `${r.year} : ${fmt.pct(r.value)}`, dy: -14 }),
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
    id: "depenses-publiques-europe",
    title: "La France parmi les pays européens",
    subtitle: "Dépenses publiques en pourcentage du PIB, dernière année disponible.",
    data: TOTALES,
    source: SOURCE_TOTAL,
    notes: "Le chiffre de l'Irlande est faible en partie parce que son PIB est gonflé par les multinationales qui y sont domiciliées. Certaines valeurs sont provisoires.",
    plot: (rows) => {
      const y = lastYear(rows.filter((r) => r.geo === "FR" && r.unit === "PC_GDP"));
      const d = rows
        .filter((r) => r.unit === "PC_GDP" && r.year === y)
        .map((r) => ({ ...r, pays: PAYS[r.geo] ?? r.geo }));
      const color = (r) => (r.geo === "FR" ? ACCENT : r.geo === "EU27_2020" ? "var(--ink-2)" : MUTED);
      return {
        marginLeft: 150,
        marginRight: 50,
        x: { label: null, axis: null, domain: [0, Math.max(65, ...d.map((r) => r.value))] },
        y: { label: null, domain: d.sort((a, b) => b.value - a.value).map((r) => r.pays) },
        marks: [
          Plot.barX(d, { y: "pays", x: "value", fill: color }),
          Plot.text(d, { y: "pays", x: "value", text: (r) => fmt.pct(r.value), dx: 4, textAnchor: "start" }),
        ],
      };
    },
  },
  {
    id: "depenses-publiques-treemap",
    title: "À quoi servent les dépenses publiques ?",
    subtitle: "Dépenses de l'ensemble des administrations publiques par fonction et sous-fonction. La surface de chaque rectangle est proportionnelle à la dépense.",
    data: [DETAIL, POPULATION],
    wide: true,
    source: {
      name: "Eurostat, dépenses des administrations publiques par fonction (gov_10a_exp), d'après l'Insee ; Insee, estimations de population (par habitant)",
      url: "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table",
    },
    notes: "Classification internationale des fonctions des administrations publiques (CFAP / COFOG). Par habitant : population moyenne de l'année (moyenne des 1er janvier). Valeurs provisoires.",
    controls: [
      { key: "vue", options: [["treemap", "Treemap"], ["tableau", "Tableau"]] },
      { key: "unite", options: [["md", "Md€"], ["hab", "€ par habitant"]] },
    ],
    render: ([detail, pop], { width, state }) => {
      const y = Math.max(...detail.map((r) => r.year));
      const p0 = pop.find((r) => r.year === y)?.population_1er_janvier;
      const p1 = pop.find((r) => r.year === y + 1)?.population_1er_janvier ?? p0;
      const population = (p0 + p1) / 2;
      const groups = detail.filter((r) => r.parent === "TOTAL");
      const total = groups.reduce((a, r) => a + r.value, 0);
      const tree = {
        name: "Total",
        children: groups.map((g) => ({
          name: state.vue === "treemap" ? FONCTIONS_COURT[g.cofog] ?? FONCTIONS[g.cofog].replace(/ \(.*\)/, "") : FONCTIONS[g.cofog],
          color: COULEURS[g.cofog],
          children: detail
            .filter((r) => r.parent === g.cofog && r.value > 0)
            .map((r) => ({ name: SOUS_FONCTIONS[r.cofog] ?? r.cofog, value: r.value })),
        })),
      };
      const format =
        state.unite === "hab"
          ? (v) => `${fmt.int((v * 1e6) / population)} €`
          : (v) => (v >= 9950 ? fmt.md(v / 1000) : `${fmt.dec1(v / 1000)} Md€`);
      return state.vue === "tableau"
        ? drawTable(tree, { format, total, unitLabel: state.unite === "hab" ? `€ par habitant (${y})` : `Md€ (${y})` })
        : drawTreemap(tree, { width, format, total });
    },
  },
  {
    id: "depenses-publiques-fonctions-evolution",
    title: "Comment les dépenses ont évolué, fonction par fonction",
    subtitle: "Dépenses publiques par grande fonction, en pourcentage du PIB. Chaque panneau a sa propre échelle.",
    data: [DATA, PIB],
    source: SOURCE_FN_PIB,
    notes: "Les échelles diffèrent d'un panneau à l'autre pour rendre visibles les évolutions des petites fonctions : comparez les tendances, pas les hauteurs.",
    // Petits multiples : plot() renvoie une liste de graphiques, affichés en grille.
    plot: ([rows, pib]) => {
      const d = partDuPib(rows, pib).filter((r) => r.cofog in FONCTIONS);
      return Object.entries(FONCTIONS).map(([code, fonction]) => {
        const s = d.filter((r) => r.cofog === code);
        const max = Math.max(...s.map((r) => r.value));
        return {
          caption: fonction,
          height: 150,
          marginLeft: 40,
          marginRight: 16,
          x: { label: null, tickFormat: fmt.year, ticks: 3 },
          y: { label: null, grid: true, ticks: 3, domain: [0, Math.ceil(max * 1.15)], tickFormat: fmt.pct },
          marks: [
            Plot.ruleY([0]),
            Plot.lineY(s, { x: "year", y: "value", stroke: ACCENT, strokeWidth: 2 }),
            Plot.dot(s.slice(-1), { x: "year", y: "value", fill: ACCENT, r: 3 }),
            Plot.text(s.slice(-1), { x: "year", y: "value", text: (r) => `${fmt.dec1(r.value)} %`, dy: -12, textAnchor: "end", fontSize: 11 }),
          ],
          bulle: { data: s, x: "year", y: "value", contenu: (r) => ({
            titre: `${fonction.replace(/ \(.*\)/, "")}, ${annee(r)}`,
            lignes: [
              { nom: "Part du PIB", valeurs: [pc1(r.value)], fort: true },
              { nom: "Montant, en euros courants", valeurs: [montant(r.md)] },
            ],
          }) },
        };
      });
    },
  },
  {
    id: "depenses-publiques-explorateur",
    title: "Explorer une fonction ou une sous-fonction",
    subtitle: "Dépenses de l'ensemble des administrations publiques pour la fonction ou la sous-fonction choisie, depuis 1995.",
    data: [DATA, GROUPES, PIB],
    source: SOURCE_FN_PIB,
    notes: "Euros constants : corrigés par l'indice des prix du PIB. L'axe part de zéro dans les trois vues. Le contenu d'une sous-fonction peut changer quand les règles de classement évoluent. Les dernières années sont provisoires.",
    controls: [
      { key: "fonction", type: "search", label: "Fonction", placeholder: "Rechercher : retraites, hôpitaux, police…", options: ([, groupes]) => optionsFonctions(groupes) },
      { key: "unite", options: [["constant", "Md€ constants"], ["pib", "% du PIB"], ["part", "% de la dépense"]] },
    ],
    render: ([cofog, groupes, pib], { width, state }) => {
      const code = state.fonction;
      const nom = SOUS_FONCTIONS[code] ?? FONCTIONS[code];
      const brut = code.length === 4 ? fr(cofog, "MIO_EUR", code) : groupes.filter((r) => r.cofog === code);
      const total = new Map(fr(cofog, "MIO_EUR", "TOTAL").map((r) => [r.year, r.value]));
      const gdp = new Map(pib.filter((r) => r.unit === "CP_MEUR").map((r) => [r.year, r.value]));
      const { base, index } = deflateur(pib);
      const vues = {
        constant: { f: (r) => ((r.value / 1000) * 100) / index.get(r.year), fmt: montant, unite: `Md€ de ${base}`, ok: (r) => index.has(r.year) },
        pib: { f: (r) => (100 * r.value) / gdp.get(r.year), fmt: part, unite: "% du PIB", ok: (r) => gdp.has(r.year) },
        part: { f: (r) => (100 * r.value) / total.get(r.year), fmt: part, unite: "% de la dépense publique", ok: (r) => total.has(r.year) },
      };
      const vue = vues[state.unite];
      const d = brut
        .filter((r) => r.value != null && vue.ok(r))
        .sort((a, b) => a.year - b.year)
        .map((r) => ({ year: r.year, v: vue.f(r), md: r.value / 1000, value: r.value, status: r.status }));

      const wrap = el("div", "explorer");
      if (d.length < 2) {
        wrap.append(el("p", "chart-loading", "Pas de données pour cette sous-fonction."));
        return wrap;
      }
      const [a, b] = [d[0], d.at(-1)];
      const max = Math.max(...d.map((r) => r.v));
      const svg = Plot.plot({
        width,
        height: Math.min(400, Math.max(280, width * 0.5)),
        marginLeft: 48,
        marginTop: 28,
        style: { fontSize: "13px" },
        y: { grid: true, label: vue.unite, tickFormat: (v) => nf(max >= 5 ? 0 : max >= 0.5 ? 1 : 2).format(v), domain: [0, max * 1.15], ticks: 5, tickSize: 0 },
        x: { label: null, tickFormat: fmt.year, tickSize: 0 },
        marks: [
          Plot.ruleY([0]),
          Plot.areaY(d, { x: "year", y: "v", fill: ACCENT, fillOpacity: 0.08 }),
          Plot.lineY(d, { x: "year", y: "v", stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.dot([a, b], { x: "year", y: "v", fill: ACCENT, r: 4 }),
          Plot.text([a], { x: "year", y: "v", text: (r) => vue.fmt(r.v), dy: -14, textAnchor: "start" }),
          Plot.text([b], { x: "year", y: "v", text: (r) => vue.fmt(r.v), dy: -14, textAnchor: "end", fontWeight: 600 }),
          ...reperes({ data: d, x: "year", y: "v" }),
        ],
      });

      // Résumé : évolution sur la période, et poids dans la dépense publique la dernière année
      const poids = (100 * b.md * 1000) / total.get(b.year);
      const evol = state.unite === "constant"
        ? `soit ${signe((100 * (b.v - a.v)) / a.v, (x) => `${nf(0).format(x)} %`)} en euros constants`
        : `soit ${signe(b.v - a.v, (x) => `${nf(x >= 1 ? 1 : 2).format(x)} point${Math.round(x * 10) >= 20 ? "s" : ""}`)}`;
      const resume = el("p", "explorer-resume");
      resume.append(
        el("strong", null, nom),
        ` : ${vue.fmt(a.v)} en ${a.year}, ${vue.fmt(b.v)} en ${b.year}, ${evol}. `,
        `En ${b.year}, ${code.length === 4 ? "cette fonction" : "cette sous-fonction"} représentait ${part(poids)} de la dépense publique.`,
      );
      const zone = el("div", "explorer-plot");
      zone.append(svg);
      wrap.append(resume, zone);

      // Bulle : la même année dans toutes les unités, celle du graphique en gras
      const unites = { constant: `En euros de ${base}`, pib: "Part du PIB", part: "Part de la dépense publique" };
      brancherBulle(zone, svg, {
        contenu: (r) => {
          const lignes = Object.entries(unites).filter(([k]) => vues[k].ok(r))
            .map(([k, nom]) => ({ nom, valeurs: [vues[k].fmt(vues[k].f(r))], fort: k === state.unite }));
          lignes.splice(1, 0, { nom: "En euros courants", valeurs: [montant(r.md)] });
          return { titre: annee(r), lignes };
        },
      });
      return wrap;
    },
  },
];
