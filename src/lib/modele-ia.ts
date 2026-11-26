// Le modèle d'utilisation de l'IA, pour le simulateur (Patrick, 26.11.2026 : « construis-moi un modèle d'utilisation
// pour valider mon pricing — nous allons l'incorporer dans le simulateur » ; puis « oui » aux valeurs par défaut).
// Source : public.digisha_cout_appel, 15.09 → 25.11.2026 (72 jours, 6 721 appels, 184,10 $), mesuré le 26.11 ;
// document : ~/svlbh-exports/modele-utilisation-ia/modele-v0.1.md.
//
// Seules les praticiennes ST3+ (z3, z4) appellent l'IA aujourd'hui (accompagnement DiGiSha, tuteur, résumés). Sur 7
// praticiennes réelles (Patrick et les comptes d'essai exclus) : 1 intensive ~16 $/mois, 2 régulières ~3 $, 4 légères
// ~0,6 $. Les scripts du Mac (~32 $/mois, indépendants du nombre de femmes) sont déjà dans les charges fixes que la page
// lit à la banque : ils ne s'ajoutent pas. Les femmes du simulateur sont NOUVELLES (cohortes à partir de zéro) : leur IA
// s'ajoute aux charges mesurées sans compter deux fois celle des praticiennes d'aujourd'hui.
//
// Fonctions PURES, sans import : scripts/test-modele-ia.mjs les rejoue.

export type ProfilsIa = {
  intensive: number; reguliere: number; legere: number; // $ par praticienne et par mois
  partIntensive: number; partReguliere: number; partLegere: number; // poids (pas forcément sur 100)
};

export const PROFILS_IA_MESURES: ProfilsIa = {
  intensive: 16, reguliere: 3, legere: 0.6,
  partIntensive: 1, partReguliere: 2, partLegere: 4,
};

/** Coût IA moyen d'une praticienne, en dollars par mois (moyenne pondérée des trois profils). */
export function coutIaMoyenUsd(p: ProfilsIa): number {
  const poids = p.partIntensive + p.partReguliere + p.partLegere;
  if (!(poids > 0)) return 0;
  return (p.intensive * p.partIntensive + p.reguliere * p.partReguliere + p.legere * p.partLegere) / poids;
}

/** IA du mois en francs pour les femmes simulées : z3 et z4 au coût moyen, z2 au coût donné (0 aujourd'hui). */
export function iaDuMoisChf(z2: number, z3: number, z4: number, moyenUsd: number, z2Usd: number, usdChf: number): number {
  return ((z3 + z4) * moyenUsd + z2 * z2Usd) * usdChf;
}

/** Le chiffre d'affaires mensuel sous lequel la contribution d'une z4 ne paie pas son IA. */
export function seuilCaZ4(iaUsd: number, usdChf: number, taux: number): number | null {
  return taux > 0 ? (iaUsd * usdChf) / taux : null;
}
