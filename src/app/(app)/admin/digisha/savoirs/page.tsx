// Savoirs de DiGiSha — ST6 seul (04.12.2026, voix digisha).
// Patrick : « j'ai besoin dans cockpit d'une page qui me permette de revoir les savoirs de DiGiSha et travailler sur les
// savoir à construire ».
//
// Ce que DiGiSha sait vient de trois sources, chacune lue là où DiGiSha la lit :
//   1. les savoirs des apps — data/savoirs_apps.json de vlbh-energy-mcp, lu par GET /digisha/savoirs (propriétaire seul,
//      la session de Patrick en Bearer) : ce que le serveur a chargé, pas une copie ;
//   2. le lexique — la fonction digisha_lexique(), celle que le serveur relit toutes les 5 minutes ;
//   3. les fiches du savoir — la table digisha_savoir (passage des 2 h : fils, groupes, DiGiSha, relectures).
// Ce qui est à construire : les termes que DiGiSha a dit ne pas savoir (digisha_a_apprendre ouverts) et les entrées des
// savoirs des apps qui portent un « statut » non validé (ex. les ponts du décodeur des srotas, « pas encore validés »).
//
// 10.12.2026 — Patrick : « la page est d'une experience utilsiateur médiocre », puis « oui » aux cinq changements. Mesuré
// ce soir-là dans son navigateur (1400 × 754) : 8 200 px de haut, 99 boutons, le champ « Ajouter au lexique » à 6 090 px.
// Désormais quatre onglets (l'adresse garde l'onglet), une question à la fois, le lexique avec son champ en haut,
// « À valider » groupé par savoir ; le panneau de droite reste, collé sous la barre du cockpit.
import type { Metadata } from "next";
import Link from "next/link";
import { requireSt6 } from "@/lib/owner-gate";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { grouperAValider, ongletDe } from "@/lib/digisha-savoirs-page";
import {
  AApprendre, LexiqueOnglet, Onglets, PanneauDroit, SavoirsApps, type SavoirApp, type TermeOuvert,
} from "./savoirs-client";

export const metadata: Metadata = { title: "Admin · Savoirs de DiGiSha" };
export const dynamic = "force-dynamic";

const DIGISHA_BASE = process.env.DIGISHA_BASE_URL || "https://vlbh-energy-mcp.onrender.com";
const TYPES_FICHE: Record<string, string> = {
  fil: "fils (ponts WhatsApp)", digisha: "tours DiGiSha", groupe: "groupes", individuel: "échanges individuels", relecture: "relectures",
};
const STATUT_TERME: Record<string, string> = {
  posee: "dans ta colonne du Kanban", fils: "fable cherche tes mots dans les fils", attente: "en file",
  releve: "relevé de tes séances",
};
// 10.12.2026 (pose 2026-12-10a) — Patrick : « j'ai 103 termes à apprendre ou franchement les questions sont ridicules et
// inintéressantes ». Trois sortes de lignes désormais : une QUESTION (née dans la séance d'une autre personne), une SÉRIE
// (colonne elements : une table à remplir une fois, ses éléments comptés), et le RELEVÉ (statut « releve » : ce que
// Patrick emploie dans ses propres séances et que DiGiSha ne connaît pas — compté, pas demandé).
const COLONNES_TERME = "id, terme, manque, extrait, fois, statut, cree_le, vu_le, proposition, proposition_source, carte_id, elements";

type Lexique = { terme: string; explication: string; appris_le: string | null };
type Fiche = { id: string; jour: string | null; source_type: string | null; texte: string };

async function savoirsDuServeur(): Promise<{ savoirs: Record<string, SavoirApp>; commit: string | null; erreur?: string }> {
  const sb = await createClient();
  const { data: { session } } = await sb.auth.getSession();
  if (!session?.access_token) return { savoirs: {}, commit: null, erreur: "pas de session" };
  try {
    const res = await fetch(`${DIGISHA_BASE}/digisha/savoirs`, {
      headers: { authorization: `Bearer ${session.access_token}` }, cache: "no-store",
    });
    if (!res.ok) return { savoirs: {}, commit: null, erreur: `le serveur DiGiSha répond ${res.status}` };
    const j = await res.json();
    return { savoirs: j.savoirs ?? {}, commit: j.commit ?? null };
  } catch (e) {
    return { savoirs: {}, commit: null, erreur: `serveur DiGiSha injoignable (${(e as Error).message})` };
  }
}

export default async function SavoirsDigisha({
  searchParams,
}: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireSt6();
  const params = await searchParams;
  const q = String(params.q ?? "").trim();
  const sb = createAdminClient();
  const compte = (statut: string) =>
    sb.from("digisha_a_apprendre").select("id", { count: "exact", head: true }).eq("statut", statut);

  const [serveur, lex, ouverts, releves, nApprise, nEcartee, nMal, ...parType] = await Promise.all([
    savoirsDuServeur(),
    sb.rpc("digisha_lexique"),
    sb.from("digisha_a_apprendre").select(COLONNES_TERME)
      .in("statut", ["posee", "fils", "attente"]).order("fois", { ascending: false }).order("cree_le", { ascending: true }).limit(500),
    sb.from("digisha_a_apprendre").select(COLONNES_TERME)
      .eq("statut", "releve").order("fois", { ascending: false }).order("vu_le", { ascending: false }).limit(500),
    compte("apprise"), compte("ecartee"), compte("mal_interprete"),
    ...Object.keys(TYPES_FICHE).map((t) =>
      sb.from("digisha_savoir").select("id", { count: "exact", head: true }).eq("source_type", t)),
  ]);
  const fiches = q
    ? await sb.from("digisha_savoir").select("id, jour, source_type, texte")
        .textSearch("tsv", q, { type: "websearch", config: "french" }).order("jour", { ascending: false }).limit(30)
    : await sb.from("digisha_savoir").select("id, jour, source_type, texte").neq("texte", "∅")
        .order("cree_le", { ascending: false }).limit(12);

  const lexique = ((lex.data ?? []) as Lexique[]).slice().sort((a, b) => (b.appris_le ?? "").localeCompare(a.appris_le ?? ""));
  const avecLieu = (lignes: unknown) =>
    ((lignes ?? []) as TermeOuvert[]).map((t) => ({ ...t, ou: STATUT_TERME[t.statut] ?? t.statut }));
  const termes = avecLieu(ouverts.data);
  const releve = avecLieu(releves.data);
  const nbSavoirs = Object.keys(serveur.savoirs).length;
  const nbEntrees = Object.values(serveur.savoirs)
    .reduce((n, s) => n + s.versions.reduce((m, v) => m + v.entrees.length, 0), 0);
  const nbFiches = parType.reduce((n, r) => n + (r.count ?? 0), 0);
  const aValider = grouperAValider(serveur.savoirs);
  const nAValider = aValider.reduce((n, a) => n + a.entrees.length, 0);
  const bilan = `Déjà appris ${nApprise.count ?? 0} · écartés ${nEcartee.count ?? 0} · mauvaise interprétation ${nMal.count ?? 0}.`;

  const valider = (
    <div>
      <p className="mb-3 text-sm text-neutral-500">
        Dans les savoirs des apps : écrit, mais pas encore validé par toi. Chaque entrée garde la mention de sa source.
      </p>
      {serveur.erreur ? (
        <p className="text-sm text-neutral-500">Savoirs des apps illisibles (voir à droite).</p>
      ) : aValider.length === 0 ? (
        <p className="text-sm text-neutral-500">Rien : aucune entrée ne porte de mention d&apos;attente.</p>
      ) : (
        <div className="space-y-3">
          {aValider.map((a) => (
            <section key={a.savoir} className="rounded-lg bg-white p-3 ring-1 ring-amber-200">
              <h3 className="font-medium">
                {a.titre}{" "}
                <span className="text-xs font-normal text-neutral-500">— {a.entrees.length} entrée{a.entrees.length > 1 ? "s" : ""}</span>
              </h3>
              <ul className="mt-1 divide-y divide-amber-100 text-sm">
                {a.entrees.map((e) => (
                  <li key={e.cle + e.statut} className="flex gap-3 py-1">
                    <span className="min-w-[7rem] shrink-0 font-medium">{e.cle}</span>
                    <span className="text-amber-900">« {e.statut} »</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );

  const lesFiches = (
    <div>
      <p className="mb-3 text-sm text-neutral-500">
        {Object.values(TYPES_FICHE).map((l, i) => `${l} ${parType[i].count ?? 0}`).join(" · ")}. Versées toutes les
        deux heures ; DiGiSha y cherche quand une question les touche.
      </p>
      <form className="mb-3 flex gap-2" action="/admin/digisha/savoirs">
        <input type="hidden" name="onglet" value="fiches" />
        <input name="q" defaultValue={q} placeholder="Chercher dans les fiches (ex. Prāna, thyroïde, Lfem)"
          className="w-full rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-neutral-300" />
        <button className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">Chercher</button>
      </form>
      <p className="mb-2 text-xs text-neutral-500">
        {q ? `${(fiches.data ?? []).length} fiche(s) pour « ${q} » (30 au plus)` : "Les 12 dernières fiches versées"}
        {fiches.error ? ` — recherche refusée : ${fiches.error.message}` : ""}
      </p>
      <ul className="space-y-2 text-sm">
        {((fiches.data ?? []) as Fiche[]).map((f) => (
          <li key={f.id} className="rounded-lg bg-white p-3 ring-1 ring-neutral-200">
            <div className="mb-1 text-xs text-neutral-400">{f.jour ?? "—"} · {TYPES_FICHE[f.source_type ?? ""] ?? f.source_type}</div>
            <div className="whitespace-pre-line text-neutral-800">{f.texte.length > 700 ? f.texte.slice(0, 700) + " …" : f.texte}</div>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <main className="mx-auto max-w-[96rem] px-4 py-6">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_28rem] lg:gap-8">
        <div className="min-w-0">
          <header className="mb-4">
            <h1 className="text-2xl font-semibold tracking-tight">Savoirs de DiGiSha</h1>
            <p className="mt-1 text-sm text-neutral-500">
              Ce que DiGiSha sait et ce qui reste à lui apprendre, lu à l&apos;ouverture de la page.{" "}
              <Link href="/admin/digisha" className="underline">Moniteur des échanges</Link>
            </p>
          </header>
          <Onglets
            initial={ongletDe(params.onglet)}
            comptes={{
              apprendre: String(termes.length), lexique: String(lexique.length),
              valider: String(nAValider), fiches: nbFiches.toLocaleString("fr-CH"),
            }}
            panneaux={{
              apprendre: <AApprendre termes={termes} releve={releve} bilan={bilan} />,
              lexique: <LexiqueOnglet lexique={lexique} ouverts={[...termes, ...releve].map((t) => ({ terme: t.terme, statut: t.statut }))} />,
              valider,
              fiches: lesFiches,
            }}
          />
        </div>

        {/* À DROITE : les savoirs de DiGiSha, à filtrer pendant qu'on répond (Patrick, 09.12.2026) */}
        <PanneauDroit>
          <h2 className="mb-1 text-lg font-semibold">Les savoirs de DiGiSha</h2>
          <p className="mb-3 text-xs text-neutral-500">
            {serveur.erreur ? "" : `${nbSavoirs} savoirs, ${nbEntrees.toLocaleString("fr-CH")} entrées copiées telles quelles des apps, et le lexique. `}
            DiGiSha les consulte à partir du stade de chaque version. Serveur DiGiSha{serveur.commit ? ` ${serveur.commit}` : ""}.
          </p>
          {serveur.erreur ? (
            <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-rose-200">{serveur.erreur}</p>
          ) : (
            <SavoirsApps savoirs={serveur.savoirs} lexique={lexique} />
          )}
        </PanneauDroit>
      </div>
    </main>
  );
}
