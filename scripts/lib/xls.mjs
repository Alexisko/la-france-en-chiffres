// Lecture minimale d'un fichier .xls (Excel 97-2003 : conteneur OLE2 + enregistrements BIFF8), sans dépendance :
// renvoie { nomDeFeuille: [[cellule, …], …] } avec les valeurs brutes (texte ou nombre).
// Ne lit que ce dont on a besoin : textes, nombres et résultats numériques des formules.
// Fonctionne dans Node et dans un navigateur.

const texte = (octets, utf16) => new TextDecoder(utf16 ? "utf-16le" : "latin1").decode(octets);

// Contenu du flux « Workbook » (ou « Book ») du conteneur OLE2
function fluxClasseur(buffer) {
  const v = new DataView(buffer), octets = new Uint8Array(buffer);
  const taille = 1 << v.getUint16(30, true);
  const debut = (i) => 512 + i * taille;
  const parSecteur = taille / 4;
  // Table des secteurs : 109 premières entrées dans l'en-tête, la suite dans des secteurs chaînés
  const difat = Array.from({ length: 109 }, (_, i) => v.getInt32(76 + 4 * i, true));
  for (let s = v.getInt32(68, true); s >= 0; s = v.getInt32(debut(s) + taille - 4, true)) {
    for (let i = 0; i < parSecteur - 1; i++) difat.push(v.getInt32(debut(s) + 4 * i, true));
  }
  const suivant = [];
  for (const s of difat.filter((x) => x >= 0)) {
    for (let i = 0; i < parSecteur; i++) {
      const p = debut(s) + 4 * i;
      suivant.push(p < octets.length ? v.getInt32(p, true) : -1);
    }
  }
  const chaine = (premier) => {
    const secteurs = [];
    for (let s = premier; s >= 0 && secteurs.length <= suivant.length; s = suivant[s]) secteurs.push(octets.subarray(debut(s), debut(s) + taille));
    const out = new Uint8Array(secteurs.length * taille);
    secteurs.forEach((x, i) => out.set(x, i * taille));
    return out;
  };
  const repertoire = chaine(v.getInt32(48, true));
  const vr = new DataView(repertoire.buffer);
  for (let i = 0; i < repertoire.length; i += 128) {
    const nom = texte(repertoire.subarray(i, i + Math.max(0, vr.getUint16(i + 64, true) - 2)), true);
    if (/^(Workbook|Book)$/.test(nom)) return chaine(vr.getInt32(i + 116, true)).slice(0, vr.getUint32(i + 120, true));
  }
  throw new Error("Classeur .xls illisible : flux Workbook absent");
}

// Nombre compact « RK » : entier ou moitié haute d'un flottant, éventuellement divisé par 100
function nombreRk(rk) {
  let x = rk >> 2;
  if (!(rk & 2)) {
    const d = new DataView(new ArrayBuffer(8));
    d.setInt32(4, rk & ~3, true);
    x = d.getFloat64(0, true);
  }
  return rk & 1 ? x / 100 : x;
}

// Table des textes partagés : elle déborde sur les enregistrements CONTINUE, et un texte peut être coupé entre deux
function textesPartages(b, v, blocs) {
  const textes = [];
  let n = 0, p = blocs[0].p + 8, fin = blocs[0].p + blocs[0].l;
  const avancer = () => {
    if (++n >= blocs.length) return false;
    p = blocs[n].p;
    fin = p + blocs[n].l;
    return true;
  };
  const total = v.getUint32(blocs[0].p + 4, true);
  while (textes.length < total) {
    if (p >= fin && !avancer()) break;
    let reste = v.getUint16(p, true), options = b[p + 2], annexes = 0;
    p += 3;
    if (options & 8) { annexes += 4 * v.getUint16(p, true); p += 2; }
    if (options & 4) { annexes += v.getUint32(p, true); p += 4; }
    let s = "";
    while (reste > 0) {
      if (p >= fin) {
        if (!avancer()) break;
        options = (options & ~1) | (b[p++] & 1); // chaque suite redonne l'encodage
      }
      const large = options & 1 ? 2 : 1;
      const k = Math.min(reste, Math.floor((fin - p) / large));
      s += texte(b.subarray(p, p + k * large), large === 2);
      p += k * large;
      reste -= k;
    }
    while (annexes > 0) {
      if (p >= fin && !avancer()) break;
      const k = Math.min(annexes, fin - p);
      p += k;
      annexes -= k;
    }
    textes.push(s);
  }
  return textes;
}

export function readXls(arrayBuffer) {
  const b = fluxClasseur(arrayBuffer);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const enregistrements = [];
  for (let p = 0; p + 4 <= b.length;) {
    const type = v.getUint16(p, true), l = v.getUint16(p + 2, true);
    enregistrements.push({ type, p: p + 4, l });
    p += 4 + l;
  }
  const noms = new Map(); // position du début de la feuille → nom
  let textes = [];
  enregistrements.forEach(({ type, p, l }, i) => {
    if (type === 0x85) {
      const n = b[p + 6], utf16 = b[p + 7] & 1;
      noms.set(v.getUint32(p, true), texte(b.subarray(p + 8, p + 8 + n * (utf16 ? 2 : 1)), utf16));
    }
    if (type === 0xfc) {
      const blocs = [{ p, l }];
      for (let j = i + 1; enregistrements[j]?.type === 0x3c; j++) blocs.push(enregistrements[j]);
      textes = textesPartages(b, v, blocs);
    }
  });

  const feuilles = {};
  let feuille = null;
  for (const { type, p, l } of enregistrements) {
    if (type === 0x809) {
      const nom = noms.get(p - 4);
      feuille = nom == null ? null : (feuilles[nom] = []);
      continue;
    }
    if (!feuille) continue;
    const ecrire = (colonne, valeur) => ((feuille[v.getUint16(p, true)] ??= [])[colonne] = valeur);
    const colonne = l >= 4 ? v.getUint16(p + 2, true) : 0;
    if (type === 0x203) ecrire(colonne, v.getFloat64(p + 6, true)); // nombre
    else if (type === 0x27e) ecrire(colonne, nombreRk(v.getInt32(p + 6, true)));
    else if (type === 0xbd) for (let k = 0; k < (l - 6) / 6; k++) ecrire(colonne + k, nombreRk(v.getInt32(p + 6 + 6 * k, true)));
    else if (type === 0xfd) ecrire(colonne, textes[v.getUint32(p + 6, true)]);
    else if (type === 6 && v.getUint16(p + 12, true) !== 0xffff) ecrire(colonne, v.getFloat64(p + 6, true)); // formule numérique
  }
  return feuilles;
}
