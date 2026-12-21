import { defineConfig } from "astro/config";

// `site` sert aux liens absolus (code d'intégration). À remplacer par le vrai domaine.
export default defineConfig({
  site: "https://lafranceenchiffres.fr",
  trailingSlash: "always",
  // Garder les espaces entre le texte et les chiffres insérés dans les pages
  compressHTML: false,
});
