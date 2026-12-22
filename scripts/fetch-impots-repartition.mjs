// Télécharge les données de répartition de la page « Impôts » et écrit des CSV dans public/data/impots/.
//
// Usage : npm run data:impots-repartition
// Sorties :
//   ir-deciles.csv       DGFiP, impôt sur le revenu par dixième de revenu fiscal de référence (RFR) par part,
//                        dernière année : bornes, parts, RFR et impôt net moyens par part (milliers d'euros),
//                        dernier centième (top1) et dernier millième (top01), nombre de foyers (millions)
//   ir-csg.csv           Insee, comptes nationaux, tableau 3.217 : impôt sur le revenu (avant crédits d'impôt),
//                        CSG et CRDS, en milliards d'euros, depuis 1995
//   detail-impots.csv    même tableau 3.217 : principaux impôts de chaque catégorie de la page (détail au survol)
//   deciles-menages.csv  Insee, comptes nationaux distribués : revenu primaire élargi et prélèvements
//                        par dixième de niveau de vie, en euros par unité de consommation
//   vingtiemes-menages.csv  même source, tableau complémentaire par vingtième : revenu primaire élargi,
//                        prélèvements et prestations monétaires, en milliards d'euros
//
// Les adresses Insee contiennent le numéro de la publication : à mettre à jour à chaque nouvelle édition.

import { writeFile, mkdir } from "node:fs/promises";
import { readXlsx } from "./lib/xlsx.mjs";
import { irDeciles, irCsg, decilesMenages, vingtiemesMenages, detailImpots } from "./lib/impots-repartition.mjs";

const DIR = "public/data/impots";
const SOURCES = {
  dgfip: "https://www.impots.gouv.fr/sites/default/files/media/9_statistiques/0_etudes_et_stats/1_statistiques/1_impots_particuliers/ir/nid_25518_ir_deciles_rfr_par_part.xlsx",
  insee3217: "https://www.insee.fr/fr/statistiques/fichier/8988845/t_3217_fr.xlsx", // Comptes de la Nation 2025
  inseeCnd: { url: "https://www.insee.fr/fr/statistiques/fichier/8974371/IA118.xlsx", year: 2023 }, // Insee Analyses n° 118
};

async function sheets(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} pour ${url}`);
  return readXlsx(await res.arrayBuffer());
}

await mkdir(DIR, { recursive: true });
const cnd = await sheets(SOURCES.inseeCnd.url);
const t3217 = await sheets(SOURCES.insee3217);
const outputs = [
  ["ir-deciles.csv", irDeciles(await sheets(SOURCES.dgfip))],
  ["ir-csg.csv", irCsg(t3217)],
  ["detail-impots.csv", detailImpots(t3217)],
  ["deciles-menages.csv", decilesMenages(cnd, SOURCES.inseeCnd.year)],
  ["vingtiemes-menages.csv", vingtiemesMenages(cnd, SOURCES.inseeCnd.year)],
];
for (const [file, text] of outputs) {
  await writeFile(`${DIR}/${file}`, text);
  console.log(`${file} : ${text.trim().split("\n").length - 1} lignes`);
}
