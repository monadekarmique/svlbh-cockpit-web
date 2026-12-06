import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPublicOrigin } from "@/lib/origin";

// « Se déconnecter » ferme la session de CE navigateur seulement (carte 45e0fb37, 06.12.2026). Sans portée, la
// déconnexion de supabase-js est « global » : elle révoque toutes les sessions de la personne — ses apps sur le téléphone
// et le Mac ne pouvaient plus rafraîchir leur jeton et tombaient dans l'heure (mesuré par mother bee android le 06.12 à
// 18h14 : refresh_token_not_found). Les apps Android (06.12) et Apple (Chroma 2, Chroma 3, Chroma 5) se déconnectent
// déjà en local ; scripts/test-deconnexion-locale.mjs refuse un appel sans portée locale.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const origin = await getPublicOrigin(request);
  return NextResponse.redirect(`${origin}/login`, { status: 303 });
}
