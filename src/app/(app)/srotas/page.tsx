// Décodeur des srotas — Patrick (ST6) et Anne (DEC Patrick 02.12.2026, « Anne seule »).
// Demande de Patrick le 02.12.2026 (carte 86b69d94) : « je veux en faire un outil de libération
// dynamique […] je vais bâtir sur cockpit.svlbh.com », puis, prototype validé : « tu peux bâtir le cockpit ».
// La page ne lit rien en base : les données viennent de @/lib/srotas, la séance reste dans le navigateur.

import type { Metadata } from "next";
import { requireSrotas } from "@/lib/owner-gate";
import { DecodeurSrotas } from "./decodeur-srotas";
// Lue ici, côté serveur, après requireSrotas() : jamais importée par un composant client (carte cf0517a1).
import spec from "@/lib/srotas/decodeur-srotas-spec.json";

export const metadata: Metadata = { title: "Décodeur des srotas" };
export const dynamic = "force-dynamic";

export default async function SrotasPage() {
  await requireSrotas();
  return <DecodeurSrotas spec={spec} />;
}
