// Graphiques de la page « Logement ».
// Chaque graphique : métadonnées (titre, source, notes) + fonction plot(rows).
// Les données viennent des CSV de /public/data/logement (scripts/fetch-logement.mjs).
import * as Plot from "@observablehq/plot";
import { fmt } from "./format.js";
import { PAYS } from "./depenses-publiques.js";
import { ecarter, evolutionEurope, signe, VUE_EUROPE } from "./dette-deficit.js";
import { barresEurope, pointsParPays } from "./retraites.js";

const DIR = "/data/logement";
const PARC = `${DIR}/parc.csv`;
const TERRITOIRES = `${DIR}/parc-territoires.csv`;
const STATUT = `${DIR}/statut-occupation.csv`;
const STATUT_AGE = `${DIR}/statut-age.csv`;
const EFFORT = `${DIR}/taux-effort.csv`;
const EUROPE = `${DIR}/europe.csv`;
const SERIES = `${DIR}/series-longues.csv`;
const CREDIT = `${DIR}/credit.csv`;
const PRIX_M2 = `${DIR}/prix-m2.csv`;
const SOCIAL = `${DIR}/logement-social.csv`;
const AIDES = `${DIR}/aides.csv`;
const CONDITIONS = `${DIR}/conditions.csv`;
const MULTI = `${DIR}/multiproprietaires.csv`;
const REPERES = `${DIR}/reperes.csv`;
const EFFORT_COMMUNES = `${DIR}/taux-effort-communes.csv`;
const EFFORT_PARIS = `${DIR}/taux-effort-paris.csv`;
const PRIX_LIEUX = `${DIR}/prix-lieux.csv`;
const REVENU_REGIONS = `${DIR}/revenu-regions.csv`;
const LOYERS_VILLES = `${DIR}/loyers-villes.csv`;
const LOYERS_AGGLOS = `${DIR}/loyers-agglos.csv`;
const CONSTRUCTION = `${DIR}/construction-types.csv`;
const CONCENTRATION = `${DIR}/concentration.csv`;
const SANS_DOMICILE = `${DIR}/sans-domicile.csv`;

export const URL_PARC = "https://www.insee.fr/fr/statistiques/9055697";
export const URL_EFFORT = "https://www.insee.fr/fr/statistiques/9053584";
export const URL_CONDITIONS = "https://www.insee.fr/fr/statistiques/8727513";
export const URL_MULTI = "https://www.insee.fr/fr/statistiques/8538622";
export const URL_SANS_DOMICILE = "https://www.insee.fr/fr/statistiques/9182850";
export const URL_PRIX = "https://www.insee.fr/fr/statistiques/9177960";
export const URL_IGEDD = "https://www.igedd.developpement-durable.gouv.fr/prix-immobilier-evolution-a-long-terme-a1048.html";
export const URL_COMPTE = "https://www.statistiques.developpement-durable.gouv.fr/rapport-du-compte-du-logement-2025";
export const URL_USH = "https://www.union-habitat.org/centre-de-ressources/economie-financement/la-demande-et-les-attributions-de-logement-social-fin-0";
export const URL_DVF = "https://www.data.gouv.fr/datasets/statistiques-dvf";
export const URL_TRESOR = "https://www.tresor.economie.gouv.fr/Articles/572b5c4f-81c1-4879-ba96-50962e878252/files/7b57ca30-411c-4af3-8785-01924c8ef73d";
export const URL_EFFORT_PARIS = "https://www.insee.fr/fr/statistiques/8985288";
export const URL_PRIX_LIEUX = "https://www.insee.fr/fr/statistiques/9149846";
export const URL_LOYERS_VILLES = "https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025";
export const URL_LOYERS_AGGLOS = "https://www.data.gouv.fr/datasets/56fd90e8c751df174ac485cb";
export const URL_SITADEL = "https://www.data.gouv.fr/datasets/689c42f628fdf2cb0222b772/";
export const URL_CONCENTRATION = "https://www.insee.fr/fr/statistiques/5432517";
export const URL_NIVEAU_DE_VIE = "https://www.insee.fr/fr/statistiques/8216285";
export const URL_ENCADREMENT = "https://www.anil.org/aj-experimentation-encadrement-niveau-loyers-zones-tendues/";
export const urlEurostat = (d) => `https://ec.europa.eu/eurostat/databrowser/view/${d}/default/table`;

const ACCENT = "var(--accent)";
const MUTED = "var(--muted-mark)";
const ENCRE = "var(--ink)";
const VERT = "#2f8f80";
const OCRE = "#c98a1e";
const VIOLET = "#7c6fd0";
const TIRETS = "5 4";

const BRUN = "#8a6a4a";
const pc1 = (v) => `${fmt.dec1(v)} %`;
const euros = (v) => `${fmt.int(v)} €`;
const euros1 = (v) => `${fmt.dec1(v)} €`;
const milliers = (v) => fmt.int(1000 * Math.round(v / 1000));
const graduationPct = (v) => `${v} %`;

// Étiquettes de fin de courbe : « Nom valeur », sur deux lignes quand la place manque
const etiquettes = (fins, { etroit, format, ecart = 0 }) => Plot.text(ecarter(fins, ecart), {
  x: "year", y: "ly", text: (r) => `${r.nom}${etroit ? "\n" : " "}${format(r.value)}`, textAnchor: "start", dx: 8, fill: (r) => r.couleur, fontWeight: 600,
});
// Barres horizontales simples, valeur au bout de la barre
function barres(d, { valeur, format, etroit, marge = [120, 180], max, mis = () => false, neutre = ACCENT, hauteur = 34, droite = 64, bulle }) {
  return {
    marginLeft: etroit ? marge[0] : marge[1],
    marginRight: droite,
    marginTop: 6,
    marginBottom: 6,
    height: 12 + d.length * hauteur,
    x: { axis: null, domain: [0, max ?? Math.max(...d.map((r) => r[valeur]))] },
    y: { label: null, domain: d.map((r) => r.nom), padding: 0.25 },
    marks: [
      Plot.barX(d, { y: "nom", x: valeur, fill: (r) => (mis(r) ? "var(--ink-2)" : typeof neutre === "function" ? neutre(r) : neutre) }),
      Plot.ruleX([0], { stroke: ENCRE }),
      Plot.text(d, { y: "nom", x: valeur, text: (r) => format(r[valeur]), textAnchor: "start", dx: 5, fontWeight: (r) => (mis(r) ? 600 : 400) }),
    ],
    bulle: { data: d, x: valeur, y: "nom", pointeur: "y", contenu: bulle },
  };
}
// Plusieurs barres horizontales par groupe, le nom du groupe à gauche ou au-dessus.
// `d` : [{ nom, fort, valeurs: { <nom de série>: nombre } }] ; positions verticales calculées pour que la bulle suive le groupe survolé
function barresGroupees(d, { series, etroit, format, max, marge, dessus = false, bulle }) {
  const pas = dessus ? 74 : 62, epaisseur = 22;
  const debut = (i) => i * pas + (dessus ? 26 : 8);
  const b = d.flatMap((r, i) => series.map((s, j) => ({ serie: s.nom, v: r.valeurs[s.nom], y1: debut(i) + j * epaisseur, y2: debut(i) + (j + 1) * epaisseur - 2 })));
  const groupes = d.map((r, i) => ({ ...r, milieu: debut(i) + (series.length * epaisseur) / 2 - 1, haut: debut(i) - 11, bout: Math.max(...Object.values(r.valeurs)) }));
  const h = d.length * pas + 4;
  return {
    marginLeft: marge ?? (dessus ? 8 : etroit ? 98 : 190), marginRight: 58, marginTop: 0, marginBottom: 0, height: h,
    x: { axis: null, domain: [0, max] },
    y: { axis: null, domain: [0, h], range: [0, h] },
    color: { domain: series.map((s) => s.nom), range: series.map((s) => s.couleur), legend: true },
    marks: [
      Plot.rect(b, { x1: 0, x2: "v", y1: "y1", y2: "y2", fill: "serie" }),
      Plot.ruleX([0], { stroke: ENCRE }),
      Plot.text(b, { x: "v", y: (r) => (r.y1 + r.y2) / 2, text: (r) => format(r.v), textAnchor: "start", dx: 5 }),
      Plot.text(groupes, dessus
        ? { x: 0, y: "haut", text: "nom", textAnchor: "start", dx: 6, fontWeight: 600 }
        : { x: 0, y: "milieu", text: "nom", textAnchor: "end", dx: -8, fontWeight: (r) => (r.fort ? 700 : 400) }),
    ],
    bulle: { data: groupes, x: "bout", y: "milieu", pointeur: "y", contenu: bulle },
  };
}
// Barres horizontales empilées jusqu'à 100 % ; la valeur est écrite dans la barre s'il y a la place
function barresEmpilees(d, { series, etroit, marge = [84, 130], seuil = 6, bulle }) {
  const parts = d.flatMap((r) => {
    let x = 0;
    return series.map((s) => ({ nom: r.nom, serie: s.nom, v: r[s.cle], x1: x, x2: (x += r[s.cle]) }));
  });
  return {
    marginLeft: etroit ? marge[0] : marge[1],
    marginRight: 10,
    marginTop: 6,
    marginBottom: 6,
    height: 12 + d.length * 38,
    x: { axis: null, domain: [0, 100] },
    y: { label: null, domain: d.map((r) => r.nom), padding: 0.2 },
    color: { domain: series.map((s) => s.nom), range: series.map((s) => s.couleur), legend: true },
    marks: [
      Plot.barX(parts, { y: "nom", x1: "x1", x2: (r) => Math.min(100, r.x2), fill: "serie" }),
      Plot.ruleX([0], { stroke: ENCRE }),
      Plot.text(parts.filter((r) => r.v >= seuil * (etroit ? 1.6 : 1)), { y: "nom", x: (r) => (r.x1 + r.x2) / 2, text: (r) => fmt.int(r.v), fill: (r) => series.find((s) => s.nom === r.serie).texte ?? "white" }),
    ],
    bulle: { data: d.map((r) => ({ ...r, milieu: 50 })), x: "milieu", y: "nom", pointeur: "y", point: false, contenu: bulle },
  };
}

// Prix et loyers rapportés au revenu disponible moyen par ménage, base 100 en 2000
export function prixRevenu(rows) {
  const d = rows.map((r) => ({ ...r, revenu: (r.revenu_menages_md * 1e6) / r.menages_milliers }));
  const b = d.find((r) => r.year === 2000);
  return d.map((r) => ({
    ...r,
    prixRevenu: (100 * (r.prix / r.revenu)) / (b.prix / b.revenu),
    loyersRevenu: (100 * (r.loyers / r.revenu)) / (b.loyers / b.revenu),
    prixReel: (100 * (r.prix / r.ipc)) / (b.prix / b.ipc),
    loyersReel: (100 * (r.loyers / r.ipc)) / (b.loyers / b.ipc),
  }));
}

// Prix de vente rapporté au revenu disponible par habitant de la région, base 100 en 2000 (Paris : revenu de l'Île-de-France)
export const LIEUX_REVENU = {
  france: ["France", "FR", ACCENT], paris: ["Paris (appartements)", "FR10", OCRE], FR10: ["Île-de-France", "FR10", VIOLET],
  FRL0: ["Provence-Alpes-Côte d'Azur", "FRL0", VERT], FRK2: ["Rhône-Alpes", "FRK2", BRUN],
};
export function prixRevenuLieux(prix, revenus) {
  const revenu = new Map(revenus.map((r) => [`${r.geo}${r.year}`, r.value]));
  return Object.entries(LIEUX_REVENU).flatMap(([zone, [nom, geo]]) => {
    const l = prix.filter((r) => r.zone === zone && revenu.has(geo + r.year)).map((r) => ({ zone, nom, year: r.year, brut: r.indice / revenu.get(geo + r.year) }));
    const base = l.find((r) => r.year === 2000).brut;
    return l.map((r) => ({ ...r, v: (100 * r.brut) / base }));
  });
}

// Prix des appartements anciens selon le lieu, base 100 en 2000, inflation comprise (`v`) ou déduite (`reel`)
export const LIEUX_PRIX = {
  "france-appartements": ["France", ACCENT], paris: ["Paris", OCRE], "petite-couronne": ["Petite couronne", VIOLET], lyon: ["Lyon", VERT], marseille: ["Marseille", BRUN], "province-appartements": ["Province", "var(--ink-2)"],
};
export function prixAppartements(prix, series) {
  const ipc = new Map(series.map((r) => [r.year, r.ipc]));
  return Object.entries(LIEUX_PRIX).flatMap(([zone, [nom]]) => {
    const l = prix.filter((r) => r.zone === zone && r.year >= 2000);
    const b = l.find((r) => r.year === 2000);
    return l.map((r) => ({ zone, nom, year: r.year, v: (100 * r.indice) / b.indice, reel: (100 * r.indice * ipc.get(2000)) / b.indice / ipc.get(r.year) }));
  });
}

// Encadrement du niveau des loyers : date d'entrée en vigueur dans la ville centre (Anil)
export const ENCADREMENT = { Paris: "juillet 2019", Lille: "mars 2020", Lyon: "novembre 2021", Montpellier: "juillet 2022", Bordeaux: "juillet 2022" };
// Loyer médian des agglomérations, base 100 en 2019, pour tous les locataires (`median`) ou les nouveaux (`median_recents`)
export function loyersIndice(rows, k) {
  return rows.filter((r) => r[k] && r.year >= 2015).map((r) => ({ ...r, nom: r.agglomeration, encadre: r.agglomeration in ENCADREMENT, v: (100 * r[k]) / rows.find((q) => q.agglomeration === r.agglomeration && q.year === 2019)[k] }));
}

// Prix d'achat au mètre carré divisé par une année de loyer, dans les grandes villes
export const anneesDeLoyer = (prix, loyers) => villes(prix).map((r) => { const l = loyers.find((q) => q.nom === r.nom); return { ...r, loyer: l.loyer, annonces: l.annonces, annees: r.appartement / (12 * l.loyer) }; });

// Ménages, logements possédés et logements loués selon le nombre de logements du ménage, 5 et plus regroupés. Un logement possédé
// par plusieurs ménages compte dans chaque groupe : les parts des logements sont ramenées à un total de 100
export function partsParGroupe(rows) {
  const G = [["Aucun logement", ["0"]], ["1 logement", ["1"]], ["2 logements", ["2"]], ["3 ou 4 logements", ["3-4"]], ["5 logements ou plus", ["5-9", "10-19", "20-plus"]]];
  const somme = (k, c) => rows.filter((r) => !c || c.includes(String(r.logements))).reduce((s, r) => s + r[k], 0);
  return G.map(([nom, c]) => ({ nom, ...Object.fromEntries(["menages", "parc", "loues"].map((k) => [k, (100 * somme(k, c)) / somme(k)])) }));
}

// Taux et durée moyens des crédits par année, et mensualité d'un même logement rapportée au revenu moyen (base 100 la première année) :
// achat entièrement emprunté au taux et sur la durée moyens de l'année, prix et revenu de l'IGEDD
export function creditParAnnee(credit, series) {
  const moyenne = (l, k) => l.reduce((s, r) => s + r[k], 0) / l.length;
  const pr = new Map(prixRevenu(series).map((r) => [r.year, r]));
  const d = [...new Set(credit.map((r) => r.year))].filter((y) => pr.has(y)).map((year) => {
    const l = credit.filter((r) => r.year === year);
    const taux = moyenne(l, "taux"), mois = moyenne(l, "duree_mois");
    const i = taux / 1200;
    const annuite = i / (1 - (1 + i) ** -mois);
    return { year, taux, mois, prixRevenu: pr.get(year).prixRevenu, brut: annuite * pr.get(year).prixRevenu };
  });
  return d.map((r) => ({ ...r, mensualite: (100 * r.brut) / d[0].brut, prix: (100 * r.prixRevenu) / d[0].prixRevenu }));
}

// Noms de département : le fichier DVF les écrit sans accents
const ACCENTS = { Nievre: "Nièvre", "Haute-Saone": "Haute-Saône", Correze: "Corrèze", Ardeche: "Ardèche", Ariege: "Ariège", "Cote-d'Or": "Côte-d'Or", "Cotes-d'Armor": "Côtes-d'Armor", Drome: "Drôme", Finistere: "Finistère", Herault: "Hérault", Isere: "Isère", Lozere: "Lozère", "Puy-de-Dome": "Puy-de-Dôme", "Pyrenees-Atlantiques": "Pyrénées-Atlantiques", "Hautes-Pyrenees": "Hautes-Pyrénées", "Pyrenees-Orientales": "Pyrénées-Orientales", Rhone: "Rhône", "Bouches-du-Rhone": "Bouches-du-Rhône", "Saone-et-Loire": "Saône-et-Loire", "Deux-Sevres": "Deux-Sèvres", Vendee: "Vendée", "La Reunion": "La Réunion" };
export const departements = (rows) => rows.filter((r) => r.echelle === "departement").map((r) => ({ ...r, nom: ACCENTS[r.nom] ?? r.nom })).sort((a, b) => b.ensemble - a.ensemble);
export const villes = (rows) => rows.filter((r) => r.echelle === "ville").sort((a, b) => b.appartement - a.appartement);

export const STATUTS = {
  sans_charge: ["Propriétaires sans emprunt", "Propr. sans\nemprunt", ACCENT],
  accedants: ["Propriétaires avec emprunt", "Propr. avec\nemprunt", VERT],
  prives: ["Locataires du privé", "Locataires\ndu privé", OCRE],
  publics: ["Locataires du public", "Locataires\ndu public", VIOLET],
};
const AGES = { "moins-30": "Moins de 30 ans", "30-39": "30-39 ans", "40-49": "40-49 ans", "50-64": "50-64 ans", "65-74": "65-74 ans", "75-plus": "75 ans ou plus", ensemble: "Ensemble" };
const GROUPES_EFFORT = {
  q1: ["Quart le plus modeste", "Quart le plus\nmodeste"], q2: ["Deuxième quart", "Deuxième\nquart"], q3: ["Troisième quart", "Troisième\nquart"], q4: ["Quart le plus aisé", "Quart le\nplus aisé"], ensemble: ["Ensemble", "Ensemble"],
  prive: ["Locataires du privé", "Locataires\ndu privé"], social: ["Locataires du social", "Locataires\ndu social"], accedant: ["Propriétaires avec emprunt", "Propr. avec\nemprunt"], "non-accedant": ["Propriétaires sans emprunt", "Propr. sans\nemprunt"],
};
const COMMUNES = {
  "grands-centres": ["Grandes villes", "Grandes\nvilles"], "centres-intermediaires": ["Villes moyennes", "Villes\nmoyennes"], "petites-villes": ["Petites villes", "Petites\nvilles"],
  ceintures: ["Périphérie des villes", "Périphérie\ndes villes"], bourgs: ["Bourgs ruraux", "Bourgs\nruraux"], rural: ["Campagne peu dense", "Campagne\npeu dense"],
};
const MENAGES_PARIS = { "femme-seule": "Femme seule", "homme-seul": "Homme seul", monoparentale: "Famille monoparentale", couple: "Couple sans enfant", "couple-enfants": "Couple avec enfants", ensemble: "Ensemble" };
export const TYPES_CONSTRUITS = {
  maison: ["Maisons individuelles", ACCENT],
  "maison-groupee": ["Maisons groupées (lotissements)", VERT],
  immeuble: ["Appartements en immeuble", OCRE],
  residence: ["Résidences (étudiants, seniors…)", VIOLET],
};
const POSTES = { loyers: "Loyer", emprunts: "Remboursement d'emprunt", energie: "Énergie", charges: "Charges et eau", taxe_fonciere: "Taxe foncière", taxe_habitation: "Taxe d'habitation" };
export const TYPES_AIDES = {
  prestations: ["Aides versées aux ménages (APL…)", ACCENT],
  fiscaux: ["Avantages fiscaux", OCRE],
  investissement: ["Subventions à l'investissement", VERT],
  taux: ["Prêts à taux réduit", VIOLET],
  exploitation: ["Autres subventions", "#8a6a4a"],
};
const SITUATIONS = { centre: "Centre d'hébergement", "centre-asile": "Centre pour demandeurs d'asile et réfugiés", hotel: "Hôtel payé par une aide", "sans-abri": "Sans abri" };
const NOMS_UE = { ...PAYS, EU27_2020: "UE (27)" };
const europe = (rows, k) => rows.filter((r) => r.indicateur === k).map((r) => ({ ...r, pays: PAYS[r.geo] ?? r.geo }));
const DEFAUTS = { cher: "Trop cher", chaud: "Trop chaud l'été", froid: "Difficile ou coûteux à chauffer", bruyant: "Trop bruyant", sombre: "Trop sombre" };

// Une courbe par lieu, base 100 en 2000, la France en gras
function courbesLieux(d, { cle, noms, domain, width, courts = {} }) {
  const etroit = width < 600;
  const court = (nom) => (etroit ? courts[nom] ?? nom : nom);
  const annees = [...new Set(d.map((r) => r.year))].sort((a, b) => a - b).map((year) => {
    const l = d.filter((r) => r.year === year);
    return { year, l, v: l.find((r) => r.nom === "France")[cle] };
  });
  const fin = annees.at(-1);
  return {
    marginLeft: 40, marginRight: etroit ? 142 : 214, height: 400,
    y: { grid: true, label: null, domain, ticks: 5 },
    x: { label: null, tickFormat: fmt.year, ticks: etroit ? 3 : undefined },
    marks: [
      Plot.ruleY([100], { stroke: "var(--ink-2)", strokeDasharray: "3 3" }),
      ...[...noms].reverse().map((s) => Plot.lineY(d.filter((r) => r.nom === s.nom), { x: "year", y: cle, stroke: s.couleur, strokeWidth: s.nom === "France" ? 3.5 : 2 })),
      etiquettes(noms.map((s) => ({ year: fin.year, value: fin.l.find((r) => r.nom === s.nom)[cle], nom: court(s.nom), couleur: s.couleur })), { etroit: false, format: fmt.int, ecart: (domain[1] - domain[0]) * 0.05 }),
    ],
    bulle: { data: annees, x: "year", y: "v", contenu: (r) => ({
      titre: `${r.year}, base 100 en 2000`,
      lignes: noms.map((s) => ({ ...s, q: r.l.find((q) => q.nom === s.nom) })).filter((s) => s.q).sort((a, b) => b.q[cle] - a.q[cle]).map((s) => ({ nom: s.nom, couleur: s.couleur, valeurs: [fmt.int(s.q[cle])], fort: s.nom === "France" })),
    }) },
  };
}

export const charts = [
  {
    id: "logement-parc",
    title: "Logements, ménages et population",
    subtitle: "Évolution depuis 1982, ou nombre de logements en millions selon leur usage.",
    data: PARC,
    source: { name: "Insee et ministère chargé du logement (SDES), parc de logements au 1er janvier 2026", url: URL_PARC },
    notes: "France hors Mayotte, au 1er janvier. Résidence principale : logement occupé la plus grande partie de l'année. Un ménage est l'ensemble des occupants d'une résidence principale : il y a donc autant de ménages que de résidences principales. Les résidences secondaires comprennent les logements occasionnels. Valeurs provisoires à partir de 2024.",
    controls: [{ key: "vue", options: [["evolution", "Évolution"], ["usage", "Selon l'usage"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      if (state.vue === "usage") {
        const annees = [1982, 1990, 2000, 2010, 2020, rows.at(-1).year];
        const S = [["principales", "Résidences principales", ACCENT, "white"], ["secondaires", "Résidences secondaires", OCRE, "white"], ["vacants", "Logements vacants", MUTED, ENCRE]];
        const d = annees.map((y) => rows.find((r) => r.year === y)).map((r) => ({ ...r, an: String(r.year), total: r.milliers / 1000 }));
        const parts = d.flatMap((r) => {
          let y = 0;
          return S.map(([k, nom, , texte]) => { const v = (r.total * r[`part_${k}`]) / 100; return { an: r.an, nom, texte, v, y1: y, y2: (y += v) }; });
        });
        return {
          marginLeft: 8, marginRight: 8, marginTop: 24, height: 380,
          x: { label: null, domain: d.map((r) => r.an), padding: 0.25 },
          y: { axis: null, domain: [0, 40] },
          color: { domain: S.map((s) => s[1]), range: S.map((s) => s[2]), legend: true },
          marks: [
            Plot.barY(parts, { x: "an", y1: "y1", y2: "y2", fill: "nom" }),
            Plot.ruleY([0], { stroke: ENCRE }),
            Plot.text(parts, { x: "an", y: (r) => (r.y1 + r.y2) / 2, text: (r) => fmt.dec1(r.v), fill: "texte" }),
            Plot.text(d, { x: "an", y: "total", text: (r) => fmt.dec1(r.total), dy: -10, fontWeight: 700 }),
          ],
          bulle: { data: d, x: "an", y: "total", pointeur: "x", contenu: (r) => ({
            titre: r.year,
            colonnes: ["Millions", "Part"],
            lignes: S.map(([k, nom, couleur]) => ({ nom, couleur, valeurs: [fmt.dec1((r.total * r[`part_${k}`]) / 100), pc1(r[`part_${k}`])] })),
            total: { nom: "Ensemble", valeurs: [fmt.dec1(r.total), "100 %"] },
          }) },
        };
      }
      const S = [["indice_ensemble", "Logements", ACCENT], ["indice_principales", "Ménages", OCRE], ["indice_population", "Population", VERT]];
      const fins = S.map(([k, nom, couleur]) => ({ year: rows.at(-1).year, value: rows.at(-1)[k], nom, couleur }));
      return {
        marginLeft: 54, marginTop: 34, marginRight: etroit ? 98 : 140,
        y: { grid: true, label: null, domain: [100, 165], ticks: [100, 120, 140, 160], tickFormat: (v) => (v === 100 ? "1982" : `+${v - 100} %`) },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          ...S.map(([k, , c]) => Plot.lineY(rows, { x: "year", y: k, stroke: c, strokeWidth: 2.5, strokeDasharray: k === "indice_principales" ? TIRETS : null })),
          etiquettes(fins, { etroit, format: (v) => `+${fmt.int(v - 100)} %`, ecart: etroit ? 8 : 4.5 }),
        ],
        bulle: { data: rows, x: "year", y: "indice_ensemble", contenu: (r) => ({
          titre: `${r.year}, évolution depuis 1982`,
          lignes: [...S.map(([k, nom, couleur]) => ({ nom, couleur, valeurs: [`${signe(r[k] - 100) || "0"} %`] })), { nom: "Nombre de logements", valeurs: [`${fmt.dec1(r.milliers / 1000)} millions`] }],
        }) },
      };
    },
  },
  {
    id: "logement-vacants",
    title: "Les logements vides et les résidences secondaires",
    subtitle: "Part de l'ensemble des logements, au 1er janvier.",
    data: [PARC, TERRITOIRES],
    source: { name: "Insee et ministère chargé du logement (SDES), parc de logements au 1er janvier 2026", url: URL_PARC },
    notes: "France hors Mayotte. Un logement est vacant s'il est inoccupé, par exemple entre deux locataires, en attente de vente, de succession ou de travaux, ou laissé vide par son propriétaire. Agglomérations : unités urbaines de l'Insee. Valeurs provisoires à partir de 2024.",
    controls: [{ key: "vue", options: [["evolution", "Évolution"], ["territoires", "Selon le territoire"]] }],
    plot: ([rows, terr], state, width = 800) => {
      const etroit = width < 600;
      const S = [{ cle: "secondaires", nom: "Résidences secondaires", couleur: OCRE }, { cle: "vacants", nom: "Logements vacants", couleur: ACCENT }];
      if (state.vue === "territoires") {
        const T = { paris: "Agglomération de Paris", grandes: "Autres agglomérations de 100 000 habitants ou plus", petites: "Agglomérations de moins de 100 000 habitants", rural: "Communes hors agglomération" };
        const d = terr.filter((r) => T[r.territoire]).map((r) => ({ ...r, nom: T[r.territoire] }));
        return barresGroupees(d.map((r) => ({ ...r, valeurs: Object.fromEntries(S.map((q) => [q.nom, r[q.cle]])) })), {
          series: S, etroit, format: pc1, max: 17, dessus: true,
          bulle: (r) => ({ titre: r.nom, lignes: S.map((q) => ({ nom: q.nom, couleur: q.couleur, valeurs: [pc1(r[q.cle])] })) }),
        });
      }
      const fins = S.map((s) => ({ year: rows.at(-1).year, value: rows.at(-1)[`part_${s.cle}`], nom: etroit ? s.nom.split(" ").at(-1).replace(/^./, (c) => c.toUpperCase()) : s.nom, couleur: s.couleur }));
      return {
        marginLeft: 44, marginRight: etroit ? 92 : 210,
        y: { grid: true, label: null, domain: [0, 12], tickFormat: graduationPct },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          Plot.ruleY([0]),
          ...S.map((s) => Plot.lineY(rows, { x: "year", y: `part_${s.cle}`, stroke: s.couleur, strokeWidth: 2.5 })),
          etiquettes(fins, { etroit, format: pc1 }),
        ],
        bulle: { data: rows, x: "year", y: "part_vacants", contenu: (r) => ({
          titre: r.year,
          colonnes: ["Part", "Millions"],
          lignes: S.map((s) => ({ nom: s.nom, couleur: s.couleur, valeurs: [pc1(r[`part_${s.cle}`]), fmt.dec1((r.milliers * r[`part_${s.cle}`]) / 1e5)] })),
        }) },
      };
    },
  },
  {
    id: "logement-statut",
    title: "Propriétaires et locataires",
    subtitle: "Répartition des ménages selon qu'ils possèdent ou louent leur résidence principale.",
    data: [STATUT, STATUT_AGE],
    source: { name: "Insee, parc de logements au 1er janvier 2026 ; pour l'âge, enquête Logement 2023-2024", url: URL_PARC },
    notes: "Emprunt : crédit encore en cours pour l'achat du logement. Locataires du public : HLM et autres logements de bailleurs publics. L'âge est celui de la personne de référence du ménage, début 2024. Les ménages logés gratuitement (2 %) ne figurent pas dans la première vue. Valeurs provisoires à partir de 2024.",
    controls: [{ key: "vue", options: [["evolution", "Évolution"], ["age", "Selon l'âge"]] }],
    plot: ([rows, age], state, width = 800) => {
      const etroit = width < 600;
      if (state.vue === "age") {
        const series = [
          { cle: "non_accedant", nom: "Propriétaires sans emprunt", couleur: ACCENT }, { cle: "accedant", nom: "Propriétaires avec emprunt", couleur: VERT },
          { cle: "prive", nom: "Locataires du privé", couleur: OCRE }, { cle: "social", nom: "Locataires du social", couleur: VIOLET }, { cle: "gratuit", nom: "Logés gratuitement", couleur: MUTED, texte: ENCRE },
        ];
        const d = age.map((r) => ({ ...r, nom: AGES[r.age] }));
        return barresEmpilees(d, { series, etroit, marge: [114, 122], bulle: (r) => ({
          titre: r.nom,
          lignes: series.map((s) => ({ nom: s.nom, couleur: s.couleur, valeurs: [pc1(r[s.cle])] })),
          total: { nom: "Propriétaires", valeurs: [pc1(r.non_accedant + r.accedant)] },
        }) });
      }
      const S = Object.entries(STATUTS);
      const fins = S.map(([k, [nom, court, couleur]]) => ({ year: rows.at(-1).year, value: rows.at(-1)[k], nom: etroit ? court : nom, couleur }));
      return {
        marginLeft: 44, marginRight: etroit ? 118 : 236, height: 400,
        y: { grid: true, label: null, domain: [0, 42], tickFormat: graduationPct },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 3 : undefined },
        marks: [
          Plot.ruleY([0]),
          ...S.map(([k, [, , c]]) => Plot.lineY(rows, { x: "year", y: k, stroke: c, strokeWidth: 2.5 })),
          etiquettes(fins, { etroit: false, format: pc1, ecart: etroit ? 4 : 2.4 }),
        ],
        bulle: { data: rows, x: "year", y: "sans_charge", contenu: (r) => ({
          titre: r.year,
          lignes: [...S.map(([k, [nom, , couleur]]) => ({ nom, couleur, valeurs: [pc1(r[k])] })), { nom: "Logés gratuitement", couleur: MUTED, valeurs: [pc1(r.gratuit)] }],
          total: { nom: "Ensemble des propriétaires", valeurs: [pc1(r.proprietaires)] },
        }) },
      };
    },
  },
  {
    id: "logement-europe-proprietaires",
    title: "Les propriétaires en Europe",
    subtitle: "Part de la population vivant dans un logement dont le ménage est propriétaire.",
    data: EUROPE,
    source: { name: "Eurostat, répartition de la population par statut d'occupation (ilc_lvho02), enquête EU-SILC", url: urlEurostat("ilc_lvho02") },
    notes: "Quinze pays comparés, pas l'ensemble des 27. Eurostat compte des personnes et l'Insee des ménages : comme les familles sont plus souvent propriétaires que les personnes seules, le chiffre français est plus élevé ici. Série interrompue ou révisée dans plusieurs pays, dont l'Allemagne en 2020.",
    controls: VUE_EUROPE,
    plot: (rows, state, width = 800) => {
      const pc = europe(rows, "proprietaires");
      return state.vue === "evolution"
        ? evolutionEurope(pc, { width, domain: [40, 90], format: pc1, ticks: graduationPct, label: null, mesure: "part de propriétaires", ticksEtroit: 4 })
        : barresEurope(pc, { width, format: pc1 });
    },
  },
  {
    id: "logement-effort",
    title: "La part du revenu consacrée au logement",
    subtitle: "Taux d'effort net : dépenses pour la résidence principale, après aides au logement, rapportées au revenu.",
    data: [EFFORT, EFFORT_COMMUNES],
    source: { name: "Insee, enquêtes Logement 2013 et 2023-2024 (Insee Première n° 2128)", url: URL_EFFORT },
    notes: "Les ménages sont classés en quatre groupes de même taille selon leur revenu par unité de consommation. Le revenu est compté avant impôts directs, prestations sociales comprises mais hors aides au logement. Dépenses : loyer ou remboursement d'emprunt, charges, eau, énergie et taxes. Le remboursement du capital est compté, alors qu'il constitue aussi une épargne. Hors étudiants, France hors Mayotte.",
    controls: [{ key: "dimension", options: [["revenu", "Selon le revenu"], ["statut", "Selon le statut"], ["statut-modestes", "Quart le plus modeste"], ["commune", "Selon la commune"]] }],
    plot: ([rows, communes], state, width = 800) => {
      const etroit = width < 600;
      if (state.dimension === "commune") {
        const S = [{ cle: "ensemble", nom: "Tous les ménages, 2024", couleur: MUTED }, { cle: "prive", nom: "Locataires du privé, 2024", couleur: ACCENT }];
        const T = { ...Object.fromEntries(S.map((s) => [s.cle, s.nom.replace(", 2024", "")])), social: "Locataires du social", accedants: "Propriétaires avec emprunt", non_accedants: "Propriétaires sans emprunt" };
        return barresGroupees(Object.entries(COMMUNES).map(([k, n]) => { const r = communes.find((q) => q.commune === k); return { ...r, nom: n[etroit ? 1 : 0], long: n[0], valeurs: Object.fromEntries(S.map((s) => [s.nom, r[s.cle]])) }; }), {
          series: S, etroit, format: pc1, max: 50,
          bulle: (r) => ({ titre: r.long, lignes: ["prive", "social", "accedants", "non_accedants"].map((k) => ({ nom: T[k], valeurs: [pc1(r[k])] })), total: { nom: T.ensemble, valeurs: [pc1(r.ensemble)] } }),
        });
      }
      const r = rows.filter((q) => q.dimension === state.dimension);
      const annees = [...new Set(r.map((q) => q.year))].sort();
      const [a, b] = [annees[0], annees.at(-1)];
      const ordre = state.dimension === "revenu" ? ["q1", "q2", "q3", "q4", "ensemble"] : ["prive", "social", "accedant", "non-accedant"];
      const d = ordre.map((g) => ({ g, nom: GROUPES_EFFORT[g][etroit ? 1 : 0], avant: r.find((q) => q.groupe === g && q.year === a), apres: r.find((q) => q.groupe === g && q.year === b) }))
        .map((q) => ({ ...q, fort: q.g === "ensemble", valeurs: { [a]: q.avant.net, [b]: q.apres.net } }));
      if (state.dimension !== "revenu") d.sort((p, q) => q.apres.net - p.apres.net);
      const S = [String(a), String(b)];
      return barresGroupees(d, {
        series: [{ nom: S[0], couleur: MUTED }, { nom: S[1], couleur: ACCENT }], etroit, format: pc1, max: 50,
        bulle: (q) => {
          const v = (l, k) => (l[k] == null ? "–" : pc1(l[k]));
          return {
            titre: q.nom.replace("\n", " "),
            colonnes: S,
            lignes: [
              ...Object.entries(POSTES).filter(([k]) => q.avant[k] || q.apres[k]).map(([k, nom]) => ({ nom, valeurs: [v(q.avant, k), v(q.apres, k)] })),
              { nom: "Aides au logement", valeurs: [q.avant, q.apres].map((l) => (l.aides ? `−${pc1(-l.aides)}` : pc1(0))) },
            ],
            total: { nom: "Taux d'effort net", valeurs: [pc1(q.avant.net), pc1(q.apres.net)] },
          };
        },
      });
    },
  },
  {
    id: "logement-effort-paris",
    title: "À Paris, le loyer pèse surtout sur les personnes seules",
    subtitle: "Taux d'effort net médian des locataires du privé à Paris, en 2022.",
    data: EFFORT_PARIS,
    source: { name: "Insee Analyses Île-de-France n° 220", url: URL_EFFORT_PARIS },
    notes: "Locations vides. Loyer hors charges, aides au logement déduites, rapporté au revenu disponible hors aides, donc après impôts. Médiane : la moitié des ménages consacre une part plus grande à son loyer. La définition diffère de celle du graphique précédent : les deux ne se comparent pas directement.",
    plot: (rows, state, width = 800) => {
      const d = rows.filter((r) => MENAGES_PARIS[r.menage]).map((r) => ({ ...r, nom: MENAGES_PARIS[r.menage] }));
      return barres(d, {
        valeur: "effort_net", format: pc1, etroit: width < 600, marge: [158, 170], max: 45, mis: (r) => r.menage === "ensemble",
        bulle: (r) => ({ titre: r.nom, lignes: [
          { nom: "Revenu médian par mois", valeurs: [euros(r.revenu)] }, { nom: "Loyer médian hors charges", valeurs: [euros(r.loyer)] },
          { nom: "Taux d'effort sans les aides", valeurs: [pc1(r.effort_brut)] }, { nom: "Taux d'effort, aides déduites", valeurs: [pc1(r.effort_net)], fort: true },
          { nom: "Part des locataires", valeurs: [pc1(r.part_menages)] },
        ] }),
      });
    },
  },
  {
    id: "logement-europe-cout",
    title: "Le poids du logement en Europe",
    subtitle: "Coût total du logement en pourcentage du revenu disponible, pour toute la population et pour les personnes sous le seuil de pauvreté.",
    data: EUROPE,
    source: { name: "Eurostat, part des coûts du logement dans le revenu disponible (ilc_mded01), enquête EU-SILC", url: urlEurostat("ilc_mded01") },
    notes: "Quinze pays comparés, pas l'ensemble des 27. Loyer, intérêts d'emprunt, charges, énergie, entretien et taxes, sans le remboursement du capital : le niveau n'est donc pas comparable à celui de l'Insee. Pas de donnée pour la France en 2021. Rupture de série en Allemagne en 2020.",
    controls: [{ key: "vue", options: [["annee", "Dernière année"], ["cout-ensemble", "Évolution, population"], ["cout-pauvres", "Évolution, pauvres"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      if (state.vue !== "annee") {
        const pauvres = state.vue === "cout-pauvres";
        return evolutionEurope(europe(rows, state.vue), { width, domain: pauvres ? [20, 80] : [10, 45], format: pc1, ticks: graduationPct, label: null, mesure: pauvres ? "personnes pauvres" : "ensemble de la population" });
      }
      const y = Math.max(...europe(rows, "cout-ensemble").filter((r) => r.geo === "FR").map((r) => r.year));
      const pays = [...new Set(rows.map((r) => r.geo))].map((geo) => {
        const v = (k) => rows.find((r) => r.indicateur === k && r.geo === geo && r.year === y)?.value;
        return { geo, nom: NOMS_UE[geo], ensemble: v("cout-ensemble"), pauvres: v("cout-pauvres") };
      }).filter((r) => r.ensemble != null && r.pauvres != null);
      const series = [{ cle: "ensemble", nom: "Toute la population", valeur: (r) => r.ensemble, couleur: ACCENT }, { cle: "pauvres", nom: "Personnes pauvres", valeur: (r) => r.pauvres, couleur: OCRE }];
      return pointsParPays(pays, {
        etroit, state, tri: "pauvres", series, domain: [8, 64], ticks: etroit ? [10, 30, 50] : [10, 20, 30, 40, 50, 60], reference: "EU27_2020", graduation: graduationPct,
        bulle: (r) => ({ titre: `${r.nom}, ${y}`, lignes: series.map((s) => ({ nom: s.nom, couleur: s.couleur, valeurs: [pc1(s.valeur(r))] })) }),
      });
    },
  },
  {
    id: "logement-prix-revenu",
    title: "Les prix ont décroché des revenus, pas les loyers",
    subtitle: "Prix de vente et loyers rapportés au revenu moyen des ménages, ou à l'ensemble des prix, base 100 en 2000.",
    data: SERIES,
    source: { name: "Calcul d'après les séries longues de l'Inspection générale de l'environnement et du développement durable (IGEDD), établies à partir de l'Insee", url: URL_IGEDD },
    notes: "Indice de prix ou de loyer, à qualité constante, divisé par le revenu disponible moyen par ménage. Un indice de 150 signifie qu'un même logement coûte 50 % de plus, en années de revenu, qu'en 2000. Les loyers sont ceux de tous les locataires, pas ceux des nouveaux baux, souvent plus élevés. La vue « inflation déduite » compare les prix de vente et les loyers aux prix à la consommation.",
    controls: [{ key: "vue", options: [["revenu", "Par rapport au revenu"], ["reel", "Inflation déduite"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const d = prixRevenu(rows);
      const fin = d.at(-1);
      const S = state.vue === "reel" ? [["prixReel", "Prix de vente", ACCENT], ["loyersReel", "Loyers", OCRE]] : [["prixRevenu", "Prix de vente", ACCENT], ["loyersRevenu", "Loyers", OCRE]];
      const fins = S.map(([k, nom, couleur]) => ({ year: fin.year, value: fin[k], nom, couleur }));
      const creux = S.map(([k]) => k)[0];
      const pic = d.reduce((a, b) => (b[creux] > a[creux] ? b : a));
      return {
        marginLeft: 40, marginRight: etroit ? 92 : 130, marginTop: 28,
        y: { grid: true, label: null, domain: [0, 200], ticks: [0, 50, 100, 150, 200] },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          Plot.ruleY([0]),
          Plot.ruleY([100], { stroke: "var(--ink-2)", strokeDasharray: "3 3" }),
          ...S.map(([k, , c]) => Plot.lineY(d, { x: "year", y: k, stroke: c, strokeWidth: 2.5 })),
          Plot.dot([pic], { x: "year", y: creux, fill: ACCENT, r: 4 }),
          Plot.text([pic], { x: "year", y: creux, text: (r) => `${r.year} : ${fmt.int(r[creux])}`, dy: -14, textAnchor: "end", dx: 14, fill: ACCENT, fontWeight: 600 }),
          etiquettes(fins, { etroit, format: fmt.int }),
        ],
        bulle: { data: d, x: "year", y: creux, contenu: (r) => ({
          titre: `${r.year}, base 100 en 2000`,
          lignes: [
            { nom: "Prix rapportés au revenu", couleur: state.vue === "reel" ? undefined : ACCENT, valeurs: [fmt.int(r.prixRevenu)] },
            { nom: "Loyers rapportés au revenu", couleur: state.vue === "reel" ? undefined : OCRE, valeurs: [fmt.int(r.loyersRevenu)] },
            { nom: "Prix, inflation déduite", couleur: state.vue === "reel" ? ACCENT : undefined, valeurs: [fmt.int(r.prixReel)] },
            { nom: "Loyers, inflation déduite", couleur: state.vue === "reel" ? OCRE : undefined, valeurs: [fmt.int(r.loyersReel)] },
          ],
        }) },
      };
    },
  },
  {
    id: "logement-prix-revenu-lieux",
    title: "Un décrochage plus fort à Paris",
    subtitle: "Prix de vente rapporté au revenu par habitant de la région, base 100 en 2000.",
    data: [PRIX_LIEUX, REVENU_REGIONS],
    source: { name: "Calcul d'après l'Insee et les notaires (indices des prix des logements anciens) et Eurostat (revenu des ménages par région, nama_10r_2hhinc)", url: URL_PRIX_LIEUX },
    notes: "Appartements et maisons, sauf à Paris où ce sont les appartements, rapportés au revenu de l'Île-de-France. Le revenu est ici mesuré par habitant, faute de donnée par ménage : la hausse est un peu plus faible que dans le graphique précédent. Régions pour lesquelles les deux séries existent depuis 2000. Revenus provisoires pour 2022 et 2023.",
    plot: ([prix, revenus], state, width = 800) => courbesLieux(prixRevenuLieux(prix, revenus), { cle: "v", noms: Object.values(LIEUX_REVENU).map(([nom, , couleur]) => ({ nom, couleur })), domain: [80, 260], width, courts: { "Provence-Alpes-Côte d'Azur": "PACA", "Paris (appartements)": "Paris" } }),
  },
  {
    id: "logement-credit",
    title: "Le crédit, moteur des prix",
    subtitle: "Taux moyen des crédits immobiliers, ou mensualité pour acheter un même logement rapportée au revenu (base 100 en 2010).",
    data: [CREDIT, SERIES],
    source: { name: "Banque de France, d'après le rapport du compte du logement 2025 (SDES) ; IGEDD pour les prix et les revenus ; calcul de notre part pour la mensualité", url: URL_COMPTE },
    notes: "Taux effectif au sens étroit, donc hors assurance et frais, en moyenne annuelle. Mensualité : achat entièrement financé par un crédit au taux et sur la durée moyens de l'année. En pratique, les acheteurs apportent une partie du prix, et cet apport augmente avec les prix.",
    controls: [{ key: "vue", options: [["taux", "Taux d'intérêt"], ["mensualite", "Mensualité d'un même logement"]] }],
    plot: ([credit, series], state, width = 800) => {
      const etroit = width < 600;
      const d = creditParAnnee(credit, series);
      const contenu = (r) => ({
        titre: r.year,
        lignes: [
          { nom: "Taux d'intérêt moyen", valeurs: [`${fmt.dec1(r.taux)} %`], fort: state.vue === "taux" },
          { nom: "Durée moyenne", valeurs: [`${fmt.dec1(r.mois / 12)} ans`] },
          { intertitre: "Rapporté au revenu, base 100 en 2010" },
          { nom: "Prix", couleur: state.vue === "taux" ? undefined : OCRE, valeurs: [fmt.int(r.prix)] },
          { nom: "Mensualité", couleur: state.vue === "taux" ? undefined : ACCENT, valeurs: [fmt.int(r.mensualite)], fort: state.vue !== "taux" },
        ],
      });
      const x = { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined };
      if (state.vue === "mensualite") {
        const S = [["prix", "Prix", OCRE], ["mensualite", "Mensualité", ACCENT]];
        return {
          marginLeft: 40, marginRight: etroit ? 92 : 130, x,
          y: { grid: true, label: null, domain: [60, 120], ticks: [60, 80, 100, 120] },
          marks: [
            Plot.ruleY([100], { stroke: "var(--ink-2)", strokeDasharray: "3 3" }),
            ...S.map(([k, , c]) => Plot.lineY(d, { x: "year", y: k, stroke: c, strokeWidth: 2.5 })),
            etiquettes(S.map(([k, nom, couleur]) => ({ year: d.at(-1).year, value: d.at(-1)[k], nom, couleur })), { etroit, format: fmt.int }),
          ],
          bulle: { data: d, x: "year", y: "mensualite", contenu },
        };
      }
      const haut = d.reduce((a, b) => (b.taux > a.taux ? b : a)), bas = d.reduce((a, b) => (b.taux < a.taux ? b : a));
      return {
        marginLeft: 40, marginRight: 58, x,
        y: { grid: true, label: null, domain: [0, 5], ticks: 5, tickFormat: graduationPct },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(d, { x: "year", y: "taux", stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.dot([haut, bas, d.at(-1)], { x: "year", y: "taux", fill: ACCENT, r: 4 }),
          Plot.text([haut], { x: "year", y: "taux", text: (r) => `${r.year} : ${fmt.dec1(r.taux)} %`, dy: -14, fontWeight: 600 }),
          Plot.text(d.slice(-1), { x: "year", y: "taux", text: (r) => `${r.year} :\n${fmt.dec1(r.taux)} %`, textAnchor: "start", dx: 9, fontWeight: 600 }),
          Plot.text([bas], { x: "year", y: "taux", text: (r) => `${r.year} : ${fmt.dec1(r.taux)} %`, dy: 16, fontWeight: 600 }),
        ],
        bulle: { data: d, x: "year", y: "taux", contenu },
      };
    },
  },
  {
    id: "logement-europe-prix",
    title: "Les prix par rapport aux revenus en Europe",
    subtitle: "Prix des logements rapportés au revenu, 100 étant la moyenne de longue période de chaque pays.",
    data: EUROPE,
    source: { name: "Eurostat, prix des logements rapportés au revenu (tipsho60)", url: urlEurostat("tipsho60") },
    notes: "Quinze pays comparés, pas l'ensemble des 27. Chaque pays est comparé à son propre passé : l'indice ne dit pas où le logement est le plus cher, mais où il l'est plus ou moins que d'habitude.",
    controls: VUE_EUROPE,
    plot: (rows, state, width = 800) => {
      const pc = europe(rows, "prix-revenu");
      return state.vue === "evolution"
        ? evolutionEurope(pc, { width, domain: [60, 160], format: fmt.int, format1: fmt.dec1, ticks: String, label: null, seuil: 100, mesure: "100 = moyenne du pays" })
        : barresEurope(pc, { width, format: fmt.int, seuil: 100 });
    },
  },
  {
    id: "logement-prix-m2",
    title: "Le prix du mètre carré selon le lieu",
    subtitle: "Prix médian des ventes : la moitié des logements se vendent plus cher, l'autre moitié moins cher.",
    data: PRIX_M2,
    source: { name: "Statistiques DVF (data.gouv.fr), d'après les ventes enregistrées par l'administration fiscale", url: URL_DVF },
    notes: "Ventes des cinq dernières années disponibles, publiées en octobre 2026. Villes : appartements. Départements : appartements et maisons. L'Alsace, la Moselle et Mayotte ne figurent pas dans ces données. Le prix médian dépend aussi du type et de la qualité des logements vendus.",
    controls: [{ key: "vue", options: [["villes", "Grandes villes"], ["chers", "Départements les plus chers"], ["bas", "Départements les moins chers"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const f = rows.find((r) => r.echelle === "nation");
      const ville = state.vue === "villes";
      const k = ville ? "appartement" : "ensemble";
      const deps = departements(rows);
      const choix = ville ? villes(rows) : state.vue === "chers" ? deps.slice(0, 15) : deps.slice(-15);
      const d = [...choix, { ...f, nom: "France" }].sort((a, b) => b[k] - a[k]);
      return barres(d, {
        valeur: k, format: euros, etroit, marge: [128, 150], hauteur: 24, droite: 72, max: state.vue === "bas" ? 3000 : 10500, mis: (r) => r.nom === "France",
        bulle: (r) => ({ titre: r.nom, lignes: [
          { nom: "Appartements", valeurs: [euros(r.appartement)], fort: ville },
          { nom: "Maisons", valeurs: [euros(r.maison)] },
          { nom: "Ensemble", valeurs: [euros(r.ensemble)], fort: !ville },
          { nom: "Ventes prises en compte", valeurs: [fmt.int(r.ventes)] },
        ] }),
      });
    },
  },
  {
    id: "logement-prix-evolution",
    title: "Vingt-cinq ans de prix selon le lieu",
    subtitle: "Prix de vente des appartements anciens, base 100 en 2000.",
    data: [PRIX_LIEUX, SERIES],
    source: { name: "Insee et notaires, indices des prix des logements anciens ; Insee pour les prix à la consommation (séries IGEDD)", url: URL_PRIX_LIEUX },
    notes: "Moyenne annuelle, à qualité constante. Petite couronne : Hauts-de-Seine, Seine-Saint-Denis et Val-de-Marne. Province : France métropolitaine hors Île-de-France. L'Insee ne publie pas d'indice pour les autres grandes villes. Donnée incomplète pour Marseille en 2020.",
    controls: [{ key: "vue", options: [["reel", "Inflation déduite"], ["v", "Prix courants"]] }],
    plot: ([prix, series], state, width = 800) => courbesLieux(prixAppartements(prix, series), { cle: state.vue, noms: Object.values(LIEUX_PRIX).map(([nom, couleur]) => ({ nom, couleur })), domain: state.vue === "v" ? [80, 460] : [80, 340], width }),
  },
  {
    id: "logement-loyers-villes",
    title: "Acheter ou louer : un rapport très différent selon la ville",
    subtitle: "Prix d'achat d'un appartement divisé par une année de loyer, ou loyer mensuel au mètre carré.",
    data: [PRIX_M2, LOYERS_VILLES],
    source: { name: "Calcul d'après la carte des loyers 2025 (Anil et ministère chargé du logement, annonces de Leboncoin et SeLoger) et les statistiques DVF pour les prix d'achat", url: URL_LOYERS_VILLES },
    notes: "Loyer estimé à partir des annonces, charges comprises, pour un appartement type non meublé : il est plus élevé que le loyer moyen payé par les locataires en place. À Paris, Lyon et Marseille, moyenne des arrondissements pondérée par le nombre d'annonces. Prix d'achat : médiane des ventes des cinq dernières années, hors frais de notaire.",
    controls: [{ key: "vue", options: [["annees", "Années de loyer pour acheter"], ["loyer", "Loyer au m²"]] }],
    plot: ([prix, loyers], state, width = 800) => {
      const k = state.vue, format = k === "annees" ? (v) => `${fmt.int(v)} ans` : euros1;
      return barres(anneesDeLoyer(prix, loyers).sort((a, b) => b[k] - a[k]), {
        valeur: k, format, etroit: width < 600, marge: [110, 130], hauteur: 24, droite: 72,
        bulle: (r) => ({ titre: r.nom, lignes: [
          { nom: "Loyer mensuel au m²", valeurs: [euros1(r.loyer)], fort: k === "loyer" }, { nom: "Prix d'achat au m²", valeurs: [euros(r.appartement)] },
          { nom: "Années de loyer pour acheter", valeurs: [fmt.dec1(r.annees)], fort: k === "annees" },
        ] }),
      });
    },
  },
  {
    id: "logement-loyers-encadrement",
    title: "Avec ou sans encadrement, des loyers qui évoluent de façon proche",
    subtitle: "Loyer médian au mètre carré dans le privé, hors charges : base 100 en 2019, ou en euros.",
    data: LOYERS_AGGLOS,
    source: { name: "Observatoires locaux des loyers (Anil, Olap), résultats par agglomération", url: URL_LOYERS_AGGLOS },
    notes: "Agglomérations entières, alors que l'encadrement s'applique seulement dans la ville centre et parfois quelques communes voisines ; pour Paris, la ville seule. Nouveaux locataires : installés depuis moins d'un an. Les logements suivis changent en partie chaque année. Dernière année : 2024 à Lyon, Lille et Nice, 2025 ailleurs. Pas de résultat pour Paris en 2017 ni pour Aix-Marseille en 2024.",
    controls: [{ key: "vue", options: [["median_recents", "Nouveaux locataires"], ["median", "Tous les locataires"], ["niveau", "Loyer en euros"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const couleur = (r) => (r.encadre ? ACCENT : MUTED);
      const color = { domain: ["Loyers encadrés dans la ville centre", "Pas d'encadrement"], range: [ACCENT, MUTED], legend: true };
      const noms = [...new Set(rows.map((r) => r.agglomeration))];
      if (state.vue === "niveau") {
        const d = noms.map((nom) => rows.filter((r) => r.agglomeration === nom).at(-1)).map((r) => ({ ...r, nom: r.agglomeration, encadre: r.agglomeration in ENCADREMENT })).sort((a, b) => b.median - a.median);
        return { color, ...barres(d, {
          valeur: "median", format: euros1, etroit, marge: [110, 130], hauteur: 28, neutre: couleur,
          bulle: (r) => ({ titre: `${r.nom}, ${r.year}`, lignes: [
            { nom: "Tous les locataires", valeurs: [euros1(r.median)], fort: true }, { nom: "Nouveaux locataires", valeurs: [euros1(r.median_recents)] },
            ...(r.encadre ? [{ nom: "Encadrement depuis", valeurs: [ENCADREMENT[r.nom]] }] : []),
          ] }),
        }) };
      }
      const d = loyersIndice(rows, state.vue);
      const fins = noms.map((nom) => d.filter((r) => r.nom === nom).at(-1));
      const annees = [...new Set(d.map((r) => r.year))].sort((a, b) => a - b);
      const lignes = (c) => d.filter((r) => r.encadre === c);
      return {
        color, marginLeft: 40, marginTop: 40, marginRight: etroit ? 136 : 146, height: 450,
        y: { grid: true, label: null, domain: [88, 120], ticks: [90, 95, 100, 105, 110, 115, 120] },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : annees },
        marks: [
          Plot.ruleY([100], { stroke: "var(--ink-2)", strokeDasharray: "3 3" }),
          ...[false, true].map((c) => Plot.lineY(lignes(c), { x: "year", y: "v", z: "nom", stroke: couleur({ encadre: c }), strokeWidth: 2 })),
          Plot.dot(fins, { x: "year", y: "v", fill: couleur, r: 3 }),
          etiquettes(fins.map((r) => ({ year: annees.at(-1), value: r.v, nom: r.nom, couleur: r.encadre ? ACCENT : "var(--ink-2)" })), { etroit: false, format: (v) => `+${fmt.int(v - 100)} %`, ecart: 1.5 }),
        ],
        bulle: { data: annees.map((year) => ({ year, v: 100 })), x: "year", y: "v", point: false, contenu: (r) => ({
          titre: `${r.year}, base 100 en 2019`,
          lignes: d.filter((q) => q.year === r.year).sort((a, b) => b.v - a.v).map((q) => ({ nom: q.nom, couleur: couleur(q), valeurs: [fmt.dec1(q.v)] })),
        }) },
      };
    },
  },
  {
    id: "logement-construction",
    title: "Construction et ventes de logements",
    subtitle: "Logements mis en chantier chaque année, en milliers ou en millions de mètres carrés, et ventes de logements anciens, en milliers.",
    data: [SERIES, CONSTRUCTION],
    source: { name: "Ministère chargé du logement (SDES, Sitadel) pour la construction, IGEDD d'après les droits de mutation pour les ventes", url: URL_SITADEL },
    notes: "Série longue : France métropolitaine, hors logements en résidence avant 2000. Vues par type et en surface : outre-mer compris, d'où un total un peu plus élevé. Maisons groupées : plusieurs maisons construites avec un seul permis, le plus souvent par un promoteur. Surface de plancher. Ventes : logements anciens, France entière. Pas de donnée de ventes avant 1967 ni en 1968-1969.",
    controls: [{ key: "vue", options: [["commences", "Mises en chantier"], ["logements", "Selon le type"], ["surface", "En surface"], ["ventes_ancien", "Ventes dans l'ancien"]] }],
    plot: ([rows, types], state, width = 800) => {
      const etroit = width < 600;
      const k = state.vue;
      if (k === "logements" || k === "surface") {
        const S = Object.entries(TYPES_CONSTRUITS), unite = k === "surface" ? 1e6 : 1000;
        const d = [...new Set(types.map((r) => r.year))].map((year) => ({ year, ...Object.fromEntries(types.filter((r) => r.year === year).map((r) => [r.type, r])) }));
        const parts = d.flatMap((r) => { let y = 0; return S.map(([t, [nom]]) => ({ year: r.year, nom, y1: y, y2: (y += r[t][k] / unite) })); });
        const totaux = d.map((r) => ({ ...r, v: r.ensemble[k] / unite }));
        const reperes = [totaux.reduce((a, b) => (b.v > a.v ? b : a)), totaux.at(-1)];
        return {
          marginLeft: 44, marginRight: 16, marginTop: 30, height: 420,
          y: { grid: true, label: null, domain: [0, k === "surface" ? 50 : 500], ticks: 5, tickFormat: fmt.int },
          x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined, domain: [d[0].year - 0.6, d.at(-1).year + 0.6] },
          color: { domain: S.map(([, s]) => s[0]), range: S.map(([, s]) => s[1]), legend: true },
          marks: [
            Plot.rect(parts, { x1: (r) => r.year - 0.4, x2: (r) => r.year + 0.4, y1: "y1", y2: "y2", fill: "nom" }),
            Plot.ruleY([0], { stroke: ENCRE }),
            Plot.text(reperes, { x: "year", y: "v", text: (r) => fmt.int(r.v), dy: -10, fontWeight: 700 }),
          ],
          bulle: { data: totaux, x: "year", y: "v", point: false, contenu: (r) => ({
            titre: r.year,
            colonnes: ["Logements", "Millions de m²"],
            lignes: S.map(([t, [nom, couleur]]) => ({ nom, couleur, valeurs: [fmt.int(r[t].logements), fmt.dec1(r[t].surface / 1e6)] })),
            total: { nom: "Ensemble", valeurs: [fmt.int(r.ensemble.logements), fmt.dec1(r.ensemble.surface / 1e6)] },
          }) },
        };
      }
      const d = rows.filter((r) => r[k] != null).map((r) => ({ ...r, v: r[k] / 1000 }));
      const pic = d.reduce((a, b) => (b.v > a.v ? b : a)), fin = d.at(-1);
      const chantiers = k === "commences";
      return {
        marginLeft: 48, marginRight: 52, marginTop: 30,
        y: { grid: true, label: null, domain: [0, chantiers ? 600 : 1300], tickFormat: fmt.int },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined, domain: [1964, fin.year + 1] },
        marks: [
          Plot.rectY(d, { x1: (r) => r.year - 0.4, x2: (r) => r.year + 0.4, y: "v", fill: ACCENT }),
          Plot.ruleY([0], { stroke: ENCRE }),
          Plot.text([pic], { x: "year", y: "v", text: (r) => `${r.year} : ${fmt.int(r.v)}`, dy: -10, fontWeight: 600 }),
          Plot.text([fin], { x: "year", y: "v", text: (r) => `${r.year} :\n${fmt.int(r.v)}`, dx: 7, textAnchor: "start", fontWeight: 600 }),
        ],
        bulle: { data: d, x: "year", y: "v", contenu: (r) => ({
          titre: r.year,
          lignes: [
            { nom: "Logements mis en chantier", valeurs: [fmt.int(r.commences)], fort: chantiers },
            { nom: "Pour 1 000 ménages", valeurs: [fmt.dec1(r.commences / r.menages_milliers)] },
            ...(r.ventes_ancien ? [{ nom: "Ventes de logements anciens", valeurs: [fmt.int(r.ventes_ancien)], fort: !chantiers }] : []),
          ],
        }) },
      };
    },
  },
  {
    id: "logement-social",
    title: "La file d'attente du logement social",
    subtitle: "Demandes en attente au 31 décembre et logements attribués dans l'année.",
    data: SOCIAL,
    source: { name: "Union sociale pour l'habitat, d'après le système national d'enregistrement des demandes", url: URL_USH },
    notes: "Demandes actives, une par ménage. Environ un tiers viennent de ménages déjà logés dans le parc social et qui souhaitent en changer. Les attributions de 2020 ont été réduites par les confinements.",
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const S = [["demandes", "Demandes", ACCENT], ["attributions", "Attributions", OCRE]];
      const d = rows.map((r) => ({ ...r, demandes_m: r.demandes / 1e6, attributions_m: r.attributions / 1e6 }));
      const texte = (v) => (v >= 1 ? `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(v)} M` : milliers(v * 1e6));
      return {
        marginLeft: 52, marginRight: etroit ? 96 : 160,
        y: { grid: true, label: null, domain: [0, 3], ticks: [0, 1, 2, 3], tickFormat: (v) => (v ? `${v} M` : "0") },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          Plot.ruleY([0]),
          ...S.map(([k, , c]) => Plot.lineY(d, { x: "year", y: `${k}_m`, stroke: c, strokeWidth: 2.5 })),
          etiquettes(S.map(([k, nom, couleur]) => ({ year: d.at(-1).year, value: d.at(-1)[`${k}_m`], nom, couleur })), { etroit, format: texte }),
        ],
        bulle: { data: d, x: "year", y: "demandes_m", contenu: (r) => ({
          titre: r.year,
          lignes: S.map(([k, nom, couleur]) => ({ nom, couleur, valeurs: [milliers(r[k])] })),
          total: { nom: "Demandes pour une attribution", valeurs: [fmt.dec1(r.demandes / r.attributions)] },
        }) },
      };
    },
  },
  {
    id: "logement-aides",
    title: "Les aides publiques au logement",
    subtitle: "En pourcentage du PIB, ou par type d'aide en milliards d'euros courants.",
    data: AIDES,
    source: { name: "Ministère chargé du logement (SDES), rapport du compte du logement 2025", url: URL_COMPTE },
    notes: "État, collectivités locales, sécurité sociale et Action Logement. Les avantages fiscaux sont des impôts non perçus : TVA réduite sur les travaux et le logement social, réductions d'impôt pour l'investissement locatif, exonérations de taxe foncière. Chiffres de 2025 provisoires.",
    controls: [{ key: "vue", options: [["pib", "% du PIB"], ["type", "Par type d'aide"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const S = Object.entries(TYPES_AIDES);
      const contenu = (r) => ({
        titre: r.year,
        lignes: S.map(([k, [nom, couleur]]) => ({ nom, couleur: state.vue === "type" ? couleur : undefined, valeurs: [`${fmt.dec1(r[k])} Md€`] })),
        total: { nom: `Total (${fmt.pct(r.pct_pib)} du PIB)`, valeurs: [`${fmt.dec1(r.total)} Md€`] },
      });
      if (state.vue === "type") {
        const annees = [1995, 2000, 2005, 2010, 2015, 2020, rows.at(-1).year];
        const d = annees.filter((y) => !etroit || y % 10 === 0 || y === rows.at(-1).year || y === 1995).map((y) => rows.find((r) => r.year === y)).map((r) => ({ ...r, an: String(r.year) }));
        const parts = d.flatMap((r) => { let y = 0; return S.map(([k, [nom]]) => ({ an: r.an, nom, v: r[k], y1: y, y2: (y += r[k]) })); });
        return {
          marginLeft: 8, marginRight: 8, marginTop: 24, height: 400,
          x: { label: null, domain: d.map((r) => r.an), padding: 0.25 },
          y: { axis: null, domain: [0, 48] },
          color: { domain: S.map(([, s]) => s[0]), range: S.map(([, s]) => s[1]), legend: true },
          marks: [
            Plot.barY(parts, { x: "an", y1: "y1", y2: "y2", fill: "nom" }),
            Plot.ruleY([0], { stroke: ENCRE }),
            Plot.text(parts.filter((r) => r.v >= 1.9), { x: "an", y: (r) => (r.y1 + r.y2) / 2, text: (r) => fmt.dec1(r.v), fill: "white" }),
            Plot.text(d, { x: "an", y: "total", text: (r) => fmt.dec1(r.total), dy: -10, fontWeight: 700 }),
          ],
          bulle: { data: d, x: "an", y: "total", pointeur: "x", contenu },
        };
      }
      const pic = rows.reduce((a, b) => (b.pct_pib > a.pct_pib ? b : a)), fin = rows.at(-1);
      return {
        marginLeft: 48, marginRight: 36, marginTop: 28,
        y: { grid: true, label: null, domain: [0, 2.5], ticks: 5, tickFormat: (v) => `${String(v).replace(".", ",")} %` },
        x: { label: null, tickFormat: fmt.year, ticks: etroit ? 4 : undefined },
        marks: [
          Plot.ruleY([0]),
          Plot.lineY(rows, { x: "year", y: "pct_pib", stroke: ACCENT, strokeWidth: 2.5 }),
          Plot.dot([rows[0], pic, fin], { x: "year", y: "pct_pib", fill: ACCENT, r: 4 }),
          Plot.text([rows[0]], { x: "year", y: "pct_pib", text: (r) => `${r.year} : ${fmt.pct(r.pct_pib)}`, dy: 18, textAnchor: "start" }),
          Plot.text([pic], { x: "year", y: "pct_pib", text: (r) => `${r.year} : ${fmt.pct(r.pct_pib)}`, dy: -14, fontWeight: 600 }),
          Plot.text([fin], { x: "year", y: "pct_pib", text: (r) => `${r.year} : ${fmt.pct(r.pct_pib)}`, dy: 18, dx: 14, textAnchor: "end", fontWeight: 600 }),
        ],
        bulle: { data: rows, x: "year", y: "pct_pib", contenu },
      };
    },
  },
  {
    id: "logement-conditions",
    title: "Les défauts du logement",
    subtitle: "Part des ménages concernés, début 2024.",
    data: CONDITIONS,
    source: { name: "Insee, enquête Logement 2023-2024 (Insee Première n° 2090)", url: URL_CONDITIONS },
    notes: "Surpeuplé : logement avec moins de pièces que la norme pour la taille et la composition de la famille. Les autres défauts sont déclarés par les occupants. France, résidences principales, personnes vivant dans un logement ordinaire.",
    controls: [{ key: "defaut", type: "select", label: "Défaut", options: [["surpeuple", "Surpeuplé"], ["froid", "Difficile ou coûteux à chauffer"], ["chaud", "Trop chaud l'été"], ["cher", "Trop cher"], ["bruyant", "Trop bruyant"], ["sombre", "Trop sombre"]] }],
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const NOMS = { proprietaire: "Propriétaires", social: "Locataires du social", prive: "Locataires du privé", ensemble: "Ensemble" };
      const k = state.defaut;
      const d = ["social", "prive", "proprietaire", "ensemble"].map((g) => rows.find((r) => r.groupe === g)).map((r) => ({ ...r, nom: NOMS[r.groupe] }));
      return barres(d, {
        valeur: k, format: pc1, etroit, marge: [136, 150], max: 45, hauteur: 40, mis: (r) => r.groupe === "ensemble",
        bulle: (r) => ({ titre: r.nom, lignes: Object.entries({ surpeuple: "Surpeuplé", ...DEFAUTS }).map(([c, nom]) => ({ nom, valeurs: [pc1(r[c])], fort: c === k })) }),
      });
    },
  },
  {
    id: "logement-concentration",
    title: "Peu de ménages possèdent une grande partie des logements loués",
    subtitle: "Répartition des ménages et des logements des particuliers selon le nombre de logements possédés par le ménage, en 2017.",
    data: CONCENTRATION,
    source: { name: "Insee, France, portrait social 2021", url: URL_CONCENTRATION },
    notes: "Lecture : la bande du haut suit les ménages qui possèdent au moins cinq logements, de leur part dans la population à leur part dans les logements loués. Un logement possédé par plusieurs ménages est compté dans le groupe de chacun ; les parts des logements sont ramenées à un total de 100 %. Logements possédés directement ou par une société civile immobilière, France hors Mayotte.",
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const C = [["menages", "Ménages"], ["parc", etroit ? "Logements\npossédés" : "Logements possédés"], ["loues", etroit ? "Logements\nloués" : "Logements loués"]];
      const teinte = (p) => `color-mix(in srgb, var(--accent) ${p}%, var(--bg))`;
      const couleurs = [MUTED, teinte(30), teinte(55), ACCENT, OCRE];
      const d = partsParGroupe(rows).map((r, i) => ({ ...r, couleur: couleurs[i], texte: i < 3 ? ENCRE : "white" }));
      const l = 0.27;
      const parts = C.flatMap(([k], i) => { let y = 0; return d.map((r) => ({ ...r, k, i, v: r[k], y1: y, y2: (y += r[k]) })); });
      const bandes = parts.flatMap((p) => [{ ...p, x: p.i - l, suite: `${p.i - 1}${p.nom}` }, { ...p, x: p.i + l, suite: `${p.i}${p.nom}` }]).filter((p) => p.x > 0 && p.x < 2);
      return {
        marginLeft: 8, marginRight: 8, marginTop: etroit ? 44 : 30, marginBottom: 8, height: 480,
        x: { axis: null, domain: [-l, 2 + l] },
        y: { axis: null, domain: [0, 100] },
        color: { domain: d.map((r) => r.nom), range: couleurs, legend: true },
        marks: [
          Plot.areaY(bandes, { x: "x", y1: "y1", y2: "y2", z: "suite", fill: "nom", fillOpacity: 0.28 }),
          Plot.rect(parts, { x1: (r) => r.i - l, x2: (r) => r.i + l, y1: "y1", y2: "y2", fill: "nom" }),
          Plot.text(parts.filter((r) => r.v >= 2), { x: "i", y: (r) => (r.y1 + r.y2) / 2, text: (r) => (r.v < 10 ? pc1(r.v) : `${fmt.int(r.v)} %`), fill: "texte", fontWeight: 600 }),
          Plot.text(C.map(([, nom], i) => ({ nom, i })), { x: "i", y: 100, text: "nom", dy: -8, lineAnchor: "bottom", fontWeight: 700 }),
        ],
        bulle: { data: parts.filter((r) => r.v > 0).map((r) => ({ ...r, milieu: (r.y1 + r.y2) / 2 })), x: "i", y: "milieu", pointeur: "xy", point: false, contenu: (r) => ({
          titre: r.nom,
          lignes: C.map(([k, nom]) => ({ nom: nom.replace("\n", " "), valeurs: [pc1(r[k])], fort: k === r.k })),
        }) },
      };
    },
  },
  {
    id: "logement-multiproprietaires",
    title: "Plus on est aisé, plus on possède de logements",
    subtitle: "Niveau de vie annuel médian des personnes de 25 ans ou plus, selon le nombre de logements possédés, en 2022.",
    data: [MULTI, REPERES],
    source: { name: "Insee, base de la propriété foncière et des revenus (Insee Première n° 2046) ; médiane nationale : Insee, enquête Revenus fiscaux et sociaux 2022", url: URL_MULTI },
    notes: "Niveau de vie : revenu du ménage après impôts et prestations, divisé par le nombre d'unités de consommation (1 pour le premier adulte, 0,5 par autre personne de 14 ans ou plus, 0,3 par enfant). Un logement possédé à plusieurs compte pour chacun de ses propriétaires, même pour une petite part. France hors Mayotte ; la médiane de l'ensemble de la population porte sur tous les âges, en France métropolitaine.",
    plot: ([rows, reperes], state, width = 800) => {
      const etroit = width < 600;
      const NOMS = { 0: "Aucun logement", 1: "1 logement", 2: "2 logements", "3-4": "3 ou 4", "5-9": "5 à 9", "10-plus": "10 ou plus" };
      const d = rows.map((r) => ({ ...r, nom: NOMS[r.logements] }));
      const mediane = { nom: etroit ? "Médiane\nnationale" : "Médiane nationale", mediane: true, niveau_de_vie: reperes.find((r) => r.cle === "niveau-de-vie-median-2022").valeur };
      d.push(mediane);
      d.sort((a, b) => a.niveau_de_vie - b.niveau_de_vie);
      return barres(d, {
        valeur: "niveau_de_vie", format: euros, etroit, marge: [116, 144], droite: 72, mis: (r) => r.mediane,
        bulle: (r) => ({ titre: r.nom.replace("\n", " "), lignes: [{ nom: "Niveau de vie médian, par an", valeurs: [euros(r.niveau_de_vie)] }, ...(r.mediane ? [] : [{ nom: "Part des 25 ans ou plus", valeurs: [pc1(r.part_personnes)] }])] }),
      });
    },
  },
  {
    id: "logement-sans-domicile",
    title: "Où dorment les personnes sans domicile",
    subtitle: "Nombre de personnes, enfants compris, une nuit du printemps 2025.",
    data: SANS_DOMICILE,
    source: { name: "Insee et Drees, enquête auprès des personnes fréquentant des services d'aide 2025 (Insee Première n° 2141)", url: URL_SANS_DOMICILE },
    notes: "France métropolitaine, agglomérations de 5 000 habitants ou plus. « Sans abri » : personnes ayant passé la nuit dans la rue ou dans un lieu non prévu pour l'habitation. Les personnes hébergées par des proches ne sont pas comptées comme sans domicile.",
    plot: (rows, state, width = 800) => {
      const etroit = width < 600;
      const total = rows.find((r) => r.situation === "ensemble").personnes;
      const d = rows.filter((r) => SITUATIONS[r.situation]).map((r) => ({ ...r, nom: etroit && r.situation === "centre-asile" ? "Centre pour\ndemandeurs d'asile" : etroit ? SITUATIONS[r.situation].replace(/ (d'hébergement|payé)/, "\n$1") : SITUATIONS[r.situation] })).sort((a, b) => b.personnes - a.personnes);
      return barres(d, {
        valeur: "personnes", format: fmt.int, etroit, marge: [134, 280], hauteur: 40, droite: 72,
        bulle: (r) => ({ titre: SITUATIONS[r.situation], lignes: [{ nom: "Personnes", valeurs: [fmt.int(r.personnes)] }, { nom: "Part du total", valeurs: [`${fmt.int((100 * r.personnes) / total)} %`] }] }),
      });
    },
  },
];
