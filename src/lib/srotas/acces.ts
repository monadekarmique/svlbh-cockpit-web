// Qui voit le décodeur des srotas (/srotas).
//
// DEC Patrick 02.12.2026 : « je veux le mettre à dispo de Anne », puis, à la question « toutes les ST5
// ou Anne seule ? » : « Anne seule ». Donc : le propriétaire (ST6) + Anne, et personne d'autre —
// pas les autres ST5. Ouvrir à une autre personne = ajouter son svlbh_id ici, sur décision de Patrick.
//
// DEC Patrick 05.12.2026 (fenêtre de fable, carte c709b221), après avoir demandé si Giulia avait accès à
// /srotas : « alors on donne accès à cette page aussi à Giulia ». Elle entrait déjà au cockpit (z4, Cercle SR) ;
// seule cette page lui restait fermée. La règle ne change pas : une personne nommée, ajoutée sur sa décision.

export const SROTAS_OUVERT_A: readonly string[] = [
  "57bd2f8e-53c5-49f8-a778-ed8c2cd75bcc", // Anne (ST5)
  "8f494efd-df0c-4f07-bbb1-8ff7a2a44892", // Giulia (ST4)
];

export function peutVoirSrotas(p: { stx?: string | null; svlbh_id?: string | null } | null | undefined): boolean {
  if (!p) return false;
  if (p.stx === "ST6") return true;
  return !!p.svlbh_id && SROTAS_OUVERT_A.includes(p.svlbh_id);
}
