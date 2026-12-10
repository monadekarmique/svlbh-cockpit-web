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
import type { Metadata } from "next";
import Link from "next/link";
import { requireSt6 } from "@/lib/owner-gate";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AjouterAuLexique, SavoirsApps, TermesAConstruire, Texte, type SavoirApp, type TermeOuvert } from "./savoirs-client";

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

const date = (s: string | null) =>
  s ? new Date(s).toLocaleString("fr-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "2-digit" }) : "—";

export default async function SavoirsDigisha({
  searchParams,
}: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireSt6();
  const q = String((await searchParams).q ?? "").trim();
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
  const nbSeries = termes.filter((t) => Array.isArray(t.elements)).length;
  const nbSavoirs = Object.keys(serveur.savoirs).length;
  const nbEntrees = Object.values(serveur.savoirs)
    .reduce((n, s) => n + s.versions.reduce((m, v) => m + v.entrees.length, 0), 0);
  const nbFiches = parType.reduce((n, r) => n + (r.count ?? 0), 0);

  // À valider : les entrées des savoirs des apps qui portent un statut écrit par leur auteur (« pas encore validés »…)
  const aValider: { savoir: string; titre: string; statut: string; cles: string[] }[] = [];
  for (const [id, s] of Object.entries(serveur.savoirs)) {
    const parStatut = new Map<string, string[]>();
    for (const v of s.versions) for (const e of v.entrees) {
      if (typeof e.statut === "string" && e.statut.trim()) parStatut.set(e.statut, [...(parStatut.get(e.statut) ?? []), String(e.cle)]);
    }
    for (const [statut, cles] of parStatut) aValider.push({ savoir: id, titre: s.titre, statut, cles });
  }

  return (
    <main className="mx-auto max-w-[96rem] px-4 py-8">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_30rem] lg:gap-8">
      <div className="min-w-0">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Savoirs de DiGiSha</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Ce que DiGiSha sait, lu là où DiGiSha le lit — et ce qui reste à construire. Mesuré à l&apos;ouverture de la page.{" "}
          <Link href="/admin/digisha" className="underline">Moniteur des échanges</Link>
        </p>
      </header>

      <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { k: "Savoirs des apps", v: serveur.erreur ? "—" : `${nbSavoirs} · ${nbEntrees} entrées` },
          { k: "Lexique", v: String(lexique.length) },
          { k: "Fiches du savoir", v: String(nbFiches) },
          { k: "Questions · séries", v: `${termes.length - nbSeries} · ${nbSeries}` },
          { k: "À valider", v: String(aValider.reduce((n, a) => n + a.cles.length, 0)) },
        ].map((c) => (
          <div key={c.k} className="rounded-xl bg-neutral-50 p-4 ring-1 ring-neutral-200">
            <div className="text-xs uppercase tracking-wide text-neutral-500">{c.k}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums">{c.v}</div>
          </div>
        ))}
      </section>

      {/* ── À CONSTRUIRE ─────────────────────────────────────────────────── */}
      <h2 className="mb-1 text-xl font-semibold">À construire</h2>
      <p className="mb-4 text-sm text-neutral-500">
        Les questions nées dans les séances d&apos;autres personnes, et les séries : une table à remplir une fois, au lieu
        d&apos;une question par élément. Le plus demandé d&apos;abord. Ta réponse entre au lexique (DiGiSha la lit au plus
        tard 5 minutes après) ; « Terme exclu » ne revient plus. Déjà appris {nApprise.count ?? 0} · écartés{" "}
        {nEcartee.count ?? 0} · mauvaise interprétation {nMal.count ?? 0}.
      </p>
      <TermesAConstruire termes={termes} />

      {/* Le relevé : ce que Patrick emploie dans ses propres séances et que DiGiSha ne connaît pas. Compté, pas demandé ;
          le jour où une autre personne bute sur le même terme, il monte dans les questions. */}
      <details className="mt-6 rounded-lg p-3 ring-1 ring-neutral-200">
        <summary className="cursor-pointer text-sm font-semibold">
          Relevé de tes séances — {releve.length} terme{releve.length > 1 ? "s" : ""} que tu emploies et que DiGiSha ne
          connaît pas
        </summary>
        <p className="mb-3 mt-2 text-sm text-neutral-500">
          Comptés, pas demandés : le plus fréquent d&apos;abord. Tu peux en définir un quand tu veux ; il devient une
          question de lui-même le jour où une autre personne en a besoin.
        </p>
        <TermesAConstruire termes={releve} vide="Rien au relevé." />
      </details>

      <section className="mb-10 mt-8">
        <h3 className="mb-2 text-lg font-semibold">Dans les savoirs des apps : écrit mais pas encore validé par toi</h3>
        {aValider.length === 0 ? (
          <p className="text-sm text-neutral-500">{serveur.erreur ? "Savoirs des apps illisibles (voir plus bas)." : "Rien : aucune entrée ne porte de statut en attente."}</p>
        ) : (
          <ul className="space-y-3 text-sm">
            {aValider.map((a) => (
              <li key={a.savoir + a.statut} className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-200">
                <div className="font-medium">{a.titre} — {a.cles.length} entrée{a.cles.length > 1 ? "s" : ""}</div>
                <div className="text-amber-900">« {a.statut} »</div>
                <div className="mt-1 text-neutral-600">{a.cles.join(" · ")}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ── CE QUE DiGiSha SAIT ──────────────────────────────────────────── */}
      <h2 className="mb-1 text-xl font-semibold">Ce que DiGiSha sait</h2>

      <section className="mb-10">
        <h3 className="mb-1 text-lg font-semibold">Le lexique — {lexique.length} terme{lexique.length > 1 ? "s" : ""}</h3>
        <p className="mb-3 text-sm text-neutral-500">
          Tes réponses, tes corrections, ce que tu ajoutes ici et les termes exclus ; donné à DiGiSha à chaque tour, pour
          toutes les personnes et à tous les stades. Il porte les définitions courtes ; un long texte ou un savoir réservé à
          un stade entre par les savoirs des apps.
        </p>
        <AjouterAuLexique />
        <details className="rounded-lg ring-1 ring-neutral-200">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Ouvrir le lexique</summary>
          <dl className="divide-y divide-neutral-100 text-sm">
            {lexique.map((l, i) => (
              <div key={l.terme + i} className="grid grid-cols-1 gap-1 px-3 py-2 sm:grid-cols-[14rem_1fr_5rem]">
                <dt className="font-medium">{l.terme}</dt>
                <dd className="whitespace-pre-line text-neutral-700"><Texte texte={l.explication} /></dd>
                <dd className="text-xs text-neutral-400 sm:text-right">{date(l.appris_le)}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>

      <section className="mb-10">
        <h3 className="mb-1 text-lg font-semibold">Les fiches du savoir — {nbFiches}</h3>
        <p className="mb-3 text-sm text-neutral-500">
          {Object.values(TYPES_FICHE).map((l, i) => `${l} ${parType[i].count ?? 0}`).join(" · ")}. Versées toutes les
          deux heures ; DiGiSha y cherche quand une question les touche.
        </p>
        <form className="mb-3 flex gap-2" action="/admin/digisha/savoirs">
          <input name="q" defaultValue={q} placeholder="Chercher dans les fiches (ex. Prāna, thyroïde, Lfem)"
            className="w-full rounded-lg px-3 py-2 text-sm ring-1 ring-neutral-300" />
          <button className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">Chercher</button>
        </form>
        <p className="mb-2 text-xs text-neutral-500">
          {q ? `${(fiches.data ?? []).length} fiche(s) pour « ${q} » (30 au plus)` : "Les 12 dernières fiches versées"}
          {fiches.error ? ` — recherche refusée : ${fiches.error.message}` : ""}
        </p>
        <ul className="space-y-2 text-sm">
          {((fiches.data ?? []) as Fiche[]).map((f) => (
            <li key={f.id} className="rounded-lg p-3 ring-1 ring-neutral-200">
              <div className="mb-1 text-xs text-neutral-400">{f.jour ?? "—"} · {TYPES_FICHE[f.source_type ?? ""] ?? f.source_type}</div>
              <div className="whitespace-pre-line text-neutral-800">{f.texte.length > 700 ? f.texte.slice(0, 700) + " …" : f.texte}</div>
            </li>
          ))}
        </ul>
      </section>
      </div>

      {/* ── À DROITE : les savoirs de DiGiSha, à filtrer pendant qu'on répond ── */}
      <aside className="mt-10 lg:sticky lg:top-4 lg:mt-0 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto">
        <h2 className="mb-1 text-lg font-semibold">Les savoirs de DiGiSha</h2>
        <p className="mb-3 text-xs text-neutral-500">
          Les tables codées dans tes apps, copiées telles quelles, et le lexique ; DiGiSha les consulte à partir du stade
          de chaque version. Lu sur le serveur DiGiSha{serveur.commit ? ` (version ${serveur.commit})` : ""}.
        </p>
        {serveur.erreur ? (
          <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-rose-200">{serveur.erreur}</p>
        ) : (
          <SavoirsApps savoirs={serveur.savoirs} lexique={lexique} />
        )}
      </aside>
      </div>
    </main>
  );
}
