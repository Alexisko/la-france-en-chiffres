// Extraction des tableaux utilisés par la page « Impôts » (répartition de l'impôt sur le revenu,
// impôts par dixième de niveau de vie). Fonctions pures : feuilles .xlsx lues → texte CSV.

const num = (v) => (v == null || v === "" || Number.isNaN(+v) ? "" : String(+(+v).toPrecision(10)));
const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const csv = (header, rows) => `${header.join(",")}\n${rows.map((r) => r.join(",")).join("\n")}\n`;

// DGFiP : impôt sur le revenu par dixième de RFR par part (une feuille par année, « a2024 »…).
// On garde la dernière année, qui détaille parts, RFR et impôt net par part.
export function irDeciles(sheets) {
  const name = Object.keys(sheets).filter((n) => /^a\d{4}$/.test(n)).sort().at(-1);
  const year = +name.slice(1);
  const rows = sheets[name];
  const hdr = rows.findIndex((r) => r && /^Num/.test(clean(r[0])));
  const h = rows[hdr].map(clean);
  const col = (re) => {
    const i = h.findIndex((x) => re.test(x));
    if (i < 0) throw new Error(`DGFiP ${name} : colonne introuvable ${re}`);
    return i;
  };
  const c = { inf: col(/^Borne inférieure/), parts: col(/^Nombre de parts/), rfr: col(/^RFR moyen/), ir: col(/^IR net moyen/), taux: col(/^Taux d'imposition/) + 1 };
  const out = [];
  for (const r of rows.slice(hdr + 1)) {
    if (!r) continue;
    const k = clean(r[0]);
    const rang = /^\d+$/.test(k) ? k : /centi/.test(k) ? "top1" : /milli/.test(k) ? "top01" : /^Moyenne/.test(k) ? "ensemble" : /^Nombre de foyers/.test(k) ? "nb_foyers_millions" : null;
    if (!rang) continue;
    if (rang === "nb_foyers_millions") out.push([year, rang, num(r[1]), "", "", "", ""]);
    else out.push([year, rang, num(r[c.inf]), num(r[c.parts]), num(r[c.rfr]), num(r[c.ir]), num(r[c.taux])]);
  }
  return csv(["year", "rang", "borne_inf_k", "parts_moyen", "rfr_moyen_par_part_k", "ir_net_moyen_par_part_k", "taux_moyen_apres_rici"], out);
}

// Insee, tableau 3.217 des comptes nationaux (principaux impôts par catégorie), en milliards d'euros
export function irCsg(sheets) {
  const rows = Object.values(sheets)[0];
  const yr = rows.findIndex((r) => r && r.some((x) => /^\d{4}$/.test(clean(x))));
  const years = rows[yr].map((y, i) => [clean(y), i]).filter(([y]) => /^\d{4}$/.test(y));
  const line = (re) => {
    const r = rows.find((r) => r && re.test(clean(r[1])));
    if (!r) throw new Error(`Insee 3.217 : ligne introuvable ${re}`);
    return r;
  };
  const series = [["ir", line(/^Impôt sur le revenu des personnes physiques/)], ["csg", line(/^Contribution sociale généralisée/)], ["crds", line(/^Contribution au remboursement de la dette sociale/)]];
  // La dernière année du tableau est un compte provisoire (status = p)
  const derniere = years.at(-1)[0];
  const out = series.flatMap(([k, r]) => years.filter(([, i]) => r[i] != null && r[i] !== "").map(([y, i]) => [k, y, (+r[i]).toFixed(3).replace(/\.?0+$/, ""), y === derniere ? "p" : ""]));
  return csv(["impot", "year", "milliards_eur", "status"], out);
}

// Insee, comptes nationaux distribués : prélèvements par dixième de niveau de vie (figure 2a, euros par UC)
export function decilesMenages(sheets, year) {
  const rows = sheets["Figure 2a"];
  const hdr = rows.findIndex((r) => r && clean(r[1]) === "D1");
  const cols = rows[hdr].slice(1).map(clean);
  const line = (re) => {
    const r = rows.find((r) => r && re.test(clean(r[0])));
    if (!r) throw new Error(`Insee CND : ligne introuvable ${re}`);
    return r;
  };
  const postes = [
    ["revenu_primaire_elargi", /^Revenu primaire élargi/],
    ["production_consommation", /^Prélèvements sur la production et la consommation/],
    ["revenus_patrimoine", /^Impôts sur les revenus et le patrimoine/],
    ["cotisations_sociales", /^Cotisations sociales/],
    ["prestations_monetaires", /^Prestations sociales monétaires \(ii\)/],
    ["unites_consommation_millions", /^Unités de consommation/],
  ];
  const out = postes.flatMap(([k, re]) => {
    const r = line(re);
    return cols.map((d, j) => [year, k, d === "Ensemble" ? "ensemble" : d, k.startsWith("unites") ? (+r[j + 1]).toFixed(1) : Math.abs(+r[j + 1])]);
  });
  return csv(["year", "poste", "dixieme", "valeur"], out);
}

// Insee, comptes nationaux distribués : tableau complémentaire par vingtième de niveau de vie (milliards d'euros).
// Sert à regarder le haut de la distribution plus finement que par dixième.
export function vingtiemesMenages(sheets, year) {
  const rows = sheets["Tableau complémentaire"];
  const hdr = rows.findIndex((r) => r && clean(r[2]) === "V1");
  const cols = rows[hdr].slice(1).map(clean);
  const line = (re) => {
    const r = rows.find((r) => r && re.test(clean(r[0])));
    if (!r) throw new Error(`Insee CND (vingtièmes) : ligne introuvable ${re}`);
    return r;
  };
  const postes = [
    ["revenu_primaire_elargi", /^Revenu primaire élargi/],
    ["prelevements", /^Prélèvements \(I\)/],
    ["prestations_monetaires", /^Prestations sociales monétaires \(ii\)/],
  ];
  const out = postes.flatMap(([k, re]) => {
    const r = line(re);
    return cols.map((v, j) => [year, k, v === "Ensemble" ? "ensemble" : v, num(Math.abs(+r[j + 1]))]);
  });
  return csv(["year", "poste", "vingtieme", "milliards_eur"], out);
}

// Insee, tableau 3.217 : détail des principaux impôts, rattachés aux catégories de la page (structure.csv).
// Sert au détail affiché au survol du graphique « D'où viennent les prélèvements ». Milliards d'euros.
// [categorie, libellé court, motif du libellé Insee]
export const DETAIL_IMPOTS = [
  ["autres-produits", "Droits d'importation (UE)", /^Droits d'importation au profit/],
  ["autres-produits", "Taxe sur les produits énergétiques (TICPE)", /^Accises sur les produits énergétiques/],
  ["autres-produits", "Accises sur l'électricité", /^Accises sur l'électricité/],
  ["autres-produits", "Accises sur le gaz", /^Accises sur le gaz/],
  ["autres-produits", "Tabac", /^Accises sur les tabacs/],
  ["autres-produits", "Alcools et boissons", /^Accises sur les alcools/],
  ["autres-produits", "Droits d'enregistrement (dont ventes immobilières)", /^Droits d'enregistrement/],
  ["autres-produits", "Taxe sur les contrats d'assurance", /^Taxe sur les conventions d'assurances/],
  ["autres-produits", "Taxe sur les complémentaires santé", /^Taxe de solidarité additionnelle/],
  ["autres-produits", "Jeux et paris", /^Prélèvements sur les jeux/],
  ["revenu-menages", "CSG", /^Contribution sociale généralisée/],
  ["revenu-menages", "Impôt sur le revenu (avant crédits d'impôt)", /^Impôt sur le revenu des personnes physiques/],
  ["revenu-menages", "Prélèvement de solidarité et autres contributions sociales", /^Prélèvement de solidarité/],
  ["revenu-menages", "CRDS", /^Contribution au remboursement de la dette sociale/],
  ["revenu-menages", "Prélèvements sur les revenus de capitaux mobiliers", /^Prélèvements sur les revenus de capitaux/],
  ["societes", "Impôt sur les sociétés (avant crédits d'impôt)", /^Impôt sur les sociétés \(IS\), avant/],
  ["societes", "Remises pharmaceutiques", /^Remises pharmaceutiques/],
  ["societes", "Contribution exceptionnelle des grandes entreprises", /^Contribution exceptionnelle sur les bénéfices/],
  ["societes", "Contribution sociale sur les bénéfices", /^Contribution sociale sur les bénéfices/],
  ["autres-revenus-patrimoine", "Taxe d'habitation", /^Taxe d'habitation/],
  ["autres-revenus-patrimoine", "Impôt sur la fortune immobilière", /^Impôt sur la fortune/],
  ["foncier", "Taxe foncière", /^Taxe foncière$/],
  ["masse-salariale", "Taxe sur les salaires", /^Taxe sur les salaires/],
  ["masse-salariale", "Versement mobilité", /^Versement mobilité/],
  ["masse-salariale", "Formation professionnelle et apprentissage", /^Contributions pour la formation/],
  ["masse-salariale", "Forfait social", /^Forfait social/],
  ["masse-salariale", "Aide au logement (FNAL)", /^Contribution au fonds national d'aide au logement/],
  ["masse-salariale", "Solidarité pour l'autonomie", /^Contribution de solidarité pour l'autonomie/],
  ["autres-production", "Contribution sociale de solidarité des sociétés (C3S)", /^Contribution sociale de solidarité des sociétés/],
  ["autres-production", "Cotisation sur la valeur ajoutée (CVAE)", /^Cotisation sur la valeur ajoutée/],
  ["successions-donations", "Successions", /^dont sur successions/],
  ["successions-donations", "Donations", /^dont sur donations/],
];

export function detailImpots(sheets, depuis = 2020) {
  const rows = Object.values(sheets)[0];
  const yr = rows.findIndex((r) => r && r.some((x) => /^\d{4}$/.test(clean(x))));
  const years = rows[yr].map((y, i) => [clean(y), i]).filter(([y]) => /^\d{4}$/.test(y) && +y >= depuis);
  const out = DETAIL_IMPOTS.flatMap(([categorie, nom, re]) => {
    const r = rows.find((r) => r && re.test(clean(r[1])));
    if (!r) throw new Error(`Insee 3.217 : ligne introuvable ${re}`);
    return years.filter(([, i]) => r[i] != null && r[i] !== "").map(([y, i]) => [categorie, `"${nom}"`, y, (+r[i]).toFixed(3).replace(/\.?0+$/, "")]);
  });
  return csv(["categorie", "impot", "year", "milliards_eur"], out);
}
