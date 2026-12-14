// Les destinataires d'un article (carte 8bf8cb45), lus côté serveur avec la clé de service : les numéros d'autres
// personnes ne dépendent pas de la RLS de la session. À n'appeler qu'APRÈS une garde ST6 (page ou action).
// Pas de "use server" ici : ce module n'est pas une action appelable depuis le navigateur.

import { createAdminClient } from "@/lib/supabase/admin";
import { destinataires, STADES_DESTINATAIRES, type Destinataire, type Numero } from "@/lib/envoi-article/regles";

export async function lireDestinataires(): Promise<Destinataire[]> {
  const sb = createAdminClient();
  const [profils, alias, wa, t1] = await Promise.all([
    sb.from("praticienne_profile")
      .select("svlbh_id, first_name, last_name, stx, pro_status, compte_test, is_review")
      .in("stx", [...STADES_DESTINATAIRES])
      .eq("pro_status", "ACTIVE"),
    sb.from("praticienne_mobile_alias").select("praticienne_svlbh_id, jid, phone"),
    sb.from("praticienne_whatsapp").select("svlbh_id, jid"),
    sb.from("t1_whatsapp_inscriptions").select("svlbh_id, whatsapp_id"),
  ]);
  for (const r of [profils, alias, wa, t1]) if (r.error) throw new Error(r.error.message);
  // L'ordre compte : jidDe() prend le premier JID de téléphone trouvé (alias d'abord, la source la plus complète le 14.12).
  const numeros: Numero[] = [
    ...(alias.data ?? []).map((r) => ({ svlbh_id: r.praticienne_svlbh_id as string, jid: r.jid as string | null, phone: r.phone as string | null })),
    ...(wa.data ?? []).map((r) => ({ svlbh_id: r.svlbh_id as string, jid: r.jid as string | null })),
    ...(t1.data ?? []).map((r) => ({ svlbh_id: r.svlbh_id as string, jid: r.whatsapp_id as string | null })),
  ];
  return destinataires(profils.data ?? [], numeros);
}
