# La France en chiffres : notes pour Claude

Site statique Astro + Observable Plot. Contenu en français.

- Règles éditoriales : non partisan ; chaque chiffre vient d'une source publique citée ; pas de chiffre
  saisi à la main dans le texte d'une page : le calculer depuis le CSV dans le frontmatter.
- Une page = sections numérotées (1, 1.1…), un court paragraphe + un graphique par section,
  « À propos des données » à la fin.
- Graphiques : un objet par graphique dans `src/charts/<page>.js` (id, title, subtitle, data, source,
  notes, plot). Formats français via `src/charts/format.js` (espace des milliers, virgule, « % » précédé d'une espace).
- Axes sans petits traits de graduation (`tickSize: 0`, appliqué par défaut dans `render.js`).
- Bulles au survol : option `bulle: { data, x, y, contenu }` renvoyée par `plot()` (titre, lignes, total ; voir `src/charts/bulle.js`), plutôt que `Plot.tip`.
- Vues alternatives : `controls` (boutons) dans la définition du graphique ; `render()` pour un graphique hors Plot (ex. treemap) ; `wide: true` pour un graphique plus large que le texte.
- Sources : croiser plusieurs producteurs ; l'Insee doit toujours figurer quand il produit la donnée (population, prix, comptes).
- Couleurs : `--accent` pour la France / la série principale, `--muted-mark` pour les autres.
- Données : CSV tidy dans `public/data/<page>/`, produits par `scripts/`. Les valeurs provisoires portent `status=p`.
- Publication : GitHub Pages sous `/la-france-en-chiffres/` (push sur `main` = déploiement). Liens internes
  `${base}/…` (base = `import.meta.env.BASE_URL` sans barre finale), jamais `href="/…"`.
- Vérifier avec `npm run build` puis une capture de la page.

## Méthode de travail avec Alexis

Chaque page passe par quatre étapes : brief (questions, graphiques candidats, sources), brouillon avec vraies données et capture, relecture d'Alexis, approfondissement des angles retenus. Ne pas publier une page sans sa relecture.

### Relecture sur l'aperçu commentable (toujours, pour toute page nouvelle ou remaniée)

Sans attendre qu'Alexis le demande, présenter le brouillon avec `npm run relecture`, pas `astro preview` :

1. Sur le Mac d'Alexis, dans un worktree séparé de la branche à relire : `npm ci`, puis, détaché,
   `npm run relecture -- --nom <page> --fil "<adresse de la conversation>"`. Le serveur affiche l'adresse
   (port 4560, ou le suivant s'il est pris). Donner à Alexis le lien direct de la page.
2. Alexis commente la page. **Les brouillons (`relectures/<page>/brouillon.json`) ne sont pas des
   demandes : ne pas les lire ni agir dessus.**
3. « Terminer la relecture » copie tous les commentaires en un seul message, qu'Alexis colle dans la
   conversation. Le même texte est gardé dans `relectures/<page>/<date>.md`, dans le dossier principal du dépôt.
   Traiter alors tous les commentaires, et répondre point par point avec leurs numéros.
4. Pour un nouveau tour, reconstruire dans le même worktree (`npm run build`) : le serveur sert la nouvelle
   version au rechargement. Reconstruire seulement une fois la relecture terminée.

`relectures/` est hors git, car le dépôt est public : ne jamais publier ces fichiers.
