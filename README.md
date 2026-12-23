# La France en chiffres

Les statistiques publiques françaises sur les grandes questions du pays, en graphiques clairs,
sourcés et réutilisables. Inspiré de [UK by Numbers](https://ukbynumbers.org/) de Hannah Ritchie.

## Démarrer

```sh
npm install
npm run dev          # http://localhost:4321
npm run build        # site statique dans dist/
```

## Relire une page avant publication

```sh
npm run relecture -- --nom logement    # construit le site et l'ouvre à la relecture sur http://localhost:4560
```

Même site que la version publiée, avec un outil de commentaires en plus : sélectionner un passage ou
utiliser le bouton d'un graphique. Les commentaires restent en brouillon dans `relectures/<nom>/` (hors git)
jusqu'à « Terminer la relecture », qui les réunit dans un seul message à coller dans la conversation avec
Claude. L'outil est ajouté par le serveur local (`scripts/relecture/`) : il n'est jamais dans `dist/`.

## Publication

Le site est publié sur GitHub Pages : https://alexisko.github.io/la-france-en-chiffres/
Chaque push sur `main` le reconstruit et le déploie (`.github/workflows/deploy.yml`).
Le site vit sous `/la-france-en-chiffres/` (`base` dans `astro.config.mjs`) : écrire les liens internes
`${base}/…` avec `const base = import.meta.env.BASE_URL.replace(/\/$/, "")`. Les URL de données
`/data/…` des graphiques restent telles quelles, `render.js` ajoute le préfixe.

## Mettre à jour les données

Chaque page a un script qui télécharge ses données et écrit un CSV dans `public/data/<page>/`.
Les CSV sont versionnés : le site se construit sans accès réseau.

```sh
npm run data:depenses-publiques   # Eurostat gov_10a_main, gov_10a_exp, nama_10_gdp → public/data/depenses-publiques/
npm run data:impots               # Eurostat gov_10a_taxag, DGFiP (IR par dixième), Insee (tableau 3.217, comptes distribués) → public/data/impots/
npm run data:dette-deficit        # Insee (tableaux 3.101 et 3.106, dette trimestrielle), Eurostat (déficit, dette, taux, détenteurs) → public/data/dette-deficit/
npm run data:retraites            # COR (rapport annuel), Drees (panorama des retraites), Insee (mortalité par niveau de vie), Eurostat (dépenses de pensions, revenu des 65 ans ou plus), OCDE (âges de départ) → public/data/retraites/
npm run data:logement             # Insee (parc de logements, enquête Logement, prix, multipropriétaires, sans-domicile), SDES (compte du logement), IGEDD (séries longues), USH (demande de logement social), DVF (prix au m²), Eurostat → public/data/logement/ (sauf reperes.csv, tenu à la main)
npm run data:retraites-causes     # causes de la baisse du nombre de 20-64 ans par personne de 65 ans ou plus, partage des années de vie gagnées, effet de la croissance : calcul à partir de scripts/data/ (ONU, sans réseau)
```

## Organisation

```
scripts/                  scripts de téléchargement des données (un par source)
public/data/<page>/       données « tidy » en CSV, servies telles quelles (téléchargement)
src/charts/<page>.js      définition des graphiques d'une page (métadonnées + Observable Plot)
src/charts/registry.js    liste des pages et de leurs graphiques
src/charts/render.js      rendu des graphiques dans le navigateur
src/components/           Chart (figure + source + CSV + intégration), Toc
src/pages/<page>.astro    texte de la page ; les chiffres cités sont calculés depuis les CSV
src/pages/graphiques/     page de chaque graphique (/graphiques/<id>/) et version iframe (/embed/)
```

## Ajouter une page

1. Écrire `scripts/fetch-<source>.mjs` et l'ajouter dans `package.json` (`data:<page>`).
2. Créer `src/charts/<page>.js` (copier `depenses-publiques.js`) et l'ajouter dans `registry.js`.
3. Créer `src/pages/<page>.astro` : sections numérotées, un graphique par section, « À propos des données » à la fin.
4. Ajouter une ligne dans `src/pages/mises-a-jour.astro`.
5. La faire relire avec `npm run relecture` avant de publier.

## Licences

Code : MIT. Graphiques : CC BY 4.0. Données : licence de leur producteur (Eurostat : réutilisation
libre avec mention de la source ; données publiques françaises : Licence Ouverte Etalab 2.0).
