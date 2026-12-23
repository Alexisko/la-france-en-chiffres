// Télécharge les données de la page « Retraites » et écrit des CSV dans public/data/retraites/.
//
// Usage : npm run data:retraites
// Sources :
//   COR, rapport annuel de juin 2026 (classeurs de données)  → comptes, projections, démographie, niveau de vie…
//   Drees, « Les retraités et les retraites », édition 2026  → pensions, régimes, distribution, âge de départ, effectifs
//   Insee, tables de mortalité par niveau de vie 2020-2024      → esperance-niveau-de-vie.csv
//   Eurostat spr_exp_pens et ilc_pnp2                         → europe.csv
//   OCDE, Panorama des pensions (DF_PAG)                       → ocde.csv
//
// Les adresses du COR et de la Drees changent à chaque édition : à mettre à jour chaque année.

import { writeFile, mkdir } from "node:fs/promises";
import { readXlsx } from "./lib/xlsx.mjs";
import { cor, drees, eurostat, insee, ocde, URL_OCDE } from "./lib/retraites.mjs";

const DIR = "public/data/retraites";
const COR = "https://www.cor-retraites.fr/sites/default/files";
const DREES = "https://drees.solidarites-sante.gouv.fr/sites/default/files/2026-10";
const URLS_COR = {
  P1: `${COR}/2026-07/Donn%C3%A9es_RA2026_P1.xlsx`,
  P2: `${COR}/2026-06/Donn%C3%A9es_RA2026_P2.xlsx`,
  P3: `${COR}/2026-06/Donn%C3%A9es_RA2026_P3_2.xlsx`,
  complement: `${COR}/2026-10/Donn%C3%A9es_compl%C3%A9mentaires.xlsx`,
};
const URLS_DREES = {
  F1: `${DREES}/RR2026%20-%20Fiche%2001%20-%20Les%20effectifs%20de%20retraite%CC%81s%20de%20droit%20direct.xlsx`,
  F5: `${DREES}/RR2026%20-%20Fiche%2005%20-%20Le%20niveau%20des%20pensions.xlsx`,
  F15: `${DREES}/RR2026%20-%20Fiche%2015%20-%20L%27a%CC%82ge%20moyen%20de%20de%CC%81part%20a%CC%80%20la%20retraite%20et%20son%20e%CC%81volution.xlsx`,
};

const URL_INSEE = "https://www.insee.fr/fr/statistiques/fichier/8670202/morta_niv.xlsx";

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} pour ${url}`);
  return res;
}
const classeurs = async (urls) => Object.fromEntries(await Promise.all(
  Object.entries(urls).map(async ([k, u]) => [k, await readXlsx(await (await get(u)).arrayBuffer())]),
));

await mkdir(DIR, { recursive: true });
const fichiers = {
  ...cor(await classeurs(URLS_COR)),
  ...drees(await classeurs(URLS_DREES)),
  ...insee(await readXlsx(await (await get(URL_INSEE)).arrayBuffer())),
  ...(await eurostat(async (url) => (await get(url)).json())),
  ...ocde(await (await get(URL_OCDE)).text()),
};
for (const [nom, contenu] of Object.entries(fichiers)) {
  await writeFile(`${DIR}/${nom}`, contenu);
  console.log(`${nom} : ${contenu.trim().split("\n").length - 1} lignes`);
}
