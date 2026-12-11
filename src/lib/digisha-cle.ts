// « Ajouter au lexique » on /admin/digisha/savoirs (Patrick, 10.12.2026: « oui ajoute ce champ ajouter au lexique »).
//
// The base decides what a term is the same as: digisha_terme_cle_large() — lower case, text in brackets dropped, a
// leading article dropped (le, la, les, l', un, une, des, du, de la, d'), then everything but letters and digits.
// digisha_a_apprendre_appris_en_seance() uses that key: a term already learned is REDEFINED, its old text replaced.
// The page asks before replacing, so it needs the same key: cleLarge() mirrors the SQL function (checked against the
// base for every term of digisha_a_apprendre on 10.12.2026, see scripts/test-digisha-cle.mjs).

export function cleLarge(p: string | null | undefined): string {
  return (p ?? "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/^[ \t\n\r\f\v«»"“”']*((les|la|le|une|un|des|du|de la)[ \t\n\r\f\v]+|(l|d)['’])/u, "")
    .replace(/[^\p{L}\p{Nd}]+/gu, ""); // \p{Nd}, not \p{N}: the base drops ¹⁵ (measured 10.12 on « 10⁻¹⁵ V »)
}

export const TERME_MAX = 120;   // the base keeps 120 characters of a term
// and 5500 of its text — pose 2026-12-11a (Patrick, 11.12.2026: « il te faut me modifier cette limite à 5500 caractères »),
// 4000 before. Beyond, the base would cut silently, so the page counts and refuses first.
export const TEXTE_MAX = 5500;

/** Characters as the base counts them: length() counts code points, so 🙏 is one character, not two. */
export const longueur = (s: string) => Array.from(s).length;

/**
 * The counter under a definition being written (Patrick, 11.12.2026: « je veux que le nombre de caractère soient affiché
 * dans la fenêtre et la date »): what the base will keep (the page sends the trimmed text), and how far over the limit.
 */
export function compte(texte: string): { n: number; trop: number; presque: boolean } {
  const n = longueur(texte.trim());
  return { n, trop: Math.max(0, n - TEXTE_MAX), presque: n > TEXTE_MAX * 0.9 && n <= TEXTE_MAX };
}

/** Why the entry cannot be sent as it is, or null. */
export function saisieRefusee(terme: string, texte: string): string | null {
  const t = terme.trim(), x = texte.trim();
  if (!t) return "le terme est vide";
  if (!x) return "la définition est vide";
  if (longueur(t) > TERME_MAX) return `le terme a ${longueur(t)} caractères, ${TERME_MAX} au plus`;
  if (longueur(x) > TEXTE_MAX) return `la définition a ${longueur(x)} caractères, ${TEXTE_MAX} au plus`;
  if (!cleLarge(t)) return "le terme ne garde aucune lettre (seulement des parenthèses ou des signes)";
  return null;
}

export type LigneDuLexique = { terme: string; statut: string; reponse: string | null; repondu_le: string | null };

const OUVERTS = ["attente", "posee", "fils", "releve"];

/**
 * What the base will do with this term, read BEFORE writing (same order as digisha_a_apprendre_appris_en_seance):
 * an open question with the same key is answered (« repond ») — else the latest learned entry is replaced
 * (« remplace », with the text it would lose) — else a new entry (« nouveau »).
 */
export function effetPrevu(terme: string, lignes: LigneDuLexique[]):
  { effet: "repond"; question: string } | { effet: "remplace"; ancien: LigneDuLexique } | { effet: "nouveau" } {
  const cle = cleLarge(terme);
  const memes = lignes.filter((l) => cleLarge(l.terme) === cle);
  const ouverte = memes.find((l) => OUVERTS.includes(l.statut));
  if (ouverte) return { effet: "repond", question: ouverte.terme };
  const apprises = memes.filter((l) => l.statut === "apprise")
    .sort((a, b) => (b.repondu_le ?? "").localeCompare(a.repondu_le ?? ""));
  return apprises.length ? { effet: "remplace", ancien: apprises[0] } : { effet: "nouveau" };
}

/** What the page says once the base has answered. */
export function messageDeLaBase(code: unknown): { ok: boolean; message: string } {
  const lu = "DiGiSha le lit au plus tard dans 5 minutes";
  switch (code) {
    case "nouveau": return { ok: true, message: `ajouté au lexique — ${lu}` };
    case "appris": return { ok: true, message: `appris : la question ouverte sur ce terme est fermée avec ta définition — ${lu}` };
    case "redefini": return { ok: true, message: `remplacé : ta définition remplace l'ancienne — ${lu}` };
    case "vide": return { ok: false, message: "rien d'écrit" };
    case "refus": return { ok: false, message: "refusé : la base ne reconnaît pas Patrick" };
    default: return { ok: false, message: `réponse inattendue de la base : ${String(code)}` };
  }
}
