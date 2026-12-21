// Télécharge depuis l'API Eurostat les données de la page « Impôts et prélèvements obligatoires »
// et écrit des CSV « tidy ». Les données françaises sont produites par l'Insee (comptes nationaux)
// et transmises à Eurostat (jeu gov_10a_taxag, principaux agrégats fiscaux, SEC 2010).
//
// Usage : npm run data:impots
// Le PIB et le déflateur viennent de public/data/depenses-publiques/pib.csv (npm run data:depenses-publiques).
//
// Sorties (dossier public/data/impots/) :
//   prelevements-totaux.csv  prélèvements obligatoires (impôts et cotisations sociales obligatoires) :
//                            France en Md€ et % du PIB depuis 1995, et % du PIB des pays comparés
//                            pour la dernière année. colonnes : geo,unit,year,value,status
//   structure.csv            prélèvements de la France par catégorie, en millions d'euros, depuis 1995
//                            colonnes : groupe,categorie,year,value,status
//                            (groupe « ajustement » : montants non recouvrés, en négatif)
//   administrations.csv      prélèvements de la France par administration qui les reçoit, en millions
//                            d'euros, depuis 1995. colonnes : sector,year,value,status
//   (status « p » = provisoire)

import { writeFile, mkdir } from "node:fs/promises";

const API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data";
const DIR = "public/data/impots";
const SINCE = 1995;
// Impôts + cotisations sociales obligatoires, nets des montants non recouvrables : le concept le plus
// proche du « taux de prélèvements obligatoires » de l'Insee
const PO = "D2_D5_D91_D61_M_D611V_D612_M_M_D613V_D614_M_D995";
const COMPARE = ["DE", "IT", "ES", "NL", "BE", "AT", "FI", "DK", "SE", "PL", "PT", "IE", "EL", "CZ", "EU27_2020"];
const SECTORS = ["S1311", "S1313", "S1314", "S212"];

// Catégories : [groupe, categorie, formule en codes SEC 2010 (sommes et différences)]
const CATEGORIES = [
  ["consommation", "tva", ["D211"]],
  ["consommation", "autres-produits", ["D21", "-D211"]],
  ["revenus", "revenu-menages", ["D51A_C1"]],
  ["revenus", "societes", ["D51B_C2"]],
  ["revenus", "autres-revenus-patrimoine", ["D5", "-D51A_C1", "-D51B_C2"]],
  ["cotisations", "cotisations-employeurs", ["D611C"]],
  ["cotisations", "cotisations-salaries", ["D613CE"]],
  ["cotisations", "cotisations-independants", ["D613C", "-D613CE"]],
  ["production", "foncier", ["D29A"]],
  ["production", "masse-salariale", ["D29C"]],
  ["production", "autres-production", ["D29", "-D29A", "-D29C"]],
  ["capital", "successions-donations", ["D91"]],
  ["ajustement", "non-recouvres", ["-D995"]],
];

function url(dataset, params) {
  const q = new URLSearchParams({ lang: "EN" });
  for (const [k, v] of Object.entries(params)) for (const x of [].concat(v)) q.append(k, x);
  return `${API}/${dataset}?${q}`;
}

// Convertit la réponse JSON-stat 2.0 en lignes { <dimension>: code, time, value, status }
function tidy(j) {
  const dims = j.id;
  const cats = dims.map((d) => {
    const arr = [];
    for (const [code, i] of Object.entries(j.dimension[d].category.index)) arr[i] = code;
    return arr;
  });
  return Object.entries(j.value).map(([k, value]) => {
    let n = Number(k);
    const r = {};
    for (let i = dims.length - 1; i >= 0; i--) {
      r[dims[i]] = cats[i][n % j.size[i]];
      n = Math.floor(n / j.size[i]);
    }
    return { ...r, time: +r.time, value, status: j.status?.[k] ?? "" };
  });
}

async function get(dataset, params) {
  const u = url(dataset, params);
  const res = await fetch(u);
  const j = await res.json();
  if (j.error) throw new Error(`Eurostat : ${JSON.stringify(j.error)} pour ${u}`);
  return tidy(j);
}

const csv = (header, rows) => `${header.join(",")}\n${rows.map((r) => header.map((h) => r[h]).join(",")).join("\n")}\n`;
const byYear = (a, b) => a.year - b.year;
const round = (x) => Math.round(x * 10) / 10;
await mkdir(DIR, { recursive: true });

const TAX = { sector: "S13_S212", sinceTimePeriod: SINCE };

// 1. Total des prélèvements obligatoires : France, et pays comparés la dernière année
const totFr = (await get("gov_10a_taxag", { ...TAX, geo: "FR", na_item: PO, unit: ["MIO_EUR", "PC_GDP"] }))
  .map((r) => ({ geo: "FR", unit: r.unit, year: r.time, value: r.value, status: r.status }))
  .sort((a, b) => a.unit.localeCompare(b.unit) || byYear(a, b));
const lastYear = Math.max(...totFr.map((r) => r.year));
const compare = [];
for (const geo of COMPARE) {
  try {
    const r = await get("gov_10a_taxag", { ...TAX, geo, na_item: PO, unit: "PC_GDP", sinceTimePeriod: lastYear });
    compare.push(...r.filter((x) => x.time === lastYear).map((x) => ({ geo, unit: x.unit, year: x.time, value: x.value, status: x.status })));
  } catch (e) {
    console.warn(`  ${geo} ignoré : ${e.message}`);
  }
}
await writeFile(`${DIR}/prelevements-totaux.csv`, csv(["geo", "unit", "year", "value", "status"], [...totFr, ...compare]));
console.log(`prelevements-totaux.csv : ${totFr.length + compare.length} lignes (dernière année : ${lastYear})`);

// 2. Structure par catégorie, en millions d'euros
const codes = [...new Set(CATEGORIES.flatMap(([, , f]) => f.map((c) => c.replace("-", ""))))];
const raw = await get("gov_10a_taxag", { ...TAX, geo: "FR", unit: "MIO_EUR", na_item: codes });
const val = new Map(raw.map((r) => [`${r.na_item}|${r.time}`, r]));
const years = [...new Set(raw.map((r) => r.time))].sort((a, b) => a - b);
const structure = [];
for (const [groupe, categorie, formule] of CATEGORIES) {
  for (const year of years) {
    const parts = formule.map((c) => ({ sign: c.startsWith("-") ? -1 : 1, r: val.get(`${c.replace("-", "")}|${year}`) }));
    // Un code absent (non publié) vaut zéro sauf s'il s'agit du premier terme de la formule
    if (!parts[0].r || parts[0].r.value == null) continue;
    const value = parts.reduce((a, p) => a + p.sign * (p.r?.value ?? 0), 0);
    const status = parts.some((p) => p.r?.status === "p") ? "p" : "";
    structure.push({ groupe, categorie, year, value: round(value), status });
  }
}
await writeFile(`${DIR}/structure.csv`, csv(["groupe", "categorie", "year", "value", "status"], structure));
console.log(`structure.csv : ${structure.length} lignes`);

// Contrôle : la somme des catégories doit redonner le total
const totEur = new Map(totFr.filter((r) => r.unit === "MIO_EUR").map((r) => [r.year, r.value]));
for (const year of years) {
  const s = structure.filter((r) => r.year === year).reduce((a, r) => a + r.value, 0);
  const t = totEur.get(year);
  if (t && Math.abs(s - t) / t > 0.005) console.warn(`  ${year} : somme des catégories ${round(s)} ≠ total ${t}`);
}

// 3. Par administration qui reçoit les prélèvements (État, collectivités locales, sécurité sociale, UE)
const adm = (await get("gov_10a_taxag", { sinceTimePeriod: SINCE, geo: "FR", unit: "MIO_EUR", na_item: PO, sector: SECTORS }))
  .map((r) => ({ sector: r.sector, year: r.time, value: r.value, status: r.status }))
  .sort((a, b) => SECTORS.indexOf(a.sector) - SECTORS.indexOf(b.sector) || byYear(a, b));
await writeFile(`${DIR}/administrations.csv`, csv(["sector", "year", "value", "status"], adm));
console.log(`administrations.csv : ${adm.length} lignes`);
for (const year of years) {
  const s = adm.filter((r) => r.year === year).reduce((a, r) => a + r.value, 0);
  const t = totEur.get(year);
  if (t && Math.abs(s - t) / t > 0.005) console.warn(`  ${year} : somme des administrations ${round(s)} ≠ total ${t}`);
}
