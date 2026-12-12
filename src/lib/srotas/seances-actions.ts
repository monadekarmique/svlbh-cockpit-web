"use server";

// Les séances du décodeur des srotas gardées en base (digisha, 12.12.2026, carte 68375d8e ; pose 2026-12-12c).
// Patrick, 02.12 : « bee srotas a créé un décodeur des srotas dont le savoir doit être incorporé à DiGiSha de manière
// empirique » — « Table + séances » ; le 12.12 : « oui - vas-y ». La base ne garde que la séance de la personne connectée,
// sous son identité réelle (pas de voir-comme) : srotas_seance_garder refuse celle d'une autre. Une panne ne gêne jamais la
// séance, qui reste dans le navigateur comme avant.

import { createClient } from "@/lib/supabase/server";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function garderSeanceSrotas(seance: string, etat: unknown, terminee = false): Promise<boolean> {
  if (!ID.test(seance) || !etat || typeof etat !== "object" || Array.isArray(etat)) return false;
  try {
    const sb = await createClient();
    const { error } = await sb.rpc("srotas_seance_garder", { p_seance: seance, p_etat: etat, p_terminee: terminee });
    return !error;
  } catch {
    return false;
  }
}
