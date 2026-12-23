// Aperçu de relecture : sert le site déjà construit (dist/) en y ajoutant, à la volée, un outil de
// commentaires. Rien n'est écrit dans dist/ : le site publié ne contient jamais cet outil.
//
//   npm run relecture -- --nom logement --fil https://claude.ai/code/…
//
//   --nom   nom de la relecture (par défaut : la branche git)
//   --fil   adresse de la conversation où coller les commentaires (facultatif)
//   --port  port souhaité, le suivant s'il est pris (par défaut : 4560)
//   --dist  dossier à servir (par défaut : dist/ de ce dépôt)
//   --sortie dossier des relectures (par défaut : relectures/ du dépôt principal, même depuis un worktree)
//
// Les commentaires restent dans <sortie>/<nom>/brouillon.json jusqu'à « Terminer la relecture », qui
// écrit <sortie>/<nom>/<date>.md et .json, puis vide le brouillon.
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
import { enTexte } from "./texte.mjs";

const BASE = "/la-france-en-chiffres"; // `base` dans astro.config.mjs
const API = "/__relecture";
const ici = dirname(fileURLToPath(import.meta.url));
const depot = resolve(ici, "../..");
const git = (...args) => {
  try { return execFileSync("git", args, { cwd: depot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; }
};

const { values: o } = parseArgs({
  options: { nom: { type: "string" }, fil: { type: "string" }, port: { type: "string", default: "4560" }, dist: { type: "string" }, sortie: { type: "string" } },
});
const dist = resolve(o.dist ?? join(depot, "dist"));
const nom = (o.nom ?? (git("branch", "--show-current") || "relecture")).replace(/[^\p{L}\p{N}_-]+/gu, "-");
const fil = o.fil && /^https:\/\//.test(o.fil) ? o.fil : null;
const commun = git("rev-parse", "--path-format=absolute", "--git-common-dir");
const sortie = resolve(o.sortie ?? join(commun ? dirname(commun) : depot, "relectures"));
const dossier = join(sortie, nom);
const brouillon = join(dossier, "brouillon.json");

if (!existsSync(join(dist, "index.html"))) {
  console.error(`Pas de site construit dans ${dist}. Lancer d'abord « npm run build ».`);
  process.exit(1);
}
mkdirSync(dossier, { recursive: true });
// Le dépôt est public : le dossier s'ignore lui-même, quelle que soit la branche ouverte.
if (!existsSync(join(sortie, ".gitignore"))) writeFileSync(join(sortie, ".gitignore"), "*\n");

const lire = () => (existsSync(brouillon) ? JSON.parse(readFileSync(brouillon, "utf8")) : []);
const ecrire = (fichier, contenu) => {
  writeFileSync(`${fichier}.tmp`, contenu);
  renameSync(`${fichier}.tmp`, fichier);
};
const garder = (liste) => ecrire(brouillon, JSON.stringify(liste, null, 2));

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".csv": "text/csv; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2",
};
const repondre = (res, code, corps, type = TYPES[".json"], entetes = {}) => {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store", ...entetes });
  res.end(typeof corps === "string" || Buffer.isBuffer(corps) ? corps : JSON.stringify(corps));
};

async function corpsJson(req) {
  let texte = "";
  for await (const morceau of req) {
    texte += morceau;
    if (texte.length > 1e6) throw new Error("Requête trop longue");
  }
  return JSON.parse(texte || "{}");
}

const CHAMPS = ["page", "titrePage", "section", "type", "citation", "avant", "apres", "graphique", "titreGraphique", "vue", "position", "texte"];

async function api(req, res, chemin) {
  if (req.method === "GET") {
    if (chemin === "/client.js" || chemin === "/texte.mjs") return repondre(res, 200, readFileSync(join(ici, chemin)), TYPES[".js"]);
    if (chemin === "/commentaires") return repondre(res, 200, { nom, fil, commentaires: lire() });
    return repondre(res, 404, { erreur: "Introuvable" });
  }
  // Un autre site ouvert dans le navigateur ne doit pas pouvoir écrire ici.
  if (req.headers.origin !== `http://${req.headers.host}` || !req.headers["content-type"]?.startsWith("application/json")) {
    return repondre(res, 403, { erreur: "Refusé" });
  }
  const corps = await corpsJson(req);
  const liste = lire();
  if (req.method === "POST" && chemin === "/commentaires") {
    if (!String(corps.texte ?? "").trim()) return repondre(res, 400, { erreur: "Commentaire vide" });
    const c = { id: randomUUID(), cree: new Date().toISOString() };
    for (const k of CHAMPS) if (corps[k] != null) c[k] = corps[k];
    garder([...liste, c]);
    return repondre(res, 201, c);
  }
  const id = chemin.match(/^\/commentaires\/([\w-]+)$/)?.[1];
  const c = id && liste.find((x) => x.id === id);
  if (c && req.method === "PUT") {
    if (!String(corps.texte ?? "").trim()) return repondre(res, 400, { erreur: "Commentaire vide" });
    c.texte = corps.texte;
    garder(liste);
    return repondre(res, 200, c);
  }
  if (c && req.method === "DELETE") {
    garder(liste.filter((x) => x !== c));
    return repondre(res, 200, {});
  }
  if (req.method === "POST" && chemin === "/terminer") {
    const remarque = String(corps.remarque ?? "").trim();
    if (!liste.length && !remarque) return repondre(res, 400, { erreur: "Aucun commentaire" });
    const d = new Date(), n = (x) => String(x).padStart(2, "0");
    const date = `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}-${n(d.getHours())}h${n(d.getMinutes())}m${n(d.getSeconds())}`;
    const texte = enTexte({ nom, remarque, commentaires: liste });
    ecrire(join(dossier, `${date}.json`), JSON.stringify({ nom, date: d.toISOString(), remarque, commentaires: liste }, null, 2));
    ecrire(join(dossier, `${date}.md`), texte);
    rmSync(brouillon, { force: true });
    console.log(`Relecture terminée : ${join(dossier, `${date}.md`)}`);
    return repondre(res, 200, { texte, fichier: join(dossier, `${date}.md`) });
  }
  return repondre(res, 404, { erreur: "Introuvable" });
}

function site(res, chemin) {
  if (chemin === "/" || chemin === BASE) return repondre(res, 302, "", TYPES[".html"], { Location: `${BASE}/` });
  let fichier = chemin.startsWith(`${BASE}/`) ? resolve(dist, `.${chemin.slice(BASE.length)}`) : null;
  if (fichier && fichier !== dist && !fichier.startsWith(dist + sep)) fichier = null;
  if (fichier && existsSync(fichier) && statSync(fichier).isDirectory()) {
    if (!chemin.endsWith("/")) return repondre(res, 302, "", TYPES[".html"], { Location: encodeURI(`${chemin}/`) });
    fichier = join(fichier, "index.html");
  }
  if (!fichier || !existsSync(fichier)) return repondre(res, 404, "<!doctype html><meta charset=utf-8><p>Page introuvable.", TYPES[".html"]);
  const type = TYPES[extname(fichier).toLowerCase()] ?? "application/octet-stream";
  if (extname(fichier) !== ".html") return repondre(res, 200, readFileSync(fichier), type);
  const html = readFileSync(fichier, "utf8");
  const fin = html.lastIndexOf("</body>");
  const outil = `<script type="module" src="${API}/client.js"></script>`;
  return repondre(res, 200, fin < 0 ? html + outil : html.slice(0, fin) + outil + html.slice(fin), type);
}

let port = Number(o.port);
const serveur = createServer(async (req, res) => {
  try {
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) return repondre(res, 403, { erreur: "Refusé" });
    const chemin = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (chemin.startsWith(`${API}/`)) await api(req, res, chemin.slice(API.length));
    else site(res, chemin);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) repondre(res, 500, { erreur: e.message });
  }
});
serveur.on("error", (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  serveur.listen(++port, "127.0.0.1");
});
serveur.on("listening", () => {
  console.log(`Relecture « ${nom} » : http://localhost:${port}${BASE}/`);
  console.log(`Commentaires : ${dossier}`);
});
serveur.listen(port, "127.0.0.1");
