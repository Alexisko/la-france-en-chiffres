// Construction des CSV de la page « Dette et déficit » à partir d'Eurostat et de l'Insee.
// Les fonctions reçoivent leurs fonctions de lecture (réseau) en argument et renvoient
// { nomDeFichier: texteCSV } : elles fonctionnent dans Node comme dans un navigateur.

const API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data";
const PAYS = ["FR", "DE", "IT", "ES", "NL", "BE", "AT", "FI", "DK", "SE", "PL", "PT", "IE", "EL", "CZ", "EU27_2020"];
const SINCE = 1995;
const MENSUEL_DEPUIS = 2021;

const csv = (header, rows) => `${header}\n${rows.map((r) => r.join(",")).join("\n")}\n`;
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
const cmp = (list) => (a, b) => list.indexOf(a) - list.indexOf(b);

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
  const out = {};

  // Recettes, dépenses, intérêts et solde des administrations publiques françaises (millions d'euros)
  const ITEMS = ["TE", "TR", "D41PAY", "B9"];
  const compte = await get("gov_10a_main", { geo: "FR", unit: "MIO_EUR", sector: "S13", na_item: ITEMS, sinceTimePeriod: SINCE });
  compte.sort((a, b) => cmp(ITEMS)(a.na_item, b.na_item) || a.time - b.time);
  out["compte.csv"] = csv("na_item,year,value", compte.map((r) => [r.na_item, r.time, r.value]));

  // Solde (B9) et dette (GD) en % du PIB, pays comparés (notification « déficit excessif »)
  const EDP = ["B9", "GD"];
  const europe = await get("gov_10dd_edpt1", { geo: PAYS, unit: "PC_GDP", sector: "S13", na_item: EDP, sinceTimePeriod: SINCE });
  europe.sort((a, b) => cmp(EDP)(a.na_item, b.na_item) || cmp(PAYS)(a.geo, b.geo) || a.time - b.time);
  out["europe.csv"] = csv("na_item,geo,year,value,status", europe.map((r) => [r.na_item, r.geo, r.time, r.value, r.status]));

  // Taux d'intérêt à 10 ans : moyennes annuelles, puis valeurs mensuelles récentes
  const G4 = ["FR", "DE", "IT", "ES"];
  const parPays = (a, b) => cmp(G4)(a.geo, b.geo) || a.time.localeCompare(b.time);
  const annuels = (await get("irt_lt_mcby_a", { geo: G4, sinceTimePeriod: SINCE })).sort(parPays);
  const mensuels = (await get("irt_lt_mcby_m", { geo: G4, sinceTimePeriod: `${MENSUEL_DEPUIS}-01` })).sort(parPays);
  out["taux.csv"] = csv("geo,year,month,value", [
    ...annuels.map((r) => [r.geo, r.time, "", round(r.value, 2)]),
    ...mensuels.map((r) => [r.geo, r.time.slice(0, 4), +r.time.slice(5, 7), round(r.value, 2)]),
  ]);

  // Dette par secteur détenteur : France en millions d'euros, et part des non-résidents en Europe
  const HOLD = ["S1_S2", "S2", "S121", "S122_S123", "S124-S129", "S11_S14_S15"];
  const GGD = { sector: "S13", na_item: "GD", maturity: "TOTAL" };
  const det = await get("gov_10dd_ggd", { ...GGD, geo: "FR", unit: "MIO_EUR", sector2: HOLD });
  det.sort((a, b) => cmp(HOLD)(a.sector2, b.sector2) || a.time - b.time);
  out["detenteurs.csv"] = csv("sector2,year,value", det.map((r) => [r.sector2, r.time, r.value]));
  const last = det.at(-1).time;
  const ue = await get("gov_10dd_ggd", { ...GGD, geo: PAYS.filter((g) => g !== "FR" && g !== "EU27_2020"), unit: "PC_GDP", sector2: ["S1_S2", "S2"], sinceTimePeriod: last });
  const v = (geo, s) => ue.find((r) => r.geo === geo && r.sector2 === s && r.time === last);
  out["detenteurs-europe.csv"] = csv(
    "geo,year,dette_pct_pib,non_residents_pct_pib,status",
    PAYS.filter((g) => v(g, "S1_S2") && v(g, "S2")).map((g) => [g, last, v(g, "S1_S2").value, v(g, "S2").value, v(g, "S2").status]),
  );
  return out;
}

const SECTEURS = ["S13", "S1311", "S1313", "S1314"];
const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const estAnnee = (x) => /^(19|20)\d\d$/.test(clean(x));
const secteur = (r) => r.map(clean).map((c) => c.match(/^(S\d+)( - |$)/)?.[1]).find(Boolean);

// Repère la ligne d'en-tête (années) d'une feuille : renvoie [[colonne, année], …]
function annees(rows) {
  const h = rows.find((r) => r && r.filter(estAnnee).length > 20);
  if (!h) return null;
  return h.map((x, i) => [i, clean(x)]).filter(([, x]) => estAnnee(x)).map(([i, x]) => [i, +x]);
}
const feuille = (sheets) => Object.values(sheets).find((rows) => annees(rows));

// Blocs « En milliards d'euros » puis « En % du PIB » : lignes de chaque secteur, dans l'ordre
function blocs(rows) {
  const res = {};
  for (const r of rows) {
    const s = r && secteur(Array.from(r));
    if (SECTEURS.includes(s)) (res[s] ??= []).push(r);
  }
  return res;
}

// `xlsx(url)` : feuilles d'un classeur ; `texte(url)` : page HTML
export async function insee({ xlsx, texte }, urls) {
  const out = {};

  // Tableau 3.106 : capacité (+) ou besoin (-) de financement depuis 1949
  const t6 = feuille(await xlsx(urls.t3106));
  const a6 = annees(t6), b6 = blocs(t6);
  const pib6 = t6.find((r) => r && /^Série de PIB/.test(clean(Array.from(r).find((c) => c != null && c !== ""))));
  out["solde.csv"] = csv("secteur,year,milliards_eur,pib_milliards_eur",
    SECTEURS.flatMap((s) => a6.map(([i, y]) => [s, y, round(+b6[s][0][i], 3), round(+pib6[i], 3)])));

  // Tableau 3.101 : dette au sens de Maastricht depuis 1978
  const t1 = feuille(await xlsx(urls.t3101));
  const a1 = annees(t1), b1 = blocs(t1);
  out["dette.csv"] = csv("secteur,year,milliards_eur,pct_pib",
    SECTEURS.flatMap((s) => a1.map(([i, y]) => [s, y, round(+b1[s][0][i], 3), round(+b1[s][1][i], 1)])));

  // Informations rapides : dette trimestrielle (8 derniers trimestres), brute, nette et en % du PIB
  const html = await texte(urls.trimestre);
  const lignes = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
    .map((m) => [...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => clean(c[1].replace(/<[^>]+>/g, ""))))
    .filter((r) => /^\d{4}-T[1-4]$/.test(r[0]));
  // Première série à deux colonnes de la page : le ratio de dette ; série à trois colonnes : dette brute et nette
  const pct = new Map(lignes.filter((r) => r.length === 2).slice(0, 8));
  const md = lignes.filter((r) => r.length === 3).slice(0, 8).reverse();
  out["dette-trimestrielle.csv"] = csv("year,trimestre,dette_md,dette_nette_md,pct_pib",
    md.map(([t, brute, nette]) => [t.slice(0, 4), t.slice(6), +brute, +nette, +pct.get(t)]));
  return out;
}
