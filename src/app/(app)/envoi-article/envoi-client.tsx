"use client";

// L'écran d'envoi (carte 8bf8cb45). Patrick voit le texte exact avant d'envoyer ; l'envoi se confirme d'un second clic.

import { useState } from "react";
import { envoyerArticle, type ResultatEnvoi } from "./actions";

export type Ligne = { svlbh_id: string; nom: string; stx: string; finNumero: string | null };
type ArticleVue = { slug: string; titre: string; surPriv: boolean; message: string };

export function EnvoiArticleClient({ articles, lignes, pontParDefaut }: {
  articles: ArticleVue[]; lignes: Ligne[]; pontParDefaut: string;
}) {
  const [slug, setSlug] = useState(articles[0]?.slug ?? "");
  const [coches, setCoches] = useState<string[]>([]);
  const [ponts, setPonts] = useState<Record<string, string>>({});
  const [arme, setArme] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [resultats, setResultats] = useState<ResultatEnvoi[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const article = articles.find((a) => a.slug === slug);
  const joignables = lignes.filter((l) => l.finNumero);
  const choisies = coches.filter((id) => joignables.some((l) => l.svlbh_id === id));
  const pontDe = (id: string) => ponts[id] ?? pontParDefaut;
  const peutEnvoyer = !!article?.surPriv && choisies.length > 0 && !enCours;

  const basculer = (id: string) => { setArme(false); setCoches((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id])); };
  const toutes = () => { setArme(false); setCoches(choisies.length === joignables.length ? [] : joignables.map((l) => l.svlbh_id)); };

  async function envoyer() {
    if (!arme) { setArme(true); return; }
    setArme(false); setEnCours(true); setErreur(null); setResultats(null);
    try {
      const r = await envoyerArticle(slug, choisies.map((id) => ({ svlbh_id: id, pont: pontDe(id) })));
      if (r.error) setErreur(r.error);
      setResultats(r.resultats);
      if (r.resultats.length) setCoches([]);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Article</h2>
        {articles.map((a) => (
          <label key={a.slug} className="flex items-start gap-2 rounded border border-neutral-200 p-3">
            <input type="radio" name="article" checked={slug === a.slug} onChange={() => { setSlug(a.slug); setArme(false); }} className="mt-1" />
            <span>
              <span className="font-medium">{a.titre}</span>
              {!a.surPriv && <span className="ml-2 text-xs text-amber-700">pas encore publié sur priv — envoi fermé</span>}
            </span>
          </label>
        ))}
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Apprenantes ST3+ actives</h2>
          {joignables.length > 0 && (
            <button type="button" onClick={toutes} className="text-sm text-blue-700 underline">
              {choisies.length === joignables.length ? "Aucune" : "Toutes"}
            </button>
          )}
        </div>
        <ul className="divide-y divide-neutral-200 rounded border border-neutral-200">
          {lignes.map((l) => (
            <li key={l.svlbh_id} className="flex items-center gap-3 p-3">
              <input type="checkbox" disabled={!l.finNumero} checked={coches.includes(l.svlbh_id)} onChange={() => basculer(l.svlbh_id)} />
              <span className="flex-1">
                <span className="font-medium">{l.nom}</span> <span className="text-xs text-neutral-500">{l.stx}</span>
                <span className="ml-2 text-xs text-neutral-500">{l.finNumero ?? "sans numéro en base"}</span>
              </span>
              <select value={pontDe(l.svlbh_id)} disabled={!l.finNumero}
                onChange={(e) => { setArme(false); setPonts((p) => ({ ...p, [l.svlbh_id]: e.target.value })); }}
                className="rounded border border-neutral-300 px-2 py-1 text-sm">
                <option value="z3">z3</option>
                <option value="z4">z4</option>
              </select>
            </li>
          ))}
          {!lignes.length && <li className="p-3 text-sm text-neutral-500">Aucune apprenante ST3+ active.</li>}
        </ul>
      </section>

      {article && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Texte exact du message</h2>
          <p className="whitespace-pre-wrap break-words rounded bg-neutral-50 p-3 font-mono text-sm">{article.message}</p>
          <p className="text-xs text-neutral-500">Notification : « Envoyé par ton mentor » — {article.titre}</p>
        </section>
      )}

      <button type="button" onClick={envoyer} disabled={!peutEnvoyer}
        className={`rounded px-4 py-2 font-medium text-white ${peutEnvoyer ? (arme ? "bg-red-700" : "bg-neutral-900") : "bg-neutral-400"}`}>
        {enCours ? "Envoi…" : arme ? `Confirmer l'envoi à ${choisies.length} ?` : `Envoyer à ${choisies.length}`}
      </button>

      {erreur && <p className="text-sm text-red-700">{erreur}</p>}
      {resultats && resultats.length > 0 && (
        <ul className="space-y-1 text-sm">
          {resultats.map((r) => (
            <li key={r.svlbh_id}>
              <span className="font-medium">{r.nom}</span> —{" "}
              <span className={r.whatsapp.ok ? "text-green-700" : "text-red-700"}>WhatsApp : {r.whatsapp.detail}</span>
              {r.push && <span className={r.push.ok ? "text-green-700" : "text-amber-700"}> · {r.push.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
