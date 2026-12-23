// Pourquoi y a-t-il moins de personnes de 20 à 64 ans par personne de 65 ans ou plus ?
// Refait vivre la population française année par année, en remplaçant une cause à la fois :
//   vie        : mortalité par âge figée à celle de l'année de départ
//   naissances : 2,1 enfants par femme (renouvellement des générations) depuis l'année de départ
//   migrations : aucune entrée ni sortie depuis l'année de départ
// Écrit public/data/retraites/causes-*.csv.
// Le même modèle sert à trois autres calculs :
//   personnes-a-charge.csv : jeunes et seniors pour 100 personnes de 20 à 64 ans
//   age-partage.csv        : âge de départ qui garderait le partage actuel entre années de travail et de retraite
//   croissance.csv         : ce que la hausse de la productivité laisserait à chaque actif, une fois les retraites payées
//
// Usage : npm run data:retraites-causes
// Entrées : scripts/data/onu-france-*.csv, extraits des World Population Prospects 2024 de l'ONU (France
// métropolitaine, par sexe et âge détaillé, https://population.un.org/wpp ; paquet R PPgp/wpp2024, CC BY 3.0 IGO).
// `pop` est la population au 31 décembre de l'année ; `mx` les taux de mortalité ; `part_naissances` la
// répartition de la fécondité selon l'âge de la mère.
// Après 2023 : hypothèses centrales de l'Insee (projections de 2026).

import { readFile, writeFile } from "node:fs/promises";
import { csvParse, autoType } from "d3-dsv";

const AGES = 101, DERNIERE = 2023, FIN = 2070, BASE = 1970;
const RENOUVELLEMENT = 2.1, GARCONS = 1.05 / 2.05;
const INSEE = { esperance: [86.7, 89.5], fecondite: 1.45, transition: { 2024: 1.61, 2025: 1.56, 2026: 1.52, 2027: 1.49 }, migrations: 150 };
const PROFIL_MIGRATIONS = [2000, DERNIERE]; // années dont on reprend la répartition par âge pour les migrations futures

const lire = async (f) => csvParse(await readFile(new URL(`data/${f}`, import.meta.url), "utf8"), autoType);
const tab = () => [new Float64Array(AGES), new Float64Array(AGES)];
const somme = (a, i = 0, j = AGES) => a.subarray(i, j).reduce((s, v) => s + v, 0);

const pop = new Map(), mx = new Map(), ages = new Map();
for (const r of await lire("onu-france-ages.csv")) {
  const mettre = (m, creer, f) => { if (!m.has(r.year)) m.set(r.year, creer()); f(m.get(r.year)); };
  if (r.pop_h != null) mettre(pop, tab, (t) => { t[0][r.age] = r.pop_h; t[1][r.age] = r.pop_f; });
  if (r.mx_h != null) {
    mettre(mx, tab, (t) => { t[0][r.age] = r.mx_h; t[1][r.age] = r.mx_f; });
    mettre(ages, () => new Float64Array(AGES), (t) => { t[r.age] = r.part_naissances; });
  }
}
const fecondite = new Map((await lire("onu-france-fecondite.csv")).map((r) => [r.year, r.tfr]));

// Population au 31 décembre, à partir de celle de l'année précédente
function vieillir(p, m, enfants, repartition, migrations) {
  const q = tab();
  for (const s of [0, 1]) {
    for (let a = 1; a < AGES; a++) q[s][a] = p[s][a - 1] * Math.exp(-(m[s][a - 1] + m[s][a]) / 2) + (migrations?.[s][a] ?? 0);
    q[s][AGES - 1] += p[s][AGES - 1] * Math.exp(-m[s][AGES - 1]);
  }
  let naissances = 0;
  for (let a = 0; a < AGES; a++) naissances += ((p[1][a] + q[1][a]) / 2) * repartition[a] * enfants;
  for (const s of [0, 1]) q[s][0] = naissances * (s ? 1 - GARCONS : GARCONS) * Math.exp(-0.92 * m[s][0]) + (migrations?.[s][0] ?? 0);
  return q;
}

// Migrations nettes par âge : ce que les naissances et les décès n'expliquent pas
const migrations = new Map();
for (let y = 1950; y <= DERNIERE; y++) {
  const q = vieillir(pop.get(y - 1), mx.get(y), fecondite.get(y), ages.get(y));
  migrations.set(y, q.map((t, s) => t.map((v, a) => pop.get(y)[s][a] - v)));
}
const profil = tab();
for (let y = PROFIL_MIGRATIONS[0]; y <= PROFIL_MIGRATIONS[1]; y++) migrations.get(y).forEach((t, s) => t.forEach((v, a) => { profil[s][a] += v; }));
const totalProfil = somme(profil[0]) + somme(profil[1]);
const migrationsFutures = profil.map((t) => t.map((v) => (v / totalProfil) * INSEE.migrations));

// Mortalité future : baisse projetée par l'ONU, ajustée pour atteindre l'espérance de vie de l'Insee en 2070
function esperance(m) {
  let l = Math.exp(-0.92 * m[0]), e = 0.1 + 0.9 * l;
  for (let a = 1; a < AGES - 1; a++) { const n = l * Math.exp(-m[a]); e += (l + n) / 2; l = n; }
  return e + l / m[AGES - 1];
}
const ajuster = (y, s, k) => mx.get(DERNIERE)[s].map((v, a) => v * (mx.get(y)[s][a] / v) ** k);
const exposants = [0, 1].map((s) => {
  let [bas, haut] = [0, 3];
  for (let i = 0; i < 60; i++) { const k = (bas + haut) / 2; if (esperance(ajuster(FIN, s, k)) < INSEE.esperance[s]) bas = k; else haut = k; }
  return bas;
});
const mortalite = (y) => (y <= DERNIERE ? mx.get(y) : [0, 1].map((s) => ajuster(y, s, exposants[s])));

const rapport = (p) => (somme(p[0], 20, 65) + somme(p[1], 20, 65)) / (somme(p[0], 65) + somme(p[1], 65));

// `reel` : [vie, naissances, migrations], vrai si la cause suit son évolution réelle. Population au 1er janvier,
// résumée par `mesure` (par défaut, le rapport entre les 20-64 ans et les 65 ans ou plus).
function simuler(base, reel, reference = RENOUVELLEMENT, fin = FIN, mesure = rapport) {
  const [vie, naissances, migre] = reel;
  let p = pop.get(base - 1);
  const out = new Map([[base, mesure(p)]]);
  for (let y = base; y < fin; y++) {
    const enfants = naissances ? fecondite.get(y) ?? INSEE.transition[y] ?? INSEE.fecondite : reference;
    p = vieillir(p, mortalite(vie ? y : base), enfants, ages.get(y), migre ? migrations.get(y) ?? migrationsFutures : null);
    out.set(y + 1, mesure(p));
  }
  return out;
}

// Contribution de chaque cause : moyenne sur tous les ordres d'introduction (valeurs de Shapley).
// Le reste vient de la pyramide des âges de départ, surtout du baby-boom.
const COMBINAISONS = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [n & 1, (n >> 1) & 1, (n >> 2) & 1]);
function contributions(base, reference, annees) {
  const s = new Map(COMBINAISONS.map((c) => [c.join(""), simuler(base, c, reference)]));
  return annees.map((an) => {
    const v = (c) => s.get(c.join("")).get(an);
    const parts = [0, 1, 2].map((i) => COMBINAISONS.filter((c) => !c[i]).reduce((t, c) => {
      const n = c[0] + c[1] + c[2];
      return t + ([1 / 3, 1 / 6, 1 / 3][n]) * (v(c.map((x, j) => (j === i ? 1 : x))) - v(c));
    }, 0));
    const depart = s.get("111").get(base);
    return { an, depart, arrivee: v([1, 1, 1]), vie: parts[0], naissances: parts[1], migrations: parts[2], "baby-boom": v([0, 0, 0]) - depart };
  });
}

const D = "public/data/retraites/";
const n4 = (v) => +v.toFixed(4);
const csv = (entete, lignes) => `${entete}\n${lignes.map((l) => l.join(",")).join("\n")}\n`;
const AUJOURDHUI = DERNIERE + 1;

const SCENARIOS = { reel: [1, 1, 1], vie: [0, 1, 1], naissances: [1, 0, 1], migrations: [1, 1, 0] };
await writeFile(`${D}causes-scenarios.csv`, csv("scenario,year,type,rapport", Object.entries(SCENARIOS)
  .flatMap(([k, c]) => [...simuler(BASE, c)].map(([y, v]) => [k, y, y <= AUJOURDHUI ? "obs" : "proj", n4(v)]))));

const CAUSES = ["vie", "baby-boom", "naissances", "migrations"];
await writeFile(`${D}causes-contributions.csv`, csv("debut,fin,cause,contribution", contributions(BASE, RENOUVELLEMENT, [AUJOURDHUI, FIN])
  .flatMap((r) => CAUSES.map((c) => [BASE, r.an, c, n4(r[c])]))));

// Le résultat change-t-il avec l'année de départ ou la fécondité de référence ?
const essais = [1950, 1962, 1970, 1975].flatMap((b) => [["renouvellement", RENOUVELLEMENT], ["annee-de-depart", fecondite.get(b)]].map(([nom, ref]) => {
  const [r] = contributions(b, ref, [AUJOURDHUI]);
  return [b, nom, +ref.toFixed(2), n4(r.vie / (r.arrivee - r.depart)), n4(r.migrations / (r.arrivee - r.depart))];
}));
await writeFile(`${D}causes-robustesse.csv`, csv("debut,reference,enfants_par_femme,part_vie,part_migrations", essais));

// Espérance de vie à 65 ans
function esperance65(m) {
  let l = 1, e = 0;
  for (let a = 65; a < AGES - 1; a++) { const n = l * Math.exp(-m[a]); e += (l + n) / 2; l = n; }
  return e + l / m[AGES - 1];
}
await writeFile(`${D}causes-esperance.csv`, csv("year,sexe,esperance_65", [BASE, DERNIERE]
  .flatMap((y) => ["hommes", "femmes"].map((s, i) => [y, s, +esperance65(mortalite(y)[i]).toFixed(2)]))));

// Personnes de moins de `age` ans, l'âge pouvant être décimal
const moinsDe = (p, age) => {
  const a = Math.floor(age);
  return p.reduce((t, q) => t + somme(q, 0, a) + (age - a) * (q[a] ?? 0), 0);
};
const populations = simuler(BASE, [1, 1, 1], RENOUVELLEMENT, FIN, (p) => p);

// Jeunes et seniors pour 100 personnes de 20 à 64 ans
await writeFile(`${D}personnes-a-charge.csv`, csv("year,type,jeunes,seniors", [...populations].map(([y, p]) => {
  const jeunes = moinsDe(p, 20), actifs = moinsDe(p, 65) - jeunes, seniors = moinsDe(p, AGES) - jeunes - actifs;
  return [y, y <= AUJOURDHUI ? "obs" : "proj", +((100 * jeunes) / actifs).toFixed(2), +((100 * seniors) / actifs).toFixed(2)];
})));

// Âge de départ qui garde constant le rapport entre années de retraite et années de travail, avec la mortalité de
// chaque année et une carrière commencée à 21 ans. Point de départ : l'âge moyen observé par le COR.
const projection = csvParse(await readFile(`${D}age-projection.csv`, "utf8"), autoType);
const depart = projection.filter((r) => r.type === "obs").at(-1);
const DEBUT_CARRIERE = 21;
function anneesVecues(m) {
  const survie = [1, Math.exp(-0.92 * m[0])];
  for (let a = 1; a < AGES - 1; a++) survie.push(survie[a] * Math.exp(-m[a]));
  const cumul = [0];
  for (let a = 0; a < AGES - 1; a++) cumul.push(cumul[a] + (survie[a] + survie[a + 1]) / 2);
  const total = cumul[AGES - 1] + survie[AGES - 1] / m[AGES - 1];
  const jusque = (x) => { const a = Math.floor(x); return cumul[a] + (x - a) * (cumul[a + 1] - cumul[a]); };
  return { total, jusque };
}
function retraiteSurTravail(m, age, debut) {
  const { total, jusque } = anneesVecues(m);
  return (total - jusque(age)) / (jusque(age) - jusque(debut));
}
function agePartage(y, s, debut = DEBUT_CARRIERE) {
  const cible = retraiteSurTravail(mortalite(depart.year)[s], depart.age, debut);
  let [bas, haut] = [55, 80];
  for (let i = 0; i < 50; i++) { const x = (bas + haut) / 2; if (retraiteSurTravail(mortalite(y)[s], x, debut) > cible) bas = x; else haut = x; }
  return bas;
}
const partage = (y, debut) => (agePartage(y, 0, debut) + agePartage(y, 1, debut)) / 2;
await writeFile(`${D}age-partage.csv`, csv("year,age,hommes,femmes", projection.filter((r) => r.year >= depart.year)
  .map(({ year }) => [year, partage(year), agePartage(year, 0), agePartage(year, 1)].map((v, i) => (i ? +v.toFixed(2) : v)))));

// Revenu restant à chaque actif après les retraites, indice 100 en `depart.year`. L'emploi à chaque âge ne change pas,
// tous les plus de 20 ans travaillent jusqu'à l'âge de départ avec le même taux d'emploi, et la pension moyenne suit les salaires.
const poids0 = csvParse(await readFile(`${D}comptes.csv`, "utf8"), autoType).find((r) => r.serie === "depenses" && r.year === depart.year).pct_pib / 100;
const retraitesParActif = (y, age) => {
  const p = populations.get(y), actifs = moinsDe(p, age) - moinsDe(p, 20);
  return (moinsDe(p, AGES) - moinsDe(p, age)) / actifs;
};
const AGES_2070 = { inchange: depart.age, "droit-actuel": projection.find((r) => r.year === FIN).age, partage: partage(FIN) };
await writeFile(`${D}croissance.csv`, csv("productivite,scenario,age,pct_pib,indice", [0.2, 0.7, 1].flatMap((g) => Object.entries(AGES_2070).map(([k, age]) => {
  const poids = (poids0 * retraitesParActif(FIN, age)) / retraitesParActif(depart.year, depart.age);
  return [g, k, +age.toFixed(2), +(100 * poids).toFixed(2), +((100 * (1 + g / 100) ** (FIN - depart.year) * (1 - poids)) / (1 - poids0)).toFixed(2)];
}))));

// Contrôles
console.log("Âge de partage constant en 2070, carrière commencée à 20, 21 ou 23 ans :", [20, 21, 23].map((d) => partage(FIN, d).toFixed(2)).join(" / "));
console.log("Espérance de vie :", [BASE, DERNIERE, FIN].map((y) => `${y} : ${mortalite(y).map((m) => esperance(m).toFixed(1)).join(" / ")}`).join(", "));
console.log("Rapport en 2070 (Insee : 1,615) :", simuler(BASE, [1, 1, 1]).get(FIN).toFixed(3));
