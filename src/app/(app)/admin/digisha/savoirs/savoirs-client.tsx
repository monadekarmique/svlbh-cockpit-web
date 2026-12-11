"use client";

// Savoirs de DiGiSha — la partie qui se manipule.
// 10.12.2026 — Patrick : « la page est d'une experience utilsiateur médiocre - comment peux-tu améliorer cela ? », puis
// « oui » à : des onglets au lieu d'une page de 11 écrans ; une question à la fois (↩ apprend et ouvre la suivante) ;
// « Ajouter au lexique » en haut de l'onglet Lexique, qui dit pendant la frappe si le terme existe ; le lexique filtrable,
// chaque terme modifiable sur place ; le panneau de droite gardé (sa demande du 09.12) et réparé.
// 11.12.2026 — Patrick : « il te faut me modifier cette limite à 5500 caractères », puis « je veux que le nombre de caractère
// soient affiché dans la fenêtre et la date » : sous chaque définition qu'il écrit, le compte et la limite ; sur chaque
// définition du lexique, son nombre de caractères, sa date et son heure. Plus de maxLength : le navigateur coupait sans
// rien dire un texte collé trop long ; la page dit « N de trop » et n'envoie pas.
import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ajouterAuLexique, exclureTerme, malInterpreteTerme, repondreTerme, type Resultat, type ResultatAjout } from "./actions";
import { gesteEntree, sautDeLigne } from "@/lib/digisha-saisie";
import { morceaux, poserLigneGoogle } from "@/lib/liens";
import { cleLarge, compte, effetPrevu, longueur, TERME_MAX, TEXTE_MAX, type LigneDuLexique } from "@/lib/digisha-cle";
import { dateEtHeure, genreDuLexique, nombre, ONGLETS, suivante, type Onglet } from "@/lib/digisha-savoirs-page";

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
export type TermeDuLexique = { terme: string; explication: string; appris_le: string | null };

const plat = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const jour = (s: string | null) =>
  s ? new Date(s).toLocaleDateString("fr-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "2-digit" }) : "—";
const CHAMP = "w-full rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-violet-400";
const PETIT_BOUTON = "rounded-md px-2 py-1 text-xs text-neutral-600 ring-1 ring-neutral-300 hover:bg-neutral-50 disabled:opacity-40";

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

/** Le nombre de caractères de la définition en cours et la limite de la base (11.12.2026) ; orange à 90 %, rouge au-delà. */
function Compteur({ texte }: { texte: string }) {
  const c = compte(texte);
  const couleur = c.trop ? "font-medium text-rose-700" : c.presque ? "text-amber-700" : "text-neutral-500";
  return (
    <span className={`text-xs tabular-nums ${couleur}`}>
      {nombre(c.n)} / {nombre(TEXTE_MAX)} caractères{c.trop ? ` — ${nombre(c.trop)} de trop` : ""}
    </span>
  );
}

/** Ce qu'une définition du lexique porte : son nombre de caractères, sa date et son heure (11.12.2026). */
const mesure = (texte: string | null | undefined, le: string | null | undefined) =>
  `${nombre(longueur(texte ?? ""))} caractères · ${dateEtHeure(le)}`;

/** La touche Entrée d'une zone de texte : la règle de DiGiSha (↩ agit, ⌘↩ Ctrl+↩ ⌥↩ vont à la ligne, ⇧↩ reste au champ). */
function surEntree(e: KeyboardEvent<HTMLTextAreaElement>, setTexte: (t: string) => void, agir: () => void) {
  const geste = gesteEntree({
    key: e.key, metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey,
    isComposing: e.nativeEvent.isComposing, keyCode: e.keyCode,
  });
  if (geste === "natif") return;
  e.preventDefault();
  if (geste === "a-la-ligne") setTexte(sautDeLigne(e.currentTarget));
  else agir();
}

// ── Les onglets ─────────────────────────────────────────────────────────────────────────────────────────────────────

const LIBELLES: Record<Onglet, string> = {
  apprendre: "À apprendre", lexique: "Lexique", valider: "À valider", fiches: "Fiches du savoir",
};

/** Les quatre onglets ; l'adresse garde l'onglet ouvert (?onglet=…), un rechargement y revient. */
export function Onglets({ initial, comptes, panneaux }: {
  initial: Onglet; comptes: Record<Onglet, string>; panneaux: Record<Onglet, ReactNode>;
}) {
  const [actif, setActif] = useState<Onglet>(initial);
  const choisir = (o: Onglet) => {
    setActif(o);
    const p = new URLSearchParams(window.location.search);
    p.set("onglet", o);
    window.history.replaceState(null, "", `?${p.toString()}`);
  };
  return (
    <div>
      <div role="tablist" aria-label="Savoirs de DiGiSha" className="mb-5 flex flex-wrap gap-1 border-b border-neutral-200">
        {ONGLETS.map((o) => (
          <button key={o} type="button" role="tab" aria-selected={actif === o} onClick={() => choisir(o)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${actif === o
              ? "border-violet-700 text-violet-800" : "border-transparent text-neutral-600 hover:text-neutral-900"}`}>
            {LIBELLES[o]}{" "}
            <span className={`ml-1 rounded-full px-2 py-0.5 text-xs tabular-nums ${actif === o ? "bg-violet-100 text-violet-800" : "bg-neutral-100 text-neutral-600"}`}>
              {comptes[o]}
            </span>
          </button>
        ))}
      </div>
      {ONGLETS.map((o) => <div key={o} role="tabpanel" hidden={actif !== o}>{panneaux[o]}</div>)}
    </div>
  );
}

// ── À apprendre : une question à la fois ────────────────────────────────────────────────────────────────────────────

type Fait = { id: string; terme: string; message: string };

export function AApprendre({ termes, releve, bilan }: { termes: TermeOuvert[]; releve: TermeOuvert[]; bilan: string }) {
  const [filtre, setFiltre] = useState("");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [faits, setFaits] = useState<Fait[]>([]);
  const f = plat(filtre.trim());
  const faitsIds = useMemo(() => new Set(faits.map((x) => x.id)), [faits]);
  const texteDe = (t: TermeOuvert) =>
    `${t.terme} ${t.manque ?? ""} ${t.extrait ?? ""} ${(t.elements ?? []).map((e) => `${e.element} ${e.manque ?? ""}`).join(" ")}`;
  const garder = (l: TermeOuvert[]) => l.filter((t) => !faitsIds.has(t.id) && (!f || plat(texteDe(t)).includes(f)));
  const questions = garder(termes);
  const releves = garder(releve);
  // la suivante se cherche dans la liste du terme répondu : la dernière question n'ouvre pas le relevé
  const fini = (t: TermeOuvert, liste: TermeOuvert[], message: string) => {
    setFaits((x) => [...x, { id: t.id, terme: t.terme, message }]);
    setOuvert(suivante(liste.map((x) => x.id), faitsIds, t.id));
  };
  const ligne = (t: TermeOuvert, liste: TermeOuvert[]) => (
    <Question key={t.id} t={t} ouvert={ouvert === t.id}
      onBascule={() => setOuvert(ouvert === t.id ? null : t.id)} onFini={(m) => fini(t, liste, m)} />
  );
  const releveOuvert = (!!f && releves.length > 0) || releves.some((t) => t.id === ouvert);
  return (
    <div>
      <p className="mb-3 text-sm text-neutral-500">
        Le plus demandé d&apos;abord. Clique sur une question : ↩ l&apos;apprend à DiGiSha et ouvre la suivante, ⌘↩ va à la
        ligne. {bilan}
      </p>
      <input value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Filtrer les questions et le relevé"
        className={`mb-3 ${CHAMP}`} />
      {faits.length > 0 && (
        <ul className="mb-3 space-y-1 text-sm">
          {faits.map((x) => (
            <li key={x.id} className="rounded-lg bg-emerald-50 px-3 py-1.5 text-emerald-900 ring-1 ring-emerald-200">
              ✓ <span className="font-medium">{x.terme}</span> — {x.message}
            </li>
          ))}
        </ul>
      )}
      {questions.length === 0 ? (
        <p className="text-sm text-neutral-500">{f ? "Aucune question pour ce filtre." : "Aucune question ouverte."}</p>
      ) : (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-lg bg-white ring-1 ring-neutral-200">
          {questions.map((t) => ligne(t, questions))}
        </ul>
      )}
      <details className="mt-6" open={releveOuvert}>
        <summary className="cursor-pointer text-sm font-semibold">
          Relevé de tes séances — {releve.filter((t) => !faitsIds.has(t.id)).length} terme(s) que tu emploies et que DiGiSha
          ne connaît pas
        </summary>
        <p className="mb-2 mt-1 text-sm text-neutral-500">
          Comptés, pas demandés. Tu peux en définir un quand tu veux ; il devient une question le jour où une autre
          personne en a besoin.
        </p>
        {releves.length === 0 ? <p className="text-sm text-neutral-500">Rien au relevé.</p> : (
          <ul className="divide-y divide-neutral-200 overflow-hidden rounded-lg bg-white ring-1 ring-neutral-200">
            {releves.map((t) => ligne(t, releves))}
          </ul>
        )}
      </details>
    </div>
  );
}

function Question({ t, ouvert, onBascule, onFini }: {
  t: TermeOuvert; ouvert: boolean; onBascule: () => void; onFini: (message: string) => void;
}) {
  const [texte, setTexte] = useState(t.proposition ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const zone = useRef<HTMLTextAreaElement>(null);
  const li = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    li.current?.scrollIntoView({ block: "nearest" });
    zone.current?.focus();
  }, [ouvert]);
  const agir = (geste: () => Promise<Resultat>) => demarrer(async () => {
    setErreur(null);
    const r = await geste();
    if (r.ok) onFini(r.message); else setErreur(r.message);
  });
  const trop = compte(texte).trop > 0;
  const apprendre = () => { if (!enCours && texte.trim() && !trop) agir(() => repondreTerme(t.id, texte)); };
  // 🔎 : un lien de recherche Google sur le texte sélectionné (ou, sans sélection, sur le terme), posé au curseur
  const poserGoogle = () => {
    const z = zone.current;
    const debut = z?.selectionStart ?? texte.length, fin = z?.selectionEnd ?? texte.length;
    const r = poserLigneGoogle(texte, debut, fin, texte.slice(debut, fin).trim() || t.terme);
    setTexte(r.texte);
    requestAnimationFrame(() => { z?.focus(); z?.setSelectionRange(r.curseur, r.curseur); });
  };
  // Une série : une table à remplir une fois ; ses éléments sont listés, le plus rencontré d'abord.
  const serie = Array.isArray(t.elements) ? [...t.elements].sort((a, b) => (b.fois ?? 1) - (a.fois ?? 1)) : null;
  const meta = [
    serie ? `série · ${serie.length} élément${serie.length > 1 ? "s" : ""}` : `${t.statut === "releve" ? "vu" : "demandé"} ${t.fois ?? 1} fois`,
    t.statut === "posee" || t.statut === "fils" ? t.ou : null,
    `depuis le ${jour(t.cree_le)}`,
  ].filter(Boolean).join(" · ");
  return (
    <li ref={li} className={ouvert ? "bg-violet-50/50" : ""}>
      <button type="button" onClick={onBascule} aria-expanded={ouvert}
        className="flex w-full items-baseline gap-2 px-3 py-2.5 text-left hover:bg-neutral-50">
        <span className="w-3 shrink-0 text-xs text-neutral-400">{ouvert ? "▾" : "▸"}</span>
        <span className="min-w-0 flex-1">
          <span className="font-medium">{t.terme}</span>
          {!ouvert && !serie && t.manque ? <span className="block truncate text-xs text-neutral-500">{t.manque}</span> : null}
        </span>
        <span className="shrink-0 text-xs text-neutral-500">{meta}</span>
      </button>
      {ouvert && (
        <div className="space-y-2 px-3 pb-3 pl-8 text-sm">
          {serie ? (
            <ul className="space-y-0.5">
              {serie.map((e) => (
                <li key={e.element} className="text-neutral-700">
                  <span className="font-medium">{e.element}</span>
                  {(e.fois ?? 1) > 1 ? <span className="text-xs text-neutral-500"> · {e.fois} fois</span> : null}
                  {e.manque ? <span className="text-neutral-600"> — {e.manque}</span> : null}
                </li>
              ))}
            </ul>
          ) : t.manque ? <div className="text-neutral-700">Ce qui lui manque : {t.manque}</div> : null}
          {t.extrait ? (
            <details>
              <summary className="cursor-pointer text-xs text-neutral-500">L&apos;échange où c&apos;est venu</summary>
              <div className="mt-1 whitespace-pre-line rounded bg-white p-2 text-xs text-neutral-700 ring-1 ring-neutral-200">{t.extrait}</div>
            </details>
          ) : null}
          {t.proposition ? (
            // 10.12.2026 : le texte proposé ne vient plus seulement des fils (les tables de série sont préremplies depuis le lexique)
            <div className="text-xs text-neutral-500">Le texte proposé vient de : {t.proposition_source ?? "—"}</div>
          ) : null}
          <textarea ref={zone} value={texte} onChange={(e) => setTexte(e.target.value)} rows={serie ? 8 : 4}
            onKeyDown={(e) => surEntree(e, setTexte, apprendre)}
            placeholder={serie
              ? `La table de « ${t.terme} », avec tes mots : un élément par ligne (⌘↩ va à la ligne) — ↩ l'apprend à DiGiSha`
              : `Ce qu'est « ${t.terme} », avec tes mots — ↩ l'apprend à DiGiSha, ⌘↩ va à la ligne`}
            className={CHAMP} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={enCours || !texte.trim() || trop} onClick={apprendre}
              className="rounded-lg bg-violet-700 px-3 py-1.5 text-white disabled:opacity-40">
              {enCours ? "J'apprends…" : "Apprendre à DiGiSha"}
            </button>
            <Compteur texte={texte} />
            <span className="ml-auto flex flex-wrap gap-1.5">
              <button type="button" disabled={enCours} onClick={poserGoogle} className={PETIT_BOUTON}
                title="Pose au curseur un lien de recherche Google sur le texte sélectionné, ou sur le terme">🔎 Lien Google</button>
              <button type="button" disabled={enCours} onClick={() => agir(() => exclureTerme(t.id))} className={PETIT_BOUTON}
                title="Ce n'est pas un terme à expliquer : DiGiSha ne le relève plus">Terme exclu</button>
              <button type="button" disabled={enCours} onClick={() => agir(() => malInterpreteTerme(t.id))} className={PETIT_BOUTON}
                title="DiGiSha a mal lu ce que la personne voulait dire">Mauvaise interprétation</button>
            </span>
          </div>
          {erreur ? <div className="text-rose-700">{erreur}</div> : null}
        </div>
      )}
    </li>
  );
}

// ── Lexique : ajouter en haut, puis la liste filtrable ──────────────────────────────────────────────────────────────

export function LexiqueOnglet({ lexique, ouverts }: { lexique: TermeDuLexique[]; ouverts: { terme: string; statut: string }[] }) {
  return (
    <div>
      <AjouterAuLexique lexique={lexique} ouverts={ouverts} />
      <ListeLexique lexique={lexique} />
    </div>
  );
}

// « Ajouter au lexique » (Patrick, 10.12.2026 : « oui ajoute ce champ ajouter au lexique ») : un terme que DiGiSha n'a pas
// demandé, et sa définition avec ses mots. Pendant la frappe, la page dit ce que la base fera de ce terme (même clé que
// digisha_terme_cle_large) ; un terme déjà défini n'est remplacé que par le bouton « Remplacer la définition ».
// Le serveur relit la base avant d'écrire : s'il trouve une définition que la page n'avait pas, il la montre et attend.
export function AjouterAuLexique({ lexique, ouverts }: { lexique: TermeDuLexique[]; ouverts: { terme: string; statut: string }[] }) {
  const [terme, setTerme] = useState("");
  const [texte, setTexte] = useState("");
  const [res, setRes] = useState<ResultatAjout | null>(null);
  const [enCours, demarrer] = useTransition();
  const zone = useRef<HTMLTextAreaElement>(null);
  const lignes = useMemo<LigneDuLexique[]>(() => [
    ...ouverts.map((o) => ({ terme: o.terme, statut: o.statut, reponse: null, repondu_le: null })),
    ...lexique.filter((l) => genreDuLexique(l.explication) === "definition")
      .map((l) => ({ terme: l.terme, statut: "apprise", reponse: l.explication, repondu_le: l.appris_le })),
  ], [lexique, ouverts]);
  const prevu = terme.trim() && cleLarge(terme) ? effetPrevu(terme, lignes) : null;
  const autre = prevu?.effet === "nouveau"
    ? lexique.find((l) => genreDuLexique(l.explication) !== "definition" && cleLarge(l.terme) === cleLarge(terme)) : undefined;
  const remplace = prevu?.effet === "remplace";
  const pret = !enCours && !!terme.trim() && !!texte.trim() && !compte(texte).trop;
  const envoyer = (remplacer: boolean) => demarrer(async () => {
    const r = await ajouterAuLexique(terme, texte, remplacer);
    setRes(r);
    if (r.ok) { setTerme(""); setTexte(""); }
  });
  return (
    <div className="space-y-2 rounded-xl bg-white p-4 text-sm ring-1 ring-violet-200">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold">Ajouter au lexique</h3>
        <span className="text-xs text-neutral-500">DiGiSha le lit au plus tard 5 minutes après</span>
      </div>
      <input value={terme} maxLength={TERME_MAX}
        onChange={(e) => { setTerme(e.target.value); setRes(null); }}
        onKeyDown={(e) => {
          // ↩ dans le terme passe à la définition
          if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); zone.current?.focus(); }
        }}
        placeholder="Le terme (ex. Nun, porte GV16, forteresse émotionnelle)" className={CHAMP} />
      {prevu?.effet === "repond" ? (
        <div className="text-xs text-violet-800">Une question ouverte porte ce terme (« {prevu.question} ») : ta définition y répondra.</div>
      ) : remplace ? (
        <div className="rounded-lg bg-amber-50 p-2 text-xs ring-1 ring-amber-200">
          <div className="font-medium text-amber-900">
            « {prevu.ancien.terme} » est déjà au lexique ({mesure(prevu.ancien.reponse, prevu.ancien.repondu_le)}). Sa définition actuelle :
          </div>
          <div className="mt-1 max-h-32 overflow-y-auto whitespace-pre-line text-neutral-700"><Texte texte={prevu.ancien.reponse ?? ""} /></div>
        </div>
      ) : autre ? (
        <div className="text-xs text-neutral-600">
          {genreDuLexique(autre.explication) === "exclu"
            ? "Tu avais exclu ce terme : le définir le fait revenir au lexique."
            : "DiGiSha l'avait mal interprété : ta définition s'ajoute au lexique."}
        </div>
      ) : prevu ? <div className="text-xs text-neutral-500">Terme nouveau.</div> : null}
      <textarea ref={zone} value={texte} rows={4}
        onChange={(e) => { setTexte(e.target.value); setRes(null); }}
        onKeyDown={(e) => surEntree(e, setTexte, () => { if (pret && !res?.existe && !remplace) envoyer(false); })}
        placeholder={remplace
          ? "Ta nouvelle définition — elle remplace l'actuelle par le bouton « Remplacer la définition »"
          : "Ce qu'il veut dire, avec tes mots — ↩ l'ajoute au lexique, ⌘↩ va à la ligne"}
        className={CHAMP} />
      {res?.existe ? (
        <div className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-200">
          <div className="font-medium">
            « {res.existe.terme} » est déjà au lexique ({mesure(res.existe.explication, res.existe.le)}). Sa définition actuelle :
          </div>
          <div className="mt-1 max-h-32 overflow-y-auto whitespace-pre-line text-neutral-700"><Texte texte={res.existe.explication} /></div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" disabled={enCours || compte(texte).trop > 0} onClick={() => envoyer(true)}
              className="rounded-lg bg-amber-700 px-3 py-1.5 text-white disabled:opacity-40">Remplacer par ta définition</button>
            <button type="button" disabled={enCours} onClick={() => setRes(null)} className={PETIT_BOUTON}>Garder l&apos;actuelle</button>
            <Compteur texte={texte} />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={!pret} onClick={() => envoyer(remplace)}
            className={`rounded-lg px-3 py-1.5 text-white disabled:opacity-40 ${remplace ? "bg-amber-700" : "bg-violet-700"}`}>
            {enCours ? "J'écris…" : remplace ? "Remplacer la définition" : "Ajouter au lexique"}
          </button>
          <Compteur texte={texte} />
          {res ? <span className={res.ok ? "text-emerald-800" : "text-rose-700"}>{res.ok ? "✓ " : ""}{res.message}</span> : null}
        </div>
      )}
    </div>
  );
}

function ListeLexique({ lexique }: { lexique: TermeDuLexique[] }) {
  const [filtre, setFiltre] = useState("");
  const [tout, setTout] = useState(false);
  const f = plat(filtre.trim());
  const vus = f ? lexique.filter((l) => plat(`${l.terme} ${l.explication}`).includes(f)) : lexique;
  const montres = f || tout ? vus : vus.slice(0, 40);
  return (
    <div className="mt-8">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-base font-semibold">Le lexique</h3>
        <span className="text-xs text-neutral-500">
          {f ? `${vus.length} sur ${lexique.length}` : `${lexique.length} termes, le plus récent d'abord`} · donné à DiGiSha à
          chaque tour, pour toutes les personnes
        </span>
      </div>
      <input value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Filtrer le lexique (ex. Nun, GV16, forteresse)"
        className={`mb-2 ${CHAMP}`} />
      {vus.length === 0 ? <p className="text-sm text-neutral-500">Rien pour ce filtre.</p> : (
        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-lg bg-white ring-1 ring-neutral-200">
          {montres.map((l, i) => <EntreeLexique key={`${l.terme}·${l.appris_le}·${i}`} l={l} />)}
        </ul>
      )}
      {montres.length < vus.length ? (
        <button type="button" onClick={() => setTout(true)} className="mt-2 text-sm text-violet-700 hover:underline">
          Afficher les {vus.length} termes
        </button>
      ) : null}
    </div>
  );
}

function EntreeLexique({ l }: { l: TermeDuLexique }) {
  const genre = genreDuLexique(l.explication);
  const [edition, setEdition] = useState(false);
  const [texte, setTexte] = useState("");
  const [deplie, setDeplie] = useState(false);
  const [res, setRes] = useState<ResultatAjout | null>(null);
  const [enCours, demarrer] = useTransition();
  const long = l.explication.length > 300;
  const ouvrir = () => { setTexte(genre === "definition" ? l.explication : ""); setRes(null); setEdition(true); };
  // « Modifier » une définition remplace la sienne (il l'a ouverte et réécrite) ; « Définir » un terme exclu ou mal
  // interprété passe par la garde du serveur, comme un ajout.
  const enregistrer = () => demarrer(async () => {
    const r = await ajouterAuLexique(l.terme, texte, genre === "definition");
    setRes(r);
    if (r.ok) setEdition(false);
  });
  return (
    <li className="px-3 py-2 text-sm">
      <div className="flex items-baseline gap-2">
        <span className="font-medium">{l.terme}</span>
        {genre !== "definition" ? (
          <span className="rounded bg-neutral-100 px-1.5 text-xs text-neutral-600">{genre === "exclu" ? "exclu" : "mal interprété"}</span>
        ) : null}
        <span className="ml-auto shrink-0 text-xs tabular-nums text-neutral-500">
          {genre === "definition" ? mesure(l.explication, l.appris_le) : dateEtHeure(l.appris_le)}
        </span>
        {!edition ? (
          <button type="button" onClick={ouvrir} className="shrink-0 text-xs text-violet-700 hover:underline">
            {genre === "definition" ? "Modifier" : "Définir"}
          </button>
        ) : null}
      </div>
      {edition ? (
        <div className="mt-1 space-y-2">
          <textarea value={texte} rows={Math.min(12, Math.max(3, texte.split("\n").length + 1))} autoFocus
            onChange={(e) => setTexte(e.target.value)}
            onKeyDown={(e) => surEntree(e, setTexte, () => { if (!enCours && texte.trim() && !compte(texte).trop) enregistrer(); })}
            placeholder={`Ce qu'est « ${l.terme} », avec tes mots — ↩ l'enregistre, ⌘↩ va à la ligne`} className={CHAMP} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={enCours || !texte.trim() || compte(texte).trop > 0} onClick={enregistrer}
              className="rounded-lg bg-violet-700 px-3 py-1.5 text-white disabled:opacity-40">{enCours ? "J'écris…" : "Enregistrer"}</button>
            <button type="button" disabled={enCours} onClick={() => setEdition(false)} className={PETIT_BOUTON}>Annuler</button>
            <Compteur texte={texte} />
          </div>
        </div>
      ) : (
        <>
          <div className={`mt-0.5 whitespace-pre-line ${genre === "definition" ? "text-neutral-700" : "text-xs text-neutral-500"} ${long && !deplie ? "line-clamp-3" : ""}`}>
            <Texte texte={l.explication} />
          </div>
          {long ? (
            <button type="button" onClick={() => setDeplie(!deplie)} className="text-xs text-violet-700 hover:underline">
              {deplie ? "Réduire" : "Afficher tout"}
            </button>
          ) : null}
        </>
      )}
      {res ? <div className={`mt-1 text-xs ${res.ok ? "text-emerald-800" : "text-rose-700"}`}>{res.ok ? "✓ " : ""}{res.message}</div> : null}
    </li>
  );
}

// ── Le panneau de droite (Patrick, 09.12.2026 : « avoir sur la droite de l'écran la possibilité de filtrer et afficher
// les savoir DiGiSha ») — réparé le 10.12 : il se colle SOUS la barre du cockpit (192 px mesurés, collée elle aussi),
// au lieu de passer dessous avec son titre et son filtre ; une liste déroulante au lieu de 19 pastilles.

export function PanneauDroit({ children }: { children: ReactNode }) {
  const [haut, setHaut] = useState(0);
  useEffect(() => {
    const barre = document.querySelector<HTMLElement>(".sticky.top-0");
    if (!barre) return;
    const lire = () => setHaut(Math.round(barre.getBoundingClientRect().height));
    lire();
    const ro = new ResizeObserver(lire);
    ro.observe(barre);
    return () => ro.disconnect();
  }, []);
  return (
    <aside style={{ "--barre": `${haut}px` } as CSSProperties}
      className="mt-10 lg:sticky lg:top-[calc(var(--barre)+1rem)] lg:mt-0 lg:max-h-[calc(100vh-var(--barre)-2rem)] lg:self-start lg:overflow-y-auto">
      {children}
    </aside>
  );
}

export function SavoirsApps({ savoirs, lexique = [] }: { savoirs: Record<string, SavoirApp>; lexique?: TermeDuLexique[] }) {
  const [filtre, setFiltre] = useState("");
  const [choix, setChoix] = useState<string>("tous");
  const f = plat(filtre.trim());
  const ids = Object.keys(savoirs);
  const vus = choix === "tous" ? ids : ids.filter((id) => id === choix);
  const lex = f ? lexique.filter((l) => plat(`${l.terme} ${l.explication}`).includes(f)) : lexique;
  const montrerLexique = choix === "lexique" || (choix === "tous" && !!f);
  const nEntrees = (id: string) => savoirs[id].versions.reduce((m, v) => m + v.entrees.length, 0);
  return (
    <div>
      <div className="mb-3 space-y-2">
        <input value={filtre} onChange={(e) => setFiltre(e.target.value)}
          placeholder="Filtrer (ex. 31, Prāna, NNO, KI-DE-03, Chong Mai)" className={CHAMP} />
        <select value={choix} onChange={(e) => setChoix(e.target.value)} className={CHAMP} aria-label="Savoir à afficher">
          <option value="tous">Tous les savoirs ({ids.length})</option>
          {ids.map((id) => <option key={id} value={id}>{savoirs[id].titre} · {nEntrees(id)}</option>)}
          {lexique.length > 0 && <option value="lexique">Lexique · {lexique.length}</option>}
        </select>
      </div>
      <div className="space-y-2">
        {choix !== "lexique" && vus.map((id) => (
          <Savoir key={id} id={id} s={savoirs[id]} f={f} ouvert={choix !== "tous"} />
        ))}
        {montrerLexique && (
          <details className="rounded-lg bg-white ring-1 ring-neutral-200" open>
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

function Savoir({ id, s, f, ouvert = false }: { id: string; s: SavoirApp; f: string; ouvert?: boolean }) {
  const versions = useMemo(() => s.versions.map((v) => ({
    v,
    trouvees: f ? v.entrees.filter((e) => plat(String(e.cle)).includes(f) || plat(JSON.stringify(e)).includes(f)) : v.entrees,
  })), [s, f]);
  const n = versions.reduce((m, x) => m + x.trouvees.length, 0);
  if (f && n === 0) return null;
  return (
    <details className="rounded-lg bg-white ring-1 ring-neutral-200" open={!!f || ouvert}>
      <summary className="cursor-pointer px-3 py-2">
        <span className="font-medium">{s.titre}</span>{" "}
        <span className="text-xs text-neutral-500">
          {s.versions.map((v) => `ST${v.stade}+ ${v.entrees.length}`).join(" · ")}{f ? ` — ${n} trouvée(s)` : ""}
        </span>
      </summary>
      <div className="space-y-3 px-3 pb-3 text-sm">
        <p className="text-neutral-600">{s.description}</p>
        {versions.map(({ v, trouvees }) => trouvees.length > 0 && (
          <div key={v.nom + v.stade}>
            <div className="mb-1 text-xs text-neutral-500">
              <span className="rounded bg-violet-100 px-1.5 py-0.5 font-medium text-violet-900">ST{v.stade}+</span>{" "}
              {v.nom} — {v.app} · <code>{v.source}</code> {v.commit} · <span className="text-neutral-400">{id}</span>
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
