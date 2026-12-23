// Mise en texte d'une relecture terminée : c'est ce message qui est collé dans la conversation.
const cite = (s) => s.split("\n").map((l) => `> ${l}`).join("\n");

// Ordre de lecture : page par page, puis de haut en bas.
export const ordonner = (liste) => {
  const pages = [...new Set(liste.map((c) => c.page))];
  return [...liste].sort((a, b) => pages.indexOf(a.page) - pages.indexOf(b.page) || (a.position ?? 0) - (b.position ?? 0));
};

export function enTexte({ nom, remarque, commentaires }) {
  const n = commentaires.length;
  const parties = [`J'ai terminé ma relecture « ${nom} » : ${n} commentaire${n > 1 ? "s" : ""}.`];
  if (remarque) parties.push(`**Remarque générale**\n\n${remarque}`);
  let page;
  ordonner(commentaires).forEach((c, i) => {
    if (c.page !== page) {
      page = c.page;
      parties.push(`## ${c.titrePage} (${c.page})`);
    }
    const lieu = [c.section, c.graphique && `graphique « ${c.titreGraphique} » (\`${c.graphique}\`${c.vue ? `, vue : ${c.vue}` : ""})`].filter(Boolean);
    parties.push([`**${i + 1}. ${lieu.join(" · ") || "Toute la page"}**`, c.citation && cite(c.citation), c.texte.trim()].filter(Boolean).join("\n\n"));
  });
  return `${parties.join("\n\n")}\n`;
}
