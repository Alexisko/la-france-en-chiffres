// Télécharge les données de la page « Logement » et écrit des CSV dans public/data/logement/.
//
// Usage : npm run data:logement
// Sources :
//   Insee, parc de logements, enquête Logement, multipropriétaires, sans-domicile, prix  → parc*.csv, statut-*.csv, taux-effort.csv…
//   IGEDD (J. Friggit), prix de l'immobilier à long terme                                → series-longues.csv
//   SDES, rapport du compte du logement                                                   → aides.csv, credit.csv
//   Union sociale pour l'habitat, d'après le système national d'enregistrement            → logement-social.csv
//   Statistiques DVF (data.gouv.fr)                                                      → prix-m2.csv
//   Eurostat ilc_lvho02, ilc_mded01 et tipsho60                                          → europe.csv
//
// reperes.csv, à part, est tenu à la main : ce sont des chiffres publiés seulement dans le texte des études, chacun avec sa source.
// Les adresses de l'Insee, du SDES et de l'USH changent à chaque édition : à mettre à jour chaque année.

import { writeFile, mkdir } from "node:fs/promises";
import { readXlsx } from "./lib/xlsx.mjs";
import { readXls } from "./lib/xls.mjs";
import { compteDuLogement, conditions, dvf, effort, eurostat, logementSocial, multiproprietaires, parc, prixTrimestriels, sansDomicile, seriesLongues } from "./lib/logement.mjs";

const DIR = "public/data/logement";
const INSEE = "https://www.insee.fr/fr/statistiques/fichier";
const URLS = {
  parc: `${INSEE}/9055697/if388.xlsx`,
  effort: `${INSEE}/9053584/ip2128.xlsx`,
  conditions: `${INSEE}/8727513/ip2090.xlsx`,
  multi: `${INSEE}/8538622/ip2046.xlsx`,
  sansDomicile: `${INSEE}/9182850/ip2141.xlsx`,
  prix: `${INSEE}/9177960/sl_IPLNA_2026T3.xlsx`,
  igedd: "https://www.igedd.developpement-durable.gouv.fr/IMG/xls/valeur-immobilier-depuis-1800_cle0a1c56.xls",
  compte: "https://www.statistiques.developpement-durable.gouv.fr/media/9729/download?inline",
  ush: "https://www.union-habitat.org/sites/default/files/articles/documents/2026-06/ush_stats_4_demande_attributions.xlsx",
  dvf: "https://www.data.gouv.fr/api/1/datasets/r/851d342f-9c96-41c1-924a-11a7a7aae8a6",
};

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} pour ${url}`);
  return res;
}
const octets = async (url) => (await get(url)).arrayBuffer();
const xlsx = async (url) => readXlsx(await octets(url));

await mkdir(DIR, { recursive: true });
const fichiers = {
  ...parc(await xlsx(URLS.parc)),
  ...effort(await xlsx(URLS.effort)),
  ...conditions(await xlsx(URLS.conditions)),
  ...multiproprietaires(await xlsx(URLS.multi)),
  ...sansDomicile(await xlsx(URLS.sansDomicile)),
  ...prixTrimestriels(await xlsx(URLS.prix)),
  ...seriesLongues(readXls(await octets(URLS.igedd))),
  ...compteDuLogement(await xlsx(URLS.compte)),
  ...logementSocial(await xlsx(URLS.ush)),
  ...dvf(await (await get(URLS.dvf)).text()),
  ...(await eurostat(async (url) => (await get(url)).json())),
};
for (const [nom, contenu] of Object.entries(fichiers)) {
  await writeFile(`${DIR}/${nom}`, contenu);
  console.log(`${nom} : ${contenu.trim().split("\n").length - 1} lignes`);
}
