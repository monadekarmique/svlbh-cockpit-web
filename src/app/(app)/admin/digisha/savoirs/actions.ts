"use server";

// Savoirs de DiGiSha — les gestes de Patrick sur les termes à apprendre (04.12.2026, voix digisha).
// Patrick : « j'ai besoin dans cockpit d'une page qui me permette de revoir les savoirs de DiGiSha et travailler sur les
// savoir à construire ».
//
// Aucune règle nouvelle : chaque geste passe par le chemin que la base connaît déjà.
//   · Répondre  → digisha_a_apprendre_appris_en_seance (le même que « Patrick le définit lui-même dans DiGiSha ») :
//                 terme en attente → « apprise » ; terme sur une carte → la carte reçoit sa réponse et son déclencheur ferme.
//   · Exclure / Mauvaise interprétation → un terme qui a une carte ouverte reçoit le bouton du Kanban (déclencheur
//                 digisha_a_apprendre_reponse) ; un terme en attente, sans carte, reçoit le même effet que ce déclencheur.

//   · Ajouter au lexique (10.12.2026, Patrick : « oui ajoute ce champ ajouter au lexique ») → le même chemin que Répondre,
//                 pour un terme que DiGiSha n'a pas demandé. Un terme déjà appris n'est remplacé qu'après « Remplacer ».

import { revalidatePath } from "next/cache";
import { requireSt6 } from "@/lib/owner-gate";
import { createAdminClient } from "@/lib/supabase/admin";
import { effetPrevu, longueur, messageDeLaBase, saisieRefusee, TEXTE_MAX, type LigneDuLexique } from "@/lib/digisha-cle";

const PATRICK = "52adbc98-d2b0-4444-b89c-b1311a02a983";
const PAGE = "/admin/digisha/savoirs";

export type Resultat = { ok: boolean; message: string };

type Terme = { id: string; terme: string; statut: string; carte_id: string | null };

async function terme(id: string): Promise<Terme | null> {
  const sb = createAdminClient();
  const { data } = await sb.from("digisha_a_apprendre").select("id, terme, statut, carte_id").eq("id", id).maybeSingle();
  return (data as Terme | null) ?? null;
}

async function carteOuverte(carteId: string | null): Promise<boolean> {
  if (!carteId) return false;
  const sb = createAdminClient();
  const { data } = await sb.from("kanban_carte").select("colonne").eq("carte_id", carteId).maybeSingle();
  return !!data && (data as { colonne: string }).colonne !== "fait";
}

export async function repondreTerme(id: string, texte: string): Promise<Resultat> {
  await requireSt6();
  const t = await terme(id);
  const mots = texte.trim();
  if (!t) return { ok: false, message: "terme introuvable" };
  if (!mots) return { ok: false, message: "rien d'écrit" };
  // 11.12.2026 : la base garde 5500 caractères (pose 2026-12-11a) ; au-delà elle couperait sans le dire, donc on refuse ici
  if (longueur(mots) > TEXTE_MAX) return { ok: false, message: `la définition a ${longueur(mots)} caractères, ${TEXTE_MAX} au plus` };
  const sb = createAdminClient();
  const { data, error } = await sb.rpc("digisha_a_apprendre_appris_en_seance", {
    p_terme: t.terme, p_texte: mots, p_svlbh: PATRICK,
  });
  revalidatePath(PAGE);
  if (error) return { ok: false, message: `refusé par la base : ${error.message}` };
  const dit: Record<string, string> = {
    appris: "appris — DiGiSha le lit au plus tard dans 5 minutes",
    redefini: "redéfini — DiGiSha le lit au plus tard dans 5 minutes",
    nouveau: "ajouté au lexique",
    vide: "rien d'écrit",
    refus: "refusé : la base ne reconnaît pas Patrick",
  };
  return { ok: data === "appris" || data === "redefini" || data === "nouveau", message: dit[String(data)] ?? String(data) };
}

const OUVERTS = ["attente", "posee", "fils", "releve"];

async function fermerSansReponse(id: string, bouton: "Terme exclu" | "Mauvaise interprétation"): Promise<Resultat> {
  await requireSt6();
  const t = await terme(id);
  if (!t) return { ok: false, message: "terme introuvable" };
  // « releve » (pose 2026-12-10a) : un terme du relevé des séances de Patrick se ferme comme une question
  if (!OUVERTS.includes(t.statut)) return { ok: false, message: `déjà fermé (${t.statut})` };
  const sb = createAdminClient();
  if ((t.statut === "posee" || t.statut === "fils") && (await carteOuverte(t.carte_id))) {
    // la carte du Kanban reçoit le bouton : son déclencheur fait le reste (statut, exclusion, carte en « fait », place libérée)
    const { error } = await sb.from("kanban_carte").update({ reponse: bouton }).eq("carte_id", t.carte_id as string);
    revalidatePath(PAGE);
    return error ? { ok: false, message: `refusé par la base : ${error.message}` } : { ok: true, message: `${bouton} — par sa carte` };
  }
  const statut = bouton === "Terme exclu" ? "ecartee" : "mal_interprete";
  const { error } = await sb.from("digisha_a_apprendre")
    .update({ statut, repondu_le: new Date().toISOString() }).eq("id", id).in("statut", OUVERTS);
  if (error) return { ok: false, message: `refusé par la base : ${error.message}` };
  if (bouton === "Terme exclu") {
    const { data: cle } = await sb.rpc("digisha_terme_cle_large", { p: t.terme });
    if (typeof cle === "string" && cle) {
      await sb.from("digisha_terme_exclu").upsert({ cle, terme: t.terme, carte_id: t.carte_id }, { onConflict: "cle", ignoreDuplicates: true });
    }
  }
  revalidatePath(PAGE);
  return { ok: true, message: bouton };
}

export async function exclureTerme(id: string): Promise<Resultat> {
  return fermerSansReponse(id, "Terme exclu");
}

export async function malInterpreteTerme(id: string): Promise<Resultat> {
  return fermerSansReponse(id, "Mauvaise interprétation");
}

/** `existe` : le terme est déjà au lexique ; rien n'est écrit tant que Patrick n'a pas dit « Remplacer ». */
export type ResultatAjout = Resultat & { existe?: { terme: string; explication: string; le: string | null } };

export async function ajouterAuLexique(terme: string, texte: string, remplacer = false): Promise<ResultatAjout> {
  await requireSt6();
  const refus = saisieRefusee(terme, texte);
  if (refus) return { ok: false, message: refus };
  const sb = createAdminClient();
  if (!remplacer) {
    // lu AVANT d'écrire : la fonction de la base remplace sans demander le texte d'un terme déjà appris
    const { data, error } = await sb.from("digisha_a_apprendre").select("terme, statut, reponse, repondu_le")
      .in("statut", ["apprise", ...OUVERTS]).limit(5000);
    if (error) return { ok: false, message: `lexique illisible, rien n'est écrit : ${error.message}` };
    const prevu = effetPrevu(terme, (data ?? []) as LigneDuLexique[]);
    if (prevu.effet === "remplace") {
      return {
        ok: false, message: "déjà au lexique",
        existe: { terme: prevu.ancien.terme, explication: prevu.ancien.reponse ?? "", le: prevu.ancien.repondu_le },
      };
    }
  }
  const { data, error } = await sb.rpc("digisha_a_apprendre_appris_en_seance", {
    p_terme: terme.trim(), p_texte: texte.trim(), p_svlbh: PATRICK,
  });
  revalidatePath(PAGE);
  if (error) return { ok: false, message: `refusé par la base : ${error.message}` };
  return messageDeLaBase(data);
}
