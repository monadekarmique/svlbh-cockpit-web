// Liens dans les explications que Patrick donne à DiGiSha (09.12.2026, fable).
// Patrick : « j'aimerais pouvoir attacher des liens de recherche sur google dans les explications DiGiSha que je fournis ».
// Le lien est écrit en clair dans le texte : DiGiSha le lit tel quel, et le cockpit le rend cliquable.

/** L'adresse d'une recherche Google. */
export function lienGoogle(recherche: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(recherche.trim().replace(/\s+/g, " "))}`;
}

/** La ligne posée dans l'explication : « 🔎 Google « recherche » : <adresse> ». */
export function ligneGoogle(recherche: string): string {
  const r = recherche.trim().replace(/\s+/g, " ");
  return `🔎 Google « ${r} » : ${lienGoogle(r)}`;
}

/** Pose la ligne au curseur, sur sa propre ligne, à la place de la sélection ; rend le texte entier et la position du curseur. */
export function poserLigneGoogle(texte: string, debut: number, fin: number, recherche: string): { texte: string; curseur: number } {
  const avant = texte.slice(0, debut);
  const apres = texte.slice(fin);
  const ligne = (avant && !avant.endsWith("\n") ? "\n" : "") + ligneGoogle(recherche) + (apres && !apres.startsWith("\n") ? "\n" : "");
  return { texte: avant + ligne + apres, curseur: avant.length + ligne.length };
}

export type Morceau = { texte: string; lien?: string };

/** Coupe un texte en morceaux, les adresses http(s) à part ; la ponctuation finale ne fait pas partie de l'adresse. */
export function morceaux(texte: string): Morceau[] {
  const out: Morceau[] = [];
  const re = /https?:\/\/[^\s<>«»"]+/g;
  let i = 0;
  for (const m of texte.matchAll(re)) {
    let url = m[0];
    while (/[.,;:!?)\]]$/.test(url)) url = url.slice(0, -1);
    const a = m.index ?? 0;
    if (a > i) out.push({ texte: texte.slice(i, a) });
    out.push({ texte: url, lien: url });
    i = a + url.length;
  }
  if (i < texte.length) out.push({ texte: texte.slice(i) });
  return out;
}
