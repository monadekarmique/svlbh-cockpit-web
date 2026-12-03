import type { Metadata } from "next";
import { requireSt6 } from "@/lib/owner-gate";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Trésorerie par semaine" };
export const dynamic = "force-dynamic";

// Patrick, 03.12.2026 : « comment éviter cette gabegie paiement pour le compte de ... hors CA et
// avoir une vue par semaine du CashFlow ? »
//
// Tous les chiffres viennent de v_tresorerie_semaine, qui lit les mêmes sources que v_mois
// (v_tva_detail pour l'encaissé et la TVA, releve_ligne + rapprochement pour les sorties).
// Ne jamais recalculer ici un chiffre déjà produit en base.
// « Pour le compte de » (liens au nom d'une vendeuse : Cornelia, Anne…) est montré à part :
// ni chiffre d'affaires, ni coût — seulement ce que Patrick détient pour elles.

type Semaine = {
  semaine: string;
  libelle: string;
  encaisse: number;
  tva_a_mettre_de_cote: number;
  charges: number;
  praticiennes: number;
  flux_activite: number;
  tiers_recu: number;
  tiers_reverse: number;
  du_aux_tiers: number;
  prive: number;
  a_qualifier: number;
  flux_activite_cumule: number;
};

const CHF = new Intl.NumberFormat("fr-CH", {
  style: "currency", currency: "CHF", minimumFractionDigits: 2,
});

function du(semaine: string): string {
  const d = new Date(semaine + "T12:00:00");
  return d.toLocaleDateString("fr-CH", { day: "2-digit", month: "2-digit" });
}

export default async function TresoreriePage() {
  await requireSt6();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("v_tresorerie_semaine")
    .select("*")
    .order("semaine", { ascending: false });

  if (error) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-6">
        <h1 className="text-2xl font-semibold">Trésorerie par semaine</h1>
        <p className="mt-4 rounded-lg bg-rose-50 p-4 text-rose-900">{error.message}</p>
      </main>
    );
  }

  const semaines = (data ?? []) as Semaine[];
  const n = (v: unknown) => Number(v ?? 0);
  const derniere = semaines[0];
  const dernieres8 = semaines.slice(0, 8);
  const moyenne8 = dernieres8.length
    ? dernieres8.reduce((s, w) => s + n(w.flux_activite), 0) / dernieres8.length
    : 0;
  const duAuxTiers = derniere ? n(derniere.du_aux_tiers) : 0;
  const aQualifier = semaines.reduce((s, w) => s + n(w.a_qualifier), 0);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <header>
        <h1 className="text-2xl font-semibold">Trésorerie — semaine par semaine</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Ce que ton activité dégage chaque semaine, et à part ce que tu détiens pour le compte
          de Cornelia ou d’Anne.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 p-4">
          <div className="text-xs uppercase tracking-wide text-neutral-500">Cette semaine</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {derniere ? CHF.format(n(derniere.flux_activite)) : "—"}
          </div>
          <div className="text-xs text-neutral-500">{derniere ? `dès le ${du(derniere.semaine)}` : ""}</div>
        </div>
        <div className="rounded-xl border border-neutral-200 p-4">
          <div className="text-xs uppercase tracking-wide text-neutral-500">Moyenne 8 semaines</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{CHF.format(moyenne8)}</div>
        </div>
        <div className="rounded-xl border border-neutral-200 p-4">
          <div className="text-xs uppercase tracking-wide text-neutral-500">Cumul 2026</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {derniere ? CHF.format(n(derniere.flux_activite_cumule)) : "—"}
          </div>
        </div>
        <div className={"rounded-xl border p-4 " + (duAuxTiers !== 0 ? "border-amber-300 bg-amber-50" : "border-neutral-200")}>
          <div className="text-xs uppercase tracking-wide text-neutral-500">Dû aux tiers</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{CHF.format(duAuxTiers)}</div>
          <div className="text-xs text-neutral-500">{duAuxTiers !== 0 ? "à reverser" : "tout est reversé"}</div>
        </div>
      </section>

      {aQualifier > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>{CHF.format(aQualifier)}</strong> de sorties ne sont pas encore qualifiées : elles
          ne sont comptées nulle part ci-dessous —{" "}
          <a className="underline" href="/charges">les qualifier</a>.
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-neutral-200">
        <table className="w-full min-w-[56rem] text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-3 py-2">Semaine</th>
              <th className="px-3 py-2 text-right">Encaissé</th>
              <th className="px-3 py-2 text-right">TVA à mettre de côté</th>
              <th className="px-3 py-2 text-right">Charges</th>
              <th className="px-3 py-2 text-right">Praticiennes</th>
              <th className="px-3 py-2 text-right">Flux de l’activité</th>
              <th className="px-3 py-2 text-right">Reçu pour tiers</th>
              <th className="px-3 py-2 text-right">Reversé</th>
              <th className="px-3 py-2 text-right">Privé</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {semaines.map((w) => {
              const flux = n(w.flux_activite);
              return (
                <tr key={w.semaine}>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {w.libelle} <span className="text-neutral-400">· {du(w.semaine)}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{CHF.format(n(w.encaisse))}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-neutral-500">
                    {CHF.format(n(w.tva_a_mettre_de_cote))}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-neutral-500">{CHF.format(n(w.charges))}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-neutral-500">
                    {n(w.praticiennes) ? CHF.format(n(w.praticiennes)) : "—"}
                  </td>
                  <td className={"px-3 py-2 text-right font-medium tabular-nums " +
                        (flux < 0 ? "text-rose-700" : "text-emerald-800")}>
                    {CHF.format(flux)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-neutral-400">
                    {n(w.tiers_recu) ? CHF.format(n(w.tiers_recu)) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-neutral-400">
                    {n(w.tiers_reverse) ? CHF.format(n(w.tiers_reverse)) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-neutral-400">
                    {n(w.prive) ? CHF.format(n(w.prive)) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-700">
        <strong>Comment lire.</strong> Le <strong>flux de l’activité</strong> est l’encaissé, moins la
        TVA à mettre de côté (elle n’est pas à toi), moins les charges et ce que tu verses aux
        praticiennes. Une semaine négative est en rouge. Ce que tu <strong>reçois pour le compte</strong>{" "}
        de Cornelia ou d’Anne (Yoga Nidra, Gratitude) n’est ni ton chiffre d’affaires ni un coût :
        le « dû aux tiers » doit revenir à zéro après chaque décompte du soir. La semaine commence le
        lundi ; l’encaissé est daté du jour du paiement, pas de son arrivée sur la banque.
      </div>
    </main>
  );
}
