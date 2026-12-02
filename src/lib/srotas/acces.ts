// Qui voit le décodeur des srotas (/srotas).
//
// DEC Patrick 02.12.2026 : « je veux le mettre à dispo de Anne », puis, à la question « toutes les ST5
// ou Anne seule ? » : « Anne seule ». Donc : le propriétaire (ST6) + Anne, et personne d'autre —
// pas les autres ST5. Ouvrir à une autre personne = ajouter son svlbh_id ici, sur décision de Patrick.

export const SROTAS_OUVERT_A: readonly string[] = [
  "57bd2f8e-53c5-49f8-a778-ed8c2cd75bcc", // Anne (ST5)
];

export function peutVoirSrotas(p: { stx?: string | null; svlbh_id?: string | null } | null | undefined): boolean {
  if (!p) return false;
  if (p.stx === "ST6") return true;
  return !!p.svlbh_id && SROTAS_OUVERT_A.includes(p.svlbh_id);
}
