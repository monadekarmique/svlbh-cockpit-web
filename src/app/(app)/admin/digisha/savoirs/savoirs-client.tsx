"use client";

// Savoirs de DiGiSha — la partie qui se manipule : parcourir les savoirs des apps, répondre aux termes à apprendre.
import { useMemo, useRef, useState, useTransition } from "react";
import { ajouterAuLexique, exclureTerme, malInterpreteTerme, repondreTerme, type Resultat, type ResultatAjout } from "./actions";
import { gesteEntree, sautDeLigne } from "@/lib/digisha-saisie";
import { morceaux, poserLigneGoogle } from "@/lib/liens";

export type Entree = { cle: string | number; genre?: string; statut?: unknown; [k: string]: unknown };
export type Version = { stade: number; app: string; nom: string; source: string; commit: string; entrees: Entree[] };
export type SavoirApp = { titre: string; description: string; versions: Version[]; memes_cles?: boolean };
/** Un élément d'une série (pose 2026-12-10a) : « Nun » dans « lettres Malachim ». */
export type ElementDeSerie = { element: string; manque?: string | null; fois?: number | null; vu_le?: string | null; de_patrick?: boolean | null };
export type TermeOuvert = {
  id: string; terme: string; manque: string | null; extrait: string | null; fois: number | null; statut: string;
  cree_le: string; vu_le: string | null; proposition: string | null; proposition_source: string | null;
  carte_id: string | null; ou?: string;
  /** Une fiche de SÉRIE porte ses éléments ; nul pour une question ordinaire. */
  elements?: ElementDeSerie[] | null;
};

const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Un texte dont les adresses http(s) sont cliquables (s'ouvrent dans un nouvel onglet). */
export function Texte({ texte }: { texte: string }) {
  return (
    <>
      {morceaux(texte).map((m, i) => m.lien ? (
        <a key={i} href={m.lien} target="_blank" rel="noopener noreferrer"
          className="break-all text-violet-700 underline hover:text-violet-900">{m.texte}</a>
      ) : <span key={i}>{m.texte}</span>)}
    </>
  );
}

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
  return <span className="whitespace-pre-line"><Texte texte={String(v)} /></span>;
}

export type TermeDuLexique = { terme: string; explication: string; appris_le: string | null };

// Le panneau de droite (Patrick, 09.12.2026 : « avoir sur la droite de l'écran la possibilité de filtrer et afficher
// les savoir DiGiSha ») : choisir un savoir, ou le lexique, et filtrer ses entrées pendant qu'on répond à gauche.
export function SavoirsApps({ savoirs, lexique = [] }: { savoirs: Record<string, SavoirApp>; lexique?: TermeDuLexique[] }) {
  const [filtre, setFiltre] = useState("");
  const [choix, setChoix] = useState<string>("tous");
  const f = plat(filtre.trim());
  const ids = Object.keys(savoirs);
  const vus = choix === "tous" ? ids : ids.filter((id) => id === choix);
  const lex = f ? lexique.filter((l) => plat(`${l.terme} ${l.explication}`).includes(f)) : lexique;
  const montrerLexique = choix === "lexique" || (choix === "tous" && !!f);
  const puce = (id: string, libelle: string, n: number) => (
    <button key={id} type="button" onClick={() => setChoix(id)}
      className={`rounded-full px-2.5 py-1 text-xs ring-1 ${choix === id
        ? "bg-violet-700 text-white ring-violet-700" : "bg-white text-neutral-700 ring-neutral-300 hover:bg-neutral-50"}`}>
      {libelle} <span className="opacity-60">{n}</span>
    </button>
  );
  return (
    <div>
      <input value={filtre} onChange={(e) => setFiltre(e.target.value)}
        placeholder="Filtrer (ex. 31, Prāna, NNO, KI-DE-03, Chong Mai)"
        className="mb-2 w-full rounded-lg px-3 py-2 text-sm ring-1 ring-neutral-300" />
      <div className="mb-3 flex flex-wrap gap-1.5">
        {puce("tous", "Tous", ids.length)}
        {ids.map((id) => puce(id, savoirs[id].titre, savoirs[id].versions.reduce((m, v) => m + v.entrees.length, 0)))}
        {lexique.length > 0 && puce("lexique", "Lexique", lexique.length)}
      </div>
      <div className="space-y-3">
        {choix !== "lexique" && vus.map((id) => (
          <Savoir key={id} id={id} s={savoirs[id]} f={f} ouvert={choix !== "tous"} />
        ))}
        {montrerLexique && (
          <details className="rounded-lg ring-1 ring-neutral-200" open>
            <summary className="cursor-pointer px-3 py-2">
              <span className="font-medium">Lexique</span>{" "}
              <span className="text-xs text-neutral-500">{f ? `${lex.length} trouvé(s)` : `${lexique.length} termes`}</span>
            </summary>
            <dl className="divide-y divide-neutral-100 px-3 pb-2 text-sm">
              {lex.slice(0, f ? 80 : 400).map((l, i) => (
                <div key={l.terme + i} className="py-1.5">
                  <dt className="font-medium">{l.terme}</dt>
                  <dd className="whitespace-pre-line text-neutral-700"><Texte texte={l.explication} /></dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </div>
    </div>
  );
}

function Savoir({ id, s, f, ouvert = false }: { id: string; s: SavoirApp; f: string; ouvert?: boolean }) {
  const versions = useMemo(() => s.versions.map((v) => ({
    v,
    trouvees: f ? v.entrees.filter((e) => plat(String(e.cle)).includes(f) || plat(JSON.stringify(e)).includes(f)) : v.entrees,
  })), [s, f]);
  const n = versions.reduce((m, x) => m + x.trouvees.length, 0);
  if (f && n === 0) return null;
  return (
    <details className="rounded-lg ring-1 ring-neutral-200" open={!!f || ouvert}>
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

// « Ajouter au lexique » (Patrick, 10.12.2026 : « oui ajoute ce champ ajouter au lexique ») : un terme que DiGiSha n'a pas
// demandé, et sa définition avec ses mots. Un terme déjà au lexique montre sa définition actuelle : rien n'est remplacé
// avant « Remplacer par ta définition ».
export function AjouterAuLexique() {
  const [terme, setTerme] = useState("");
  const [texte, setTexte] = useState("");
  const [res, setRes] = useState<ResultatAjout | null>(null);
  const [enCours, demarrer] = useTransition();
  const zone = useRef<HTMLTextAreaElement>(null);
  const pret = !enCours && !!terme.trim() && !!texte.trim();
  const envoyer = (remplacer = false) => demarrer(async () => {
    const r = await ajouterAuLexique(terme, texte, remplacer);
    setRes(r);
    if (r.ok) { setTerme(""); setTexte(""); }
  });
  return (
    <div className="mb-3 space-y-2 rounded-lg p-3 text-sm ring-1 ring-violet-200">
      <div className="font-medium">Ajouter au lexique</div>
      <input value={terme} maxLength={120}
        onChange={(e) => { setTerme(e.target.value); setRes(null); }}
        onKeyDown={(e) => {
          // ↩ dans le terme passe à la définition
          if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); zone.current?.focus(); }
        }}
        placeholder="Le terme (ex. Nun, porte GV16, forteresse émotionnelle)"
        className="w-full rounded-lg px-3 py-2 ring-1 ring-neutral-300" />
      <textarea ref={zone} value={texte} rows={4} maxLength={4000}
        onChange={(e) => { setTexte(e.target.value); setRes(null); }}
        onKeyDown={(e) => {
          // la règle de DiGiSha : ↩ ajoute, ⌘↩ (Ctrl+↩, ⌥↩) va à la ligne, ⇧↩ reste le saut du champ
          const geste = gesteEntree({
            key: e.key, metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey,
            isComposing: e.nativeEvent.isComposing, keyCode: e.keyCode,
          });
          if (geste === "natif") return;
          e.preventDefault();
          if (geste === "a-la-ligne") setTexte(sautDeLigne(e.currentTarget));
          else if (pret && !res?.existe) envoyer();
        }}
        placeholder="Ce qu'il veut dire, avec tes mots — ↩ l'ajoute au lexique, ⌘↩ va à la ligne"
        className="w-full rounded-lg px-3 py-2 ring-1 ring-neutral-300" />
      {res?.existe ? (
        <div className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-200">
          <div className="font-medium">« {res.existe.terme} » est déjà au lexique. Sa définition actuelle :</div>
          <div className="mt-1 whitespace-pre-line text-neutral-700"><Texte texte={res.existe.explication} /></div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button disabled={enCours} onClick={() => envoyer(true)}
              className="rounded-lg bg-amber-700 px-3 py-1.5 text-white disabled:opacity-40">Remplacer par ta définition</button>
            <button disabled={enCours} onClick={() => setRes(null)}
              className="rounded-lg px-3 py-1.5 ring-1 ring-neutral-300 disabled:opacity-40">Garder l&apos;actuelle</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button disabled={!pret} onClick={() => envoyer()}
            className="rounded-lg bg-violet-700 px-3 py-1.5 text-white disabled:opacity-40">Ajouter au lexique</button>
          {res ? <span className={res.ok ? "text-emerald-800" : "text-rose-700"}>{res.ok ? "✓ " : ""}{res.message}</span> : null}
        </div>
      )}
    </div>
  );
}

export function TermesAConstruire({ termes, vide = "Aucun terme ouvert." }: { termes: TermeOuvert[]; vide?: string }) {
  const [filtre, setFiltre] = useState("");
  const f = plat(filtre.trim());
  const texteDe = (t: TermeOuvert) =>
    `${t.terme} ${t.manque ?? ""} ${t.extrait ?? ""} ${(t.elements ?? []).map((e) => `${e.element} ${e.manque ?? ""}`).join(" ")}`;
  const vus = f ? termes.filter((t) => plat(texteDe(t)).includes(f)) : termes;
  if (termes.length === 0) return <p className="text-sm text-neutral-500">{vide}</p>;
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
  const zone = useRef<HTMLTextAreaElement>(null);
  // 🔎 : un lien de recherche Google sur le texte sélectionné (ou, sans sélection, sur le terme), posé au curseur
  const poserGoogle = () => {
    const z = zone.current;
    const debut = z?.selectionStart ?? texte.length, fin = z?.selectionEnd ?? texte.length;
    const r = poserLigneGoogle(texte, debut, fin, texte.slice(debut, fin).trim() || t.terme);
    setTexte(r.texte);
    requestAnimationFrame(() => { z?.focus(); z?.setSelectionRange(r.curseur, r.curseur); });
  };
  const [res, setRes] = useState<Resultat | null>(null);
  const [enCours, demarrer] = useTransition();
  const agir = (geste: () => Promise<Resultat>) => demarrer(async () => setRes(await geste()));
  const ferme = res?.ok === true;
  // Une série : une table à remplir une fois ; ses éléments sont listés, le plus rencontré d'abord.
  const serie = Array.isArray(t.elements) ? [...t.elements].sort((a, b) => (b.fois ?? 1) - (a.fois ?? 1)) : null;
  const compte = t.statut === "releve" ? "vu" : "demandé";
  return (
    <li className={`rounded-lg p-3 text-sm ring-1 ${ferme ? "bg-emerald-50 ring-emerald-200" : serie ? "bg-violet-50/50 ring-violet-200" : "ring-neutral-200"}`}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold">{t.terme}</span>
        <span className="text-xs text-neutral-500">
          {serie ? `série · ${serie.length} élément${serie.length > 1 ? "s" : ""} · ` : ""}
          {compte} {t.fois ?? 1} fois · {t.ou} · depuis le {new Date(t.cree_le).toLocaleDateString("fr-CH")}
        </span>
      </div>
      {serie ? (
        <ul className="mt-2 space-y-1">
          {serie.map((e) => (
            <li key={e.element} className="text-neutral-700">
              <span className="font-medium">{e.element}</span>
              {(e.fois ?? 1) > 1 ? <span className="text-xs text-neutral-500"> · {e.fois} fois</span> : null}
              {e.manque ? <span className="text-neutral-600"> — {e.manque}</span> : null}
            </li>
          ))}
        </ul>
      ) : t.manque ? <div className="mt-1 text-neutral-700">Ce qui lui manque : {t.manque}</div> : null}
      {t.extrait ? (
        <details className="mt-1">
          <summary className="cursor-pointer text-xs text-neutral-500">L&apos;échange où c&apos;est venu</summary>
          <div className="mt-1 whitespace-pre-line rounded bg-neutral-50 p-2 text-xs text-neutral-700">{t.extrait}</div>
        </details>
      ) : null}
      {t.proposition ? (
        // 10.12.2026 : le texte proposé ne vient plus seulement des fils (les tables de série sont préremplies depuis le lexique)
        <div className="mt-1 text-xs text-neutral-500">Le texte proposé vient de : {t.proposition_source ?? "—"}</div>
      ) : null}
      {ferme ? (
        <div className="mt-2 text-emerald-800">✓ {res?.message}</div>
      ) : (
        <div className="mt-2 space-y-2">
          <textarea ref={zone} value={texte} onChange={(e) => setTexte(e.target.value)} rows={4} maxLength={4000}
            onKeyDown={(e) => {
              // la règle de DiGiSha : ↩ apprend, ⌘↩ (Ctrl+↩, ⌥↩) va à la ligne, ⇧↩ reste le saut du champ
              const geste = gesteEntree({
                key: e.key, metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey,
                isComposing: e.nativeEvent.isComposing, keyCode: e.keyCode,
              });
              if (geste === "natif") return;
              e.preventDefault();
              if (geste === "a-la-ligne") setTexte(sautDeLigne(e.currentTarget));
              else if (!enCours && texte.trim()) agir(() => repondreTerme(t.id, texte));
            }}
            placeholder={serie
              ? `La table de « ${t.terme} », avec tes mots : un élément par ligne (⌘↩ va à la ligne) — ↩ l'apprend à DiGiSha`
              : `Ce qu'est « ${t.terme} », avec tes mots — ↩ l'apprend à DiGiSha, ⌘↩ va à la ligne`}
            className="w-full rounded-lg px-3 py-2 ring-1 ring-neutral-300" />
          <div className="flex flex-wrap gap-2">
            <button disabled={enCours || !texte.trim()} onClick={() => agir(() => repondreTerme(t.id, texte))}
              className="rounded-lg bg-violet-700 px-3 py-1.5 text-white disabled:opacity-40">Apprendre à DiGiSha</button>
            <button type="button" disabled={enCours} onClick={poserGoogle}
              title="Pose au curseur un lien de recherche Google sur le texte sélectionné, ou sur le terme"
              className="rounded-lg px-3 py-1.5 ring-1 ring-neutral-300 disabled:opacity-40">🔎 Lien Google</button>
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
