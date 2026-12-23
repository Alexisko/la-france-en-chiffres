// Construction des CSV de la page « Retraites » à partir du COR, de la Drees et d'Eurostat.
// Les fonctions reçoivent leurs fonctions de lecture (réseau) en argument et renvoient
// { nomDeFichier: texteCSV } : elles fonctionnent dans Node comme dans un navigateur.

const API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data";
const PAYS = ["FR", "DE", "IT", "ES", "NL", "BE", "AT", "FI", "DK", "SE", "PL", "PT", "IE", "EL", "CZ", "EU27_2020"];

const csv = (header, rows) => `${header}\n${rows.map((r) => r.map(champ).join(",")).join("\n")}\n`;
const champ = (x) => (/[",\n]/.test(String(x)) ? `"${String(x).replace(/"/g, '""')}"` : x);
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
const pct = (x) => round(100 * x, 3);
const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const estNombre = (x) => clean(x) !== "" && !Number.isNaN(Number(x));
const estAnnee = (x) => /^(19|20)\d\d$/.test(clean(x));

function feuille(classeur, nom) {
  const k = Object.keys(classeur).find((n) => clean(n) === nom);
  if (!k) throw new Error(`Feuille absente : ${nom}`);
  return classeur[k];
}

// Séries annuelles d'une feuille du COR : une ligne d'années, puis des lignes de valeurs.
// Le libellé (colonne la plus à gauche) n'est écrit qu'une fois par bloc : il est reporté sur les lignes suivantes.
// Renvoie [{ libelle, serie, valeurs: Map(année → nombre) }, …]
function series(rows) {
  const out = [];
  let annees = null, libelle = "";
  for (const brut of rows) {
    if (!brut) continue;
    const r = Array.from(brut);
    const a = r.map((x, i) => [i, clean(x)]).filter(([, x]) => estAnnee(x)).map(([i, x]) => [i, +x]);
    if (a.length > 10) { annees = a; continue; }
    if (!annees) continue;
    const debut = annees[0][0];
    const textes = r.slice(0, debut).map(clean);
    const valeurs = new Map(annees.filter(([i]) => estNombre(r[i])).map(([i, y]) => [y, Number(r[i])]));
    if (!valeurs.size) continue;
    const serie = textes.at(-1);
    const l = textes.slice(0, -1).find(Boolean);
    if (l) libelle = l;
    out.push({ libelle: l ?? libelle, serie, valeurs });
  }
  return out;
}
const cherche = (s, libelle, serie) => {
  const r = s.find((x) => libelle.test(x.libelle) && serie.test(x.serie));
  if (!r) throw new Error(`Série absente : ${libelle} / ${serie}`);
  return r.valeurs;
};
// Observé puis projeté : l'année commune n'est gardée que dans l'observé
function obsProj(obs, proj, f) {
  const der = Math.max(...obs.keys());
  return [...[...obs].map(([y, v]) => [y, "obs", f(v)]), ...[...proj].filter(([y]) => y > der).map(([y, v]) => [y, "proj", f(v)])];
}

// `P1`…`P4`, `complement` : classeurs du rapport annuel du COR
export function cor({ P1, P2, P3, complement }) {
  const out = {};
  const OBS = /^Obs/, REF = /Ref/;

  // Dépenses, ressources (figure 2.13) et solde (figure 2.14), en % du PIB
  const f13 = series(feuille(P2, "Fig 2.13")), f14 = series(feuille(P2, "Fig 2.14"));
  out["comptes.csv"] = csv("serie,year,type,pct_pib", [["depenses", f13, /^Dépenses/], ["ressources", f13, /^Ressources/], ["solde", f14, /EPR/]]
    .flatMap(([nom, s, l]) => obsProj(cherche(s, l, OBS), s.filter((x) => REF.test(x.serie) && l.test(x.libelle))[0].valeurs, pct).map((r) => [nom, ...r])));

  // Structure des ressources (tableau 2.2), en milliards d'euros
  const POSTES = [
    ["cotisations", "Cotisations non-salariés"], ["cotisations", "Cotisations salariés"],
    ["cotisations", "Cotisations employeurs (hors opérateurs de l'État)"], ["cotisations", "Cotisations des opérateurs de l'État"],
    ["etat-employeur", "Contributions d'équilibre (dont cotisations imputées au sens de la CN)*"],
    ["impots", "CSG"], ["impots", "ITAF sur revenus d'activité (forfait social et taxe sur les salaires)**"],
    ["impots", "ITAF sur la consommation (dont transferts de TVA à l'Agirc-Arrco)**"], ["impots", "Autres ITAF"],
    ["transferts", "Dont CNAF"], ["transferts", "Dont Unédic"], ["transferts", "Autres transferts externes"],
    ["subventions", "Subventions équilibre"],
    ["autres", "Produits financiers"], ["autres", "Autres produits"],
  ];
  const t22 = feuille(P2, "Tab 2.2").filter(Boolean).map((r) => Array.from(r));
  const apos = (s) => clean(s).replace(/’/g, "'");
  const annee = +t22.map((r) => clean(r[1])).find((x) => /^En \d{4}$/.test(x)).slice(3);
  const montant = (nom) => {
    const r = t22.find((x) => apos(x[1]) === nom);
    if (!r) throw new Error(`Poste absent : ${nom}`);
    return round(+r[2], 3);
  };
  out["ressources.csv"] = csv("groupe,poste,year,milliards_eur", POSTES.map(([g, p]) => [g, p.replace(/\*+$/, ""), annee, montant(p)]));
  const somme = POSTES.reduce((a, [, p]) => a + montant(p), 0);
  if (Math.abs(somme - montant("TOTAL ressources")) > 0.1) throw new Error("La somme des ressources ne correspond pas au total");

  // Part de chaque ressource, première et dernière année (figure 2.11)
  const f11 = feuille(P2, "Fig 2.11").filter(Boolean).map((r) => Array.from(r));
  const a11 = f11.find((r) => r.filter(estAnnee).length > 10);
  const cols = a11.map((x, i) => [i, x]).filter(([, x]) => estAnnee(x));
  out["ressources-parts.csv"] = csv("poste,year,part", f11.filter((r) => clean(r[1]) && estNombre(r[cols[0][0]]) && !estAnnee(r[cols[0][0]]))
    .flatMap((r) => [cols[0], cols.at(-1)].map(([i, y]) => [apos(r[1]), +y, pct(+r[i])])));

  // Cotisants et retraités, en millions, et leur rapport
  const c = series(feuille(complement, "Cotisants_Retraités"));
  const trois = [/^Nombre de cotisants/, /^Nombre de retraités \(tous/, /^Rapport cotisants/]
    .map((l) => new Map(obsProj(cherche(c, l, OBS), cherche(c, l, REF), (v) => round(v, 4)).map(([y, t, v]) => [y, [t, v]])));
  out["cotisants-retraites.csv"] = csv("year,type,cotisants_millions,retraites_millions,rapport",
    [...trois[2]].map(([y, [t, r]]) => [y, t, trois[0].get(y)[1], trois[1].get(y)[1], r]));

  // Personnes de 20 à 64 ans pour une personne de 65 ans ou plus (figure 1.5). Libellés en première colonne.
  const d = feuille(P1, "Fig 1.5").filter(Boolean).map((r) => Array.from(r));
  const ad = d.find((r) => r.filter(estAnnee).length > 10);
  const ligne = (re) => {
    const r = d.find((x) => re.test(clean(x[0])));
    return new Map(ad.map((x, i) => [i, x]).filter(([i, x]) => estAnnee(x) && estNombre(r[i])).map(([i, y]) => [+y, +r[i]]));
  };
  const observe = new Map([...ligne(/observé$/), ...ligne(/provisoire$/)]);
  out["rapport-demographique.csv"] = csv("year,type,rapport", obsProj(observe, ligne(/scénario central$/), (v) => round(v, 4)));

  // Âge conjoncturel de départ (figure 2.5)
  const f5 = feuille(P2, "Fig 2.5").filter(Boolean).map((r) => Array.from(r));
  const a5 = f5.find((r) => r.filter(estAnnee).length > 10);
  const l5 = (re) => {
    const r = f5.find((x) => re.test(clean(x[1])));
    return new Map(a5.map((x, i) => [i, x]).filter(([i, x]) => estAnnee(x) && estNombre(r[i])).map(([i, y]) => [+y, +r[i]]));
  };
  out["age-projection.csv"] = csv("year,type,age", obsProj(l5(/^Obs/), l5(/^Tous scénarios/), (v) => round(v, 3)));

  // Âge légal et durée d'assurance par génération, avant la réforme de 2023, après, et après la suspension (tableau 1.4)
  const trimestres = (x) => +clean(x).match(/\d+/)[0];
  const t14 = feuille(P1, "Tab 1.4").filter(Boolean).map((r) => Array.from(r)).filter((r) => estNombre(r[4]) && estNombre(r[6]));
  out["age-legal.csv"] = csv("generation,age_avant,age_reforme,age_suspension,duree_avant,duree_reforme,duree_suspension",
    t14.map((r) => [clean(r[3]), +r[4], +r[5], +r[6], trimestres(r[7]), trimestres(r[8]), trimestres(r[9])]));

  // Durée moyenne de retraite par génération et sexe (figure 3.29)
  const f29 = feuille(P3, "Fig 3.29").filter(Boolean).map((r) => Array.from(r));
  const a29 = f29.find((r) => r.filter(estAnnee).length > 10);
  const l29 = (nom) => {
    const r = f29.find((x) => clean(x[1]) === nom);
    return new Map(a29.map((x, i) => [i, x]).filter(([i, x]) => estAnnee(x) && estNombre(r[i])).map(([i, y]) => [+y, +r[i]]));
  };
  out["duree-retraite.csv"] = csv("sexe,generation,type,duree", ["Femmes", "Hommes"]
    .flatMap((s) => obsProj(l29(`${s} (observé)`), l29(`${s} (projeté)`), (v) => round(v, 3)).map((r) => [s.toLowerCase(), ...r])));

  // Niveau de vie des retraités rapporté à celui de l'ensemble de la population (figure 3.13)
  const f313 = series(feuille(P3, "Fig 3.13"));
  out["niveau-de-vie.csv"] = csv("year,type,rapport", obsProj(cherche(f313, /./, /^Observations/), cherche(f313, /./, /référence/), pct));

  // Niveau de vie avec et sans loyers imputés (figure 3.9, deuxième bloc : en part de l'ensemble)
  const f39 = feuille(P3, "Fig 3.9").filter(Boolean).map((r) => Array.from(r));
  const bloc = (re) => f39.filter((r) => re.test(clean(r[1])) && +r[4] === 1)[0];
  out["loyers-imputes.csv"] = csv("mesure,year,retraites,actifs", [["sans", /^Niveau de vie \(UC\)$/], ["avec", /^Niveau de vie avec loyers/]]
    .map(([m, re]) => [m, 2023, pct(+bloc(re)[2]), pct(+bloc(re)[3])]));

  // Taux de pauvreté (figure 3.17)
  const f17 = feuille(P3, "Fig 3.17").filter(Boolean).map((r) => Array.from(r));
  const a17 = f17.find((r) => r.filter(estAnnee).length > 10);
  const GROUPES = [["retraites", /^Ensemble des retraités/], ["retraitees-femmes", /^Retraitées femmes/], ["retraites-hommes", /^Retraités hommes/], ["ensemble", /ensemble de la population/], ["enfants", /enfants de moins/]];
  out["pauvrete.csv"] = csv("groupe,year,taux", GROUPES.flatMap(([g, re]) => {
    const r = f17.find((x) => re.test(clean(x[1])) && estNombre(x[2]));
    return a17.map((x, i) => [i, x]).filter(([, x]) => estAnnee(x)).map(([i, y]) => [g, +y, pct(+r[i])]);
  }));

  // Dépenses et solde projetés selon les hypothèses (figures 2.18 à 2.22)
  const VARIANTES = [
    ["fecondite", "Fig 2.18", /haute/, /basse/], ["esperance-de-vie", "Fig 2.19", /EV haute/, /EV basse/],
    ["migrations", "Fig 2.20", /smi haut/, /smi bas/], ["chomage", "Fig 2.21", /C10/, /C5/], ["productivite", "Fig 2.22", /^0[.,]01/, /^0[.,]004/],
  ];
  const lignes = [];
  for (const [h, nom, haut, bas] of VARIANTES) {
    const s = series(feuille(P2, nom));
    for (const [mesure, l] of [["depenses", /^Dépenses/], ["solde", /^Solde/]]) {
      for (const [niveau, re] of [["haute", haut], ["basse", bas]]) for (const [y, v] of cherche(s, l, re)) lignes.push([h, niveau, mesure, y, pct(v)]);
    }
  }
  out["sensibilite.csv"] = csv("hypothese,niveau,mesure,year,pct_pib", lignes);

  // Trois leviers d'équilibre, chacun utilisé seul (figure 2.24)
  const s24 = series(feuille(P2, "Fig 2.24"));
  const LEVIERS = [["pension", /pension moyenne relative des retraités nécessaire/, pct], ["age", /^2\.19b/, (v) => round(v, 3)], ["prelevement", /^2\.19c/, pct]];
  out["leviers.csv"] = csv("levier,serie,year,value", LEVIERS.flatMap(([k, l, f]) => [["reference", REF], ["equilibre", /équilibre$/]]
    .flatMap(([nom, re]) => [...cherche(s24, l, re)].map(([y, v]) => [k, nom, y, f(v)]))));
  return out;
}

// `F5`, `F15` : classeurs des fiches 5 et 15 du panorama annuel de la Drees
export function drees({ F1, F5, F15 }) {
  const out = {};
  const lignes = (c, nom) => feuille(c, nom).filter(Boolean).map((r) => Array.from(r));
  // Les notes de bas de tableau sont collées à l'année (« 20181 » = 2018, note 1)
  const annee = (x) => clean(x).match(/^((?:19|20)\d\d) ?\d?$/)?.[1];
  const nb = (x) => (estNombre(x) ? round(+x, 1) : "");

  // Pension mensuelle moyenne : montants courants (tableau 1 complémentaire) et en euros constants (graphique 2)
  const t1 = lignes(F5, "F05_Tableau 1 compl").filter((r) => annee(r[1]));
  const g2 = new Map(lignes(F5, "F05_Graphique 2").filter((r) => annee(r[1])).map((r) => [annee(r[1]), r]));
  const S = [["ensemble", 0], ["femmes", 1], ["hommes", 2]];
  out["pensions.csv"] = csv("year,sexe,directe_brute,directe_nette,totale_brute,totale_nette,directe_brute_constante",
    t1.flatMap((r) => S.map(([s, k]) => {
      const cst = g2.get(annee(r[1]));
      return [annee(r[1]), s, nb(r[8 + k]), nb(r[11 + k]), nb(r[14 + k]), nb(r[17 + k]), nb({ femmes: cst[2], hommes: cst[3], ensemble: cst[4] }[s])];
    })));

  // Pension selon le régime principal (tableau 4), en euros bruts par mois
  const t4 = lignes(F5, "F05_Tableau 4").filter((r) => estNombre(r[2]) && estNombre(r[7]));
  const reg = (x) => clean(x).replace(/(\D)\d(,\d)*$/, "$1").replace(/’/g, "'").trim();
  out["regimes.csv"] = csv("regime,carriere,femmes,hommes,ensemble", t4.flatMap((r) => [
    [reg(r[1]), "toutes", +r[2], +r[3], +r[4]], [reg(r[1]), "complete", +r[5], +r[6], +r[7]],
  ]));

  // Distribution des pensions (graphique 4), par tranche de 100 € : borne supérieure, et 9999 pour « plus de 4 500 € »
  const borne = (x) => (/^>/.test(clean(x)) ? 9999 : +clean(x).replace(/^< ?/, ""));
  const g4 = lignes(F5, "F05_Graphique 4").filter((r) => estNombre(r[2]) && estNombre(r[10]) && !/Total/.test(r[1]));
  out["distribution.csv"] = csv("carriere,borne_sup,femmes,hommes,ensemble", [["toutes", 1], ["complete", 7]]
    .flatMap(([c, k]) => g4.map((r) => [c, borne(r[k]), nb(r[k + 1]), nb(r[k + 2]), nb(r[k + 3])])));

  // Âge conjoncturel moyen de départ par sexe (fiche 15, graphique 1)
  const g1 = lignes(F15, "F15_Graphique 1");
  const a1 = g1.find((r) => r.filter(estAnnee).length > 10);
  out["age-depart.csv"] = csv("sexe,year,age", ["Femmes", "Hommes", "Ensemble"].flatMap((s) => {
    const r = g1.find((x) => clean(x[1]) === s);
    return a1.map((x, i) => [i, x]).filter(([, x]) => estAnnee(x)).map(([i, y]) => [s.toLowerCase(), +y, round(+r[i], 2)]);
  }));

  // Nombre de retraités de droit direct, en milliers (fiche 1, tableau 1)
  out["effectifs.csv"] = csv("year,femmes,hommes,ensemble", lignes(F1, "F01_Tableau 1").filter((r) => annee(r[1])).map((r) => [annee(r[1]), +r[2], +r[3], +r[4]]));
  return out;
}

// Convertit une réponse JSON-stat 2.0 en lignes { <dimension>: code, value, status }
function tidy(j) {
  if (j.error) throw new Error(`Eurostat : ${JSON.stringify(j.error)}`);
  const cats = j.id.map((d) => {
    const arr = [];
    for (const [code, i] of Object.entries(j.dimension[d].category.index)) arr[i] = code;
    return arr;
  });
  return Object.entries(j.value).map(([k, value]) => {
    let n = Number(k);
    const r = { value, status: j.status?.[k] ?? "" };
    for (let i = j.id.length - 1; i >= 0; i--) {
      r[j.id[i]] = cats[i][n % j.size[i]];
      n = Math.floor(n / j.size[i]);
    }
    return r;
  });
}

// `json(url)` : télécharge et décode une réponse de l'API Eurostat
export async function eurostat(json) {
  const get = async (dataset, params) => {
    const q = new URLSearchParams({ lang: "EN" });
    for (const [k, v] of Object.entries(params)) for (const x of [].concat(v)) q.append(k, x);
    return tidy(await json(`${API}/${dataset}?${q}`));
  };
  // Dépenses de pensions (vieillesse, réversion, invalidité), % du PIB
  const dep = await get("spr_exp_pens", { geo: PAYS, unit: "PC_GDP", spdepb: "TOTAL", spdepm: "TOTAL", sinceTimePeriod: 1995 });
  // Revenu médian des 65 ans ou plus rapporté à celui des moins de 65 ans
  const rev = await get("ilc_pnp2", { geo: PAYS, sex: "T", sinceTimePeriod: 2005 });
  const tri = (a, b) => PAYS.indexOf(a.geo) - PAYS.indexOf(b.geo) || a.time - b.time;
  return {
    "europe.csv": csv("indicateur,geo,year,value,status", [
      ...dep.sort(tri).map((r) => ["depenses", r.geo, r.time, r.value, r.status]),
      ...rev.sort(tri).map((r) => ["revenu-65", r.geo, r.time, round(100 * r.value, 1), r.status]),
    ]),
  };
}

// Codes de l'OCDE → codes des graphiques (ceux d'Eurostat pour l'Union européenne)
const OCDE = {
  FRA: "FR", DEU: "DE", ITA: "IT", ESP: "ES", NLD: "NL", BEL: "BE", AUT: "AT", FIN: "FI", DNK: "DK", SWE: "SE", POL: "PL", PRT: "PT",
  IRL: "IE", GRC: "EL", CZE: "CZ", GBR: "UK", CHE: "CH", USA: "US", JPN: "JP", OECD_REP: "OCDE",
};
// Âge normal de départ aujourd'hui et pour qui commence à travailler, âge effectif de sortie, années de vie ensuite
const MESURES_OCDE = { CRPLF22: "age-actuel", FRPLF22: "age-futur", ELMEA: "age-effectif", EYLME: "duree" };
export const URL_OCDE = `https://sdmx.oecd.org/public/rest/data/OECD.ELS.SPD,DSD_PAG@DF_PAG,1.0/${Object.keys(OCDE).join("+")}..${Object.keys(MESURES_OCDE).join("+")}....?startPeriod=1970&dimensionAtObservation=AllDimensions&format=csvfile`;

// `texte` : réponse CSV de l'API de l'OCDE, jeu de données « Panorama des pensions »
export function ocde(texte) {
  const [entete, ...lignes] = texte.trim().split(/\r?\n/).map((l) => l.split(","));
  const col = Object.fromEntries(entete.map((k, i) => [k, i]));
  const geos = Object.keys(OCDE), mesures = Object.keys(MESURES_OCDE);
  const rows = lignes.map((c) => ({ geo: c[col.REF_AREA], m: c[col.MEASURE], sexe: c[col.SEX], year: +c[col.TIME_PERIOD], v: c[col.OBS_VALUE] }))
    .filter((r) => r.geo in OCDE && r.m in MESURES_OCDE && (r.sexe === "F" || r.sexe === "M") && r.v !== "")
    .sort((a, b) => mesures.indexOf(a.m) - mesures.indexOf(b.m) || geos.indexOf(a.geo) - geos.indexOf(b.geo) || a.sexe.localeCompare(b.sexe) || a.year - b.year);
  return { "ocde.csv": csv("mesure,geo,sexe,year,value", rows.map((r) => [MESURES_OCDE[r.m], OCDE[r.geo], r.sexe === "F" ? "femmes" : "hommes", r.year, Number(r.v)])) };
}
