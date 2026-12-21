// Lecture des CSV au moment de la construction du site, pour calculer
// les chiffres cités dans le texte (ils restent ainsi à jour avec les données).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { csvParse, autoType } from "d3-dsv";

export function readCsv(path) {
  return csvParse(readFileSync(join(process.cwd(), "public", path), "utf8"), autoType);
}
