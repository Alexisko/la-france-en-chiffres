// Construction des CSV de la page « Logement » à partir de l'Insee, du SDES, de l'IGEDD, de l'USH, d'Eurostat et de DVF.
// Les fonctions reçoivent des classeurs déjà lus (ou une fonction de lecture) et renvoient
// { nomDeFichier: texteCSV } : elles fonctionnent dans Node comme dans un navigateur.

const API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data";
const PAYS = ["FR", "DE", "IT", "ES", "NL", "BE", "AT", "FI", "DK", "SE", "PL", "PT", "IE", "EL", "CZ", "EU27_2020"];

const champ = (x) => (/[",\n]/.test(String(x ?? "")) ? `"${String(x).replace(/"/g, '""')}"` : x ?? "");
const csv = (header, rows) => `${header}\n${rows.map((r) => r.map(champ).join(",")).join("\n")}\n`;
const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const estNombre = (x) => clean(x) !== "" && !Number.isNaN(Number(x));
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
const signif = (x, n) => (estNombre(x) ? Number(Number(x).toPrecision(n)) : "");
const un = (x) => (estNombre(x) ? round(Number(x), 1) : ""); // « /// » (sans objet) → vide

function feuille(classeur, nom) {
  const k = Object.keys(classeur).find((n) => clean(n) === nom);
  if (!k) throw new Error(`Feuille absente : ${nom}`);
  return Array.from(classeur[k], (r) => Array.from(r ?? []));
}
function ligne(rows, motif, colonne = 0) {
  const r = rows.find((x) => motif.test(clean(x[colonne])));
  if (!r) throw new Error(`Ligne absente : ${motif}`);
  return r;
}
// Lignes dont la première cellule est une année, avec un éventuel « p » (provisoire) ou « r » (révisé)
const annuel = (rows) => rows.map((r) => [clean(r[0]).match(/^((?:19|20)\d\d)([pr]?)$/), r]).filter(([m]) => m)
  .map(([m, r]) => ({ year: +m[1], status: m[2], v: r.slice(1) }));

// Insee Focus, parc de logements au 1er janvier
export function parc(classeur) {
  const indices = annuel(feuille(classeur, "Figure 2")), parts = annuel(feuille(classeur, "Figure 3"));
  const statut = annuel(feuille(classeur, "Figure 5")), taille = feuille(classeur, "Figure 6");
  // Nombre de logements en 1982, en milliers : les années suivantes s'en déduisent par les indices
  const niveau = ligne(feuille(classeur, "Figure 1"), /^France hors Mayotte/);
  const territoires = [["paris", /^Unité urbaine de Paris/], ["grandes", /^Unités urbaines de 100/], ["petites", /^Unités urbaines de moins/], ["rural", /^Communes hors/], ["ensemble", /^Ensemble/]];
  return {
    "parc.csv": csv("year,status,milliers,indice_ensemble,indice_principales,indice_secondaires,indice_vacants,indice_population,part_principales,part_secondaires,part_vacants",
      indices.map((r, i) => [r.year, r.status, Math.round((Number(niveau[1]) * r.v[0]) / 100), ...r.v.slice(0, 5).map(un), ...parts[i].v.slice(0, 3).map(un)])),
    "parc-territoires.csv": csv("territoire,principales,secondaires,vacants", territoires.map(([k, re]) => [k, ...ligne(taille, re).slice(1, 4).map(un)])),
    "statut-occupation.csv": csv("year,status,proprietaires,sans_charge,accedants,locataires,publics,prives,gratuit",
      statut.map((r) => [r.year, r.status, ...r.v.slice(0, 7).map(un)])),
  };
}

// Insee Première, taux d'effort en logement (enquêtes Logement 2013 et 2023-2024)
export function effort(classeur) {
  const POSTES = ["loyers", "emprunts", "charges", "energie", "taxe_fonciere", "taxe_habitation", "brut", "aides", "net"];
  const STATUTS = [["social", /parc social/], ["prive", /parc privé/], ["non-accedant", /non accédants/], ["accedant", /propriétaires accédants/i]];
  const QUARTILES = [["q1", /^Inférieur à Q1/], ["q2", /^Q1 à Q2/], ["q3", /^Q2 à Q3/], ["q4", /^Supérieur à Q3/], ["ensemble", /^Ensemble/]];
  const out = [];
  // Le libellé du groupe n'est écrit que sur la première de ses lignes
  const remplir = (rows, colonnes) => rows.reduce((l, r) => {
    const c = r.map((x, i) => (colonnes.includes(i) && !clean(x) ? l.at(-1)?.[i] : x));
    return [...l, c];
  }, []);
  const annee = (x) => /^20\d\d$/.test(clean(x));
  for (const [nom, dimension, groupes] of [["Figure 3", "revenu", QUARTILES], ["Figure 1", "statut", STATUTS]]) {
    for (const r of remplir(feuille(classeur, nom), [0]).filter((x) => annee(x[1]))) {
      const g = groupes.find(([, re]) => re.test(clean(r[0])));
      if (g) out.push([+clean(r[1]), dimension, g[0], ...r.slice(2, 11).map(un)]);
    }
  }
  // Quart des ménages aux revenus les plus bas, selon le statut (France hors Mayotte : premier bloc du tableau)
  for (const nom of ["Tableau complémentaire 2", "Tableau complémentaire 3"]) {
    const tableau = feuille(classeur, nom);
    const metropole = tableau.findIndex((r) => /^France métropolitaine$/.test(clean(r[0])));
    const rows = metropole < 0 ? tableau : tableau.slice(0, metropole);
    const entete = rows[2].map(clean);
    const col = (re) => entete.findIndex((x) => re.test(x));
    const cols = [col(/^Loyers/), col(/^Remboursements/), col(/^Charges/), col(/énergétiques/), col(/^Taxe foncière/), col(/^Taxe d.habitation/), col(/brut$/), col(/^Aides/), col(/net$/)];
    for (const r of remplir(rows, [0, 1]).filter((x) => annee(x[2]) && /^Inférieur à Q1/.test(clean(x[0])))) {
      const g = STATUTS.find(([, re]) => re.test(clean(r[1])));
      out.push([+clean(r[2]), "statut-modestes", g[0], ...cols.map((i) => (i < 0 ? "" : un(r[i])))]);
    }
  }
  const ordre = ["revenu", "statut", "statut-modestes"];
  return { "taux-effort.csv": csv(`year,dimension,groupe,${POSTES.join(",")}`, out.sort((a, b) => ordre.indexOf(a[1]) - ordre.indexOf(b[1]))) };
}

// Insee Première, conditions de logement début 2024
export function conditions(classeur) {
  const ages = feuille(classeur, "Tableau complémentaire 1");
  const AGES = ["moins-30", "30-39", "40-49", "50-64", "65-74", "75-plus", "ensemble"];
  const S = [["non_accedant", /^Propriétaire non.accédant/], ["accedant", /^Propriétaire accédant/], ["social", /^Locataire du parc social/], ["prive", /^Locataire du parc privé/], ["gratuit", /^Logé gratuitement/]];
  const surpeuple = feuille(classeur, "Figure 3"), defauts = feuille(classeur, "Figure 4");
  const GROUPES = [["proprietaire", /^Propriétaire$/], ["social", /^Locataire du parc social/], ["prive", /^Locataire du parc privé/], ["ensemble", /^Ensemble/]];
  return {
    "statut-age.csv": csv(`age,${S.map(([k]) => k).join(",")}`, AGES.map((a, i) => [a, ...S.map(([, re]) => un(ligne(ages, re)[i + 1]))])),
    "conditions.csv": csv("groupe,surpeuple,bruyant,sombre,froid,chaud,cher", GROUPES.map(([k, re]) => [k, un(ligne(surpeuple, re)[1]), ...ligne(defauts, re).slice(1, 6).map(un)])),
  };
}

// Insee Première, multipropriétaires en 2022
export function multiproprietaires(classeur) {
  const rows = feuille(classeur, "Tableau complémentaire 2");
  const G = [["0", /^Aucun/], ["1", /^1$/], ["2", /^2$/], ["3-4", /^Entre 3 et 4/], ["5-9", /^Entre 5 et 9/], ["10-plus", /^10 ou plus/]];
  return { "multiproprietaires.csv": csv("logements,part_personnes,niveau_de_vie", G.map(([k, re]) => { const r = ligne(rows, re); return [k, un(r[1]), Number(r[2])]; })) };
}

// Insee Première, personnes sans domicile au printemps 2025 (agglomérations de 5 000 habitants ou plus)
export function sansDomicile(classeur) {
  const r = ligne(feuille(classeur, "Figure 1"), /^Nombre de personnes/);
  return { "sans-domicile.csv": csv("situation,personnes", ["sans-abri", "centre", "centre-asile", "hotel", "ensemble"].map((k, i) => [k, Number(r[i + 1])])) };
}

// Insee, Informations rapides : indice trimestriel des prix des logements (neufs et anciens), base 100 en 2015
export function prixTrimestriels(classeur) {
  const rows = feuille(classeur, "Indices");
  const entete = ligne(rows, /^IDBANK/), serie = ligne(rows, /^HPI-Q-2015/, 1);
  return { "prix-trimestriels.csv": csv("year,quarter,status,indice", entete.flatMap((h, i) => {
    const m = clean(h).match(/^(\d{4})T(\d)\s*(\(p\))?/);
    return m ? [[+m[1], +m[2], m[3] ? "p" : "", un(serie[i])]] : [];
  })) };
}

// IGEDD (Jacques Friggit), séries longues : le classeur commence en 1800, la page en 1965
export function seriesLongues(classeur) {
  const rows = feuille(classeur, "Series");
  const annees = ligne(rows, /^Série/);
  const S = { ipc: /^Indice des prix à la consommation \(€/, revenu_menages_md: /^Revenu disponible des ménages/, menages_milliers: /^Nombre de ménages/, prix: /^Indice du prix des logements, France/, loyers: /^Indice des loyers/, ventes_ancien: /^Nombre de transactions de logements anciens/, commences: /^Nombre de logements commencés/, duree_prets: /^Durée des prêts/ };
  const lignes = Object.values(S).map((re) => ligne(rows, re));
  return { "series-longues.csv": csv(`year,${Object.keys(S).join(",")}`, annees.flatMap((y, i) => (
    Number(y) >= 1965 && estNombre(lignes[3][i]) && estNombre(lignes[1][i]) ? [[Number(y), ...lignes.map((l, k) => (k === lignes.length - 1 ? un(l[i]) : signif(l[i], 6)))]] : []))) };
}

// SDES, rapport du compte du logement : aides par type, taux et durée des crédits
export function compteDuLogement(classeur) {
  const aides = feuille(classeur, "Figure 1.13"), pib = feuille(classeur, "Figure 1.14"), credit = feuille(classeur, "Figure 1.5");
  const T = [["prestations", /^Prestations sociales/], ["exploitation", /^Subventions d.exploitation/], ["investissement", /^Subventions d.investissement/], ["fiscaux", /^Avantages fiscaux/], ["taux", /^Avantages de taux/], ["total", /^Total/]];
  const annees = aides.find((r) => r.filter((x) => /^(19|20)\d\d$/.test(clean(x))).length > 10);
  const lignes = T.map(([, re]) => ligne(aides, re)), part = ligne(pib, /^Total des aides/);
  return {
    "aides.csv": csv(`year,${T.map(([k]) => k).join(",")},pct_pib`, annees.flatMap((y, i) => (estNombre(y) && clean(y) ? [[Number(y), ...lignes.map((l) => signif(l[i], 5)), signif(part[i], 5)]] : []))),
    "credit.csv": csv("year,quarter,taux,duree_mois", credit.flatMap((r) => {
      const m = clean(r[0]).match(/^(\d{4})-T(\d)$/);
      return m ? [[+m[1], +m[2], signif(r[1], 5), signif(r[2], 5)]] : [];
    })),
  };
}

// Union sociale pour l'habitat : demandes de logement social en attente au 31 décembre et attributions de l'année
export function logementSocial(classeur) {
  const rows = feuille(classeur, "Figure 1");
  const annees = rows.find((r) => r.filter((x) => /^20\d\d$/.test(clean(x))).length > 5);
  const d = ligne(rows, /^Nombre de demandes/), a = ligne(rows, /^Nombre d.attributions/);
  return { "logement-social.csv": csv("year,demandes,attributions", annees.flatMap((y, i) => (estNombre(y) ? [[Number(y), Number(d[i]), Number(a[i])]] : [])).sort((x, y) => x[0] - y[0])) };
}

// Statistiques DVF (data.gouv.fr) : prix médian au m² par département et dans quelques grandes villes
const VILLES = {
  75056: "Paris", 13055: "Marseille", 69123: "Lyon", 31555: "Toulouse", "06088": "Nice", 44109: "Nantes", 34172: "Montpellier", 33063: "Bordeaux", 59350: "Lille", 35238: "Rennes",
  51454: "Reims", 83137: "Toulon", 42218: "Saint-Étienne", 76351: "Le Havre", 38185: "Grenoble", 21231: "Dijon", 49007: "Angers", 30189: "Nîmes", 87085: "Limoges",
};
export function dvf(texte) {
  const l = texte.trim().split("\n").map((r) => r.trim().split(","));
  const col = Object.fromEntries(l[0].map((h, i) => [h, i]));
  const mesures = ["nb_ventes_whole_apt_maison", "med_prix_m2_whole_appartement", "med_prix_m2_whole_maison", "med_prix_m2_whole_apt_maison"].map((k) => col[k]);
  const garder = (r) => {
    const [code, echelle] = [r[col.code_geo], r[col.echelle_geo]];
    if (echelle === "commune") return code in VILLES ? ["ville", code, VILLES[code]] : null;
    return echelle === "departement" || echelle === "nation" ? [echelle, code, r[col.libelle_geo]] : null;
  };
  const rows = l.slice(1).flatMap((r) => { const g = garder(r); return g && r[mesures[3]] ? [[...g, ...mesures.map((i) => r[i])]] : []; });
  const ordre = ["nation", "departement", "ville"];
  rows.sort((a, b) => ordre.indexOf(a[0]) - ordre.indexOf(b[0]) || (a[1] < b[1] ? -1 : 1));
  return { "prix-m2.csv": csv("echelle,code,nom,ventes,appartement,maison,ensemble", rows) };
}

// Eurostat : `json(url)` renvoie la réponse de l'API (JSON-stat)
function tidy(js) {
  const { id, size, dimension, value, status = {} } = js;
  const axes = id.map((d) => Object.keys(dimension[d].category.index));
  const rows = [];
  for (let i = 0; i < size.reduce((a, b) => a * b, 1); i++) {
    if (value[i] == null) continue;
    const r = { value: value[i], status: status[i] ?? "" };
    let k = i;
    for (let j = id.length - 1; j >= 0; j--) { r[id[j]] = axes[j][k % size[j]]; k = Math.floor(k / size[j]); }
    rows.push(r);
  }
  return rows;
}
const INDICATEURS = [
  ["proprietaires", "ilc_lvho02", { tenure: "OWN", rskpovth: "TOTAL", hhcomp: "TOTAL", unit: "PC", sinceTimePeriod: 2005 }], // % de la population
  ["cout-ensemble", "ilc_mded01", { rskpovth: "TOTAL", hhcomp: "TOTAL", unit: "PC", sinceTimePeriod: 2005 }], // coût du logement, % du revenu disponible
  ["cout-pauvres", "ilc_mded01", { rskpovth: "B_60", hhcomp: "TOTAL", unit: "PC", sinceTimePeriod: 2005 }], // idem, personnes sous le seuil de pauvreté
  ["prix-revenu", "tipsho60", { unit: "PTIR_LT_AVG", sinceTimePeriod: 2000 }], // prix rapportés au revenu, 100 = moyenne de longue période du pays
];
export async function eurostat(json) {
  const out = [];
  for (const [nom, dataset, params] of INDICATEURS) {
    const q = new URLSearchParams({ lang: "EN" });
    for (const [k, v] of Object.entries({ geo: PAYS, ...params })) for (const x of [].concat(v)) q.append(k, x);
    const rows = tidy(await json(`${API}/${dataset}?${q}`)).sort((a, b) => PAYS.indexOf(a.geo) - PAYS.indexOf(b.geo) || a.time - b.time);
    out.push(...rows.map((r) => [nom, r.geo, r.time, r.value]));
  }
  return { "europe.csv": csv("indicateur,geo,year,value", out) };
}
