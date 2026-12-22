// Télécharge les données de la page « Dette et déficit » et écrit des CSV dans public/data/dette-deficit/.
//
// Usage : npm run data:dette-deficit
// Sorties :
//   solde.csv                Insee, tableau 3.106 : solde des administrations publiques et de leurs trois
//                            sous-secteurs depuis 1949 (milliards d'euros), et PIB de la même année
//   dette.csv                Insee, tableau 3.101 : dette au sens de Maastricht depuis 1978
//   dette-trimestrielle.csv  Insee, Informations rapides : dette brute et nette des huit derniers trimestres
//   compte.csv               Eurostat gov_10a_main : dépenses (TE), recettes (TR), intérêts (D41PAY), solde (B9)
//   europe.csv               Eurostat gov_10dd_edpt1 : solde (B9) et dette (GD) en % du PIB, pays comparés
//   taux.csv                 Eurostat irt_lt_mcby_a et irt_lt_mcby_m : taux à 10 ans (month vide = moyenne annuelle)
//   detenteurs.csv           Eurostat gov_10dd_ggd : dette de la France par secteur détenteur (millions d'euros)
//   detenteurs-europe.csv    même source : dette totale et dette détenue par des non-résidents, % du PIB
// Saisi à la main depuis la publication trimestrielle de la Banque de France (pas de fichier stable) :
//   detention-bdf.csv        part des non-résidents dans la dette de long terme des administrations publiques
//
// Les adresses Insee contiennent le numéro de la publication : à mettre à jour à chaque nouvelle édition.

import { writeFile, mkdir } from "node:fs/promises";
import { readXlsx } from "./lib/xlsx.mjs";
import { eurostat, insee } from "./lib/dette-deficit.mjs";

const DIR = "public/data/dette-deficit";
const INSEE = {
  t3101: "https://www.insee.fr/fr/statistiques/fichier/8988843/t_3101_fr.xlsx", // Comptes de la Nation 2025
  t3106: "https://www.insee.fr/fr/statistiques/fichier/8988843/t_3106_fr.xlsx",
  trimestre: "https://www.insee.fr/fr/statistiques/9203481", // Informations rapides n° 312, 3e trimestre 2026
};

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} pour ${url}`);
  return res;
}
const json = async (url) => (await get(url)).json();
const xlsx = async (url) => readXlsx(await (await get(url)).arrayBuffer());
const texte = async (url) => (await get(url)).text();

await mkdir(DIR, { recursive: true });
const fichiers = { ...(await insee({ xlsx, texte }, INSEE)), ...(await eurostat(json)) };
for (const [nom, contenu] of Object.entries(fichiers)) {
  await writeFile(`${DIR}/${nom}`, contenu);
  console.log(`${nom} : ${contenu.trim().split("\n").length - 1} lignes`);
}
