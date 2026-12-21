// Formats français (espace fine insécable pour les milliers, virgule décimale)
const nf = (opts) => new Intl.NumberFormat("fr-FR", opts);
export const fmt = {
  int: (x) => nf({ maximumFractionDigits: 0 }).format(x),
  dec1: (x) => nf({ minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x),
  pct: (x) => `${nf({ maximumFractionDigits: 1 }).format(x)} %`,
  md: (x) => `${nf({ maximumFractionDigits: 0 }).format(x)} Md€`,
  year: (x) => String(x),
};
