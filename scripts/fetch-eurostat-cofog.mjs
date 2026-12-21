// Télécharge depuis l'API Eurostat les données de la page « Dépenses publiques » et écrit des CSV « tidy ».
// Les données françaises sont produites par l'Insee (comptes nationaux) et transmises à Eurostat.
//
// Usage : npm run data:depenses-publiques
// Sorties (dossier public/data/depenses-publiques/) :
//   depenses-totales.csv  dépense publique totale (gov_10a_main, la plus à jour) : France en Md€ et % du PIB
//                         depuis 1995, et % du PIB des pays comparés pour la dernière année
//                         colonnes : geo,unit,year,value,status  (status « p » = provisoire)
//   pib.csv               PIB de la France (nama_10_gdp) : en millions d'euros courants (CP_MEUR)
//                         et indice de prix du PIB (déflateur, base 100 = dernière année)
//                         colonnes : unit,year,value,status
//   cofog.csv             dépense par grande fonction COFOG (gov_10a_exp), France, depuis 1995
//                         colonnes : geo,unit,cofog,year,value,status
//   cofog-groupes.csv     dépense par sous-fonction COFOG (~70 groupes), France, depuis 1995, en millions d'euros
//                         colonnes : cofog,parent,year,value,status
//   cofog-detail.csv      sous-fonctions de la dernière année (treemap)
//                         colonnes : geo,unit,cofog,parent,year,value,status

import { writeFile, mkdir } from "node:fs/promises";

const API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data";
const DIR = "public/data/depenses-publiques";
const DIVISIONS = ["TOTAL", "GF01", "GF02", "GF03", "GF04", "GF05", "GF06", "GF07", "GF08", "GF09", "GF10"];
const COMPARE = ["FR", "DE", "IT", "ES", "NL", "BE", "AT", "FI", "DK", "SE", "PL", "PT", "IE", "EL", "CZ", "EU27_2020"];
const SINCE = 1995;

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
await mkdir(DIR, { recursive: true });

// 1. Dépense totale (gov_10a_main, mise à jour en avril et octobre avec les notifications de déficit)
const MAIN = { sector: "S13", na_item: "TE", sinceTimePeriod: SINCE };
const totFr = (await get("gov_10a_main", { ...MAIN, geo: "FR", unit: ["MIO_EUR", "PC_GDP"] }))
  .map((r) => ({ geo: r.geo, unit: r.unit, year: r.time, value: r.value, status: r.status }))
  .sort((a, b) => a.unit.localeCompare(b.unit) || byYear(a, b));
const lastYear = Math.max(...totFr.map((r) => r.year));
const compare = [];
for (const geo of COMPARE.filter((g) => g !== "FR")) {
  try {
    const r = await get("gov_10a_main", { ...MAIN, geo, unit: "PC_GDP", sinceTimePeriod: lastYear });
    compare.push(...r.filter((x) => x.time === lastYear).map((x) => ({ geo, unit: x.unit, year: x.time, value: x.value, status: x.status })));
  } catch (e) {
    console.warn(`  ${geo} ignoré : ${e.message}`);
  }
}
await writeFile(`${DIR}/depenses-totales.csv`, csv(["geo", "unit", "year", "value", "status"], [...totFr, ...compare]));
console.log(`depenses-totales.csv : ${totFr.length + compare.length} lignes (dernière année : ${lastYear})`);

// 2. PIB en euros courants et déflateur (indice de prix implicite), rebasé à 100 la dernière année
const gdp = await get("nama_10_gdp", { geo: "FR", na_item: "B1GQ", sinceTimePeriod: SINCE });
const pdUnit = [...new Set(gdp.map((r) => r.unit))].filter((u) => /^PD\d\d_EUR$/.test(u)).sort().at(-1);
if (!pdUnit) throw new Error("Eurostat : pas d'indice de prix du PIB en euros (PDxx_EUR) dans nama_10_gdp");
const pd = gdp.filter((r) => r.unit === pdUnit).sort((a, b) => a.time - b.time);
const pdLast = pd.at(-1);
const pib = [
  ...gdp.filter((r) => r.unit === "CP_MEUR").sort((a, b) => a.time - b.time)
    .map((r) => ({ unit: "CP_MEUR", year: r.time, value: r.value, status: r.status })),
  ...pd.map((r) => ({ unit: `DEFLATEUR_${pdLast.time}`, year: r.time, value: +((100 * r.value) / pdLast.value).toFixed(3), status: r.status })),
];
await writeFile(`${DIR}/pib.csv`, csv(["unit", "year", "value", "status"], pib));
console.log(`pib.csv : ${pib.length} lignes (déflateur ${pdUnit}, rebasé 100 = ${pdLast.time})`);

// 3. Dépense par grande fonction (gov_10a_exp, mise à jour une fois par an, environ 14 mois après l'année)
const EXP = { sector: "S13", na_item: "TE", geo: "FR", sinceTimePeriod: SINCE };
const div = [];
for (const unit of ["MIO_EUR", "PC_GDP"]) {
  div.push(...(await get("gov_10a_exp", { ...EXP, unit, cofog99: DIVISIONS })));
}
const cofog = div
  .map((r) => ({ geo: r.geo, unit: r.unit, cofog: r.cofog99, year: r.time, value: r.value, status: r.status }))
  .sort((a, b) => a.unit.localeCompare(b.unit) || a.cofog.localeCompare(b.cofog) || byYear(a, b));
await writeFile(`${DIR}/cofog.csv`, csv(["geo", "unit", "cofog", "year", "value", "status"], cofog));
console.log(`cofog.csv : ${cofog.length} lignes`);

// Contrôle : la dépense totale des deux jeux de données doit concorder (même concept, millésimes différents)
const expTot = new Map(cofog.filter((r) => r.unit === "MIO_EUR" && r.cofog === "TOTAL").map((r) => [r.year, r.value]));
for (const r of totFr.filter((r) => r.unit === "MIO_EUR" && expTot.has(r.year))) {
  const gap = Math.abs(r.value - expTot.get(r.year)) / r.value;
  if (gap > 0.005) console.warn(`  ${r.year} : gov_10a_main ${r.value} ≠ gov_10a_exp ${expTot.get(r.year)} (${(100 * gap).toFixed(1)} %)`);
}

// 4. Sous-fonctions (groupes COFOG à 4 chiffres, ex. GF1002 = vieillesse), toutes les années
const all = await get("gov_10a_exp", { ...EXP, unit: "MIO_EUR" });
const groupes = all
  .filter((r) => /^GF\d{4}$/.test(r.cofog99))
  .map((r) => ({ cofog: r.cofog99, parent: r.cofog99.slice(0, 4), year: r.time, value: r.value, status: r.status }))
  .sort((a, b) => a.cofog.localeCompare(b.cofog) || byYear(a, b));
await writeFile(`${DIR}/cofog-groupes.csv`, csv(["cofog", "parent", "year", "value", "status"], groupes));
console.log(`cofog-groupes.csv : ${groupes.length} lignes`);

// 5. Détail de la dernière année (treemap) : grandes fonctions et sous-fonctions
const yd = Math.max(...groupes.map((r) => r.year));
const detail = [
  ...cofog.filter((r) => r.unit === "MIO_EUR" && r.year === yd && r.cofog !== "TOTAL").map((r) => ({ ...r, parent: "TOTAL" })),
  ...groupes.filter((r) => r.year === yd).map((r) => ({ ...r, geo: "FR", unit: "MIO_EUR" })),
];
await writeFile(`${DIR}/cofog-detail.csv`, csv(["geo", "unit", "cofog", "parent", "year", "value", "status"], detail));
console.log(`cofog-detail.csv : ${detail.length} lignes (année ${yd})`);
