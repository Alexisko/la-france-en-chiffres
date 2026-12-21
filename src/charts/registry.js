// Tous les graphiques du site. Pour ajouter une page : créer src/charts/<page>.js
// qui exporte `charts`, puis l'ajouter ici.
import { charts as depensesPubliques } from "./depenses-publiques.js";

export const topics = [
  { slug: "depenses-publiques", title: "Dépenses publiques", charts: depensesPubliques },
];

export const allCharts = topics.flatMap((t) => t.charts.map((c) => ({ ...c, topic: t })));
export const chartById = Object.fromEntries(allCharts.map((c) => [c.id, c]));
