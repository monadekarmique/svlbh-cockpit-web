// /admin/digisha/savoirs — the page's own rules, kept apart so they can be tested.
// Patrick, 10.12.2026: « la page est d'une experience utilsiateur médiocre - comment peux-tu améliorer cela ? », then « oui »
// to: tabs instead of an 11-screen page, one question at a time, « Ajouter au lexique » at the top of the Lexique tab,
// the right panel kept and repaired, « À valider » grouped by savoir.

/** 4 808 — a count written the way the page writes numbers (fr-CH). */
export const nombre = (n: number) => n.toLocaleString("fr-CH");

/**
 * « 10.12.26 à 22h56 » — when a definition was given, in Swiss time (Patrick, 11.12.2026: « je veux que le nombre de
 * caractère soient affiché dans la fenêtre et la date »).
 */
export function dateEtHeure(s: string | null | undefined): string {
  const d = s ? new Date(s) : null;
  if (!d || Number.isNaN(d.getTime())) return "—";
  const p = Object.fromEntries(new Intl.DateTimeFormat("fr-CH", {
    timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}.${p.month}.${p.year} à ${p.hour}h${p.minute}`;
}

export const ONGLETS = ["apprendre", "lexique", "valider", "fiches"] as const;
export type Onglet = (typeof ONGLETS)[number];

/** The tab named in the address (?onglet=…), or the first one. */
export function ongletDe(v: unknown): Onglet {
  return (ONGLETS as readonly string[]).includes(String(v)) ? (v as Onglet) : "apprendre";
}

/** The question to open once `id` is answered: the next one not yet done, else the first one left before it. */
export function suivante(ids: string[], faits: ReadonlySet<string>, id: string): string | null {
  const i = ids.indexOf(id);
  const reste = (x: string) => x !== id && !faits.has(x);
  return ids.slice(i + 1).find(reste) ?? ids.slice(0, Math.max(i, 0)).find(reste) ?? null;
}

export type EntreeAValider = { cle: string; statut: string };
export type SavoirAValider = { savoir: string; titre: string; entrees: EntreeAValider[] };

/** The entries of the app savoirs whose source carries a status (« pas encore validés »…), one block per savoir. */
export function grouperAValider(
  savoirs: Record<string, { titre: string; versions: { entrees: { cle: string | number; statut?: unknown }[] }[] }>,
): SavoirAValider[] {
  const blocs: SavoirAValider[] = [];
  for (const [savoir, s] of Object.entries(savoirs)) {
    const entrees: EntreeAValider[] = [];
    const vues = new Set<string>();
    for (const v of s.versions) for (const e of v.entrees) {
      if (typeof e.statut !== "string" || !e.statut.trim()) continue;
      const cle = String(e.cle);
      if (vues.has(cle + "\u0000" + e.statut)) continue;   // the same entry in two versions (two stages) counts once
      vues.add(cle + "\u0000" + e.statut);
      entrees.push({ cle, statut: e.statut.trim() });
    }
    if (entrees.length) blocs.push({ savoir, titre: s.titre, entrees });
  }
  return blocs;
}

/**
 * What a lexicon line is, read from the text digisha_lexique() writes for it: a definition (Patrick's words), a term he
 * marked « mauvaise interprétation », or a term he excluded. Only a definition is edited in place; the two others get
 * a definition of their own.
 */
export function genreDuLexique(explication: string | null | undefined): "definition" | "mal" | "exclu" {
  const t = explication ?? "";
  if (t.startsWith("MAUVAISE INTERPRÉTATION — Patrick a dit")) return "mal";
  if (t.startsWith("TERME EXCLU par Patrick")) return "exclu";
  return "definition";
}
