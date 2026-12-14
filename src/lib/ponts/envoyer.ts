// Envoyer un message WhatsApp par un pont, côté serveur seulement — sorti de sendZ3Message (z3-inbox) le 14.12.2026
// pour servir aussi l'envoi d'articles (carte 8bf8cb45). L'URL d'envoi et le besoin CF Access viennent du REGISTRE
// public.bridge (source de vérité unique, DEC Patrick 2026-07-12) ; seuls les secrets restent en env
// (Z4_CF_ACCESS_CLIENT_ID / _SECRET). Le message parti est tracé 'out' dans z3_message : il apparaît dans l'inbox.

import type { SupabaseClient } from "@supabase/supabase-js";

export const JID_VALIDE = /^[0-9]+@(s\.whatsapp\.net|lid|g\.us)$/;

export async function envoyerParPont(
  supabase: SupabaseClient,
  bridge: string,
  chatJid: string,
  texte: string,
  envoyePar: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!texte) return { ok: false, error: "Message vide" };
  if (!JID_VALIDE.test(chatJid)) return { ok: false, error: "JID invalide" };
  const { data: reg } = await supabase
    .from("bridge")
    .select("public_send_url, cf_access, is_active")
    .eq("id", bridge)
    .maybeSingle();
  if (!reg) return { ok: false, error: `Bridge inconnu au registre : ${bridge}` };
  if (!reg.is_active) return { ok: false, error: `Bridge ${bridge} inactif` };
  if (!reg.public_send_url) {
    return { ok: false, error: `Bridge ${bridge} sans URL d'envoi publique (registre)` };
  }
  const cfHeaders: Record<string, string> = reg.cf_access
    ? {
        "CF-Access-Client-Id": process.env.Z4_CF_ACCESS_CLIENT_ID ?? "",
        "CF-Access-Client-Secret": process.env.Z4_CF_ACCESS_CLIENT_SECRET ?? "",
      }
    : {};
  const resp = await fetch(reg.public_send_url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...cfHeaders },
    body: JSON.stringify({ recipient: chatJid, message: texte }),
  });
  const body = (await resp.json().catch(() => ({}))) as {
    success?: boolean;
    message_id?: string;
    error?: string;
  };
  if (!resp.ok || !body.success) {
    return { ok: false, error: body.error ?? `Bridge ${resp.status}` };
  }
  await supabase.from("z3_message").insert({
    wa_message_id: body.message_id ?? null,
    chat_jid: chatJid,
    direction: "out",
    content: texte,
    sent_by: envoyePar,
    wa_timestamp: new Date().toISOString(),
    bridge,
  });
  return { ok: true };
}
