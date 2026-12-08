// Suppressions de compte — les demandes faites par « Supprimer mon compte » dans les apps.
// Patrick, 08.12.2026 : « comment puis-savoir si qqn a appuyé sur le bouton supprimer mon compte ? sur une de nos app ? »,
// puis « oui deux fois oui » (une page sur le cockpit, avec les demandes ouvertes et les jours restants ; une carte dans sa
// colonne à chaque nouvelle demande). La table est lisible par lui seul (politique demande_suppression_compte_proprietaire).

import Link from "next/link";
import { requireSt6 } from "@/lib/owner-gate";
import { createClient } from "@/lib/supabase/server";
import { ETATS, jourZurich, libelleJours, trier, urgence, type Demande } from "@/lib/suppressions-compte";

export const dynamic = "force-dynamic";

const COULEUR = { rouge: "bg-red-100 text-red-900", ambre: "bg-amber-100 text-amber-900", neutre: "bg-neutral-100 text-neutral-700" };

function quand(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("fr-CH", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Zurich" });
}

function dateCourte(jour: string): string {
  const [a, m, j] = jour.split("-");
  return `${j}.${m}.${a}`;
}

export default async function SuppressionsComptePage() {
  await requireSt6();
  const sb = await createClient();
  const { data, error } = await sb
    .from("demande_suppression_compte")
    .select("demande_id, compte, svlbh_id, consultante_id, app, demandee_le, a_effacer_avant, etat, annulee_le, effacee_le, confirmee_le")
    .order("demandee_le", { ascending: false })
    .limit(500);
  const demandes = (data ?? []) as Demande[];

  // Qui : la praticienne (svlbh_id) ou la fiche (consultante_id) liée au compte.
  const svlbh = [...new Set(demandes.map((d) => d.svlbh_id).filter(Boolean))] as string[];
  const fiches = [...new Set(demandes.map((d) => d.consultante_id).filter(Boolean))] as string[];
  const [{ data: pros }, { data: cons }] = await Promise.all([
    svlbh.length ? sb.from("praticienne_profile").select("svlbh_id, first_name, last_name").in("svlbh_id", svlbh) : Promise.resolve({ data: [] }),
    fiches.length ? sb.from("consultante_record").select("consultante_id, first_name, last_name").in("consultante_id", fiches) : Promise.resolve({ data: [] }),
  ]);
  const nom = (p?: { first_name?: string | null; last_name?: string | null } | null) =>
    p ? [p.first_name, p.last_name].filter((x) => x && String(x).trim()).join(" ") : "";
  type Nomme = { first_name?: string | null; last_name?: string | null };
  const nomPro = new Map(((pros ?? []) as (Nomme & { svlbh_id: string })[]).map((p) => [p.svlbh_id, nom(p)]));
  const nomFiche = new Map(((cons ?? []) as (Nomme & { consultante_id: string })[]).map((c) => [c.consultante_id, nom(c)]));
  const qui = (d: Demande) =>
    (d.svlbh_id && nomPro.get(d.svlbh_id)) || (d.consultante_id && nomFiche.get(d.consultante_id)) || "compte sans fiche";

  const aujourdhui = jourZurich(new Date());
  const { ouvertes, closes } = trier(demandes, aujourdhui);

  return (
    <div className="space-y-6">
      <Link href="/dashboard" className="text-sm text-neutral-500 hover:text-neutral-900">
        ← Cockpit
      </Link>

      <header>
        <h1 className="text-2xl font-bold tracking-tight text-blue-950">🗑️ Suppressions de compte</h1>
        <p className="mt-1 text-sm text-neutral-700">
          Chaque appui sur « Supprimer mon compte » dans une app SVLBH. Le compte et ses données s&apos;effacent au plus
          tard 30 jours après la demande (svlbh.com/suppression-compte). Une carte arrive aussi dans ta colonne du Kanban.
        </p>
      </header>

      {error ? (
        <p className="rounded bg-red-50 p-3 text-sm text-red-900">Lecture impossible : {error.message}</p>
      ) : null}

      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-blue-900">
          Demandes ouvertes · {ouvertes.length}
        </h2>
        {ouvertes.length === 0 ? (
          <p className="rounded border border-neutral-200 p-3 text-sm text-neutral-600">Aucune demande ouverte.</p>
        ) : (
          <ul className="divide-y divide-neutral-200 rounded border border-neutral-200">
            {ouvertes.map((d) => (
              <li key={d.demande_id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 p-3">
                <span className={`rounded px-2 py-0.5 text-sm font-semibold ${COULEUR[urgence(d.jours)]}`}>
                  {libelleJours(d.jours)}
                </span>
                <span className="text-sm font-semibold">{qui(d)}</span>
                <span className="text-sm text-neutral-700">{d.app ?? "app inconnue"}</span>
                <span className="text-sm text-neutral-600">demandée le {quand(d.demandee_le)}</span>
                <span className="text-sm text-neutral-600">à effacer avant le {dateCourte(d.a_effacer_avant)}</span>
                <span className="text-[11px] text-neutral-400">{ETATS[d.etat] ?? d.etat} · {d.demande_id.slice(0, 8)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-600">
          Annulées ou effacées · {closes.length}
        </h2>
        {closes.length === 0 ? (
          <p className="text-sm text-neutral-500">Aucune.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 rounded border border-neutral-100 text-sm text-neutral-600">
            {closes.map((d) => (
              <li key={d.demande_id} className="flex flex-wrap gap-x-4 gap-y-1 p-2">
                <span>{qui(d)}</span>
                <span>{d.app ?? "app inconnue"}</span>
                <span>demandée le {quand(d.demandee_le)}</span>
                <span>
                  {ETATS[d.etat] ?? d.etat}
                  {d.etat === "annulee" ? ` le ${quand(d.annulee_le)}` : d.etat === "effacee" ? ` le ${quand(d.effacee_le)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
