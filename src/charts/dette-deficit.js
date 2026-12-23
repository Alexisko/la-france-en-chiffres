// Graphiques de la page « Dette et déficit ».
// Chaque graphique : métadonnées (titre, source, notes) + fonction plot(rows) qui
// renvoie les options d'Observable Plot. Les données viennent d'un CSV dans /public/data.
import * as Plot from "@observablehq/plot";
import { fmt } from "./format.js";
import { PAYS, deflateur } from "./depenses-publiques.js";

const DIR = "/data/dette-deficit";
const SOLDE = `${DIR}/solde.csv`;
const DETTE = `${DIR}/dette.csv`;
const TRIMESTRES = `${DIR}/dette-trimestrielle.csv`;
const COMPTE = `${DIR}/compte.csv`;
const EUROPE = `${DIR}/europe.csv`;
const TAUX = `${DIR}/taux.csv`;
const DETENTEURS = `${DIR}/detenteurs.csv`;
const DETENTEURS_EUROPE = `${DIR}/detenteurs-europe.csv`;
const PIB = "/data/depenses-publiques/pib.csv";

const INSEE = "https://www.insee.fr/fr/statistiques/8988843";
const eurostatUrl = (d) => `https://ec.europa.eu/eurostat/databrowser/view/${d}/default/table`;
const SOURCE_EDP = {
  name: "Eurostat, dette et déficit publics (gov_10dd_edpt1), d'après les instituts statistiques nationaux",
  url: eurostatUrl("gov_10dd_edpt1"),
};

const ACCENT = "var(--accent)";
const MUTED = "var(--muted-mark)";
const ROUGE = "#c0504d";

export const SECTEURS = {
  S1311: "État et organismes centraux",
  S1314: "Sécurité sociale",
  S1313: "Collectivités locales",
};
const COULEURS_SECTEURS = ["#1f4e9c", "#2f8f80", "#c98a1e"];

export const DETENTEURS_NOMS = {
  S2: "Non-résidents (investisseurs étrangers)",
  S122_S123: "Banques françaises",
  S121: "Banque de France",
  "S124-S129": "Assureurs, fonds et autres sociétés financières",
  S11_S14_S15: "Ménages, entreprises et associations",
};
const DETENTEURS_COURT = {
  S2: "Non-résidents",
  S122_S123: "Banques françaises",
  S121: "Banque de France",
  "S124-S129": "Assureurs, fonds…",
  S11_S14_S15: "Ménages, entreprises",
};
const COULEURS_DETENTEURS = ["#1f4e9c", "#2f8f80", "#7c6fd0", "#c98a1e", "#8a6a4a"];

// Nombre avec son signe (« +2,1 », « −3,4 »)
export const signe = (x) => {
  const v = Math.round(Math.abs(x) * 10) / 10; // arrondi symétrique : −0,15 donne −0,2, comme les autres formats
  return `${v === 0 ? "" : x > 0 ? "+" : "−"}${fmt.dec1(v)}`;
};
const soldePct = (v) => `${signe(v)} %`;

// Mises en forme des bulles : une décimale partout, pour que les colonnes s'alignent
const pc1 = (v) => `${fmt.dec1(v)} %`;
const md1 = (v) => `${fmt.dec1(v)} Md€`;
const mdSigne = (v) => `${signe(v)} Md€`;
const taux1 = (v) => `${signe(v).replace("+", "")} %`;
const PART_MONTANT = ["Part du PIB", "Montant"];

// Solde de la France en % du PIB (Insee, tableau 3.106)
export const soldePib = (rows) => rows.map((r) => ({ ...r, pct: (100 * r.milliards_eur) / r.pib_milliards_eur }));

// PIB en milliards d'euros par année
export const pibMd = (pib) => new Map(pib.filter((r) => r.unit === "CP_MEUR").map((r) => [r.year, r.value / 1000]));

// Dette en milliards d'euros constants (euros de l'année de base du déflateur)
export function detteConstante(dette, pib) {
  const { base, index } = deflateur(pib);
  return {
    base,
    rows: dette.filter((r) => r.secteur === "S13" && index.has(r.year))
      .map((r) => ({ year: r.year, courant: r.milliards_eur, constant: r.milliards_eur * (100 / index.get(r.year)) })),
  };
}

// Pourquoi le ratio dette/PIB varie : pour chaque année, en points de PIB,
//   Δ(dette/PIB) = déficit hors intérêts + intérêts + effet de la croissance du PIB + autres facteurs
// Effet de la croissance : dette de l'année précédente rapportée au nouveau PIB, moins l'ancien ratio.
export const FACTEURS = {
  primaire: "Déficit hors intérêts",
  interets: "Intérêts de la dette",
  croissance: "Croissance du PIB en valeur",
  autres: "Autres facteurs",
};
const COULEURS_FACTEURS = ["#c0504d", "#e0a03a", "#2f8f80", "#b9c1cc"];
export function decomposition(compte, dette, pib) {
  const gdp = pibMd(pib);
  const d = new Map(dette.filter((r) => r.secteur === "S13").map((r) => [r.year, r.milliards_eur]));
  const c = new Map(compte.map((r) => [`${r.na_item}|${r.year}`, r.value / 1000]));
  return [...gdp.keys()].filter((y) => gdp.has(y - 1) && d.has(y) && d.has(y - 1) && c.has(`B9|${y}`)).sort((a, b) => a - b).map((year) => {
    const y1 = gdp.get(year), y0 = gdp.get(year - 1);
    const variation = 100 * (d.get(year) / y1 - d.get(year - 1) / y0);
    const interets = (100 * c.get(`D41PAY|${year}`)) / y1;
    const primaire = (-100 * c.get(`B9|${year}`)) / y1 - interets;
    const croissance = 100 * (d.get(year - 1) / y1 - d.get(year - 1) / y0);
    return { year, variation, interets, primaire, croissance, autres: variation - interets - primaire - croissance };
  });
}
export const PERIODES = [[1996, 2007], [2008, 2013], [2014, 2019], [2020, Infinity]];
export function parPeriode(annees) {
  return PERIODES.map(([a, b]) => {
    const l = annees.filter((r) => r.year >= a && r.year <= b);
    const somme = (k) => l.reduce((s, r) => s + r[k], 0);
    return {
      label: `${l[0].year}-${l.at(-1).year}`,
      debut: l[0].year, fin: l.at(-1).year,
      ...Object.fromEntries(["variation", ...Object.keys(FACTEURS)].map((k) => [k, somme(k)])),
    };
  });
}

// Taux d'intérêt moyen payé sur la dette : intérêts de l'année / dette à la fin de l'année précédente.
// À partir de 1996 : la dette de 1994 n'est pas comparable (rupture de série en 1995).
export function tauxApparent(compte, dette) {
  const d = new Map(dette.filter((r) => r.secteur === "S13").map((r) => [r.year, r.milliards_eur]));
  return compte.filter((r) => r.na_item === "D41PAY" && d.has(r.year - 1) && r.year > 1995)
    .map((r) => ({ year: r.year, value: (100 * r.value) / 1000 / d.get(r.year - 1) }));
}

// Répartition des détenteurs, en % du total
export function partsDetenteurs(rows) {
  const tot = new Map(rows.filter((r) => r.sector2 === "S1_S2").map((r) => [r.year, r.value]));
  return rows.filter((r) => r.sector2 in DETENTEURS_NOMS)
    .map((r) => ({ ...r, nom: DETENTEURS_NOMS[r.sector2], court: DETENTEURS_COURT[r.sector2], part: (100 * r.value) / tot.get(r.year) }));
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const moisAnnee = (r) => `${MOIS[r.month - 1]} ${r.year}`;

// Écarte verticalement des étiquettes de fin de ligne pour qu'elles ne se chevauchent pas
export function ecarter(fin, ecart) {
  fin.sort((a, b) => a.value - b.value);
  fin.forEach((r, i) => (r.ly = i === 0 ? r.value : Math.max(r.value, fin[i - 1].ly + ecart)));
  return fin;
}

export const VUE_EUROPE = [{ key: "vue", options: [["barres", "Dernière année"], ["evolution", "Évolution"]] }];

// Courbes de tous les pays, France et UE mises en avant
export function evolutionEurope(pc, { width, domain, format, seuil, ticks, format1 = domain[0] < 0 ? soldePct : pc1, label = "% du PIB", mesure = "en % du PIB", ticksEtroit = 4, reference = { geo: "EU27_2020", nom: "Union européenne (27)", court: "UE" } }) {
  const etroit = width < 600;
  const autres = pc.filter((r) => r.geo !== "FR" && r.geo !== reference.geo);
  const fr = pc.filter((r) => r.geo === "FR"), ue = pc.filter((r) => r.geo === reference.geo);
  const visibles = pc.filter((r) => r.value >= domain[0] && r.value <= domain[1]);
  return {
    marginLeft: 54,
    marginRight: etroit ? 104 : 120,
    height: 440,
    y: { grid: true, label, tickFormat: ticks, domain },
    x: { label: null, tickFormat: fmt.year, ticks: etroit ? ticksEtroit : undefined },
    marks: [
      domain[0] < 0 ? Plot.ruleY([0], { stroke: "var(--ink)" }) : null,
      seuil == null ? null : Plot.ruleY([seuil], { stroke: ROUGE, strokeDasharray: "2 3" }),
      Plot.lineY(autres, { x: "year", y: "value", z: "geo", stroke: MUTED, strokeWidth: 1.2, clip: true }),
      Plot.lineY(ue, { x: "year", y: "value", stroke: "var(--ink-2)", strokeWidth: 2, strokeDasharray: "4 3" }),
      Plot.lineY(fr, { x: "year", y: "value", stroke: ACCENT, strokeWidth: 3 }),
      Plot.text(ecarter([fr.at(-1), ue.at(-1)].filter(Boolean).map((r) => ({ ...r })), 0.036 * (domain[1] - domain[0])), { x: "year", y: "ly", text: (r) => `${r.geo === "FR" ? "France" : reference.court} ${format(r.value)}`, textAnchor: "start", dx: 6, fontWeight: 600, fill: (r) => (r.geo === "FR" ? ACCENT : "var(--ink-2)") }),
    ],
    bulle: { data: visibles, x: "year", y: "value", pointeur: "xy", contenu: (r) => {
      const valeur = (l) => l.find((q) => q.year === r.year);
      const ref = [["France", valeur(fr), ACCENT], [reference.nom, valeur(ue), "var(--ink-2)"]];
      return {
        titre: `${r.year}, ${mesure}`,
        lignes: [
          ...(r.geo === "FR" || r.geo === reference.geo ? [] : [{ nom: r.pays, couleur: MUTED, valeurs: [format1(r.value)], fort: true }]),
          ...ref.filter(([, q]) => q).map(([nom, q, couleur]) => ({ nom, couleur, valeurs: [format1(q.value)], fort: q.geo === r.geo })),
        ],
      };
    } },
  };
}
const europe = (rows, item) => rows.filter((r) => r.na_item === item).map((r) => ({ ...r, pays: PAYS[r.geo] ?? r.geo }));
// Sur écran étroit, « UE (27) » plutôt que le nom complet
export const nomCourt = (d, width) => (width < 600 ? d.map((r) => (r.geo === "EU27_2020" ? { ...r, pays: "UE (27)" } : r)) : d);
export const couleurPays = (r) => (r.geo === "FR" ? ACCENT : r.geo === "EU27_2020" ? "var(--ink-2)" : MUTED);

export const charts = [
  {
    id: "deficit-recettes-depenses",
    title: "Dépenses et recettes publiques",
    subtitle: "Ensemble des administrations publiques, en pourcentage du PIB. L'écart entre les deux courbes est le déficit.",
    data: [COMPTE, PIB],
    source: { name: "Eurostat, principaux agrégats des administrations publiques (gov_10a_main) et PIB (nama_10_gdp), d'après l'Insee", url: eurostatUrl("gov_10a_main") },
    notes: "L'axe vertical ne part pas de zéro, pour rendre l'écart lisible.",
    plot: ([compte, pib], state, width = 800) => {
      const etroit = width < 600;
      const gdp = pibMd(pib);
      const v = new Map(compte.map((r) => [`${r.na_item}|${r.year}`, r.value / 1000]));
      const d = [...gdp.keys()].filter((y) => v.has(`TE|${y}`)).map((year) => {
        const dep = v.get(`TE|${year}`), rec = v.get(`TR|${year}`);
        return { year, dep, rec, pdep: (100 * dep) / gdp.get(year), prec: (100 * rec) / gdp.get(year) };
      });
      const f = d.at(-1);
      return {
        marginLeft: 44,
        marginRight: etroit ? 92 : 130,
        y: { grid: true, label: null, tickFormat: (x) => `${x} %`, domain: [48, 64] },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          Plot.areaY(d, { x: "year", y1: "prec", y2: "pdep", fill: ROUGE, fillOpacity: 0.15 }),
          Plot.lineY(d, { x: "year", y: "pdep", stroke: ROUGE, strokeWidth: 2.5 }),
          Plot.lineY(d, { x: "year", y: "prec", stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.text([f], { x: "year", y: "pdep", text: () => `Dépenses\n${fmt.pct(f.pdep)}`, textAnchor: "start", dx: 8, fill: ROUGE, fontWeight: 600 }),
          Plot.text([f], { x: "year", y: "prec", text: () => `Recettes\n${fmt.pct(f.prec)}`, textAnchor: "start", dx: 8, fill: ACCENT, fontWeight: 600 }),
        ],
        bulle: { data: d, x: "year", y: "pdep", contenu: (r) => ({
          titre: r.year,
          colonnes: PART_MONTANT,
          lignes: [
            { nom: "Dépenses", couleur: ROUGE, valeurs: [pc1(r.pdep), fmt.md(r.dep)] },
            { nom: "Recettes", couleur: ACCENT, valeurs: [pc1(r.prec), fmt.md(r.rec)] },
          ],
          total: { nom: "Déficit", valeurs: [pc1(r.pdep - r.prec), fmt.md(r.dep - r.rec)] },
        }) },
      };
    },
  },
  {
    id: "deficit-depuis-1949",
    title: "Solde public depuis 1949",
    subtitle: "Excédent (au-dessus de zéro) ou déficit (en dessous) de l'ensemble des administrations publiques, en pourcentage du PIB.",
    data: SOLDE,
    source: { name: "Insee, comptes nationaux annuels, déficit des administrations publiques au sens de Maastricht (tableau 3.106)", url: INSEE },
    notes: "Ligne pointillée : valeur de référence européenne de 3 % du PIB, fixée par le traité de Maastricht en 1992.",
    plot: (rows, state, width = 800) => {
      const d = soldePib(rows).filter((r) => r.secteur === "S13");
      const min = d.reduce((a, b) => (b.pct < a.pct ? b : a));
      return {
        marginLeft: 54,
        y: { grid: true, label: null, tickFormat: (v) => `${String(v).replace("-", "−")} %`, domain: [-10, 2] },
        x: { label: null, tickFormat: fmt.year, ticks: width < 600 ? 4 : 8 },
        marks: [
          Plot.rectY(d, { x1: (r) => r.year - 0.4, x2: (r) => r.year + 0.4, y: "pct", fill: (r) => (r.pct >= 0 ? "#2f8f80" : ACCENT) }),
          Plot.ruleY([0], { stroke: "var(--ink)" }),
          Plot.ruleY([-3], { stroke: ROUGE, strokeDasharray: "3 3" }),
          Plot.text([[1950, -3]], { text: () => "3 % du PIB", dy: 11, textAnchor: "start", fill: ROUGE }),
          Plot.text([min], { x: "year", y: "pct", text: (r) => `${r.year} : ${soldePct(r.pct)}`, dy: 12 , textAnchor: "end", dx: 14 }),
        ],
        bulle: { data: d, x: "year", y: "pct", contenu: (r) => ({
          titre: `${r.year} : ${r.pct >= 0 ? "excédent" : "déficit"}`,
          lignes: [
            { nom: "Part du PIB", valeurs: [pc1(Math.abs(r.pct))] },
            { nom: "Montant, en euros courants", valeurs: [md1(Math.abs(r.milliards_eur))] },
          ],
        }) },
      };
    },
  },
  {
    id: "deficit-europe",
    title: "Le déficit en Europe",
    subtitle: "Solde des administrations publiques en pourcentage du PIB : un chiffre négatif est un déficit.",
    data: EUROPE,
    source: SOURCE_EDP,
    notes: "Quinze pays comparés, pas l'ensemble des 27. Ligne pointillée : valeur de référence européenne de 3 % du PIB. Dans la vue « Évolution », les déficits supérieurs à 16 % du PIB (Irlande en 2010) sortent du cadre.",
    controls: VUE_EUROPE,
    plot: (rows, state, width = 800) => {
      const pc = europe(rows, "B9");
      if (state.vue === "evolution") return evolutionEurope(pc, { width, domain: [-16, 8], format: soldePct, seuil: -3, ticks: (v) => `${String(v).replace("-", "−")} %` });
      const y = Math.max(...pc.filter((r) => r.geo === "FR").map((r) => r.year));
      const d = nomCourt(pc.filter((r) => r.year === y).sort((a, b) => a.value - b.value), width);
      const marge = width < 600 ? 3.2 : 1.6;
      return {
        marginLeft: width < 600 ? 84 : 160,
        marginRight: 20,
        height: 440,
        x: { label: null, axis: null, domain: [Math.min(...d.map((r) => r.value)) - marge, Math.max(...d.map((r) => r.value)) + marge] },
        y: { label: null, domain: d.map((r) => r.pays) },
        marks: [
          Plot.barX(d, { y: "pays", x: "value", fill: couleurPays }),
          Plot.ruleX([0], { stroke: "var(--ink)" }),
          Plot.ruleX([-3], { stroke: ROUGE, strokeDasharray: "3 3" }),
          Plot.text(d.filter((r) => r.value < 0), { y: "pays", x: "value", text: (r) => soldePct(r.value), dx: -4, textAnchor: "end", stroke: "var(--bg)", strokeWidth: 4, fill: "var(--ink)" }),
          Plot.text(d.filter((r) => r.value >= 0), { y: "pays", x: "value", text: (r) => soldePct(r.value), dx: 4, textAnchor: "start" }),
        ],
      };
    },
  },
  {
    id: "dette-totale",
    title: "La dette publique",
    subtitle: "Dette brute de l'ensemble des administrations publiques à la fin de chaque année.",
    data: [DETTE, TRIMESTRES, PIB],
    source: { name: "Insee, comptes nationaux annuels, dette au sens de Maastricht (tableau 3.101) et dette trimestrielle", url: INSEE },
    notes: "Point creux : dernier trimestre connu. En euros constants, l'inflation est corrigée par l'indice des prix du PIB (déflateur, Eurostat nama_10_gdp), disponible ici depuis 1995 ; le dernier trimestre n'y figure pas. En 1995, la dette augmente bien plus que le déficit de l'année, ce qui suggère une rupture de série : comparer avec prudence les niveaux d'avant et d'après. Ligne pointillée : valeur de référence européenne de 60 % du PIB.",
    controls: [{ key: "unite", options: [["pib", "% du PIB"], ["md", "Md€ constants"]] }],
    plot: ([dette, trim, pib], state, width = 800) => {
      const etroit = width < 600;
      if (state.unite === "md") {
        const { base, rows: d } = detteConstante(dette, pib);
        return {
          marginLeft: 56,
          marginTop: 28,
          y: { grid: true, label: `Md€ de ${base}`, tickFormat: fmt.int, domain: [0, 4000] },
          x: { label: null, tickFormat: fmt.year },
          marks: [
            Plot.ruleY([0]),
            Plot.lineY(d, { x: "year", y: "constant", stroke: ACCENT, strokeWidth: 2.5 }),
            Plot.dot([d[0], d.at(-1)], { x: "year", y: "constant", fill: ACCENT, r: 4 }),
            Plot.text(d.slice(-1), { x: "year", y: "constant", text: (r) => fmt.md(r.constant), dy: -14, textAnchor: "end", fontWeight: 600 }),
            Plot.text(d.slice(0, 1), { x: "year", y: "constant", text: (r) => `${r.year} : ${fmt.md(r.constant)}`, dy: 18, textAnchor: "start" }),
          ],
          bulle: { data: d, x: "year", y: "constant", contenu: (r) => ({
            titre: `Fin ${r.year}`,
            lignes: [
              { nom: `En euros de ${base}`, valeurs: [fmt.md(r.constant)], fort: true },
              { nom: "En euros courants", valeurs: [fmt.md(r.courant)] },
            ],
          }) },
        };
      }
      const s = (k) => dette.filter((r) => r.secteur === k);
      const d = s("S13").map((r) => ({ x: r.year, v: r.pct_pib, year: r.year, md: r.milliards_eur }));
      const t = trim.at(-1);
      const der = { x: t.year + t.trimestre / 4 - 1, v: t.pct_pib };
      const f = d.at(-1);
      const recent = der.x > f.x;
      return {
        marginLeft: 54,
        marginRight: 30,
        y: { grid: true, label: null, tickFormat: (v) => `${v} %`, domain: [0, 130] },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 5 : 10 },
        marks: [
          Plot.ruleY([0]),
          Plot.ruleY([60], { stroke: ROUGE, strokeDasharray: "3 3" }),
          Plot.text([[1978, 60]], { text: () => "60 % du PIB", dy: -9, textAnchor: "start", fill: ROUGE }),
          Plot.lineY(d, { x: "x", y: "v", stroke: ACCENT, strokeWidth: 2.5 }),
          recent ? Plot.link([0], { x1: f.x, y1: f.v, x2: der.x, y2: der.v, stroke: ACCENT, strokeWidth: 2, strokeDasharray: "2 2" }) : null,
          Plot.dot([d[0], f], { x: "x", y: "v", fill: ACCENT, r: 4 }),
          recent ? Plot.dot([der], { x: "x", y: "v", stroke: ACCENT, fill: "var(--bg)", strokeWidth: 2, r: 4 }) : null,
          Plot.text(d.slice(0, 1), { x: "x", y: "v", text: (r) => `${r.year} : ${fmt.pct(r.v)}`, dy: 18, textAnchor: "start" }),
          recent
            ? Plot.text([der], { x: "x", y: "v", text: () => `Fin ${MOIS[t.trimestre * 3 - 1]} ${t.year} : ${fmt.pct(t.pct_pib)}`, dy: -14, dx: 12, textAnchor: "end", fontWeight: 600 })
            : Plot.text([f], { x: "x", y: "v", text: (r) => `${r.year} : ${fmt.pct(r.v)}`, dy: -14, textAnchor: "end", fontWeight: 600 }),
        ],
        bulle: { data: d, x: "x", y: "v", contenu: (r) => ({
          titre: `Fin ${r.year}`,
          colonnes: PART_MONTANT,
          lignes: Object.entries(SECTEURS).map(([k, nom]) => {
            const q = s(k).find((p) => p.year === r.year);
            return { nom, valeurs: [pc1(q.pct_pib), fmt.md(q.milliards_eur)] };
          }),
          total: { nom: "Dette publique", valeurs: [pc1(r.v), fmt.md(r.md)] },
        }) },
      };
    },
  },
  {
    id: "dette-europe",
    title: "La dette en Europe",
    subtitle: "Dette publique brute en pourcentage du PIB, à la fin de l'année.",
    data: EUROPE,
    source: SOURCE_EDP,
    notes: "Quinze pays comparés, pas l'ensemble des 27. Ligne pointillée : valeur de référence européenne de 60 % du PIB. La dette de l'Irlande paraît faible en partie parce que son PIB est gonflé par les multinationales. Les séries de l'Union européenne et du Danemark commencent en 2000.",
    controls: VUE_EUROPE,
    plot: (rows, state, width = 800) => {
      const pc = europe(rows, "GD");
      if (state.vue === "evolution") return evolutionEurope(pc, { width, domain: [0, 220], format: fmt.pct, seuil: 60, ticks: (v) => `${v} %` });
      const y = Math.max(...pc.filter((r) => r.geo === "FR").map((r) => r.year));
      const d = nomCourt(pc.filter((r) => r.year === y).sort((a, b) => b.value - a.value), width);
      return {
        marginLeft: width < 600 ? 84 : 160,
        marginRight: 56,
        height: 440,
        x: { label: null, axis: null, domain: [0, Math.max(...d.map((r) => r.value))] },
        y: { label: null, domain: d.map((r) => r.pays) },
        marks: [
          Plot.barX(d, { y: "pays", x: "value", fill: couleurPays }),
          Plot.ruleX([60], { stroke: ROUGE, strokeDasharray: "3 3" }),
          Plot.text(d, { y: "pays", x: "value", text: (r) => fmt.pct(r.value), dx: 4, textAnchor: "start", stroke: "var(--bg)", strokeWidth: 4, fill: "var(--ink)" }),
        ],
      };
    },
  },
  {
    id: "dette-administrations",
    title: "État, sécurité sociale, collectivités : qui est en déficit, qui est endetté ?",
    subtitle: "Solde ou dette de chaque catégorie d'administrations publiques, en pourcentage du PIB.",
    data: [SOLDE, DETTE],
    source: { name: "Insee, comptes nationaux annuels, déficit et dette au sens de Maastricht (tableaux 3.106 et 3.101)", url: INSEE },
    notes: "« État et organismes centraux » comprend les opérateurs de l'État. La sécurité sociale comprend les régimes de base et complémentaires, l'assurance chômage, les hôpitaux publics et la Cades, qui porte la dette sociale. La dette de chacun est nette des créances entre administrations.",
    controls: [{ key: "vue", options: [["solde", "Déficit ou excédent"], ["dette", "Dette"]] }],
    plot: ([solde, dette], state, width = 800) => {
      const estDette = state.vue === "dette";
      const depuis = 1995;
      const d = (estDette ? dette.map((r) => ({ ...r, pct: r.pct_pib })) : soldePib(solde)).filter((r) => r.year >= depuis);
      const parts = d.filter((r) => r.secteur in SECTEURS).map((r) => ({ ...r, nom: SECTEURS[r.secteur] }));
      const total = d.filter((r) => r.secteur === "S13");
      const cellules = (r) => (estDette ? [pc1(r.pct), fmt.md(r.milliards_eur)] : [soldePct(r.pct), mdSigne(r.milliards_eur)]);
      return {
        marginLeft: 54,
        height: 420,
        y: { grid: true, label: null, tickFormat: (v) => `${String(v).replace("-", "−")} %`, domain: estDette ? [0, 125] : [-10, 2] },
        x: { label: null, tickFormat: fmt.year, ticks: width < 600 ? 4 : 7 },
        color: { domain: Object.values(SECTEURS), range: COULEURS_SECTEURS, legend: true },
        marks: [
          Plot.rectY(parts, Plot.stackY({ x1: (r) => r.year - 0.4, x2: (r) => r.year + 0.4, y: "pct", fill: "nom", order: Object.values(SECTEURS) })),
          Plot.ruleY([0], { stroke: "var(--ink)" }),
          estDette ? null : Plot.dot(total, { x: "year", y: "pct", r: width < 600 ? 2 : 3, fill: "var(--bg)", stroke: "var(--ink)", strokeWidth: 1.5 }),
        ],
        bulle: { data: total, x: "year", y: "pct", contenu: (r) => ({
          titre: estDette ? `Dette fin ${r.year}` : `Solde ${r.year}`,
          colonnes: PART_MONTANT,
          lignes: Object.entries(SECTEURS).map(([k, nom], i) => {
            const q = parts.find((p) => p.secteur === k && p.year === r.year);
            return { nom, couleur: COULEURS_SECTEURS[i], valeurs: cellules(q) };
          }),
          total: { nom: "Ensemble", valeurs: cellules(r) },
        }) },
      };
    },
  },
  {
    id: "dette-pourquoi",
    title: "Pourquoi le poids de la dette augmente ou diminue",
    subtitle: "Contribution de chaque facteur à la variation de la dette publique, en points de PIB. Au-dessus de zéro, le facteur alourdit la dette ; en dessous, il l'allège.",
    data: [COMPTE, DETTE, PIB],
    source: { name: "Calcul La France en chiffres d'après l'Insee (dette) et Eurostat (gov_10a_main, nama_10_gdp)", url: INSEE },
    notes: "Point : variation totale du ratio dette/PIB. La croissance en valeur comprend la croissance réelle et l'inflation : quand le PIB augmente, une même dette pèse moins lourd. Autres facteurs : opérations qui changent la dette sans passer par le déficit (trésorerie mise de côté ou utilisée, prêts, prises de participation, décalages comptables).",
    controls: [{ key: "vue", options: [["periodes", "Par période"], ["annees", "Par année"]] }],
    plot: ([compte, dette, pib], state, width = 800) => {
      const etroit = width < 600;
      const annees = decomposition(compte, dette, pib);
      const parPer = state.vue === "periodes";
      const lignes = parPer ? parPeriode(annees) : annees.map((r) => ({ ...r, label: String(r.year) }));
      const long = lignes.flatMap((r) => Object.entries(FACTEURS).map(([k, nom]) => ({ label: r.label, nom, v: r[k] })));
      const haut = Math.max(...lignes.map((r) => Object.keys(FACTEURS).reduce((s, k) => s + Math.max(0, r[k]), 0)));
      const bas = Math.min(...lignes.map((r) => Object.keys(FACTEURS).reduce((s, k) => s + Math.min(0, r[k]), 0)));
      const pas = parPer ? 10 : 5;
      return {
        marginLeft: 54,
        height: 440,
        y: { grid: true, label: "points de PIB", tickFormat: (v) => (v > 0 ? `+${v}` : String(v).replace("-", "−")), domain: [Math.floor(bas / pas) * pas, Math.ceil(haut / pas) * pas] },
        x: { label: null, type: "band", tickFormat: parPer && etroit ? (l) => l.replace("-", "-\n") : undefined, domain: lignes.map((r) => r.label), padding: parPer ? 0.35 : 0.15, ticks: parPer ? undefined : lignes.map((r) => r.label).filter((l) => +l % (etroit ? 10 : 5) === 0) },
        color: { domain: Object.values(FACTEURS), range: COULEURS_FACTEURS, legend: true },
        marks: [
          Plot.barY(long, { x: "label", y: "v", fill: "nom", order: Object.values(FACTEURS) }),
          Plot.ruleY([0], { stroke: "var(--ink)" }),
          Plot.dot(lignes, { x: "label", y: "variation", r: parPer ? 5 : etroit ? 2 : 3, fill: "var(--bg)", stroke: "var(--ink)", strokeWidth: 2 }),
          parPer ? Plot.text(lignes, { x: "label", y: "variation", text: (r) => signe(r.variation), dx: 9, textAnchor: "start", fontWeight: 700, fill: "var(--ink)", stroke: "var(--bg)", strokeWidth: 4 }) : null,
        ],
        bulle: { data: lignes, x: "label", y: "variation", contenu: (r) => ({
          titre: `${r.label}, en points de PIB`,
          lignes: Object.entries(FACTEURS).map(([k, nom], i) => ({ nom, couleur: COULEURS_FACTEURS[i], valeurs: [signe(r[k])] })),
          total: { nom: "Variation de la dette", valeurs: [signe(r.variation)] },
        }) },
      };
    },
  },
  {
    id: "dette-interets",
    title: "Ce que coûtent les intérêts de la dette",
    subtitle: "Intérêts versés chaque année par l'ensemble des administrations publiques.",
    data: [COMPTE, PIB],
    source: { name: "Eurostat, principaux agrégats des administrations publiques (gov_10a_main) et PIB (nama_10_gdp), d'après l'Insee", url: eurostatUrl("gov_10a_main") },
    notes: "Intérêts au sens des comptes nationaux : ils comprennent, au fur et à mesure, la hausse du capital des obligations indexées sur l'inflation. Montants en euros courants.",
    controls: [{ key: "unite", options: [["pib", "% du PIB"], ["md", "Md€"]] }],
    plot: ([compte, pib], state, width = 800) => {
      const gdp = pibMd(pib);
      const enMd = state.unite === "md";
      const d = compte.filter((r) => r.na_item === "D41PAY" && gdp.has(r.year))
        .map((r) => ({ year: r.year, md: r.value / 1000, pct: r.value / 10 / gdp.get(r.year) }));
      const k = enMd ? "md" : "pct";
      const f = enMd ? fmt.md : fmt.pct;
      const min = d.reduce((a, b) => (b[k] < a[k] ? b : a));
      return {
        marginLeft: 50,
        marginTop: 28,
        marginRight: 24,
        y: { grid: true, label: enMd ? "Md€" : null, tickFormat: enMd ? fmt.int : fmt.pct, domain: enMd ? [0, 80] : [0, 4] },
        x: { label: null, tickFormat: fmt.year },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: k, stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.dot([d[0], min, d.at(-1)], { x: "year", y: k, fill: ACCENT, r: 4 }),
          Plot.text([d[0]], { x: "year", y: k, text: (r) => `${r.year} : ${f(r[k])}`, dy: enMd ? 20 : -20, textAnchor: "start" }),
          Plot.text([min], { x: "year", y: k, text: (r) => `${r.year} : ${f(r[k])}`, dy: 18 }),
          Plot.text(d.slice(-1), { x: "year", y: k, text: (r) => `${r.year} : ${f(r[k])}`, dy: -14, dx: 12, textAnchor: "end", fontWeight: 600 }),
        ],
        bulle: { data: d, x: "year", y: k, contenu: (r) => ({
          titre: r.year,
          lignes: [
            { nom: "Part du PIB", valeurs: [pc1(r.pct)], fort: !enMd },
            { nom: "Montant", valeurs: [md1(r.md)], fort: enMd },
          ],
        }) },
      };
    },
  },
  {
    id: "dette-taux",
    title: "À quel taux la France emprunte",
    subtitle: "Taux d'intérêt des emprunts d'État à 10 ans, et taux moyen payé sur l'ensemble de la dette publique.",
    data: [TAUX, COMPTE, DETTE],
    source: { name: "Eurostat, taux d'intérêt à long terme (irt_lt_mcby_a et irt_lt_mcby_m), et calcul d'après Eurostat et l'Insee pour le taux moyen", url: eurostatUrl("irt_lt_mcby_m") },
    notes: "Taux à 10 ans : rendement moyen des obligations d'État sur le marché, avant impôts. Taux moyen : intérêts versés dans l'année par les administrations publiques, divisés par leur dette à la fin de l'année précédente.",
    controls: [{ key: "vue", options: [["france", "France depuis 1996"], ["pays", "Quatre pays depuis 2021"]] }],
    plot: ([taux, compte, dette], state, width = 800) => {
      const etroit = width < 600;
      const commun = { marginLeft: 46, marginRight: etroit ? 122 : 165, height: 400 };
      const y = (domain) => ({ grid: true, label: null, ticks: 7, tickFormat: (v) => `${String(v).replace("-", "−")} %`, domain });
      if (state.vue === "pays") {
        const G = ["France", "Italie", "Espagne", "Allemagne"];
        const COULEURS_TAUX = [ACCENT, "#2f8f80", "#c98a1e", "#6b6f78"];
        const d = taux.filter((r) => r.month).map((r) => ({ ...r, pays: PAYS[r.geo], date: r.year + (r.month - 0.5) / 12 }));
        const fin = ecarter(G.map((p) => ({ ...d.filter((r) => r.pays === p).at(-1) })), 0.32);
        return {
          ...commun,
          y: y([-1, 5]),
          x: { label: null, tickFormat: fmt.year, ticks: [...new Set(d.map((r) => r.year))].filter((a) => !etroit || a % 2 === 0) },
          color: { domain: G, range: COULEURS_TAUX },
          marks: [
            Plot.ruleY([0], { stroke: "var(--ink)" }),
            Plot.lineY(d, { x: "date", y: "value", stroke: "pays", strokeWidth: (r) => (r.geo === "FR" ? 3 : 1.75), z: "pays" }),
            Plot.text(fin, { x: "date", y: "ly", text: (r) => `${r.pays} ${fmt.pct(r.value)}`, fill: "pays", textAnchor: "start", dx: 8, fontWeight: 600 }),
          ],
          bulle: { data: d.filter((r) => r.geo === "FR"), x: "date", y: "value", contenu: (r) => ({
            titre: moisAnnee(r),
            lignes: G.map((p, i) => ({ nom: p, couleur: COULEURS_TAUX[i], q: d.find((q) => q.pays === p && q.date === r.date) }))
              .filter(({ q }) => q)
              .sort((a, b) => b.q.value - a.q.value)
              .map(({ q, ...l }) => ({ ...l, valeurs: [taux1(q.value)], fort: q.geo === "FR" })),
          }) },
        };
      }
      const moyen = tauxApparent(compte, dette);
      const dix = taux.filter((r) => r.geo === "FR" && !r.month && r.year >= moyen[0].year);
      const m = taux.filter((r) => r.geo === "FR" && r.month).at(-1);
      const der = { x: m.year + (m.month - 0.5) / 12 - 0.5, value: m.value };
      const f = dix.at(-1), fm = moyen.at(-1);
      const mo = new Map(moyen.map((r) => [r.year, r.value]));
      return {
        ...commun,
        y: y([-1, 7]),
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          Plot.ruleY([0], { stroke: "var(--ink)" }),
          Plot.lineY(moyen, { x: "year", y: "value", stroke: ACCENT, strokeWidth: 3 }),
          Plot.lineY(dix, { x: "year", y: "value", stroke: ROUGE, strokeWidth: 2 }),
          Plot.link([0], { x1: f.year, y1: f.value, x2: der.x, y2: der.value, stroke: ROUGE, strokeWidth: 2, strokeDasharray: "2 2" }),
          Plot.dot([der], { x: "x", y: "value", stroke: ROUGE, fill: "var(--bg)", strokeWidth: 2, r: 4 }),
          Plot.text([der], { x: "x", y: "value", text: () => `Taux à 10 ans\n${fmt.pct(m.value)}\n(${etroit ? `${String(m.month).padStart(2, "0")}/${m.year}` : moisAnnee(m)})`, textAnchor: "start", dx: 9, fill: ROUGE, fontWeight: 600 }),
          Plot.text([fm], { x: "year", y: "value", text: () => `Taux moyen\nde la dette\n${fmt.pct(fm.value)} (${fm.year})`, textAnchor: "start", dx: 9, fill: ACCENT, fontWeight: 600 }),
        ],
        bulle: { data: dix, x: "year", y: "value", contenu: (r) => ({
          titre: r.year,
          lignes: [
            { nom: "Taux à 10 ans", couleur: ROUGE, valeurs: [taux1(r.value)] },
            { nom: "Taux moyen de la dette", couleur: ACCENT, valeurs: [taux1(mo.get(r.year))] },
          ],
        }) },
      };
    },
  },
  {
    id: "dette-detenteurs",
    title: "Qui détient la dette publique française ?",
    subtitle: "Dette des administrations publiques selon le détenteur, à la fin de l'année.",
    data: DETENTEURS,
    source: { name: "Eurostat, dette publique par secteur détenteur (gov_10dd_ggd), d'après l'Insee et la Banque de France", url: eurostatUrl("gov_10dd_ggd") },
    notes: "Les non-résidents sont tous les détenteurs établis hors de France, y compris dans le reste de la zone euro. Un résident français qui détient de la dette par un fonds établi à l'étranger est compté comme non-résident.",
    controls: [{ key: "vue", options: [["barres", "Dernière année"], ["evolution", "Évolution"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const d = partsDetenteurs(rows);
      const ordre = Object.values(DETENTEURS_COURT);
      const y = Math.max(...d.map((r) => r.year));
      const color = { domain: ordre, range: COULEURS_DETENTEURS };
      if (state.vue === "evolution") {
        const fin = ecarter(d.filter((r) => r.year === y).map((r) => ({ ...r, value: r.part })), 3.4);
        return {
          marginLeft: 44,
          marginRight: etroit ? 16 : 190,
          height: 420,
          y: { grid: true, label: "% de la dette", tickFormat: (v) => `${v} %`, domain: [0, 60] },
          x: { label: null, tickFormat: fmt.year, ticks: [...new Set(d.map((r) => r.year))] },
          color: { ...color, legend: etroit },
          marks: [
            Plot.ruleY([0]),
            Plot.lineY(d, { x: "year", y: "part", stroke: "court", strokeWidth: 2.5 }),
            Plot.dot(d, { x: "year", y: "part", fill: "court", r: 3 }),
            etroit ? null : Plot.text(fin, { x: "year", y: "ly", text: (r) => `${r.court} ${fmt.pct(r.part)}`, fill: "court", textAnchor: "start", dx: 9 }),
          ],
          bulle: { data: d.filter((r) => r.court === ordre[0]), x: "year", y: "part", contenu: (r) => ({
            titre: `Fin ${r.year}`,
            colonnes: ["Part", "Montant"],
            lignes: ordre.map((c, i) => ({ q: d.find((p) => p.court === c && p.year === r.year), couleur: COULEURS_DETENTEURS[i] }))
              .sort((a, b) => b.q.part - a.q.part)
              .map(({ q, couleur }) => ({ nom: q.court, couleur, valeurs: [pc1(q.part), fmt.md(q.value / 1000)] })),
          }) },
        };
      }
      const b = d.filter((r) => r.year === y).sort((p, q) => q.part - p.part);
      return {
        marginLeft: etroit ? 145 : 170,
        marginRight: etroit ? 90 : 130,
        height: 260,
        x: { axis: null, domain: [0, Math.max(...b.map((r) => r.part))] },
        y: { label: null, domain: b.map((r) => r.court), padding: 0.25 },
        color,
        marks: [
          Plot.barX(b, { y: "court", x: "part", fill: "court" }),
          Plot.text(b, { y: "court", x: "part", text: (r) => `${fmt.pct(r.part)}${etroit ? "" : ` · ${fmt.md(r.value / 1000)}`}`, dx: 4, textAnchor: "start" }),
        ],
        bulle: { data: b, x: "part", y: "court", pointeur: "y", contenu: (r) => ({
          titre: r.nom,
          lignes: [
            { nom: `Part de la dette fin ${r.year}`, valeurs: [pc1(r.part)] },
            { nom: "Montant", valeurs: [fmt.md(r.value / 1000)] },
          ],
        }) },
      };
    },
  },
  {
    id: "dette-non-residents-europe",
    title: "La part de la dette détenue à l'étranger",
    subtitle: "Dette publique détenue par des non-résidents, en pourcentage de la dette publique totale de chaque pays.",
    data: [DETENTEURS_EUROPE, DETENTEURS],
    source: { name: "Eurostat, dette publique par secteur détenteur (gov_10dd_ggd)", url: eurostatUrl("gov_10dd_ggd") },
    notes: "Pour la Grèce, une grande partie de la dette détenue à l'étranger correspond aux prêts des autres pays européens et de leurs fonds de soutien. Donnée provisoire pour les Pays-Bas.",
    plot: ([autres, fr], state, width = 800) => {
      const d = nonResidentsEurope(autres, fr);
      return {
        marginLeft: width < 600 ? 100 : 130,
        marginRight: 56,
        height: 400,
        x: { axis: null, domain: [0, Math.max(...d.map((r) => r.part))] },
        y: { label: null, domain: d.map((r) => r.pays) },
        marks: [
          Plot.barX(d, { y: "pays", x: "part", fill: couleurPays }),
          Plot.text(d, { y: "pays", x: "part", text: (r) => `${fmt.int(r.part)} %`, dx: 4, textAnchor: "start" }),
        ],
      };
    },
  },
];

// Part des non-résidents par pays, France comprise, triée
export function nonResidentsEurope(autres, fr) {
  const y = autres[0].year;
  const f = partsDetenteurs(fr).find((r) => r.sector2 === "S2" && r.year === y);
  return [{ geo: "FR", part: f.part }, ...autres.map((r) => ({ geo: r.geo, part: (100 * r.non_residents_pct_pib) / r.dette_pct_pib }))]
    .map((r) => ({ ...r, pays: PAYS[r.geo] })).sort((a, b) => b.part - a.part);
}
