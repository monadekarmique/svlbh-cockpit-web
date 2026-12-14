"use server";

// Envoyer un article aux apprenantes ST3+ (carte 8bf8cb45) : le message WhatsApp part par le pont choisi (z3 par défaut,
// Patrick 14.12), puis la notification « Envoyé par ton mentor » sonne si le message est parti.
// Garde d'ÉCRITURE stricte : une vraie session, ST6 et ACTIVE. Pas de passage « Bearer reader » (requireSt6 le laisse
// passer pour LIRE une page ; un envoi au nom de Patrick ne s'ouvre pas à une instance en lecture).

import { createClient } from "@/lib/supabase/server";
import { resolveProfile } from "@/lib/resolve-profile";
import { envoyerParPont } from "@/lib/ponts/envoyer";
import { sonnerPush, type ResultatPush } from "@/lib/push/sonner";
import {
  articleDe, cleAntiDoublon, EVENEMENT_PUSH, lienPriv, messageEnvoi, PONTS, TITRE_PUSH, type Pont,
} from "@/lib/envoi-article/regles";
import { lireDestinataires } from "./destinataires";

async function exigerSt6PourEcrire() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Non authentifié");
  const profil = await resolveProfile<{ stx: string | null; pro_status: string | null }>(supabase, user.id, "stx, pro_status");
  if (!profil || profil.pro_status !== "ACTIVE" || profil.stx !== "ST6") throw new Error("Réservé au ST6");
  return { supabase, userId: user.id };
}

export type ResultatEnvoi = {
  svlbh_id: string;
  nom: string;
  pont: string;
  whatsapp: { ok: boolean; detail: string };
  push: ResultatPush | null;
};

export async function envoyerArticle(
  slug: string,
  envois: { svlbh_id: string; pont: string }[],
): Promise<{ ok: boolean; error?: string; resultats: ResultatEnvoi[] }> {
  const { supabase, userId } = await exigerSt6PourEcrire();
  const article = articleDe(slug);
  if (!article) return { ok: false, error: "Article inconnu", resultats: [] };
  if (!article.surPriv) return { ok: false, error: "Article pas encore publié sur priv : le lien serait mort", resultats: [] };
  const uniques = [...new Map(envois.map((e) => [e.svlbh_id, e])).values()];
  if (!uniques.length) return { ok: false, error: "Personne n'est choisie", resultats: [] };

  // Les numéros sont relus ici, jamais pris du navigateur.
  const parId = new Map((await lireDestinataires()).map((d) => [d.svlbh_id, d]));
  const texte = messageEnvoi(article);
  const jour = new Date().toISOString().slice(0, 10);
  const resultats: ResultatEnvoi[] = [];
  for (const e of uniques) {
    const d = parId.get(e.svlbh_id);
    const base = { svlbh_id: e.svlbh_id, nom: d?.nom ?? e.svlbh_id, pont: e.pont, push: null };
    if (!d) { resultats.push({ ...base, whatsapp: { ok: false, detail: "pas parmi les ST3+ actives" } }); continue; }
    if (!(PONTS as readonly string[]).includes(e.pont)) { resultats.push({ ...base, whatsapp: { ok: false, detail: `pont refusé : ${e.pont}` } }); continue; }
    if (!d.jid) { resultats.push({ ...base, whatsapp: { ok: false, detail: "sans numéro en base" } }); continue; }
    const w = await envoyerParPont(supabase, e.pont as Pont, d.jid, texte, userId);
    const push = w.ok
      ? await sonnerPush(d.svlbh_id, EVENEMENT_PUSH, { title: TITRE_PUSH, body: article.titre, url: lienPriv(article), tag: EVENEMENT_PUSH },
          cleAntiDoublon(article.slug, d.svlbh_id, jour))
      : null;
    resultats.push({ ...base, whatsapp: { ok: w.ok, detail: w.ok ? `parti par ${e.pont}` : (w.error ?? "échec") }, push });
  }
  return { ok: resultats.every((r) => r.whatsapp.ok), resultats };
}
