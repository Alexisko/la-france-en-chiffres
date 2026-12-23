// Graphiques de la page « Retraites ».
// Chaque graphique : métadonnées (titre, source, notes) + fonction plot(rows) ou render(rows).
// Les données viennent des CSV de /public/data/retraites (scripts/fetch-retraites.mjs).
import * as Plot from "@observablehq/plot";
import { fmt } from "./format.js";
import { PAYS, deflateur } from "./depenses-publiques.js";
import { brancherBulle, reperes } from "./bulle.js";
import { couleurPays, ecarter, evolutionEurope, nomCourt, pibMd, VUE_EUROPE } from "./dette-deficit.js";

const DIR = "/data/retraites";
const COMPTES = `${DIR}/comptes.csv`;
const COTISANTS = `${DIR}/cotisants-retraites.csv`;
const DEMOGRAPHIE = `${DIR}/rapport-demographique.csv`;
const PENSIONS = `${DIR}/pensions.csv`;
const DISTRIBUTION = `${DIR}/distribution.csv`;
const REGIMES = `${DIR}/regimes.csv`;
const NIVEAU = `${DIR}/niveau-de-vie.csv`;
const PAUVRETE = `${DIR}/pauvrete.csv`;
const EUROPE = `${DIR}/europe.csv`;
const AGE = `${DIR}/age-depart.csv`;
const AGE_PROJ = `${DIR}/age-projection.csv`;
const AGE_LEGAL = `${DIR}/age-legal.csv`;
const DUREE = `${DIR}/duree-retraite.csv`;
const SENSIBILITE = `${DIR}/sensibilite.csv`;
const OCDE = `${DIR}/ocde.csv`;
const CAUSES_SCENARIOS = `${DIR}/causes-scenarios.csv`;
const CAUSES_PARTS = `${DIR}/causes-contributions.csv`;
const CHARGE = `${DIR}/personnes-a-charge.csv`;
const PARTAGE = `${DIR}/age-partage.csv`;
const VIE_NIVEAU = `${DIR}/esperance-niveau-de-vie.csv`;
const CROISSANCE = `${DIR}/croissance.csv`;
const PIB = "/data/depenses-publiques/pib.csv";

export const URL_COR = "https://www.cor-retraites.fr/rapports-du-cor/rapport-annuel-cor-juin-2026-evolutions-perspectives-retraites-france";
export const URL_DREES = "https://drees.solidarites-sante.gouv.fr/publications-communique-de-presse/panoramas-de-la-drees/261014-les-retraites-et-les-retraites-edition-2026";
export const URL_ONU = "https://population.un.org/wpp/";
export const URL_INSEE_VIE = "https://www.insee.fr/fr/statistiques/8670202?sommaire=8670204";
export const URL_CAE = "https://cae-eco.fr/static/pdf/CAE094_Productivite_260917.pdf";
const onu = { name: "calcul de notre part d'après l'ONU, World Population Prospects 2024, et les hypothèses centrales de l'Insee après 2023", url: URL_ONU };
const cor = (detail) => ({ name: `Conseil d'orientation des retraites (COR), rapport annuel de juin 2026, ${detail}`, url: URL_COR });
const drees = (detail) => ({ name: `Drees, Les retraités et les retraites, édition 2026, ${detail}`, url: URL_DREES });

const ACCENT = "var(--accent)";
const MUTED = "var(--muted-mark)";
const ENCRE = "var(--ink)";
const ROUGE = "#c0504d";
const FEMMES = "#7c6fd0";
const HOMMES = "#2f8f80";
const TIRETS = "5 4";

const pctInt = (v) => `${fmt.int(v)} %`;
const euros = (v) => `${fmt.int(v)} €`;
const millions = (v) => `${fmt.dec1(v)} millions`;
const ans = (v) => `${fmt.dec1(v)} ans`;
const pc1 = (v) => `${fmt.dec1(v)} %`;

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

// Graphique Plot dans un render() : même bulle que les graphiques définis par plot()
function dessiner(options, bulle) {
  const wrap = el("div");
  wrap.style.position = "relative";
  const figure = Plot.plot({ ...options, marks: [...options.marks, ...reperes(bulle)] });
  wrap.append(figure);
  brancherBulle(wrap, figure, bulle);
  return wrap;
}

// Âge en années décimales → « 62 ans et 9 mois »
export const ageTexte = (v) => {
  const mois = Math.round((v % 1) * 12);
  return `${Math.floor(v)} ans${mois ? ` et ${mois} mois` : ""}`;
};

// Sépare observé et projeté ; la partie projetée repart du dernier point observé pour que la ligne soit continue
const observeProjete = (rows) => {
  const obs = rows.filter((r) => r.type === "obs");
  return { obs, proj: [obs.at(-1), ...rows.filter((r) => r.type === "proj")] };
};
// Ligne pleine pour l'observé, tirets pour le projeté
const courbe = (rows, { y, stroke, strokeWidth = 2.5 }) => {
  const { obs, proj } = observeProjete(rows);
  return [
    Plot.lineY(obs, { x: "year", y, stroke, strokeWidth }),
    Plot.lineY(proj, { x: "year", y, stroke, strokeWidth, strokeDasharray: TIRETS }),
  ];
};
const mentionProjete = (r) => (r.type === "proj" ? " (projection)" : "");

// Comptes du système : une ligne par année
export function comptesParAnnee(comptes) {
  const m = new Map();
  for (const r of comptes) m.set(r.year, { ...(m.get(r.year) ?? { year: r.year, type: r.type }), [r.serie]: r.pct_pib });
  return [...m.values()].sort((a, b) => a.year - b.year);
}

// Dépenses de retraite en milliards d'euros courants et constants : part du PIB (COR) × PIB (Eurostat)
export function depensesMd(comptes, pib) {
  const gdp = pibMd(pib);
  const { base, index } = deflateur(pib);
  return {
    base,
    rows: comptesParAnnee(comptes).filter((r) => r.type === "obs" && gdp.has(r.year)).map((r) => {
      const courant = (r.depenses / 100) * gdp.get(r.year);
      return { ...r, courant, constant: courant * (100 / index.get(r.year)) };
    }),
  };
}

const REGIMES_NOMS = [
  [/^Régimes spéciaux/, "Régimes spéciaux (SNCF, RATP…)", "Régimes spéciaux"],
  [/^Professions libérales/, "Professions libérales", "Prof. libérales"],
  [/^FPE civils/, "Fonctionnaires civils de l'État", "État, civils"],
  [/^FPE militaires/, "Militaires", "Militaires"],
  [/^CNRACL/, "Agents hospitaliers et des collectivités", "Hôpital, collectivités"],
  [/^MSA salariés/, "Salariés agricoles", "Salariés agricoles"],
  [/^régime général/, "Régime général (privé, indépendants)", "Régime général"],
  [/^MSA non-salariés/, "Exploitants agricoles", "Exploitants agr."],
  [/^Ensemble des retraités de droit direct/, "Ensemble des retraités", "Ensemble"],
];
export const pensionsParRegime = (rows, carriere) => REGIMES_NOMS.map(([re, nom, court]) => ({ nom, court, ...rows.find((r) => r.carriere === carriere && re.test(r.regime)) }));

// Générations du tableau de l'âge légal : « 01/01/1965 au 31/03/1965 » → « début 1965 »
export const GENERATIONS = {
  "01/01/1961 au 31/08/1961": "janv.-août 1961",
  "01/09/1961 au 31/12/1961": "sept.-déc. 1961",
  "01/01/1965 au 31/03/1965": "janv.-mars 1965",
  "01/04/1965 au 31/12/1965": "avril-déc. 1965",
};

export const HYPOTHESES = {
  fecondite: ["Fécondité", "1,2 enfant par femme", "1,7 enfant par femme", "1,45 enfant par femme"],
  "esperance-de-vie": ["Espérance de vie", "gains plus lents", "gains plus rapides", "gains dans la continuité"],
  migrations: ["Solde migratoire", "+70 000 par an", "+230 000 par an", "+150 000 par an"],
  chomage: ["Chômage", "5 %", "10 %", "7 %"],
  productivite: ["Productivité", "+0,4 % par an", "+1,0 % par an", "+0,7 % par an"],
};

const lignesFemmesHommes = (d, { x, y, etroit, format }) => {
  const fin = ecarter(["femmes", "hommes"].map((s) => ({ ...d.filter((r) => r.sexe === s).at(-1) })).map((r) => ({ ...r, value: r[y] })), 0);
  return Plot.text(fin, { x, y, text: (r) => `${r.sexe === "femmes" ? "Femmes" : "Hommes"}${etroit ? "\n" : " "}${format(r[y])}`, textAnchor: "start", dx: 8, fill: (r) => (r.sexe === "femmes" ? FEMMES : HOMMES), fontWeight: 600 });
};

// Causes de la baisse du nombre de 20-64 ans par personne de 65 ans ou plus (scripts/causes-rapport-demographique.mjs)
const SCENARIOS_CAUSES = {
  reel: ["Évolution réelle", "Réel", ACCENT],
  vie: ["Mortalité restée à son niveau de 1970", "Mortalité de 1970", "#c98a1e"],
  naissances: ["2,1 enfants par femme depuis 1970", "2,1 enfants", FEMMES],
  migrations: ["Sans migrations depuis 1970", "Sans migrations", HOMMES],
};
const CAUSES = {
  vie: ["Vie plus longue", "Baisse de la mortalité depuis 1970"],
  "baby-boom": ["Baby-boom", "Générations déjà nées en 1970, qui vieillissent"],
  naissances: ["Moins d'enfants", "Écart à 2,1 enfants par femme depuis 1970"],
  migrations: ["Migrations", "Entrées moins sorties depuis 1970"],
};
const signe2 = (v) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(2).replace(".", ",")}`;

// Barres horizontales par pays
export function barresEurope(pc, { width, format, seuil }) {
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
      Plot.ruleX([0], { stroke: ENCRE }),
      seuil == null ? null : Plot.ruleX([seuil], { stroke: ROUGE, strokeDasharray: "3 3" }),
      Plot.text(d, { y: "pays", x: "value", text: (r) => format(r.value), dx: 4, textAnchor: "start", stroke: "var(--bg)", strokeWidth: 4, fill: ENCRE }),
    ],
  };
}
const europe = (rows, k) => rows.filter((r) => r.indicateur === k).map((r) => ({ ...r, pays: PAYS[r.geo] ?? r.geo }));

// OCDE, Panorama des pensions
const NOMS_OCDE = { ...PAYS, UK: "Royaume-Uni", CH: "Suisse", US: "États-Unis", JP: "Japon", OCDE: "Moyenne OCDE" };
const OCDE_RAPPORT = "https://www.oecd.org/en/publications/2025/11/pensions-at-a-glance-2025_76510fe4/full-report";
export const URL_OCDE = `${OCDE_RAPPORT}/current-retirement-ages_0f63b747.html`;
const ocde = (detail, section) => ({ name: `OCDE, Panorama des pensions 2025, ${detail}`, url: `${OCDE_RAPPORT}/${section}.html` });
// Une ligne par pays pour la dernière année : { geo, nom, "<mesure>|<sexe>": valeur }
export function ocdeParPays(rows) {
  const derniere = Math.max(...rows.map((r) => r.year));
  const m = new Map();
  for (const r of rows.filter((q) => q.year === derniere)) {
    if (!m.has(r.geo)) m.set(r.geo, { geo: r.geo, nom: NOMS_OCDE[r.geo] });
    m.get(r.geo)[`${r.mesure}|${r.sexe}`] = r.value;
  }
  return [...m.values()];
}

// Deux points par pays, reliés ; la France et la moyenne (`reference`, l'OCDE par défaut) sont surlignées.
// `series` : [{ cle, nom, valeur: (d) => …, couleur, anneau }] ; un anneau reste visible quand les deux points se superposent.
// La légende trie les pays selon l'une des deux séries (`tri` : celle du départ), l'autre départage les ex aequo.
export function pointsParPays(pays, { etroit, state, tri, series, domain, ticks, bulle, reference = "OCDE", graduation = (v) => `${v} ans` }) {
  state.tri ??= tri;
  const [a, b] = series.map((s) => s.valeur);
  const [v1, v2] = series[0].cle === state.tri ? [a, b] : [b, a];
  const d = [...pays].sort((p, q) => v1(q) - v1(p) || v2(q) - v2(p) || p.nom.localeCompare(q.nom, "fr"));
  const libelles = (garder, options) => Plot.axisY(d.filter(garder).map((r) => r.nom), { label: null, tickSize: 0, ...options });
  return {
    marginLeft: 112,
    marginRight: 28,
    marginTop: 28,
    marginBottom: 10,
    height: 50 + d.length * 24,
    x: { label: null, axis: "top", domain, ticks, tickFormat: graduation, grid: true },
    y: { label: null, domain: d.map((r) => r.nom), padding: 0.1 },
    color: { domain: series.map((s) => s.nom), range: series.map((s) => s.couleur) },
    legendeTri: { key: "tri", options: series.map((s) => ({ valeur: s.cle, nom: s.nom, couleur: s.couleur, anneau: s.anneau })) },
    marks: [
      libelles((r) => r.geo !== "FR" && r.geo !== reference),
      libelles((r) => r.geo === "FR", { fontWeight: 700 }),
      libelles((r) => r.geo === reference, { fontWeight: 700, fill: "var(--ink-2)" }),
      Plot.barX(d.filter((r) => r.geo === "FR" || r.geo === reference), { y: "nom", x1: domain[0], x2: domain[1], fill: (r) => (r.geo === "FR" ? "var(--accent)" : "var(--muted-mark)"), fillOpacity: 0.16 }),
      Plot.link(d, { y: "nom", x1: a, x2: b, stroke: MUTED, strokeWidth: 2.5 }),
      ...series.map((s) => (s.anneau
        ? Plot.dot(d, { y: "nom", x: s.valeur, stroke: () => s.nom, fill: "var(--bg)", strokeWidth: 2, r: etroit ? 6 : 7 })
        : Plot.dot(d, { y: "nom", x: s.valeur, fill: () => s.nom, r: etroit ? 4 : 4.5 }))),
    ],
    bulle: { data: d.map((r) => ({ ...r, droite: Math.max(a(r), b(r)) })), x: "droite", y: "nom", pointeur: "y", contenu: bulle },
  };
}

const VUES_OCDE = [{ key: "vue", options: [["annee", "Dernière année"], ["femmes", "Évolution, femmes"], ["hommes", "Évolution, hommes"]] }];
// Femmes et hommes la dernière année, ou courbes de tous les pays pour l'un des deux
function plotOcde(rows, { mesure, state, width, domain, domainEvolution, ticks }) {
  const etroit = width < 600;
  if (state.vue !== "annee") {
    const pc = rows.filter((r) => r.mesure === mesure && r.sexe === state.vue).map((r) => ({ ...r, pays: NOMS_OCDE[r.geo] }));
    return evolutionEurope(pc, {
      width, domain: domainEvolution, format: etroit ? fmt.dec1 : ans, format1: ans, ticksEtroit: [1970, 1990, 2010], ticks: (v) => `${v} ans`, label: null, mesure: state.vue,
      reference: { geo: "OCDE", nom: "Moyenne OCDE", court: "OCDE" },
    });
  }
  const F = (r) => r[`${mesure}|femmes`], H = (r) => r[`${mesure}|hommes`];
  return pointsParPays(ocdeParPays(rows), {
    etroit, state, tri: "femmes", domain, ticks,
    series: [{ cle: "femmes", nom: "Femmes", valeur: F, couleur: FEMMES }, { cle: "hommes", nom: "Hommes", valeur: H, couleur: HOMMES }],
    bulle: (r) => ({
      titre: r.nom,
      lignes: [
        { nom: "Femmes", couleur: FEMMES, valeurs: [ans(F(r))] },
        { nom: "Hommes", couleur: HOMMES, valeurs: [ans(H(r))] },
      ],
    }),
  });
}

export const charts = [
  {
    id: "retraites-depenses",
    title: "Les dépenses de retraite",
    subtitle: "Pensions versées par l'ensemble des régimes obligatoires, de base et complémentaires.",
    data: [COMPTES, PIB],
    source: cor("figure 2.13, et Eurostat pour le PIB (nama_10_gdp)"),
    notes: "Pensions de droit direct et de réversion, minimum vieillesse et frais de gestion compris. En euros constants : part du PIB multipliée par le PIB, puis corrigée de l'inflation par l'indice des prix du PIB. Le pic de 2020 vient surtout de la chute du PIB cette année-là.",
    controls: [{ key: "unite", options: [["pib", "% du PIB"], ["md", "Md€ constants"]] }],
    plot: ([comptes, pib], state, width = 800) => {
      const { base, rows: d } = depensesMd(comptes, pib);
      const enMd = state.unite === "md";
      const k = enMd ? "constant" : "depenses";
      const f = enMd ? fmt.md : fmt.pct;
      return {
        marginLeft: 54,
        marginRight: 24,
        marginTop: 28,
        y: { grid: true, label: enMd ? `Md€ de ${base}` : null, tickFormat: enMd ? fmt.int : (v) => `${v} %`, domain: enMd ? [0, 500] : [0, 16] },
        x: { label: null, tickFormat: fmt.year, ticks: width < 600 ? 5 : undefined },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: k, stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.dot([d[0], d.at(-1)], { x: "year", y: k, fill: ACCENT, r: 4 }),
          Plot.text(d.slice(0, 1), { x: "year", y: k, text: (r) => `${r.year} : ${f(r[k])}`, dy: 20, textAnchor: "start" }),
          Plot.text(d.slice(-1), { x: "year", y: k, text: (r) => `${r.year} : ${f(r[k])}`, dy: -20, dx: 10, textAnchor: "end", fontWeight: 600 }),
        ],
        bulle: { data: d, x: "year", y: k, contenu: (r) => ({
          titre: r.year,
          lignes: [
            { nom: "Part du PIB", valeurs: [pc1(r.depenses)], fort: !enMd },
            { nom: `En euros de ${base}`, valeurs: [fmt.md(r.constant)], fort: enMd },
            { nom: "En euros courants", valeurs: [fmt.md(r.courant)] },
          ],
        }) },
      };
    },
  },
  {
    id: "retraites-europe-depenses",
    title: "Les dépenses de pensions en Europe",
    subtitle: "Pensions de vieillesse, de réversion et d'invalidité, en pourcentage du PIB.",
    data: EUROPE,
    source: { name: "Eurostat, dépenses de pensions (spr_exp_pens), d'après la Drees pour la France", url: "https://ec.europa.eu/eurostat/databrowser/view/spr_exp_pens/default/table" },
    notes: "Quinze pays comparés, pas l'ensemble des 27. Le périmètre est plus large que celui du graphique précédent : il comprend les pensions d'invalidité et, selon les pays, des régimes professionnels. Montants avant impôts : l'imposition des pensions varie d'un pays à l'autre. Le PIB de l'Irlande est gonflé par les multinationales.",
    controls: VUE_EUROPE,
    plot: (rows, state, width = 800) => {
      const pc = europe(rows, "depenses");
      return state.vue === "evolution"
        ? evolutionEurope(pc, { width, domain: [0, 20], format: pc1, ticks: (v) => `${v} %` })
        : barresEurope(pc, { width, format: pc1 });
    },
  },
  {
    id: "retraites-cotisants",
    title: "Combien d'actifs pour un retraité",
    subtitle: "Nombre de personnes qui cotisent pour une personne à la retraite. En tirets : projections.",
    data: [COTISANTS, DEMOGRAPHIE],
    source: cor("données complémentaires et figure 1.5 (d'après l'Insee pour la population)"),
    notes: "Projections du scénario de référence du COR et du scénario central de l'Insee. La seconde vue ne dépend que des âges, sans tenir compte de l'emploi ni de l'âge de départ : elle permet de remonter à 1962.",
    controls: [{ key: "vue", options: [["cotisants", "Cotisants par retraité"], ["ages", "20-64 ans par personne de 65 ans ou plus"]] }],
    plot: ([cot, demo], state, width = 800) => {
      const ages = state.vue === "ages";
      const d = ages ? demo : cot;
      const { obs } = observeProjete(d);
      const reperes = [d[0], obs.at(-1), d.at(-1)];
      return {
        marginLeft: 34,
        marginRight: 30,
        marginTop: 28,
        y: { grid: true, label: null, domain: [0, ages ? 5 : 2.5], tickFormat: (v) => fmt.dec1(v) },
        x: { label: null, tickFormat: fmt.year, ticks: width < 600 ? 4 : undefined },
        marks: [
          Plot.ruleY([0]),
          ...courbe(d, { y: "rapport", stroke: ACCENT }),
          Plot.dot(reperes, { x: "year", y: "rapport", fill: ACCENT, r: 4 }),
          Plot.text(reperes.slice(0, 1), { x: "year", y: "rapport", text: (r) => `${r.year} : ${fmt.dec1(r.rapport)}`, dy: -14, textAnchor: "start" }),
          Plot.text(reperes.slice(1, 2), { x: "year", y: "rapport", text: (r) => `${r.year} : ${fmt.dec1(r.rapport)}`, dy: -16, textAnchor: "start", fontWeight: 600 }),
          Plot.text(reperes.slice(2), { x: "year", y: "rapport", text: (r) => `${r.year} : ${fmt.dec1(r.rapport)}`, dy: 18, dx: 14, textAnchor: "end" }),
        ],
        bulle: { data: d, x: "year", y: "rapport", contenu: (r) => ({
          titre: `${r.year}${mentionProjete(r)}`,
          lignes: ages
            ? [{ nom: "20-64 ans par personne de 65 ans ou plus", valeurs: [fmt.dec1(r.rapport)] }]
            : [
              { nom: "Cotisants par retraité", valeurs: [fmt.dec1(r.rapport)], fort: true },
              { nom: "Cotisants", valeurs: [millions(r.cotisants_millions)] },
              { nom: "Retraités", valeurs: [millions(r.retraites_millions)] },
            ],
        }) },
      };
    },
  },
  {
    id: "retraites-causes-scenarios",
    title: "Et si une seule chose avait été différente depuis 1970 ?",
    subtitle: "Nombre de personnes de 20 à 64 ans pour une personne de 65 ans ou plus. En tirets : projections.",
    data: CAUSES_SCENARIOS,
    source: onu,
    notes: "Lecture : si la mortalité à chaque âge était restée celle de 1970, le rapport serait plus élevé qu'il ne l'est. Dans chaque scénario, une seule cause change et les autres suivent leur évolution réelle. France métropolitaine, au 1er janvier : les niveaux diffèrent légèrement de ceux de l'Insee.",
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const cles = Object.keys(SCENARIOS_CAUSES);
      const serie = (k) => rows.filter((r) => r.scenario === k);
      const fin = ecarter(cles.map((k) => ({ k, year: serie(k).at(-1).year, value: serie(k).at(-1).rapport })), etroit ? 0.28 : 0.24);
      const reel = serie("reel");
      return {
        marginLeft: 34,
        marginRight: etroit ? 138 : 176,
        height: 400,
        y: { grid: true, label: null, domain: [0, 5], tickFormat: (v) => fmt.dec1(v) },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? [1970, 2000, 2030] : undefined },
        marks: [
          Plot.ruleY([0], { stroke: ENCRE }),
          ...cles.filter((k) => k !== "reel").flatMap((k) => courbe(serie(k), { y: "rapport", stroke: SCENARIOS_CAUSES[k][2], strokeWidth: 2 })),
          ...courbe(reel, { y: "rapport", stroke: ACCENT, strokeWidth: 3 }),
          Plot.text(fin, { x: "year", y: "ly", text: (r) => `${SCENARIOS_CAUSES[r.k][1]} ${fmt.dec1(r.value)}`, textAnchor: "start", dx: etroit ? 5 : 8, fontSize: etroit ? 12 : 13, fontWeight: 600, fill: (r) => SCENARIOS_CAUSES[r.k][2] }),
        ],
        bulle: { data: reel, x: "year", y: "rapport", contenu: (r) => ({
          titre: `${r.year}${mentionProjete(r)}`,
          lignes: cles.map((k) => ({ nom: SCENARIOS_CAUSES[k][0], couleur: SCENARIOS_CAUSES[k][2], valeurs: [serie(k).find((q) => q.year === r.year).rapport.toFixed(2).replace(".", ",")], fort: k === "reel" })),
        }) },
      };
    },
  },
  {
    id: "retraites-causes-parts",
    title: "Ce qui a fait baisser le nombre d'actifs par senior",
    subtitle: "Effet de chaque cause sur le nombre de personnes de 20 à 64 ans pour une personne de 65 ans ou plus, et part de la baisse totale.",
    data: CAUSES_PARTS,
    source: onu,
    notes: "Une barre vers la droite indique une cause qui fait baisser le rapport ; ces parts dépassent 100 % au total, car les migrations jouent en sens inverse. Les causes agissent ensemble : l'effet affiché est la moyenne obtenue en les introduisant dans tous les ordres possibles. « Baby-boom » mesure le vieillissement de la population déjà née en 1970 : ce qui se serait passé avec la mortalité de 1970, 2,1 enfants par femme et aucune migration.",
    controls: [{ key: "fin", options: (rows) => [...new Set(rows.map((r) => r.fin))].map((f) => [f, f > 2030 ? `1970-${f} (projection)` : `1970-${f}`]) }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const d = rows.filter((r) => r.fin === state.fin).map((r) => ({ ...r, nom: CAUSES[r.cause][0], baisse: -r.contribution }));
      const total = d.reduce((s, r) => s + r.contribution, 0);
      const part = (r) => `${fmt.int(Math.abs((100 * r.contribution) / total))} %`;
      const texte = (r) => `${signe2(r.contribution)}${r.contribution < 0 ? ` (${part(r)})` : ""}`;
      return {
        marginLeft: 124,
        marginRight: etroit ? 92 : 110,
        marginTop: 6,
        marginBottom: 6,
        height: 190,
        x: { axis: null, domain: [-0.1, Math.max(...rows.map((r) => -r.contribution))] },
        y: { label: null, domain: d.map((r) => r.nom), padding: 0.3 },
        marks: [
          Plot.barX(d, { y: "nom", x: "baisse", fill: ACCENT }),
          Plot.ruleX([0], { stroke: ENCRE }),
          Plot.text(d, { y: "nom", x: (r) => Math.max(0, r.baisse), text: texte, textAnchor: "start", dx: 6 }),
        ],
        bulle: { data: d, x: "baisse", y: "nom", pointeur: "y", contenu: (r) => ({
          titre: r.nom,
          lignes: [{ nom: CAUSES[r.cause][1], valeurs: [signe2(r.contribution)] }],
          total: { nom: `Baisse totale de ${r.debut} à ${r.fin}`, valeurs: [signe2(total)] },
        }) },
      };
    },
  },
  {
    id: "retraites-personnes-a-charge",
    title: "Moins d'enfants, plus de seniors",
    subtitle: "Nombre de jeunes et de seniors pour 100 personnes de 20 à 64 ans.",
    data: CHARGE,
    source: onu,
    notes: "Les barres de 2040, 2055 et 2070 sont des projections. Ce calcul ne tient compte que des âges, pas de l'emploi : il donne le même poids à un enfant et à un senior. France métropolitaine, au 1er janvier.",
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const annees = [1970, 1985, 2000, 2010, 2024, 2040, 2055, 2070].filter((y) => !etroit || ![1985, 2055].includes(y));
      const d = annees.map((y) => rows.find((r) => r.year === y)).map((r) => ({ ...r, an: String(r.year), total: r.jeunes + r.seniors }));
      const parts = d.flatMap((r) => [
        { ...r, y1: 0, y2: r.seniors, v: r.seniors, nom: "seniors" },
        { ...r, y1: r.seniors, y2: r.total, v: r.jeunes, nom: "jeunes" },
      ]);
      const opacite = (r) => (r.type === "proj" ? 0.6 : 1);
      return {
        marginLeft: etroit ? 8 : 120,
        marginRight: 8,
        marginTop: 24,
        height: 340,
        x: { label: null, domain: d.map((r) => r.an), padding: 0.25 },
        y: { axis: null, domain: [0, etroit ? 104 : 98] },
        marks: [
          Plot.barY(parts, { x: "an", y1: "y1", y2: "y2", fill: (r) => (r.nom === "seniors" ? ACCENT : MUTED), fillOpacity: opacite }),
          Plot.ruleY([0], { stroke: ENCRE }),
          Plot.text(parts, { x: "an", y: (r) => (r.y1 + r.y2) / 2, text: (r) => fmt.int(r.v), fill: (r) => (r.nom === "seniors" ? "white" : ENCRE) }),
          Plot.text(d, { x: "an", y: "total", text: (r) => fmt.int(r.total), dy: -10, fontWeight: 700 }),
          etroit ? null : Plot.text(parts.slice(0, 2), { x: "an", y: (r) => (r.y1 + r.y2) / 2, text: (r) => (r.nom === "seniors" ? "65 ans ou plus" : "Moins de 20 ans"), textAnchor: "end", dx: -38, fontWeight: 600, fill: (r) => (r.nom === "seniors" ? ACCENT : ENCRE) }),
          etroit ? Plot.text([["65 ans ou plus (en bas) et moins de 20 ans (en haut)"]], { frameAnchor: "top", dy: -20, text: (r) => r[0] }) : null,
        ],
        bulle: { data: d, x: "an", y: "total", pointeur: "x", contenu: (r) => ({
          titre: `${r.year}${mentionProjete(r)}`,
          lignes: [
            { nom: "Moins de 20 ans", couleur: MUTED, valeurs: [fmt.dec1(r.jeunes)] },
            { nom: "65 ans ou plus", couleur: ACCENT, valeurs: [fmt.dec1(r.seniors)] },
          ],
          total: { nom: "Pour 100 personnes de 20 à 64 ans", valeurs: [fmt.dec1(r.total)] },
        }) },
      };
    },
  },
  {
    id: "retraites-pension-moyenne",
    title: "La pension moyenne des femmes et des hommes",
    subtitle: "Pension brute mensuelle par retraité résidant en France, tous régimes confondus, au 31 décembre.",
    data: PENSIONS,
    source: drees("fiche 5"),
    notes: "Pension personnelle, hors réversion, majoration pour trois enfants ou plus comprise. Euros constants : corrigés de l'indice des prix à la consommation. Les valeurs de 2018 et 2019 sont fragiles selon la Drees.",
    controls: [{ key: "unite", options: [["constant", "€ de 2024"], ["ecart", "Écart femmes-hommes"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const v = new Map(rows.map((r) => [`${r.sexe}|${r.year}`, r]));
      const annees = [...new Set(rows.map((r) => r.year))];
      const ecart = (y, k) => 100 * (1 - v.get(`femmes|${y}`)[k] / v.get(`hommes|${y}`)[k]);
      const x = { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined };
      if (state.unite === "ecart") {
        const d = annees.map((year) => ({ year, directe: ecart(year, "directe_brute"), totale: ecart(year, "totale_brute") }));
        const f = d.at(-1);
        return {
          marginLeft: 56,
          marginRight: etroit ? 100 : 170,
          y: { grid: true, label: null, domain: [0, 60], tickFormat: (t) => `${t ? "−" : ""}${t} %` },
          x,
          marks: [
            Plot.ruleY([0]),
            Plot.lineY(d, { x: "year", y: "directe", stroke: ACCENT, strokeWidth: 2.5 }),
            Plot.lineY(d, { x: "year", y: "totale", stroke: "#c98a1e", strokeWidth: 2.5 }),
            Plot.text([f], { x: "year", y: "directe", text: (r) => `Pension personnelle\n−${pctInt(r.directe)}`, lineWidth: etroit ? 8 : 20, textAnchor: "start", dx: 8, fill: ACCENT, fontWeight: 600 }),
            Plot.text([f], { x: "year", y: "totale", text: (r) => `Avec la réversion\n−${pctInt(r.totale)}`, lineWidth: etroit ? 8 : 20, textAnchor: "start", dx: 8, fill: "#c98a1e", fontWeight: 600 }),
          ],
          bulle: { data: d, x: "year", y: "directe", contenu: (r) => ({
            titre: `Fin ${r.year}, femmes par rapport aux hommes`,
            lignes: [
              { nom: "Pension personnelle", couleur: ACCENT, valeurs: [`−${pc1(r.directe)}`] },
              { nom: "Avec la réversion", couleur: "#c98a1e", valeurs: [`−${pc1(r.totale)}`] },
            ],
          }) },
        };
      }
      const d = rows.filter((r) => r.sexe !== "ensemble");
      const tous = rows.filter((r) => r.sexe === "ensemble");
      return {
        marginLeft: 56,
        marginRight: etroit ? 72 : 130,
        y: { grid: true, label: "€ par mois", domain: [0, 2500], tickFormat: fmt.int },
        x,
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(tous, { x: "year", y: "directe_brute_constante", stroke: "var(--ink-2)", strokeWidth: 2, strokeDasharray: "4 3" }),
          Plot.text(tous.slice(-1), { x: "year", y: "directe_brute_constante", text: (r) => `Ensemble${etroit ? "\n" : " "}${euros(r.directe_brute_constante)}`, textAnchor: "start", dx: 8, fill: "var(--ink-2)" }),
          Plot.lineY(d, { x: "year", y: "directe_brute_constante", z: "sexe", stroke: (r) => (r.sexe === "femmes" ? FEMMES : HOMMES), strokeWidth: 2.5 }),
          lignesFemmesHommes(d, { x: "year", y: "directe_brute_constante", etroit, format: euros }),
        ],
        bulle: { data: tous, x: "year", y: "directe_brute_constante", contenu: (r) => ({
          titre: `Fin ${r.year}`,
          colonnes: ["€ de 2024", "€ courants"],
          lignes: [["hommes", "Hommes", HOMMES], ["ensemble", "Ensemble", "var(--ink-2)"], ["femmes", "Femmes", FEMMES]]
            .map(([k, nom, couleur]) => ({ q: v.get(`${k}|${r.year}`), nom, couleur }))
            .map(({ q, ...l }) => ({ ...l, valeurs: [euros(q.directe_brute_constante), euros(q.directe_brute)] })),
        }) },
      };
    },
  },
  {
    id: "retraites-distribution",
    title: "La répartition des pensions",
    subtitle: "Part des retraités par tranche de 100 € de pension brute mensuelle, fin 2020.",
    data: DISTRIBUTION,
    source: drees("fiche 5, graphique 4"),
    notes: "Pension personnelle, hors réversion. Lecture : la valeur en face de 1 100 € est la part des retraités dont la pension est comprise entre 1 000 et 1 100 €. Les pensions de plus de 4 500 € ne sont pas tracées. Dernières données disponibles à ce niveau de détail.",
    controls: [{ key: "carriere", options: [["toutes", "Tous les retraités"], ["complete", "Carrières complètes"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const d = rows.filter((r) => r.carriere === state.carriere && r.borne_sup < 9999);
      const long = d.flatMap((r) => ["femmes", "hommes"].map((sexe) => ({ x: r.borne_sup, sexe, v: r[sexe] })));
      const cumul = (s, b) => d.filter((r) => r.borne_sup <= b).reduce((a, r) => a + r[s], 0);
      const nom = { femmes: "Femmes", hommes: "Hommes" };
      return {
        marginLeft: 44,
        marginBottom: 46,
        y: { grid: true, label: null, tickFormat: (v) => `${v} %`, domain: [0, state.carriere === "complete" ? 13 : 8] },
        x: { label: "€ bruts par mois", labelAnchor: "center", labelArrow: "none", labelOffset: 40, tickFormat: fmt.int, ticks: etroit ? 4 : 9, domain: [0, 4500] },
        color: { domain: ["Femmes", "Hommes"], range: [FEMMES, HOMMES], legend: true },
        marks: [
          Plot.areaY(long, { x: "x", y2: "v", y1: 0, z: "sexe", fill: (r) => nom[r.sexe], fillOpacity: 0.15 }),
          Plot.lineY(long, { x: "x", y: "v", z: "sexe", stroke: (r) => nom[r.sexe], strokeWidth: 2.5 }),
          Plot.ruleY([0]),
        ],
        bulle: { data: d.map((r) => ({ ...r, haut: Math.max(r.femmes, r.hommes) })), x: "borne_sup", y: "haut", contenu: (r) => ({
          titre: `De ${fmt.int(r.borne_sup - 100)} à ${euros(r.borne_sup)} par mois`,
          colonnes: ["Femmes", "Hommes"],
          lignes: [
            { nom: "Dans cette tranche", valeurs: [pc1(r.femmes), pc1(r.hommes)] },
            { nom: `Jusqu'à ${euros(r.borne_sup)}`, valeurs: [pctInt(cumul("femmes", r.borne_sup)), pctInt(cumul("hommes", r.borne_sup))] },
          ],
        }) },
      };
    },
  },
  {
    id: "retraites-regimes",
    title: "La pension selon le régime",
    subtitle: "Pension brute mensuelle moyenne selon le régime principal de la carrière, fin 2024.",
    data: REGIMES,
    source: drees("fiche 5, tableau 4"),
    notes: "Total des pensions personnelles de base et complémentaires, hors réversion. Le régime principal est celui de plus de la moitié de la carrière. Ces moyennes ne sont pas directement comparables : les métiers, les niveaux de qualification et les durées de carrière diffèrent d'un régime à l'autre.",
    controls: [{ key: "carriere", options: [["toutes", "Tous les retraités"], ["complete", "Carrières complètes"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const d = pensionsParRegime(rows, state.carriere).map((r) => ({ ...r, label: etroit ? r.court : r.nom })).sort((a, b) => b.ensemble - a.ensemble);
      const mL = etroit ? 134 : 265, mR = 62, max = 3400;
      return {
        marginLeft: mL,
        marginRight: mR,
        height: 400,
        x: { axis: null, domain: [0, max] },
        y: { label: null, domain: d.map((r) => r.label) },
        marks: [
          Plot.barX(d, { y: "label", x: "ensemble", fill: (r) => (r.court === "Ensemble" ? ACCENT : MUTED) }),
          Plot.ruleX([0], { stroke: ENCRE }),
          Plot.text(d, { y: "label", x: "ensemble", text: (r) => euros(r.ensemble), dx: 4, textAnchor: "start" }),
        ],
        bulle: { data: d, x: "ensemble", y: "label", pointeur: "y", contenu: (r) => ({
          titre: r.nom,
          lignes: [
            { nom: "Femmes", couleur: FEMMES, valeurs: [euros(r.femmes)] },
            { nom: "Hommes", couleur: HOMMES, valeurs: [euros(r.hommes)] },
          ],
          total: { nom: "Ensemble", valeurs: [euros(r.ensemble)] },
        }) },
      };
    },
  },
  {
    id: "retraites-niveau-de-vie",
    title: "Le niveau de vie des retraités",
    subtitle: "Niveau de vie moyen des retraités, pour 100 en moyenne dans l'ensemble de la population. En tirets : projection.",
    data: NIVEAU,
    source: cor("figure 3.13, d'après les enquêtes Revenus fiscaux et sociaux de l'Insee"),
    notes: "Le niveau de vie est le revenu du ménage après impôts et prestations, rapporté à sa composition. Les enquêtes d'avant 1996 ne sont pas directement comparables aux suivantes. L'axe vertical ne part pas de zéro. Projection à législation inchangée, scénario de référence du COR.",
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const { obs } = observeProjete(rows);
      const reperes = [rows[0], obs.at(-1), rows.at(-1)];
      return {
        marginLeft: 38,
        marginRight: 30,
        y: { grid: true, label: null, domain: [65, 110] },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 5 : undefined },
        marks: [
          Plot.ruleY([100], { stroke: ENCRE, strokeDasharray: "2 3" }),
          Plot.text([[rows.at(-1).year, 100]], { text: () => (etroit ? "Moyenne : 100" : "Moyenne de la population : 100"), dy: -9, textAnchor: "end", fill: "var(--ink-2)" }),
          ...courbe(rows, { y: "rapport", stroke: ACCENT }),
          Plot.dot(reperes, { x: "year", y: "rapport", fill: ACCENT, r: 4 }),
          Plot.text([reperes[1]], { x: "year", y: "rapport", text: (r) => `${r.year} : ${fmt.int(r.rapport)}`, dy: 34, fontWeight: 600 }),
          Plot.text([reperes[0]], { x: "year", y: "rapport", text: (r) => `${r.year} : ${fmt.int(r.rapport)}`, dx: 10, dy: 4, textAnchor: "start" }),
          Plot.text([reperes[2]], { x: "year", y: "rapport", text: (r) => `${r.year} : ${fmt.int(r.rapport)}`, dy: 18, dx: 12, textAnchor: "end" }),
        ],
        bulle: { data: rows, x: "year", y: "rapport", contenu: (r) => ({
          titre: `${r.year}${mentionProjete(r)}`,
          lignes: [{ nom: "Niveau de vie, moyenne = 100", valeurs: [fmt.dec1(r.rapport)] }],
        }) },
      };
    },
  },
  {
    id: "retraites-pauvrete",
    title: "La pauvreté chez les retraités",
    subtitle: "Part des personnes dont le niveau de vie est inférieur à 60 % du niveau de vie médian.",
    data: PAUVRETE,
    source: cor("figure 3.17, d'après les enquêtes Revenus fiscaux et sociaux de l'Insee"),
    notes: "France métropolitaine, ménages en logement ordinaire : les personnes en maison de retraite ne sont pas comptées. Plusieurs ruptures de série (2010, 2012, 2020) ; l'année 2020 est fragile.",
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const S = { enfants: ["Moins de 18 ans", "#c98a1e"], ensemble: ["Ensemble", "var(--ink-2)"], retraites: ["Retraités", ACCENT] };
      const d = rows.filter((r) => r.groupe in S);
      const v = new Map(rows.map((r) => [`${r.groupe}|${r.year}`, r.taux]));
      const base = rows.filter((r) => r.groupe === "retraites");
      const fin = Object.keys(S).map((g) => d.filter((r) => r.groupe === g).at(-1));
      return {
        marginLeft: 44,
        marginRight: etroit ? 84 : 180,
        y: { grid: true, label: null, tickFormat: (t) => `${t} %`, domain: [0, 25] },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: "taux", z: "groupe", stroke: (r) => S[r.groupe][1], strokeWidth: (r) => (r.groupe === "retraites" ? 3 : 2) }),
          Plot.text(fin, { x: "year", y: "taux", text: (r) => `${etroit && r.groupe === "enfants" ? "Mineurs" : S[r.groupe][0]}${etroit ? "\n" : " "}${fmt.pct(r.taux)}`, textAnchor: "start", dx: 8, fill: (r) => S[r.groupe][1], fontWeight: 600 }),
        ],
        bulle: { data: base, x: "year", y: "taux", contenu: (r) => ({
          titre: `Taux de pauvreté en ${r.year}`,
          lignes: [
            { nom: S.enfants[0], couleur: S.enfants[1], valeurs: [pc1(v.get(`enfants|${r.year}`))] },
            { nom: S.ensemble[0], couleur: S.ensemble[1], valeurs: [pc1(v.get(`ensemble|${r.year}`))] },
            { nom: S.retraites[0], couleur: S.retraites[1], valeurs: [pc1(r.taux)], fort: true },
            { nom: "dont femmes", valeurs: [pc1(v.get(`retraitees-femmes|${r.year}`))] },
            { nom: "dont hommes", valeurs: [pc1(v.get(`retraites-hommes|${r.year}`))] },
          ],
        }) },
      };
    },
  },
  {
    id: "retraites-europe-revenu",
    title: "Le revenu des 65 ans ou plus en Europe",
    subtitle: "Niveau de vie médian des 65 ans ou plus, en pourcentage de celui des moins de 65 ans.",
    data: EUROPE,
    source: { name: "Eurostat, revenu médian relatif des personnes âgées (ilc_pnp2), enquête EU-SILC", url: "https://ec.europa.eu/eurostat/databrowser/view/ilc_pnp2/default/table" },
    notes: "Quinze pays comparés, pas l'ensemble des 27. Ligne pointillée : même niveau de vie médian avant et après 65 ans. L'année est celle de l'enquête, qui porte sur les revenus de l'année précédente. L'avantage d'être propriétaire de son logement n'est pas compté.",
    controls: VUE_EUROPE,
    plot: (rows, state, width = 800) => {
      const pc = europe(rows, "revenu-65");
      return state.vue === "evolution"
        ? evolutionEurope(pc, { width, domain: [60, 115], format: pctInt, seuil: 100, ticks: (v) => `${v} %`, format1: pctInt, label: null, mesure: "moins de 65 ans = 100 %" })
        : barresEurope(pc, { width, format: pctInt, seuil: 100 });
    },
  },
  {
    id: "retraites-age-depart",
    title: "L'âge de départ à la retraite",
    subtitle: "Âge moyen de départ, une fois neutralisées les différences de taille entre générations.",
    data: [AGE, AGE_PROJ],
    source: { name: "Drees, Les retraités et les retraites, édition 2026, fiche 15 ; projections : COR, rapport annuel de juin 2026, figure 2.5", url: URL_DREES },
    notes: "Âge conjoncturel de départ : âge moyen qu'aurait une génération qui partirait, à chaque âge, au même rythme que l'année observée. La Drees compte les résidents en France ; la série du COR, qui sert à la projection, compte tous les retraités, d'où un léger écart. L'axe vertical ne part pas de zéro.",
    controls: [{ key: "vue", options: [["sexe", "Femmes et hommes"], ["projection", "Projection jusqu'en 2070"]] }],
    plot: ([age, proj], state, width = 800) => {
      const etroit = width < 600;
      const y = { grid: true, label: null, domain: [59, 66], tickFormat: (v) => `${v} ans` };
      if (state.vue === "projection") {
        const { obs } = observeProjete(proj);
        const reperes = [proj[0], obs.at(-1), proj.at(-1)];
        return {
          marginLeft: 54,
          marginRight: 30,
          y,
          x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
          marks: [
            ...courbe(proj, { y: "age", stroke: ACCENT }),
            Plot.dot(reperes, { x: "year", y: "age", fill: ACCENT, r: 4 }),
            Plot.text(etroit ? [] : reperes.slice(0, 1), { x: "year", y: "age", text: (r) => `${r.year} : ${ans(r.age)}`, dy: -14, textAnchor: "start" }),
            Plot.text(reperes.slice(1, 2), { x: "year", y: "age", text: (r) => `${r.year} : ${ans(r.age)}`, dy: 14, dx: 8, textAnchor: "start", fontWeight: 600 }),
            Plot.text(reperes.slice(2), { x: "year", y: "age", text: (r) => `${r.year} : ${ans(r.age)}`, dy: -14, dx: 14, textAnchor: "end" }),
          ],
          bulle: { data: proj, x: "year", y: "age", contenu: (r) => ({ titre: `${r.year}${mentionProjete(r)}`, lignes: [{ nom: "Âge moyen de départ", valeurs: [ans(r.age)] }] }) },
        };
      }
      const d = age.filter((r) => r.sexe !== "ensemble");
      const tous = age.filter((r) => r.sexe === "ensemble");
      const v = new Map(age.map((r) => [`${r.sexe}|${r.year}`, r.age]));
      return {
        marginLeft: 54,
        marginRight: etroit ? 76 : 130,
        y,
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          Plot.lineY(d, { x: "year", y: "age", z: "sexe", stroke: (r) => (r.sexe === "femmes" ? FEMMES : HOMMES), strokeWidth: 2.5 }),
          ...["femmes", "hommes"].map((k) => Plot.text([d.filter((r) => r.sexe === k).at(-1)], { x: "year", y: "age", text: (r) => `${k === "femmes" ? "Femmes" : "Hommes"}${etroit ? "\n" : " "}${ans(r.age)}`, textAnchor: "start", dx: 8, dy: etroit ? (k === "femmes" ? -8 : 8) : 0, fill: k === "femmes" ? FEMMES : HOMMES, fontWeight: 600 })),
        ],
        bulle: { data: tous, x: "year", y: "age", contenu: (r) => ({
          titre: r.year,
          lignes: [
            { nom: "Femmes", couleur: FEMMES, valeurs: [ans(v.get(`femmes|${r.year}`))] },
            { nom: "Hommes", couleur: HOMMES, valeurs: [ans(v.get(`hommes|${r.year}`))] },
          ],
          total: { nom: "Ensemble", valeurs: [ans(r.age)] },
        }) },
      };
    },
  },
  {
    id: "retraites-age-legal",
    title: "L'âge légal selon l'année de naissance",
    subtitle: "Âge à partir duquel on peut partir à la retraite, avant et après la réforme de 2023, et depuis sa suspension.",
    data: AGE_LEGAL,
    source: cor("tableau 1.4, d'après la loi de financement de la sécurité sociale pour 2026"),
    notes: "Salariés du privé, indépendants et fonctionnaires sédentaires. Des départs plus tôt restent possibles, par exemple pour carrière longue, handicap, inaptitude ou dans certains métiers. Le tableau donne aussi la durée de cotisation demandée pour une pension sans décote.",
    controls: [{ key: "vue", options: [["graphique", "Graphique"], ["tableau", "Tableau"]] }],
    render: (rows, { width, state }) => {
      const nom = (g) => GENERATIONS[g] ?? String(g);
      const duree = (t) => `${t} trimestres`;
      if (state.vue === "tableau") {
        const t = el("table", "tm-table");
        const ligne = (tag, cells) => {
          const tr = el("tr");
          cells.forEach((c, i) => tr.append(el(tag, i ? "num" : null, c)));
          return tr;
        };
        const court = (v) => { const m = Math.round((v % 1) * 12); return `${Math.floor(v)} ans${m ? ` ${m} m.` : ""}`; };
        const etroit = width < 600;
        const head = el("thead"), body = el("tbody");
        head.append(ligne("th", etroit ? ["Naissance", "Réforme", "Suspension", "Durée"] : ["Année de naissance", "Avant 2023", "Réforme de 2023", "Après suspension", "Durée de cotisation"]));
        for (const r of rows) {
          const c = [nom(r.generation), court(r.age_avant), court(r.age_reforme), court(r.age_suspension), etroit ? `${r.duree_suspension} tr.` : duree(r.duree_suspension)];
          body.append(ligne("td", etroit ? [c[0], c[2], c[3], c[4]] : c));
        }
        t.append(head, body);
        return t;
      }
      const etroit = width < 600;
      const d = rows.map((r) => ({ ...r, label: nom(r.generation) }));
      const S = ["Avant la réforme", "Réforme de 2023", "Après suspension"];
      const mL = etroit ? 112 : 130, mR = 20;
      return dessiner({
        width,
        height: 60 + d.length * 26,
        marginLeft: mL,
        marginRight: mR,
        marginTop: 28,
        marginBottom: 10,
        style: { fontSize: etroit ? "12px" : "13px" },
        x: { label: null, axis: "top", tickSize: 0, domain: [61.75, 64.25], ticks: [62, 63, 64], tickFormat: (v) => `${v} ans`, grid: true },
        y: { label: null, tickSize: 0, domain: d.map((r) => r.label) },
        color: { domain: S, range: [MUTED, ROUGE, ACCENT], legend: true },
        marks: [
          Plot.link(d, { y: "label", x1: "age_avant", x2: "age_reforme", stroke: "var(--line)", strokeWidth: 3 }),
          Plot.dot(d, { y: "label", x: "age_avant", fill: () => S[0], r: 5 }),
          Plot.dot(d, { y: "label", x: "age_reforme", stroke: () => S[1], strokeWidth: 2, fill: "var(--bg)", r: 7 }),
          Plot.dot(d, { y: "label", x: "age_suspension", fill: () => S[2], r: 4.5 }),
        ],
      }, { data: d, x: "age_suspension", y: "label", pointeur: "y", contenu: (r) => ({
        titre: `Naissance : ${r.label}`,
        lignes: [
          { nom: S[0], couleur: MUTED, valeurs: [ageTexte(r.age_avant)] },
          { nom: S[1], couleur: ROUGE, valeurs: [ageTexte(r.age_reforme)] },
          { nom: S[2], couleur: ACCENT, valeurs: [ageTexte(r.age_suspension)], fort: true },
          { nom: "Durée de cotisation", valeurs: [duree(r.duree_suspension)] },
        ],
      }) });
    },
  },
  {
    id: "retraites-duree",
    title: "Le temps passé à la retraite",
    subtitle: "Durée moyenne de retraite selon l'année de naissance. Seconde vue : âge moyen de départ qui garderait le partage de 2025 entre années de travail et de retraite.",
    data: [DUREE, AGE_PROJ, PARTAGE],
    source: cor("figure 3.29, d'après la Drees"),
    notes: "Retraités de droit direct résidant en France ou à l'étranger. Scénario de référence du COR : la partie projetée dépend de l'espérance de vie future. Première vue : la projection est en tirets. Seconde vue : projection du COR à lois inchangées, et calcul de notre part à partir de la mortalité (ONU et Insee). Les axes verticaux ne partent pas de zéro.",
    controls: [{ key: "vue", options: [["duree", "Durée de retraite"], ["partage", "Âge à partage constant"]] }],
    plot: ([rows, proj, partage], state, width = 800) => {
      const etroit = width < 600;
      if (state.vue === "partage") {
        const p = proj.filter((r) => r.year >= partage[0].year);
        const v = new Map(partage.map((r) => [r.year, r.age]));
        const [a, b] = [partage.at(-1), p.at(-1)];
        const etiquette = (nom, r) => `${nom}${etroit ? "\n" : " "}${ans(r.age)}`;
        return {
          marginLeft: 54,
          marginRight: etroit ? 116 : 186,
          y: { grid: true, label: null, domain: [62, 67], ticks: 5, tickFormat: (t) => `${t} ans` },
          x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
          marks: [
            Plot.lineY(p, { x: "year", y: "age", stroke: MUTED, strokeWidth: 2.5 }),
            Plot.lineY(partage, { x: "year", y: "age", stroke: ACCENT, strokeWidth: 2.5 }),
            Plot.text([a], { x: "year", y: "age", text: (r) => etiquette("Partage constant", r), textAnchor: "start", dx: 8, fill: ACCENT, fontWeight: 600 }),
            Plot.text([b], { x: "year", y: "age", text: (r) => etiquette("Lois actuelles", r), textAnchor: "start", dx: 8, fontWeight: 600 }),
          ],
          bulle: { data: p.filter((r) => v.has(r.year)), x: "year", y: "age", contenu: (r) => ({
            titre: `Âge moyen de départ en ${r.year}${mentionProjete(r)}`,
            lignes: [
              { nom: "Pour garder le partage actuel", couleur: ACCENT, valeurs: [ans(v.get(r.year))] },
              { nom: "Avec les lois actuelles (COR)", couleur: MUTED, valeurs: [ans(r.age)] },
            ],
          }) },
        };
      }
      const d = rows.map((r) => ({ ...r, year: r.generation }));
      const v = new Map(d.map((r) => [`${r.sexe}|${r.year}`, r.duree]));
      const F = d.filter((r) => r.sexe === "femmes"), H = d.filter((r) => r.sexe === "hommes");
      return {
        marginLeft: 52,
        marginBottom: 46,
        marginRight: etroit ? 72 : 130,
        y: { grid: true, label: null, domain: [20, 30], tickFormat: (t) => `${t} ans` },
        x: { label: "Année de naissance", labelAnchor: "center", labelArrow: "none", labelOffset: 40, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          ...courbe(F, { y: "duree", stroke: FEMMES }),
          ...courbe(H, { y: "duree", stroke: HOMMES }),
          Plot.text([F.at(-1), H.at(-1)], { x: "year", y: "duree", text: (r) => `${r.sexe === "femmes" ? "Femmes" : "Hommes"}${etroit ? "\n" : " "}${ans(r.duree)}`, textAnchor: "start", dx: 8, fill: (r) => (r.sexe === "femmes" ? FEMMES : HOMMES), fontWeight: 600 }),
        ],
        bulle: { data: F.filter((r) => v.has(`hommes|${r.year}`)), x: "year", y: "duree", contenu: (r) => ({
          titre: `Naissance en ${r.year}${mentionProjete(r)}`,
          lignes: [
            { nom: "Femmes", couleur: FEMMES, valeurs: [ans(r.duree)] },
            { nom: "Hommes", couleur: HOMMES, valeurs: [ans(v.get(`hommes|${r.year}`))] },
          ],
        }) },
      };
    },
  },
  {
    id: "retraites-duree-niveau-de-vie",
    title: "Moins de temps de retraite pour les plus modestes",
    subtitle: "Nombre moyen d'années restant à vivre à 63 ans, ou risque de mourir avant cet âge, selon le niveau de vie.",
    data: VIE_NIVEAU,
    source: { name: "Insee, tables de mortalité par niveau de vie, 2020-2024", url: URL_INSEE_VIE },
    notes: "La population est classée en vingt groupes de même taille, des 5\u00a0% les plus modestes (à gauche) aux 5\u00a0% les plus aisés (à droite). Le niveau de vie est la moyenne mensuelle du groupe, en euros. Le risque de mourir avant 63 ans porte sur les personnes en vie à 20 ans, avec la mortalité de 2020-2024. Dans la première vue, l'axe vertical ne part pas de zéro.",
    controls: [{ key: "vue", options: [["esperance_63", "Années à vivre à 63 ans"], ["deces_avant_63", "Risque de mourir avant 63 ans"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const cle = state.vue;
      const risque = cle === "deces_avant_63";
      const format = risque ? pctInt : ans;
      const periode = rows.map((r) => r.periode).sort().at(-1);
      const d = rows.filter((r) => r.periode === periode);
      const F = d.filter((r) => r.sexe === "femmes"), H = d.filter((r) => r.sexe === "hommes");
      const homme = new Map(H.map((r) => [r.vingtile, r]));
      const couleur = (r) => (r.sexe === "femmes" ? FEMMES : HOMMES);
      const debuts = [F[0], H[0]], fins = [F.at(-1), H.at(-1)];
      return {
        marginLeft: risque ? 48 : 58,
        marginRight: etroit ? 70 : 128,
        marginBottom: 52,
        y: { grid: true, label: null, domain: risque ? [0, 25] : [14, 28], ticks: 6, tickFormat: (t) => (risque ? `${t} %` : `${t} ans`) },
        x: { label: "Niveau de vie mensuel moyen du groupe", labelAnchor: "center", labelArrow: "none", labelOffset: 44, domain: [0.2, 20], ticks: etroit ? [1, 10, 20] : [1, 5, 10, 15, 20], tickFormat: (v) => euros(homme.get(v).niveau_de_vie) },
        marks: [
          risque ? Plot.ruleY([0]) : null,
          Plot.lineY(d, { x: "vingtile", y: cle, z: "sexe", stroke: couleur, strokeWidth: 2.5 }),
          Plot.dot([...debuts, ...fins], { x: "vingtile", y: cle, fill: couleur, r: 4 }),
          Plot.text(debuts, { x: "vingtile", y: cle, text: (r) => format(r[cle]), textAnchor: "start", dx: 8, dy: risque ? -10 : 14, fill: couleur, fontWeight: 600 }),
          ...["femmes", "hommes"].map((s) => Plot.text(fins.filter((r) => r.sexe === s), { x: "vingtile", y: cle, text: (r) => `${s === "femmes" ? "Femmes" : "Hommes"}${etroit ? "\n" : " "}${format(r[cle])}`, textAnchor: "start", dx: 8, dy: risque ? (s === "femmes" ? 1 : -1) * (etroit ? 14 : 5) : 0, fill: couleur, fontWeight: 600 })),
        ],
        bulle: { data: F, x: "vingtile", y: cle, contenu: (r) => ({
          titre: `${r.vingtile === 1 ? "Les 5 % les plus modestes" : r.vingtile === 20 ? "Les 5 % les plus aisés" : `De ${5 * (r.vingtile - 1)} % à ${5 * r.vingtile} % de la population`} : ${euros(r.niveau_de_vie)} par mois`,
          lignes: [
            { nom: "Femmes", couleur: FEMMES, valeurs: [risque ? pc1(r[cle]) : ans(r[cle])] },
            { nom: "Hommes", couleur: HOMMES, valeurs: [risque ? pc1(homme.get(r.vingtile)[cle]) : ans(homme.get(r.vingtile)[cle])] },
          ],
        }) },
      };
    },
  },
  {
    id: "retraites-ocde-age-normal",
    title: "L'âge normal de la retraite dans 19 pays",
    subtitle: "Âge auquel on peut partir sans décote après une carrière complète commencée à 22 ans, selon qu'on part à la retraite ou qu'on commence à travailler en 2024.",
    data: OCDE,
    source: ocde("tableaux 3.5 et 3.6", "future-retirement-ages_23752280"),
    notes: "Quinze pays de l'Union européenne, Royaume-Uni, Suisse, États-Unis et Japon. L'âge futur suit les lois en vigueur, y compris les hausses automatiques liées à l'espérance de vie, comme au Danemark ou en Italie : dans ces pays, il s'agit d'une projection. Les études ne sont pas comptées comme des années cotisées.",
    controls: [{ key: "sexe", options: [["femmes", "Femmes"], ["hommes", "Hommes"]] }],
    plot: (rows, state, width = 800) => {
      const A = (r) => r[`age-actuel|${state.sexe}`], B = (r) => r[`age-futur|${state.sexe}`];
      return pointsParPays(ocdeParPays(rows), {
        etroit: width < 600, state, tri: "debut", domain: [59, 76], ticks: [60, 65, 70, 75],
        series: [{ cle: "depart", nom: "Départ en 2024", valeur: A, couleur: "#c98a1e", anneau: true }, { cle: "debut", nom: "Début de carrière en 2024", valeur: B, couleur: ACCENT }],
        bulle: (r) => ({
          titre: r.nom,
          colonnes: ["Femmes", "Hommes"],
          lignes: [
            { nom: "Départ en 2024", couleur: "#c98a1e", valeurs: ["femmes", "hommes"].map((s) => ans(r[`age-actuel|${s}`])) },
            { nom: "Début en 2024", couleur: ACCENT, valeurs: ["femmes", "hommes"].map((s) => ans(r[`age-futur|${s}`])) },
          ],
        }),
      });
    },
  },
  {
    id: "retraites-ocde-age-effectif",
    title: "L'âge auquel on cesse vraiment de travailler",
    subtitle: "Âge moyen de sortie du marché du travail, par pays.",
    data: OCDE,
    source: ocde("figure 6.13", "effective-age-of-labour-market-exit_fd1212b7"),
    notes: "Estimation de l'OCDE pour les personnes de 40 ans ou plus, à partir des enquêtes sur l'emploi. C'est l'âge où l'on quitte le marché du travail, pas celui où l'on touche sa pension : il diffère donc de l'âge de départ de la Drees. L'OCDE conseille de comparer les pays entre eux plutôt que d'interpréter le niveau exact.",
    controls: VUES_OCDE,
    plot: (rows, state, width = 800) => plotOcde(rows, { mesure: "age-effectif", state, width, domain: [59.4, 68.6], domainEvolution: [54, 74], ticks: width < 600 ? [60, 64, 68] : [60, 62, 64, 66, 68] }),
  },
  {
    id: "retraites-ocde-duree",
    title: "Le temps passé à la retraite dans 19 pays",
    subtitle: "Nombre d'années qu'il reste à vivre en moyenne à l'âge de sortie du marché du travail.",
    data: OCDE,
    source: ocde("figure 6.15, à partir des tables de mortalité de l'ONU", "expected-life-years-after-labour-market-exit_c35d2a11"),
    notes: "Calculé avec la mortalité observée l'année indiquée, sans tenir compte des gains futurs d'espérance de vie. Les valeurs diffèrent donc de celles du graphique par génération.",
    controls: VUES_OCDE,
    plot: (rows, state, width = 800) => plotOcde(rows, { mesure: "duree", state, width, domain: [15.4, 27], domainEvolution: [8, 30], ticks: width < 600 ? [16, 20, 24] : [16, 18, 20, 22, 24, 26] }),
  },
  {
    id: "retraites-projection",
    title: "Les dépenses de retraite d'ici 2070",
    subtitle: "Ensemble des régimes obligatoires, en pourcentage du PIB. En tirets : projection à législation inchangée.",
    data: COMPTES,
    source: cor("figure 2.13"),
    notes: "Scénario de référence : 1,45 enfant par femme, solde migratoire de 150 000 personnes par an, productivité en hausse de 0,7 % par an et chômage de 7 % à partir de 2040.",
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const d = comptesParAnnee(rows);
      const { obs, proj } = observeProjete(d);
      const reperes = [obs.at(-1), proj.at(-1)];
      return {
        marginLeft: 44,
        marginRight: 48,
        y: { grid: true, label: null, tickFormat: (v) => `${v} %`, domain: [0, 18] },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          Plot.ruleY([0], { stroke: ENCRE }),
          ...courbe(d, { y: "depenses", stroke: ACCENT }),
          Plot.dot(reperes, { x: "year", y: "depenses", fill: ACCENT, r: 4 }),
          Plot.text(reperes, { x: "year", y: "depenses", text: (r) => `${r.year} : ${fmt.pct(r.depenses)}`, dy: -16, fontWeight: 600 }),
        ],
        bulle: { data: d, x: "year", y: "depenses", contenu: (r) => ({
          titre: `${r.year}${mentionProjete(r)}`,
          lignes: [{ nom: "Dépenses, en % du PIB", couleur: ACCENT, valeurs: [pc1(r.depenses)] }],
        }) },
      };
    },
  },
  {
    id: "retraites-sensibilite",
    title: "Et si les hypothèses changent ?",
    subtitle: "Dépenses de retraite en 2070 quand une seule hypothèse change, en pourcentage du PIB.",
    data: [SENSIBILITE, COMPTES],
    source: cor("figures 2.18 à 2.22 et chapitre 1"),
    notes: "Trait vertical : scénario de référence. Chaque ligne relie les résultats obtenus avec l'hypothèse basse et l'hypothèse haute, les autres restant inchangées. Dans la réalité, plusieurs hypothèses peuvent s'écarter en même temps.",
    plot: ([sens, comptes], state, width = 800) => {
      const etroit = width < 600;
      const y = Math.max(...sens.map((r) => r.year));
      const ref = comptes.find((r) => r.serie === "depenses" && r.year === y).pct_pib;
      const val = (h, n) => sens.find((r) => r.hypothese === h && r.niveau === n && r.year === y).pct_pib;
      const f = fmt.pct;
      const d = Object.entries(HYPOTHESES).map(([h, [nom, bas, haut, centre]]) => ({ nom, bas, haut, centre, b: val(h, "basse"), h: val(h, "haute") }))
        .sort((a, b) => Math.abs(b.h - b.b) - Math.abs(a.h - a.b));
      const pts = d.flatMap((r) => [{ nom: r.nom, v: r.b, t: r.bas }, { nom: r.nom, v: r.h, t: r.haut }].map((p, i, l) => ({ ...p, gauche: p.v < l[1 - i].v })));
      const dom = etroit ? [13.2, 17.4] : [12, 18.6];
      const texte = (gauche) => Plot.text(pts.filter((p) => p.gauche === gauche), { y: "nom", x: "v", text: (p) => (etroit ? f(p.v) : `${p.t.replace(" par femme", "")} : ${f(p.v)}`), dx: gauche ? -9 : 9, textAnchor: gauche ? "end" : "start" });
      return {
        marginLeft: 120,
        marginRight: 16,
        marginTop: 34,
        marginBottom: 10,
        height: 320,
        x: { axis: null, domain: dom },
        y: { label: null, domain: d.map((r) => r.nom) },
        marks: [
          Plot.ruleX([ref], { stroke: ENCRE, strokeDasharray: "3 3" }),
          Plot.text([ref], { x: (v) => v, frameAnchor: "top", dy: -18, text: (v) => `Référence : ${f(v)}`, fontWeight: 600 }),
          Plot.link(d, { y: "nom", x1: "b", x2: "h", stroke: ACCENT, strokeWidth: 5, strokeOpacity: 0.3 }),
          Plot.dot(pts, { y: "nom", x: "v", fill: ACCENT, r: 5 }),
          texte(true),
          texte(false),
        ],
        bulle: { data: d.map((r) => ({ ...r, ref })), x: "ref", y: "nom", pointeur: "y", contenu: (r) => ({
          titre: `${r.nom} : dépenses en ${y}`,
          lignes: [
            { nom: r.bas, valeurs: [f(r.b)] },
            { nom: `${r.centre} (référence)`, valeurs: [f(ref)], fort: true },
            { nom: r.haut, valeurs: [f(r.h)] },
          ],
        }) },
      };
    },
  },
  {
    id: "retraites-croissance",
    title: "Ce que la croissance laisserait aux actifs",
    subtitle: "Hausse, de 2025 à 2070, du revenu qui reste à chaque actif une fois les retraites payées, selon l'âge moyen de départ en 2070 et la hausse de la productivité (boutons). Hors inflation.",
    data: CROISSANCE,
    source: { ...onu, name: "calcul de notre part d'après l'ONU, les hypothèses centrales de l'Insee et le rapport du COR de juin 2026" },
    notes: "« Partage constant » : âge qui garde le rapport de 2025 entre années de retraite et années de travail. Les pensions sont supposées suivre les salaires, alors que les lois actuelles les font suivre les prix. Le taux d'emploi est supposé identique à tout âge avant le départ. 0,7 % par an est l'hypothèse de productivité du COR ; 0,2 % est le rythme observé de 2015 à 2025.",
    controls: [{ key: "productivite", options: [["0.7", "+0,7\u00a0% par an"], ["0.2", "+0,2\u00a0% par an"], ["1", "+1,0\u00a0% par an"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const NOMS = { inchange: "Âge de 2025", "droit-actuel": "Âge prévu (COR)", partage: "Partage constant" };
      const nom = (r) => `${NOMS[r.scenario]}${etroit ? "\n" : " : "}${ans(r.age)}`;
      const d = rows.filter((r) => r.productivite === Number(state.productivite)).map((r) => ({ ...r, nom: nom(r), gain: r.indice - 100 }));
      return {
        marginLeft: etroit ? 124 : 196,
        marginRight: 56,
        marginTop: 6,
        marginBottom: 6,
        height: 170,
        x: { axis: null, domain: [0, Math.max(...rows.map((r) => r.indice)) - 100] },
        y: { label: null, domain: d.map((r) => r.nom), padding: 0.3 },
        marks: [
          Plot.barX(d, { y: "nom", x: "gain", fill: ACCENT }),
          Plot.ruleX([0], { stroke: ENCRE }),
          Plot.text(d, { y: "nom", x: "gain", text: (r) => `+${pctInt(r.gain)}`, textAnchor: "start", dx: 6 }),
        ],
        bulle: { data: d, x: "gain", y: "nom", pointeur: "y", contenu: (r) => ({
          titre: `Départ à ${ans(r.age)} en 2070`,
          lignes: [
            { nom: "Revenu par actif après les retraites", valeurs: [`+${pc1(r.gain)}`] },
            { nom: "Part des retraites dans le PIB", valeurs: [pc1(r.pct_pib)] },
          ],
        }) },
      };
    },
  },
];
