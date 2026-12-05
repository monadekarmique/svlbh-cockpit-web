// POST /api/self-view — pont SSO natif → WebView embarquée (cockpit.svlbh.com).
//
// Le natif POST son access_token (Bearer) + refresh_token + next ; on mint un code de
// handoff single-use (extension_pairing_code, TTL 2 min) ; on renvoie /auth/web-enter?h=…
// que la WebView charge → setSession() y pose le vrai cookie sb-* (zéro PKCE, déterministe).
// (Remplace l'ancien generateLink, cassé : un magic-link admin n'a pas de code_verifier PKCE.)
//
// ⚠️ SESSION À PART POUR LA WEBVIEW (05.12.2026, même correctif que pwa.app.svlbh.com du 26.11 — svlbh-pro-web 1829c04,
// carte ba52bb83). Avant, on passait à la WebView le refresh_token du natif : deux clients faisaient tourner le MÊME
// jeton, et le premier qui renouvelait avec un jeton déjà utilisé par l'autre faisait révoquer toute la session — l'app
// se retrouvait déconnectée (mesuré le 26.11 sur l'iPad de Patrick, par pwa.app). Désormais on fabrique, côté serveur,
// un lien de connexion à usage unique (generateLink magiclink : jamais envoyé par courriel) dont seul le hashed_token
// est stocké ; /auth/web-enter le vérifie (verifyOtp) et la WebView reçoit SA propre session. Preuve sur pwa.app, lue
// le 05.12 : une session de l'app vivante depuis le 30.11 malgré seize entrées de la page web.
// Compte sans adresse ou échec de generateLink : on retombe sur l'ancien passage des jetons. Les jetons du natif
// restent stockés 2 min comme REPLI si la vérification du lien échoue (journalisé « web-enter repli »).

import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ORIGIN = "https://cockpit.svlbh.com";

function safeNext(raw: unknown): string {
  if (typeof raw !== "string") return "/dashboard";
  const n = raw.trim();
  if (!n.startsWith("/") || n.startsWith("//")) return "/dashboard";
  if (n.includes("://") || n.includes("\\")) return "/dashboard";
  return n;
}

export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const accessToken = m[1];

  const admin = createAdminClient();

  const {
    data: { user },
    error: authErr,
  } = await admin.auth.getUser(accessToken);
  if (authErr || !user) {
    return NextResponse.json({ error: "Token invalide" }, { status: 401 });
  }

  let body: { next?: unknown; refresh_token?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    /* body optionnel */
  }
  const next = safeNext(body.next);
  const refreshToken = typeof body.refresh_token === "string" ? body.refresh_token.trim() : "";

  // Session à part pour la WebView : un lien à usage unique, jamais envoyé, dont on ne garde que le hash.
  let jetonLien: string | null = null;
  const email = user.email?.trim();
  if (email) {
    const { data: lien, error: lienErr } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    if (!lienErr) jetonLien = lien?.properties?.hashed_token ?? null;
  }
  if (!refreshToken) {
    return NextResponse.json({ error: "refresh_token requis" }, { status: 400 });
  }

  const { data: profile } = await admin
    .from("praticienne_profile")
    .select("svlbh_id")
    .eq("supabase_user_id", user.id)
    .maybeSingle();

  const code = randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 120_000).toISOString(); // 2 min
  const { error: insErr } = await admin.from("extension_pairing_code").insert({
    code,
    praticienne_svlbh_id: profile?.svlbh_id ?? null,
    mint_user_id: user.id,
    // « otp:<hashed_token>|<access_token du natif> » = session à part, avec le repli ; sinon l'ancien passage.
    access_token: jetonLien ? `otp:${jetonLien}|${accessToken}` : accessToken,
    refresh_token: refreshToken || null,
    expires_at: expiresAt,
  });
  if (insErr) {
    return NextResponse.json({ error: "Handoff non créé" }, { status: 500 });
  }

  const url = `${ORIGIN}/auth/web-enter?h=${code}&next=${encodeURIComponent(next)}`;
  return NextResponse.json({ url });
}
