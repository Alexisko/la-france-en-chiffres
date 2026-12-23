// Tous les graphiques du site. Pour ajouter une page : créer src/charts/<page>.js
// qui exporte `charts`, puis l'ajouter ici.
import { charts as depensesPubliques } from "./depenses-publiques.js";
import { charts as impots } from "./impots.js";
import { charts as detteDeficit } from "./dette-deficit.js";
import { charts as retraites } from "./retraites.js";
import { charts as logement } from "./logement.js";

export const topics = [
  { slug: "depenses-publiques", title: "Dépenses publiques", charts: depensesPubliques },
  { slug: "impots", title: "Impôts et prélèvements obligatoires", charts: impots },
  { slug: "dette-deficit", title: "Dette et déficit", charts: detteDeficit },
  { slug: "retraites", title: "Retraites", charts: retraites },
  { slug: "logement", title: "Logement", charts: logement },
];

export const allCharts = topics.flatMap((t) => t.charts.map((c) => ({ ...c, topic: t })));
export const chartById = Object.fromEntries(allCharts.map((c) => [c.id, c]));
