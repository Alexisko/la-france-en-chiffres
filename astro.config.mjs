import { defineConfig } from "astro/config";

// Publié sur GitHub Pages : https://alexisko.github.io/la-france-en-chiffres/
// `site` sert aux liens absolus (code d'intégration) ; `base` préfixe toutes les URL du site.
// Liens internes : toujours `${base}/…` avec base = import.meta.env.BASE_URL sans la barre finale.
export default defineConfig({
  site: "https://alexisko.github.io",
  base: "/la-france-en-chiffres",
  trailingSlash: "always",
  // Garder les espaces entre le texte et les chiffres insérés dans les pages
  compressHTML: false,
});
