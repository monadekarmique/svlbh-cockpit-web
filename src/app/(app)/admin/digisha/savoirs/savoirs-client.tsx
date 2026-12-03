"use client";

// Savoirs de DiGiSha — la partie qui se manipule : parcourir les savoirs des apps, répondre aux termes à apprendre.
import { useMemo, useState, useTransition } from "react";
import { exclureTerme, malInterpreteTerme, repondreTerme, type Resultat } from "./actions";

export type Entree = { cle: string | number; genre?: string; statut?: unknown; [k: string]: unknown };
export type Version = { stade: number; app: string; nom: string; source: string; commit: string; entrees: Entree[] };
export type SavoirApp = { titre: string; description: string; versions: Version[]; memes_cles?: boolean };
export type TermeOuvert = {
  id: string; terme: string; manque: string | null; extrait: string | null; fois: number | null; statut: string;
  cree_le: string; vu_le: string | null; proposition: string | null; proposition_source: string | null;
  carte_id: string | null; ou?: string;
};

const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function Valeur({ v }: { v: unknown }) {
  if (v === null || v === undefined) return <span className="text-neutral-400">—</span>;
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== "object" || x === null)) return <span>{v.join(" · ")}</span>;
    return <ul className="list-disc pl-4">{v.map((x, i) => <li key={i}><Valeur v={x} /></li>)}</ul>;
  }
  if (typeof v === "object") {
    return (
      <dl className="grid grid-cols-[auto_1fr] gap-x-2">
        {Object.entries(v as Record<string, unknown>).map(([k, x]) => (
          <div key={k} className="contents"><dt className="text-neutral-500">{k}</dt><dd><Valeur v={x} /></dd></div>
        ))}
      </dl>
    );
  }
  return <span className="whitespace-pre-line">{String(v)}</span>;
}

export function SavoirsApps({ savoirs }: { savoirs: Record<string, SavoirApp> }) {
  const [filtre, setFiltre] = useState("");
  const f = plat(filtre.trim());
  return (
    <div>
      <input value={filtre} onChange={(e) => setFiltre(e.target.value)}
        placeholder="Filtrer les entrées (ex. 31, Prāna, NNO, KI-DE-03, Chong Mai)"
        className="mb-3 w-full rounded-lg px-3 py-2 text-sm ring-1 ring-neutral-300" />
      <div className="space-y-3">
        {Object.entries(savoirs).map(([id, s]) => (
          <Savoir key={id} id={id} s={s} f={f} />
        ))}
      </div>
    </div>
  );
}

function Savoir({ id, s, f }: { id: string; s: SavoirApp; f: string }) {
  const versions = useMemo(() => s.versions.map((v) => ({
    v,
    trouvees: f ? v.entrees.filter((e) => plat(String(e.cle)).includes(f) || plat(JSON.stringify(e)).includes(f)) : v.entrees,
  })), [s, f]);
  const n = versions.reduce((m, x) => m + x.trouvees.length, 0);
  if (f && n === 0) return null;
  return (
    <details className="rounded-lg ring-1 ring-neutral-200" open={!!f}>
      <summary className="cursor-pointer px-3 py-2">
        <span className="font-medium">{s.titre}</span>{" "}
        <span className="text-xs text-neutral-500">
          {id} · {s.versions.map((v) => `ST${v.stade}+ ${v.entrees.length}`).join(" · ")}{f ? ` — ${n} trouvée(s)` : ""}
        </span>
      </summary>
      <div className="space-y-3 px-3 pb-3 text-sm">
        <p className="text-neutral-600">{s.description}</p>
        {versions.map(({ v, trouvees }) => trouvees.length > 0 && (
          <div key={v.nom + v.stade}>
            <div className="mb-1 text-xs text-neutral-500">
              <span className="rounded bg-violet-100 px-1.5 py-0.5 font-medium text-violet-900">ST{v.stade}+</span>{" "}
              {v.nom} — {v.app} · <code>{v.source}</code> {v.commit}
            </div>
            <div className="divide-y divide-neutral-100 rounded ring-1 ring-neutral-100">
              {trouvees.slice(0, f ? 60 : 400).map((e, i) => (
                <details key={String(e.cle) + i} className="px-2 py-1">
                  <summary className="cursor-pointer">
                    {String(e.cle)}{e.genre ? <span className="text-xs text-neutral-400"> · {String(e.genre)}</span> : null}
                    {typeof e.statut === "string" ? <span className="ml-1 text-xs text-amber-700">· à valider</span> : null}
                  </summary>
                  <div className="py-1 text-xs"><Valeur v={Object.fromEntries(Object.entries(e).filter(([k]) => k !== "cle"))} /></div>
                </details>
              ))}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

export function TermesAConstruire({ termes }: { termes: TermeOuvert[] }) {
  const [filtre, setFiltre] = useState("");
  const f = plat(filtre.trim());
  const vus = f ? termes.filter((t) => plat(`${t.terme} ${t.manque ?? ""} ${t.extrait ?? ""}`).includes(f)) : termes;
  if (termes.length === 0) return <p className="text-sm text-neutral-500">Aucun terme ouvert.</p>;
  return (
    <div>
      <input value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Filtrer les termes"
        className="mb-3 w-full rounded-lg px-3 py-2 text-sm ring-1 ring-neutral-300" />
      <ul className="space-y-2">
        {vus.map((t) => <Terme key={t.id} t={t} />)}
      </ul>
    </div>
  );
}

function Terme({ t }: { t: TermeOuvert }) {
  const [texte, setTexte] = useState(t.proposition ?? "");
  const [res, setRes] = useState<Resultat | null>(null);
  const [enCours, demarrer] = useTransition();
  const agir = (geste: () => Promise<Resultat>) => demarrer(async () => setRes(await geste()));
  const ferme = res?.ok === true;
  return (
    <li className={`rounded-lg p-3 text-sm ring-1 ${ferme ? "bg-emerald-50 ring-emerald-200" : "ring-neutral-200"}`}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold">{t.terme}</span>
        <span className="text-xs text-neutral-500">
          demandé {t.fois ?? 1} fois · {t.ou} · depuis le {new Date(t.cree_le).toLocaleDateString("fr-CH")}
        </span>
      </div>
      {t.manque ? <div className="mt-1 text-neutral-700">Ce qui lui manque : {t.manque}</div> : null}
      {t.extrait ? (
        <details className="mt-1">
          <summary className="cursor-pointer text-xs text-neutral-500">L&apos;échange où c&apos;est venu</summary>
          <div className="mt-1 whitespace-pre-line rounded bg-neutral-50 p-2 text-xs text-neutral-700">{t.extrait}</div>
        </details>
      ) : null}
      {t.proposition ? (
        <div className="mt-1 text-xs text-neutral-500">Tes mots retrouvés dans les fils : {t.proposition_source ?? "—"}</div>
      ) : null}
      {ferme ? (
        <div className="mt-2 text-emerald-800">✓ {res?.message}</div>
      ) : (
        <div className="mt-2 space-y-2">
          <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={2} maxLength={4000}
            placeholder={`Ce qu'est « ${t.terme} », avec tes mots`}
            className="w-full rounded-lg px-3 py-2 ring-1 ring-neutral-300" />
          <div className="flex flex-wrap gap-2">
            <button disabled={enCours || !texte.trim()} onClick={() => agir(() => repondreTerme(t.id, texte))}
              className="rounded-lg bg-violet-700 px-3 py-1.5 text-white disabled:opacity-40">Apprendre à DiGiSha</button>
            <button disabled={enCours} onClick={() => agir(() => exclureTerme(t.id))}
              className="rounded-lg px-3 py-1.5 ring-1 ring-neutral-300 disabled:opacity-40">Terme exclu</button>
            <button disabled={enCours} onClick={() => agir(() => malInterpreteTerme(t.id))}
              className="rounded-lg px-3 py-1.5 ring-1 ring-neutral-300 disabled:opacity-40">Mauvaise interprétation</button>
          </div>
          {res && !res.ok ? <div className="text-rose-700">{res.message}</div> : null}
        </div>
      )}
    </li>
  );
}
