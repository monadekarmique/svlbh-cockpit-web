// Les clés chromatiques du soin matinal, lues pour la Libération lymphatique du décodeur des srotas
// (Patrick 05.12.2026 : teinte de départ = une clé du soin matinal). Même lecture que la toile familiale
// (family-canvas.tsx) : cles_chromatiques_soin_matinal sous RLS, avec la session de la personne connectée.
import { createClient } from "@/lib/supabase/client";
import type { CleGradient } from "./decodeur";

export type Chargeur = () => Promise<CleGradient[]>;

const parDefaut: Chargeur = async () => {
  const { data, error } = await createClient()
    .from("cles_chromatiques_soin_matinal")
    .select("id, key_hex, session_label, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? [])
    .filter((r) => typeof r.key_hex === "string" && /^#?[0-9a-fA-F]{6}$/.test(r.key_hex))
    .map((r) => ({
      id: r.id as string,
      hex: "#" + (r.key_hex as string).replace("#", "").toUpperCase(),
      label: [r.session_label as string | null, r.created_at ? new Date(r.created_at as string).toLocaleDateString("fr-CH") : null].filter(Boolean).join(", "),
    }));
};

let chargeur: Chargeur = parDefaut;
/** Remplace la lecture (page d'essai sans session). */
export function installerChargeurCles(f: Chargeur) { chargeur = f; }
export function chargerCles(): Promise<CleGradient[]> { return chargeur(); }
