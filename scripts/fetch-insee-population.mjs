// Télécharge la population de la France au 1er janvier (France entière, y compris Mayotte)
// depuis l'API Melodi de l'Insee (jeu DS_ESTIMATION_POPULATION, sans clé d'API).
//
// Usage : npm run data:population
// Sortie : public/data/population/population-france.csv
//   colonnes : year,population_1er_janvier,status  (A = définitif, R = révisé, P = provisoire)

import { writeFile, mkdir } from "node:fs/promises";

const URL =
  "https://api.insee.fr/melodi/data/DS_ESTIMATION_POPULATION" +
  "?GEO=2026-FRANCE-F&SEX=_T&AGE=_T&EP_MEASURE=POP_JAN_1ST&maxResult=500";
// Note : le code GEO porte le millésime de la géographie (« 2026- »). À ajuster chaque année
// si l'Insee change de millésime.

const res = await fetch(URL, { headers: { Accept: "application/json" } });
if (!res.ok) throw new Error(`Insee Melodi : ${res.status} ${await res.text()}`);
const j = await res.json();
const rows = j.observations
  .map((o) => ({
    year: +o.dimensions.TIME_PERIOD,
    pop: o.measures.OBS_VALUE_NIVEAU.value,
    status: o.attributes?.OBS_STATUS ?? "",
  }))
  .sort((a, b) => a.year - b.year);

await mkdir("public/data/population", { recursive: true });
const OUT = "public/data/population/population-france.csv";
await writeFile(
  OUT,
  "year,population_1er_janvier,status\n" + rows.map((r) => `${r.year},${r.pop},${r.status}`).join("\n") + "\n",
);
console.log(`${rows.length} années écrites dans ${OUT} (${rows[0].year}–${rows.at(-1).year})`);
