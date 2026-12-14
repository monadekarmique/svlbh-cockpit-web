// Les articles HTML de Dettes AkaKarm (/dettes-akakarm-docs/<fichier>.html), derrière la MÊME garde que leur page
// /dettes-akakarm-articles : la garde d'entrée du cockpit (isCockpitAllowed). Jusqu'au 14.12.2026 ils étaient dans
// public/ et le proxy ne demandait qu'une session : n'importe quel compte connecté les ouvrait (vu par cockpit, carte
// 1db830e6). Les fichiers vivent dans contenus/dettes-akakarm-docs/ ; l'adresse ne change pas.
// Une route ne passe pas par la mise en page : la garde est refaite ici, avec le même passage Bearer reader (lecture).

import { readFile } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isCockpitAllowed } from "@/lib/cockpit-acces";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Un nom de fichier simple : ni dossier, ni « .. ». */
const FICHIER = /^[a-z0-9-]+\.html$/;

export async function GET(_req: Request, { params }: { params: Promise<{ fichier: string }> }) {
  const { fichier } = await params;
  if (!FICHIER.test(fichier)) return new Response("Article introuvable.", { status: 404 });

  if (!(await headers()).get("x-svlbh-bearer-reader")) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");
    if (!(await isCockpitAllowed(supabase, user.id, `/dettes-akakarm-docs/${fichier}`))) redirect("/access-denied");
  }

  let html: string;
  try {
    html = await readFile(path.join(process.cwd(), "contenus", "dettes-akakarm-docs", fichier), "utf8");
  } catch {
    return new Response("Article introuvable.", { status: 404 });
  }
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
