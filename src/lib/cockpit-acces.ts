// La garde d'entrée du cockpit — sortie de src/app/(app)/layout.tsx le 14.12.2026 (carte 1db830e6) pour servir aussi
// les routes qui ne passent pas par la mise en page (les articles HTML de /dettes-akakarm-docs/).

import { createClient } from "@/lib/supabase/server";
import { resolveProfile } from "@/lib/resolve-profile";

// DEC Patrick 23.09.2026 — l'accès au cockpit suit le CANAL, plus le stage (stx).
// La source de vérité est la base, lue par fonction nommée :
//   peut_lire_canal(3)  → ACTIVE, hors review, canal ≥ z3 ;
//   is_owner_st6()      → le propriétaire (hors voir-comme, hors review).
// Aucune règle de canal n'est recopiée ici. Les modules Admin / Compliance
// restent gatés au niveau de leur page. Cercle SR et la liste blanche
// cockpit_access restent deux entrées indépendantes.
// 15.10.2026 (carte 9effbd34) : les deux pages myShaman de /soins-cabinet s'ouvrent aussi à Anne et aux
// abonnées MyShamanFamily PRO, qui n'ont pas forcément un canal z3 — pour CES DEUX PAGES SEULEMENT,
// l'entrée suit programmes_myshaman_accessibles() (le reste du cockpit reste fermé sous z3). Sans ça,
// le pont de session des apps (NativeWebSSO) tomberait sur /access-denied.
const PAGES_MYSHAMAN: Record<string, "audit-entites-familiales" | "vifa-entites-familiales"> = {
  "/soins-cabinet/audit-entites-familiales": "audit-entites-familiales",
  "/soins-cabinet/vifa-entites-familiales": "vifa-entites-familiales",
};

export async function isCockpitAllowed(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  pathname: string | null,
): Promise<boolean> {
  const slugMyShaman = pathname ? PAGES_MYSHAMAN[pathname.replace(/\/+$/, "")] : undefined;
  if (slugMyShaman) {
    const { data: ouverts } = await supabase.rpc("programmes_myshaman_accessibles");
    if (Array.isArray(ouverts) && ouverts.includes(slugMyShaman)) {
      return true;
    }
  }
  const profile = await resolveProfile<{
    cercle_lumiere_sr: boolean | null;
  }>(supabase, userId, "cercle_lumiere_sr");
  // Cercle de Lumière SR : accès gardé (sécurité indépendante)
  if (profile?.cercle_lumiere_sr === true) {
    return true;
  }
  // Canal z3+ (fonction de base) ou propriétaire.
  const { data: canalOk } = await supabase.rpc("peut_lire_canal", { p_min: 3 });
  if (canalOk === true) {
    return true;
  }
  const { data: ownerOk } = await supabase.rpc("is_owner_st6");
  if (ownerOk === true) {
    return true;
  }
  // Whitelist via cockpit_access (cas d'ajout ad-hoc hors stage)
  const { data: access } = await supabase
    .from("cockpit_access")
    .select("user_id, revoked_at")
    .eq("user_id", userId)
    .is("revoked_at", null)
    .maybeSingle();
  return !!access;
}
