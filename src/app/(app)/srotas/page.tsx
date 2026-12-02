// Décodeur des srotas — réservé à Patrick (ST6).
// Demande de Patrick le 02.12.2026 (carte 86b69d94) : « je veux en faire un outil de libération
// dynamique […] je vais bâtir sur cockpit.svlbh.com », puis, prototype validé : « tu peux bâtir le cockpit ».
// La page ne lit rien en base : les données viennent de @/lib/srotas, la séance reste dans le navigateur.

import type { Metadata } from "next";
import { requireSt6 } from "@/lib/owner-gate";
import { DecodeurSrotas } from "./decodeur-srotas";

export const metadata: Metadata = { title: "Décodeur des srotas" };
export const dynamic = "force-dynamic";

export default async function SrotasPage() {
  await requireSt6();
  return <DecodeurSrotas />;
}
