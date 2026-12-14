"use server";

// Actions serveur de l'inbox z3+z4.
// Gate = RLS de z3_message (DEC Patrick 23.09.2026 : la règle suit le canal,
// plus le stage) : rpc peut_lire_stage(4), la fonction de la policy de lecture.
// Les policies d'écriture (insert 'out', mark read) passent par
// peut_ecrire_stage(4) — même seuil canal z4, qui exclut en plus le « voir
// comme » (le cockpit n'en est pas une surface).
// Envoi : POST sur le bridge du chat, puis trace 'out' dans z3_message (envoyerParPont, partagée avec l'envoi d'articles).
// L'URL d'envoi et le besoin CF Access viennent du
// REGISTRE public.bridge (source de vérité unique, DEC Patrick 2026-07-12) —
// seuls les secrets restent en env (Z4_CF_ACCESS_CLIENT_ID / _SECRET).

import { createClient } from "@/lib/supabase/server";
import { envoyerParPont } from "@/lib/ponts/envoyer";

async function requireZ4Queue() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Non authentifié");
  const { data: canRead } = await supabase.rpc("peut_lire_stage", { p_min: 4 });
  if (canRead !== true) throw new Error("Réservé au canal z4");
  return { supabase, user };
}

export type Z3Message = {
  id: string;
  wa_message_id: string | null;
  chat_jid: string;
  chat_name: string | null;
  sender: string | null;
  sender_name: string | null;
  direction: "in" | "out";
  content: string;
  media_type: string | null;
  wa_timestamp: string | null;
  read_at: string | null;
  created_at: string;
  bridge: string;
};

export async function fetchZ3Messages(sinceIso?: string): Promise<Z3Message[]> {
  const { supabase } = await requireZ4Queue();
  let q = supabase
    .from("z3_message")
    .select(
      "id, wa_message_id, chat_jid, chat_name, sender, sender_name, direction, content, media_type, wa_timestamp, read_at, created_at, bridge",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (sinceIso) q = q.gt("created_at", sinceIso);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as Z3Message[];
}

export async function sendZ3Message(
  chatJid: string,
  content: string,
  bridge: string = "z3",
): Promise<{ ok: boolean; error?: string }> {
  const { supabase, user } = await requireZ4Queue();
  return envoyerParPont(supabase, bridge, chatJid, content.trim(), user.id);
}

export async function markChatRead(chatJid: string, bridge: string = "z3"): Promise<void> {
  const { supabase } = await requireZ4Queue();
  await supabase
    .from("z3_message")
    .update({ read_at: new Date().toISOString() })
    .eq("chat_jid", chatJid)
    .eq("bridge", bridge)
    .is("read_at", null)
    .eq("direction", "in");
}
