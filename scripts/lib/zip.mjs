// Lecture d'une archive zip : { nom: Uint8Array } pour les fichiers dont le nom correspond au motif
export async function unzip(arrayBuffer, motif = /./) {
  const b = new Uint8Array(arrayBuffer), dv = new DataView(arrayBuffer);
  let fin = b.length - 22;
  while (fin >= 0 && dv.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error("Archive zip illisible");
  const n = dv.getUint16(fin + 10, true), out = {};
  let p = dv.getUint32(fin + 16, true);
  for (let i = 0; i < n; i++) {
    const [methode, taille, debut] = [dv.getUint16(p + 10, true), dv.getUint32(p + 20, true), dv.getUint32(p + 42, true)];
    const [lNom, lExtra, lNote] = [28, 30, 32].map((k) => dv.getUint16(p + k, true));
    const nom = new TextDecoder().decode(b.subarray(p + 46, p + 46 + lNom));
    if (motif.test(nom)) {
      const d = debut + 30 + dv.getUint16(debut + 26, true) + dv.getUint16(debut + 28, true), brut = b.subarray(d, d + taille);
      out[nom] = methode === 0 ? brut : new Uint8Array(await new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    }
    p += 46 + lNom + lExtra + lNote;
  }
  return out;
}
