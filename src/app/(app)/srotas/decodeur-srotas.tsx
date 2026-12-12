"use client";

// Décodeur des srotas — l'écran. Les données et les règles sont dans @/lib/srotas/decodeur.
// Port du prototype bâti avec Patrick le 02.12.2026 (bee srotas) ; chaque comportement ci-dessous
// est une de ses décisions de l'après-midi (voir decodeur-srotas-comportement.md dans la fiche 86b69d94).
// La séance est gardée dans CE navigateur (localStorage) : rien n'est encore écrit en base.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import styles from "./decodeur-srotas.module.css";
import {
  BDE, BDE_TYPES, CHARTE_EMOTIONS, CHOIX_UNIQUE, CLE_CHROMA, COUCHES, COURT, DONNEES, EMO_MAX, EMO_SUR,
  AU_DESSUS, FREQ, GU, LECTURES, PIERRES, CHARGES_MANUELLES, FORTERESSES, basculerForteresse, charge, LISTES, choisirTerme, cleTerme, decouper, deplacerEsprit, dynamiqueWuXing, libelleTerme, ordreWuShen, type Lecture, type WuShen, cleListe, libelleListe, NIVEAUX_VOIE, POINTS_ARRIVEE, POINTS_CONSOLIDATION, PN, REACT_SUR, REACT_TITRE, STAGES_VOIE, PALETTE_URL, LIENS_110HZ, PAR_NO, PARTIES, PONTS, PONTS_STATUT, SOUS_PARTIES, SOUS_SOUS, cleSousSous, choisirSous, libellePartie, SROTAS,
  installerSpec, type Spec,
  ajouterBlocages, basculerBlocage, basculerSolution, basculerVert, choisirDansListe, choisirEmotion,
  choisirArrivee, choisirGu, choisirVoie, cleCroisement, cleMonade, libelleVoie, choisirPartie, etatCouche, etatVide, libere, relireSeance, nomGu, pontsTouches, releve, srotasTouches,
  type Etat,
  ecranSousTreizePouces,
} from "@/lib/srotas/decodeur";

import { chargerCles } from "@/lib/srotas/cles-soin-matinal";
import { gradientComplementaire } from "@/lib/srotas/okhsl";
import { traduire, traductionGoogle } from "@/lib/srotas/traduction-google";
import { garderSeanceSrotas } from "@/lib/srotas/seances-actions";
import type { BlocGradient, CleGradient } from "@/lib/srotas/decodeur";

const CLE = "svlbh-cockpit-decodeur-srotas-v1";

function Menu({ id, titre, ouvert, setOuvert, classe = "", panneau = "", children }: {
  id: string; titre: ReactNode; ouvert: string | null; setOuvert: (v: string | null) => void;
  classe?: string; panneau?: string; children: ReactNode;
}) {
  const estOuvert = ouvert === id;
  // Une fenêtre qui sortirait de l'écran à droite est ramenée vers la gauche, sans jamais passer le bord gauche
  // (Patrick, 05.12 : le décodeur doit s'utiliser facilement sur un iPad 13 pouces). Sur un grand écran, où elle
  // tient déjà, rien ne bouge.
  const fenetre = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const p = fenetre.current;
    if (!p) return;
    p.style.marginLeft = "";
    const r = p.getBoundingClientRect();
    const depasse = r.right - (document.documentElement.clientWidth - 12);
    if (depasse > 0) p.style.marginLeft = `${-Math.min(depasse, Math.max(0, r.left - 12))}px`;
  }, [estOuvert]);
  return (
    <div className={`menu ${classe} ${estOuvert ? "ouvert" : ""}`} onClick={(e) => e.stopPropagation()}>
      <button type="button" onClick={() => setOuvert(estOuvert ? null : id)}>{titre} ▾</button>
      {estOuvert && (
        <div ref={fenetre} className={`panneau ${panneau}`}>
          {children}
          <button type="button" className="fermer" onClick={() => setOuvert(null)}>Fermer</button>
        </div>
      )}
    </div>
  );
}

/** **gras** (lecture du 18, 11.12) et *italique* (syndromes MTC, 12.12) du texte collé par Patrick : rendus sans les astérisques. */
const gras = (t: string) => t.split(/(\*\*.+?\*\*|\*[^*\s][^*]*?\*)/g).map((x, i) => (i % 2 === 0 ? x
  : x.startsWith("**") ? <strong key={i}>{x.slice(2, -2)}</strong> : <em key={i}>{x.slice(1, -1)}</em>));

/** Une lecture : un terme souligné ouvre sa fenêtre de choix ; les choix s'affichent sous le terme, sous le numéro et dans le relevé. */
function LectureTexte({ n, l, e, setE }: { n: number; l: Lecture; e: Etat; setE: (f: (x: Etat) => Etat) => void }) {
  const [vu, setVu] = useState<string | null>(null);
  const termes = l.termes ?? [];
  const parTexte = Object.fromEntries(termes.map((x) => [x.terme, x]));
  const ouvert = termes.find((x) => x.id === vu);
  const texte = (s: string) => decouper(s, termes.map((x) => x.terme)).map((b, i) => (b.marque
    ? <span key={i}>
        <button type="button" className={`terme ${vu === parTexte[b.t].id ? "actif" : ""}`}
          onClick={() => setVu(vu === parTexte[b.t].id ? null : parTexte[b.t].id)}>{b.t}</button>
        {(e.termes[cleTerme(n, parTexte[b.t].id)] ?? []).length > 0 && (
          <span className="choixinline"> [{e.termes[cleTerme(n, parTexte[b.t].id)].map((v) => libelleTerme(n, parTexte[b.t].id, v)).join(", ")}]</span>
        )}
      </span>
    : <span key={i}>{gras(b.t)}</span>));
  return (
    <div>
      {ouvert && (
        <div className="fenetreterme">
          <div className="tt">{ouvert.terme} — {ouvert.titre}</div>
          <div className="choixterme">
            {ouvert.groupes.map((g) => (
              <div key={g.titre}>
                <div className="compte">{g.titre}</div>
                {g.items.map((it) => {
                  const pris = (e.termes[cleTerme(n, ouvert.id)] ?? []).includes(it.value);
                  return (
                    <label key={it.value} className="itliste" title={it.description}>
                      <input type={ouvert.multiple ? "checkbox" : "radio"} name={`terme${n}-${ouvert.id}`} checked={pris}
                        onChange={() => {}} onClick={() => setE((x) => choisirTerme(x, n, ouvert.id, it.value, !pris))} /> {it.label}
                      {it.description && <small>{it.description}</small>}
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="sourceliste">{ouvert.source}</div>
          <button type="button" className="fermer" onClick={() => setVu(null)}>Fermer la fenêtre</button>
        </div>
      )}
      <p className="intro">{texte(l.intro)}</p>
      {l.livre && <LivreTexte id={l.livre} />}
      {l.sections.map((s) => (
        <section key={s.titre}>
          {s.titre && <h3>{texte(s.titre)}</h3>}
          {s.blocs.map((b, i) => (b.type === "ul"
            ? <ul key={i}>{b.items.map((x) => <li key={x}>{texte(x)}</li>)}</ul>
            : b.type === "ol" ? <ol key={i}>{b.items.map((x) => <li key={x}>{texte(x)}</li>)}</ol>
            : b.type === "wushen" ? (l.wushen ? <ArbreWuShen key={i} n={n} w={l.wushen} e={e} setE={setE} /> : null)
            : b.type === "gradient" ? <GradientLymph key={i} n={n} b={b} e={e} setE={setE} />
            : b.type === "volet" ? <VoletLecture key={i} n={n} l={b.lecture} e={e} setE={setE} />
            : b.type === "h4" ? <h4 key={i}>{texte(b.text)}</h4> : <p key={i}>{texte(b.text)}</p>))}
        </section>
      ))}
      <div className="sourceliste">{l.source}</div>
    </div>
  );
}

/** Une lecture repliée dans une section (Applications cliniques, Patrick 12.12) : fermée au départ ; ouverte ou
 *  fermée, la position est gardée dans ce navigateur, hors de la séance. */
function VoletLecture({ n, l, e, setE }: { n: number; l: Lecture; e: Etat; setE: (f: (x: Etat) => Etat) => void }) {
  const cle = `${CLE}-volet-${l.id}-ouvert`;
  const [ouvert, setOuvert] = useState(() => localStorage.getItem(cle) === "1");
  useEffect(() => { localStorage.setItem(cle, ouvert ? "1" : "0"); }, [cle, ouvert]);
  return (
    <div className={`voletlecture ${ouvert ? "ouvert" : ""}`}>
      <button type="button" className="volet" onClick={() => setOuvert((x) => !x)} title={ouvert ? "Fermer le volet" : "Ouvrir le volet"}>
        <span>{ouvert ? "▾" : "▸"}</span> {l.titre}</button>
      {ouvert && <LectureTexte n={n} l={l} e={e} setE={setE} />}
    </div>
  );
}

/** Wu Shen interactif, comme le Décodage de la Palette de Lumière : arborescence réordonnable, esprits dépliables, dynamique Wu Xing. */
type Livre = { titre: string; traduction: string; source: string; chapitres: { no: string; absent?: boolean; versets: { v: string; t: string }[] }[] };

/** Un livre entier sous un numéro (12 Energy : le Livre d'Enoch) — chargé seulement à l'ouverture. */
function LivreTexte({ id }: { id: string }) {
  const [livre, setLivre] = useState<Livre | null>(null);
  const [i, setI] = useState(0);
  const [fr, setFr] = useState(false);
  useEffect(() => { if (!fr) return; traduire(true); return () => traduire(false); }, [fr]);
  useEffect(() => {
    if (id === "enoch") import("@/lib/srotas/livres/enoch-laurence-1883.json").then((m) => setLivre(m.default as Livre));
  }, [id]);
  if (!livre) return <div className="vide">Chargement du livre…</div>;
  const c = livre.chapitres[i];
  return (
    <div className="livre">
      {traductionGoogle && <div className="ltrad">
        <button type="button" className={fr ? "pris" : ""} onClick={() => setFr(!fr)} title="Traduction automatique par Google : seul le texte du livre lui est envoyé">
          {fr ? "Texte original (anglais)" : "Traduire en français · Google"}</button>
        <div id="srotas-google-traduction" style={{ display: "none" }} />
        <style>{`.goog-te-banner-frame,body>.skiptranslate,#goog-gt-tt,.goog-te-balloon-frame{display:none!important}body{top:0!important}`}</style>
      </div>}
      <div className="lchap">
        {livre.chapitres.map((x, k) => (
          <button type="button" key={x.no + k} className={k === i ? "pris" : x.absent ? "absent" : ""} onClick={() => setI(k)} title={x.absent ? `(No Chapter ${x.no})` : `Chapter ${x.no}`}>{x.no}</button>
        ))}
      </div>
      <div key={c.no + i} translate="yes" lang="en">
        <h4>Enoch Chapter {c.no}</h4>
        {c.absent ? <p className="vide">(No Chapter {c.no})</p> : c.versets.map((v) => <p key={v.v}><small translate="no">{v.v}</small> {v.t}</p>)}
      </div>
      <div className="lnav">
        <button type="button" disabled={i === 0} onClick={() => setI(i - 1)}>‹ Chapitre précédent</button>
        <button type="button" disabled={i === livre.chapitres.length - 1} onClick={() => setI(i + 1)}>Chapitre suivant ›</button>
      </div>
      <div className="sourceliste">{livre.source}</div>
    </div>
  );
}

/** Libération lymphatique : une clé du soin matinal, puis son gradient linéaire OKHSL vers la complémentaire. */
function GradientLymph({ n, b, e, setE }: { n: number; b: BlocGradient; e: Etat; setE: (f: (x: Etat) => Etat) => void }) {
  const k = `${n}|${b.id}`;
  const choisie = e.gradients[k];
  const [ouverte, setOuverte] = useState(false);
  const [cles, setCles] = useState<CleGradient[] | null>(null);
  const [erreur, setErreur] = useState("");
  const ouvrir = () => {
    setOuverte((x) => !x);
    if (cles === null) chargerCles().then(setCles, (x: Error) => { setErreur(x.message); setCles([]); });
  };
  const choisir = (c: CleGradient | null) => {
    setE((x) => { const g = { ...x.gradients }; if (c) g[k] = { ...c, gradient: gradientComplementaire(c.hex, b.pas) }; else delete g[k]; return { ...x, gradients: g }; });
    setOuverte(false);
  };
  const g = choisie?.gradient ?? [];
  return (
    <div className="gradlymph">
      <div className="gtitre">{b.titre}</div>
      <div className="gligne">
        <button type="button" className="terme" onClick={ouvrir}>{choisie ? "Changer la clé" : "Choisir une clé du soin matinal"} ▾</button>
        {choisie && <span className="gcle"><i style={{ background: choisie.hex }} />{choisie.hex}{choisie.label ? ` · ${choisie.label}` : ""}</span>}
        {choisie && <button type="button" className="gretirer" onClick={() => choisir(null)}>retirer</button>}
      </div>
      {ouverte && (
        <div className="gfenetre">
          {cles === null ? <div className="vide">Lecture des clés…</div>
            : erreur ? <div className="vide">Lecture impossible : {erreur}</div>
            : !cles.length ? <div className="vide">Aucune clé lisible avec cette session.</div>
            : cles.map((c) => (
              <button type="button" key={c.id} className={choisie?.id === c.id ? "pris" : ""} onClick={() => choisir(c)}>
                <i style={{ background: c.hex }} /><b>{c.hex}</b> <small>{c.label}</small>
              </button>
            ))}
        </div>
      )}
      {g.length > 0 && (
        <>
          <div className="gbarre" style={{ background: `linear-gradient(to right, ${g.join(", ")})` }} />
          <div className="gpas">{g.map((h, i) => <span key={i}><i style={{ background: h }} />{h}</span>)}</div>
        </>
      )}
      <div className="sourceliste">{b.source}</div>
    </div>
  );
}

function ArbreWuShen({ n, w, e, setE }: { n: number; w: WuShen; e: Etat; setE: (f: (x: Etat) => Etat) => void }) {
  const [ouverts, setOuverts] = useState<string[]>([]);
  const ordre = ordreWuShen(e, n);
  const esprit = (id: string) => w.esprits.find((x) => x.id === id)!;
  const basculer = (id: string) => setOuverts((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  return (
    <div className="wushen">
      <div className="wstitre">{w.titre}</div>
      <div className="wssous">{w.sous}</div>
      <div className="wsh">Arborescence hiérarchique</div>
      <div className="wschemin">{ordre.map((id, i) => { const s = esprit(id); return (
        <span key={id}><b className="wsn" style={{ background: s.color }}>N{s.niveau}</b> {s.zh} {s.name}{i < ordre.length - 1 && <i> › </i>}</span>
      ); })}</div>
      {ordre.map((id, i) => {
        const s = esprit(id);
        const ouvert = ouverts.includes(id);
        return (
          <div key={id} className={`wsrang ${ouvert ? "ouvert" : ""}`} style={{ borderColor: s.color + "55", background: ouvert ? s.color + "12" : undefined }}>
            <div className="wstete">
              <b className="wsn" style={{ background: s.color }}>N{s.niveau}</b>
              <button type="button" className="wsnom" style={{ color: s.color }} onClick={() => basculer(id)}>{s.zh} {s.name} <span>{s.organ}</span></button>
              <button type="button" className="wsbt" title={ouvert ? "Replier" : "Déplier"} onClick={() => basculer(id)}>{ouvert ? "▴" : "▾"}</button>
              <button type="button" className="wsbt" title="Monter" disabled={i === 0} onClick={() => setE((x) => deplacerEsprit(x, n, i, -1))}>↑</button>
              <button type="button" className="wsbt" title="Descendre" disabled={i === ordre.length - 1} onClick={() => setE((x) => deplacerEsprit(x, n, i, 1))}>↓</button>
            </div>
            {ouvert && (
              <div className="wscorps">
                <div className="wsgrille">
                  {([["Émotion", s.emotion], ["Vertu", s.virtue], ["Sens", s.sense], ["Tissu", s.tissue], ["Saison", s.season], ["Son", s.sound]] as const).map(([k, v]) => (
                    <div key={k}><small style={{ color: s.color }}>{k}</small>{v}</div>
                  ))}
                </div>
                <p>{s.psyche}</p>
                <div className="wsligne"><small style={{ color: s.color }}>Pathologie</small><em>{s.pathologie}</em></div>
                <div className="wsligne"><small style={{ color: "#9B2D3A" }}>Gui 鬼 associés</small>{s.guAssoc}</div>
                <div className="wsligne"><small style={{ color: "#C77800" }}>Risque de fragment</small><em>{s.fragmentRisk}</em></div>
              </div>
            )}
          </div>
        );
      })}
      <div className="wsh dyn">Dynamique Wu Xing (五行)</div>
      <div className="wssous">Selon l&apos;ordre de l&apos;arborescence (réordonne avec ↑ ↓) :</div>
      <ul className="wsdyn">{dynamiqueWuXing(w, ordre).map((r) => <li key={r.texte} className={r.genre}>{r.texte}</li>)}</ul>
      <div className="wssous">{w.legende}</div>
    </div>
  );
}

// L'identifiant de la séance en cours, pour la garder en base (carte 68375d8e) : créé au premier geste, oublié à la remise à zéro.
const CLE_ID = CLE + "-seance-id";
function idSeance(): string {
  let id = localStorage.getItem(CLE_ID);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(CLE_ID, id); }
  return id;
}

function charger(): Etat {
  try {
    const s = localStorage.getItem(CLE);
    // Une séance gardée avant un renommage garde sa case cochée (Unexpressed 06.12, Addiction sur 26/34 12.12).
    if (s) return relireSeance(s);
  } catch { /* séance illisible : on repart à vide */ }
  return etatVide();
}

const rien = () => () => {};

/** La séance vit dans le navigateur : l'écran ne se dessine qu'une fois côté client. */
/** Le panneau des réactivations (onglet Ma voie) : Âme à cocher, Sur-Âme et Monade à composer. */
function VoieChoix({ n, e, setE }: { n: number; e: Etat; setE: (f: (x: Etat) => Etat) => void }) {
  const premier = String(STAGES_VOIE[0]?.st ?? "");
  const [ab, setAb] = useState([premier, premier]);
  const [abcd, setAbcd] = useState([premier, premier, premier, premier]);
  const v = e.voie[n] ?? { ame: [], surAme: [], monade: [] };
  const choix = (val: string, set: (x: string) => void, cle: string) => (
    <select key={cle} value={val} onChange={(x) => set(x.target.value)}>
      {STAGES_VOIE.map((s) => <option key={s.st} value={String(s.st)} title={s.signature}>{s.libelle}</option>)}
    </select>
  );
  const posee = (niveau: "surAme" | "monade", L: string[]) => L.map((x) => (
    <div key={x} className="voiepose">{libelleVoie(niveau, x)}
      <button type="button" className="x" title="Retirer" onClick={() => setE((y) => choisirVoie(y, n, niveau, x, false))}>✕</button></div>
  ));
  return (
    <>
      <div className="rang">Âme — réactivations individuelles</div>
      {STAGES_VOIE.map((s) => (
        <label key={s.st} title={s.signature}><input type="checkbox" checked={v.ame.includes(String(s.st))}
          onChange={(x) => setE((y) => choisirVoie(y, n, "ame", String(s.st), x.target.checked))} /> {s.libelle} <i>{s.signature}</i></label>
      ))}
      <div className="rang">Sur-Âme — croisement A × B</div>
      <div className="compose">
        {choix(ab[0], (x) => setAb([x, ab[1]]), "a")} × {choix(ab[1], (x) => setAb([ab[0], x]), "b")}
        <button type="button" onClick={() => setE((y) => choisirVoie(y, n, "surAme", cleCroisement(ab[0], ab[1]), true))}>Ajouter</button>
      </div>
      {posee("surAme", v.surAme)}
      <div className="rang">Monade — (A × B) × (C × D)</div>
      <div className="compose">
        ({choix(abcd[0], (x) => setAbcd([x, abcd[1], abcd[2], abcd[3]]), "a")} × {choix(abcd[1], (x) => setAbcd([abcd[0], x, abcd[2], abcd[3]]), "b")})
        × ({choix(abcd[2], (x) => setAbcd([abcd[0], abcd[1], x, abcd[3]]), "c")} × {choix(abcd[3], (x) => setAbcd([abcd[0], abcd[1], abcd[2], x]), "d")})
        <button type="button" onClick={() => setE((y) => choisirVoie(y, n, "monade", cleMonade(abcd[0], abcd[1], abcd[2], abcd[3]), true))}>Ajouter</button>
      </div>
      {posee("monade", v.monade)}
    </>
  );
}

/** « le 5 », « les 5 et 34 », « les 5, 34 et 54 » */
const lesNumeros = (L: number[]) =>
  L.length === 1 ? `le ${L[0]}` : `les ${L.slice(0, -1).join(", ")} et ${L[L.length - 1]}`;

/** La liste des points connus, plus la valeur gardée d'une séance si elle n'y est pas (ancien texte libre). */
const avecValeur = (liste: string[], v: string) => [...new Set(v && !liste.includes(v) ? [...liste, v] : liste)];

/** `spec` vient de la page serveur, après le contrôle d'accès : elle n'est dans aucun fichier JavaScript public. */
export function DecodeurSrotas({ spec }: { spec: Spec }) {
  installerSpec(spec);
  const client = useSyncExternalStore(rien, () => true, () => false);
  return client ? <Decodeur /> : <div className={styles.racine}><div className="vide">Chargement du décodeur…</div></div>;
}

function Decodeur() {
  const [e, setE] = useState<Etat>(charger);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [pierreVue, setPierreVue] = useState<string | null>(null);
  // Volet Pierres replié ou ouvert : gardé dans ce navigateur, hors de la séance (Patrick 05.12).
  const [pierresFermees, setPierresFermees] = useState(() => localStorage.getItem(CLE + "-pierres-fermees") === "1");
  useEffect(() => { localStorage.setItem(CLE + "-pierres-fermees", pierresFermees ? "1" : "0"); }, [pierresFermees]);
  // Volet « Les syndromes selon MTC », au-dessus du titre : même règle que les Pierres (Patrick 12.12).
  const [syndromesFermes, setSyndromesFermes] = useState(() => localStorage.getItem(CLE + "-syndromes-fermes") === "1");
  useEffect(() => { localStorage.setItem(CLE + "-syndromes-fermes", syndromesFermes ? "1" : "0"); }, [syndromesFermes]);
  const [saisie, setSaisie] = useState("");
  // Écran qui donne moins de place qu'un 13 pouces : on le dit une fois, et on laisse continuer (Patrick, 05.12).
  // Un iPad 13 pouces dont l'affichage est agrandi se présente comme un petit écran : le choix « Continuer » se
  // garde dans ce navigateur, pour ne pas reposer la question à chaque visite.
  // L'écran se mesure une fois : sur un iPad, sa taille en points ne change pas quand on le tourne.
  const [grandCote] = useState(() => Math.max(window.screen.width, window.screen.height));
  const [petitEcran, setPetitEcran] = useState(() => ecranSousTreizePouces(window.screen.width, window.screen.height)
    && localStorage.getItem(CLE + "-petit-ecran-vu") !== "1");
  // Au doigt : la colonne ouverte à côté des Fonctions (2 Mūla, 3 Marga, 4 Mukha), ou aucune (0). Gardée dans ce
  // navigateur, hors de la séance. À la souris, les quatre colonnes restent affichées et ce choix ne sert pas.
  const [coucheVue, setCoucheVue] = useState(() => { const v = Number(localStorage.getItem(CLE + "-couche-vue")); return v === 2 || v === 3 || v === 4 ? v : 0; });
  useEffect(() => { localStorage.setItem(CLE + "-couche-vue", String(coucheVue)); }, [coucheVue]);
  const [razArme, setRazArme] = useState(false);
  const [copie, setCopie] = useState(false);
  const razTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Garder la séance à chaque geste.
  useEffect(() => { localStorage.setItem(CLE, JSON.stringify(e)); }, [e]);
  // Et en base, quatre secondes après le dernier geste (carte 68375d8e, pose 2026-12-12c) : DiGiSha apprend des séances
  // réelles. Une séance vide ne part pas ; une panne ne change rien à l'écran.
  const vide = useMemo(() => JSON.stringify(etatVide()), []);
  useEffect(() => {
    if (JSON.stringify(e) === vide) return;
    const t = setTimeout(() => { void garderSeanceSrotas(idSeance(), e); }, 4000);
    return () => clearTimeout(t);
  }, [e, vide]);

  // Un menu se ferme par Fermer, un clic à côté ou Échap.
  useEffect(() => {
    const clic = (ev: MouseEvent) => { if (!(ev.target as HTMLElement).closest(".menu")) setOuvert(null); };
    const touche = (ev: KeyboardEvent) => { if (ev.key === "Escape") setOuvert(null); };
    document.addEventListener("mousedown", clic);
    document.addEventListener("keydown", touche);
    return () => { document.removeEventListener("mousedown", clic); document.removeEventListener("keydown", touche); };
  }, []);

  const touches = useMemo(() => srotasTouches(e), [e]);
  const srSol = useMemo(() => [...new Set(e.solution.map((n) => PAR_NO[n].srotas_no))], [e]);
  const ponts = useMemo(() => pontsTouches(e), [e]);
  const horsPont = e.ordre.filter((n) => !PONTS.some((p) => p.numeros.includes(n)));
  const texte = useMemo(() => releve(e), [e]);

  function demanderRaz() {
    if (razArme) {
      if (razTimer.current) clearTimeout(razTimer.current);
      setRazArme(false); setOuvert(null); setSaisie("");
      // La séance finie part en base, marquée terminée ; la suivante aura son propre identifiant.
      if (JSON.stringify(e) !== vide) void garderSeanceSrotas(idSeance(), e, true);
      localStorage.removeItem(CLE_ID);
      localStorage.removeItem(CLE);
      setE(etatVide());
      return;
    }
    setRazArme(true);
    razTimer.current = setTimeout(() => setRazArme(false), 4000);
  }

  function lireSaisie() {
    const nums = (saisie.match(/\d+/g) ?? []).map(Number);
    setE((x) => ajouterBlocages(x, nums));
    setSaisie("");
  }

  const classeLigne = (no: number) => {
    if (!touches.length && !srSol.length) return "";
    if (touches.includes(no)) return "allume";
    return srSol.includes(no) ? "solution" : "eteint";
  };

  return (
    <div className={styles.racine}>
      {petitEcran && (
        <div className="ds-petit" role="status">
          <p><b>Cet écran donne peu de place au décodeur.</b> Il est fait pour un écran d&apos;au moins 13 pouces en affichage normal : un iPad 13 pouces ou un ordinateur.</p>
          <button type="button" onClick={() => { localStorage.setItem(CLE + "-petit-ecran-vu", "1"); setPetitEcran(false); }}>Continuer sur cet écran</button>
        </div>
      )}
      {/* Seulement là où c'est vrai : couché, il faut au moins 1 000 points pour tenir le tableau et les cartes côte à côte. */}
      {grandCote >= 1000 && <div className="ds-paysage">Tourne l&apos;iPad en paysage : le tableau et les cartes tiennent côte à côte.</div>}
      <div className="ds-entete">
        {/* Dans la bande noire, au-dessus du titre (Patrick 12.12, photo IMG_1722). */}
        {AU_DESSUS && (
          <div className={`carte audessus ${syndromesFermes ? "fermee" : ""}`}>
            <h2><button type="button" className="volet" onClick={() => setSyndromesFermes((x) => !x)} title={syndromesFermes ? "Ouvrir le volet" : "Fermer le volet"}>
              <span>{syndromesFermes ? "▸" : "▾"}</span> {AU_DESSUS.titre}</button></h2>
            {!syndromesFermes && <LectureTexte n={0} l={AU_DESSUS} e={e} setE={setE} />}
          </div>
        )}
        <h1>Décodeur des srotas</h1>
        <div><label>Point d&apos;arrivée</label>
          <select value={e.arrivee} onChange={(v) => setE(choisirArrivee(e, v.target.value))}>
            {avecValeur(POINTS_ARRIVEE, e.arrivee).map((x) => <option key={x} value={x}>{x}</option>)}
          </select></div>
        <div><label>Point de consolidation</label>
          <select value={e.consolidation} onChange={(v) => setE({ ...e, consolidation: v.target.value })}>
            {avecValeur(POINTS_CONSOLIDATION, e.consolidation).map((x) => <option key={x} value={x}>{x}</option>)}
          </select></div>
        <div><label>Ce qui bloque — numéros</label>
          <input value={saisie} onChange={(v) => setSaisie(v.target.value)} onKeyDown={(v) => { if (v.key === "Enter") lireSaisie(); }} placeholder="5 18 16" style={{ width: 170 }} /></div>
        <Menu id="hz110" titre="110 Hz" ouvert={ouvert} setOuvert={setOuvert} classe="plat hz" panneau="hz">
          {LIENS_110HZ.map((l) => (
            <a key={l.url} className="hzlien" href={l.url} target="_blank" rel="noopener"
              onClick={() => setOuvert(null)}>
              <b>{l.titre} ↗</b><span>{l.sous}</span>
            </a>
          ))}
        </Menu>
        <button type="button" className={`ds-raz ${razArme ? "arme" : ""}`} onClick={demanderRaz}>
          {razArme ? "Tout effacer ? Clique encore" : "Remettre à zéro"}
        </button>
      </div>

      <div className="ds-grille">
        {/* ── Le tableau ── */}
        <div className={`ds-tableau vue-${coucheVue}`}>
          <div className="ds-couches">
            <span>Ouvrir :</span>
            {[2, 3, 4].map((c) => {
              const bloques = e.ordre.filter((n) => PAR_NO[n]?.couche_no === c).length;
              return (
                <button type="button" key={c} className={coucheVue === c ? "on" : ""} aria-pressed={coucheVue === c}
                  onClick={() => setCoucheVue(coucheVue === c ? 0 : c)}>
                  {c} {COUCHES[c]}{bloques > 0 && <i>{bloques}</i>}
                </button>
              );
            })}
          </div>
          <table>
            <thead>
              <tr>
                <th>Srotas</th>
                {[1, 2, 3, 4].map((c) => (
                  <th key={c} className={`c${c}${c === 1 && e.disemb ? " disemb-on" : ""}`}>
                    {c} {COUCHES[c]}
                    {c === 1 && (
                      <label className="interr">
                        <input type="checkbox" checked={e.disemb} onChange={(v) => setE({ ...e, disemb: v.target.checked })} />
                        <span>Disembodied Entities</span>
                      </label>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SROTAS.map((s) => (
                <tr key={s.no} className={classeLigne(s.no)}>
                  <th><em>{String(s.no).padStart(2, "0")}</em>{s.nom}</th>
                  {[1, 2, 3, 4].map((c) => (
                    <td key={c} className={`c${c}`}>
                      {DONNEES.filter((d) => d.srotas_no === s.no && d.couche_no === c).map((d) => {
                        const n = d.numero;
                        const rang = e.ordre.indexOf(n);
                        const cls = rang < 0 ? "" : libere(e, n) ? "libere" : "bloque";
                        const choix = CHOIX_UNIQUE[n];
                        return (
                          <div key={n}>
                            <div className={`it ${cls} ${e.solution.includes(n) ? "sol" : ""}`} title={d.code} onClick={() => setE((x) => basculerBlocage(x, n))}>
                              <b>{n}</b><span>{d.texte_source}</span>{rang >= 0 && <i className="ord">{rang + 1}</i>}
                            </div>
                            {choix && (
                              <div className="choix1">
                                <select value={e.choix1[n] ?? ""} title={choix.titre}
                                  onChange={(v) => setE((x) => { const c1 = { ...x.choix1 }; if (v.target.value) c1[n] = v.target.value; else delete c1[n]; return { ...x, choix1: c1 }; })}>
                                  <option value="">{choix.titre} ▾</option>
                                  {choix.options.map((o) => <option key={o}>{o}</option>)}
                                </select>
                              </div>
                            )}
                            {EMO_SUR.includes(n) && (() => {
                              const L = e.emos[n] ?? [];
                              const cle = L.includes(CLE_CHROMA);
                              const nb = L.filter((x) => x !== CLE_CHROMA).length;
                              return (
                                <>
                                  <Menu id={`emo${n}`} titre="Émotions (Emotion Code)" ouvert={ouvert} setOuvert={setOuvert} classe="chaud" panneau="emo">
                                    <div className="cleligne">
                                      <label><input type="checkbox" checked={cle} onChange={(v) => setE((x) => choisirEmotion(x, n, CLE_CHROMA, v.target.checked))} /> {CLE_CHROMA}</label>
                                      <a className="palette" href={PALETTE_URL} onClick={(v) => { v.preventDefault(); window.open(PALETTE_URL, "svlbh-palette", "width=1180,height=920,left=80,top=60"); }}>Palette ↗</a>
                                    </div>
                                    <div className="compte">{cle ? "Clé chromatique choisie : les émotions sont en pause." : `${nb} / ${EMO_MAX} émotions`}</div>
                                    {CHARTE_EMOTIONS.map((r) => (
                                      <div key={r.r}>
                                        <div className="rang">{r.r} · {r.organes}</div>
                                        <div className="rangemos">
                                        {(["A", "B"] as const).flatMap((col) => r[col].map((emo) => {
                                          const k = `${r.r}${col} ${emo}`;
                                          const coche = L.includes(k);
                                          return (
                                            <label key={k}>
                                              <input type="checkbox" checked={coche} disabled={cle || (nb >= EMO_MAX && !coche)}
                                                onChange={(v) => setE((x) => choisirEmotion(x, n, k, v.target.checked))} /> <i>{r.r}{col}</i> {emo}
                                            </label>
                                          );
                                        }))}
                                        </div>
                                      </div>
                                    ))}
                                  </Menu>
                                  <button type="button" className={`forteresse ${e.forteresses.includes(n) ? "on" : ""}`} aria-pressed={e.forteresses.includes(n)}
                                    title={e.forteresses.includes(n) ? "Désactiver" : "Activer : il s'agit d'émotions forteresses"}
                                    onClick={() => setE((x) => basculerForteresse(x, n))}>🏰 {FORTERESSES}</button>
                                  {L.map((x) => <span key={x} className="fpuce emo">{x}</span>)}
                                </>
                              );
                            })()}
                            {REACT_SUR.includes(String(n)) && (
                              <>
                                <Menu id={`react${n}`} titre={REACT_TITRE} ouvert={ouvert} setOuvert={setOuvert} classe="react" panneau="voie">
                                  <VoieChoix n={n} e={e} setE={setE} />
                                </Menu>
                                {NIVEAUX_VOIE.flatMap(({ cle, titre }) => (e.voie[n]?.[cle] ?? []).map((x) => (
                                  <span key={cle + x} className="fpuce react">{titre} · {libelleVoie(cle, x)}</span>
                                )))}
                              </>
                            )}
                            {PN[n] && (
                              <>
                                <Menu id={`pn${n}`} titre="Programmes négatifs" ouvert={ouvert} setOuvert={setOuvert} classe="pn">
                                  {PN[n].map((p, i) => (
                                    <div key={p.value}>
                                    {(i === 0 || PN[n][i - 1].category !== p.category) && <div className="compte">{p.category}</div>}
                                    <label><input type="checkbox" checked={(e.pns[n] ?? []).includes(p.value)}
                                      onChange={(v) => setE((x) => ({ ...x, pns: choisirDansListe(x.pns, n, p.value, v.target.checked) }))} /> {p.label}</label>
                                    </div>
                                  ))}
                                </Menu>
                                {(e.pns[n] ?? []).map((x) => <span key={x} className="fpuce pn">{PN[n].find((p) => p.value === x)?.label ?? x}</span>)}
                              </>
                            )}
                            {(LECTURES[n] ?? []).map((l) => (
                              <div key={l.id}>
                                <Menu id={`lecture${n}-${l.id}`} titre={l.titre} ouvert={ouvert} setOuvert={setOuvert} classe="lecture" panneau="lecture">
                                  <LectureTexte n={n} l={l} e={e} setE={setE} />
                                </Menu>
                                {(l.termes ?? []).filter((x) => e.termes[cleTerme(n, x.id)]?.length).map((x) => (
                                  <span key={x.id} className="fpuce mot">{x.terme} : {e.termes[cleTerme(n, x.id)].map((v) => libelleTerme(n, x.id, v)).join(", ")}</span>
                                ))}
                              </div>
                            ))}
                            {(LISTES[n] ?? []).map((l) => (
                              <div key={l.id}>
                                <Menu id={`liste${n}-${l.id}`} titre={l.titre} ouvert={ouvert} setOuvert={setOuvert} classe="liste" panneau="liste">
                                  {l.items.map((it) => {
                                    const k = cleListe(l.id, it.value);
                                    return (
                                      <label key={k} className="itliste" title={it.description}>
                                        <input type="checkbox" checked={(e.listes[n] ?? []).includes(k)}
                                          onChange={(v) => setE((x) => ({ ...x, listes: choisirDansListe(x.listes, n, k, v.target.checked) }))} /> {it.label}
                                        {it.description && <small>{it.description}</small>}
                                      </label>
                                    );
                                  })}
                                  <div className="sourceliste">{l.source}</div>
                                </Menu>
                                {(e.listes[n] ?? []).filter((k) => k.startsWith(`${l.id}|`)).map((k) => (
                                  <span key={k} className="fpuce liste">{libelleListe(n, k)}</span>
                                ))}
                              </div>
                            ))}
                            {FREQ[n] && (
                              <>
                                <Menu id={`freq${n}`} titre="Fréquences vibratoires" ouvert={ouvert} setOuvert={setOuvert} classe="chaud">
                                  {FREQ[n].map((f) => (
                                    <label key={f}><input type="checkbox" checked={(e.freqs[n] ?? []).includes(f)}
                                      onChange={(v) => setE((x) => ({ ...x, freqs: choisirDansListe(x.freqs, n, f, v.target.checked) }))} /> {f}</label>
                                  ))}
                                </Menu>
                                {(e.freqs[n] ?? []).map((f) => <span key={f} className="fpuce">{f}</span>)}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ── Ce qui bloque, srotas touchés, ponts, relevé ── (ds-cote : transparent en grand écran, une seule colonne collante en dessous de 1728 px) */}
        <div className="ds-cote">
        <div className="ds-colonne">
          <div className={`carte pierres ${pierresFermees ? "fermee" : ""}`}>
            <h2><button type="button" className="volet" onClick={() => setPierresFermees((x) => !x)} title={pierresFermees ? "Ouvrir le volet" : "Fermer le volet"}>
              <span>{pierresFermees ? "▸" : "▾"}</span> Pierres</button></h2>
            {(() => { const c = charge(e); return (
              <div className="pchar"><b style={{ color: c.couleur }}>{c.texte}</b><span>{c.manuelle ? "choisie · " : "comptée · "}{e.pierres.length} sélectionnée(s)</span></div>
            ); })()}
            {!pierresFermees && (
              <div className="pniv" role="group" aria-label="Charge choisie à la main">
                {CHARGES_MANUELLES.map((m) => {
                  const on = e.chargeManuelle === m.id;
                  return (
                    <button key={m.id} type="button" className={on ? "on" : ""} style={on ? { background: m.couleur, borderColor: m.couleur } : { color: m.couleur, borderColor: m.couleur }}
                      title={on ? "Revenir à la charge comptée" : m.texte}
                      onClick={() => setE((y) => ({ ...y, chargeManuelle: on ? "" : m.id }))}>{m.texte.replace(/^.*Charge /u, "")}</button>
                  );
                })}
              </div>
            )}
            {pierresFermees ? (e.pierres.length > 0 && <div className="pchoisies">{e.pierres.map((id) => PIERRES.find((p) => p.id === id)?.nom).filter(Boolean).join(" · ")}</div>) : (
            <div className="pgrille">
              {PIERRES.map((p) => {
                const pris = e.pierres.includes(p.id);
                const vu = pierreVue === p.id;
                return (
                  <div key={p.id} className={`pierre ${pris ? "prise" : ""}`}>
                    <div className="pt">
                      <button type="button" className="pinfo" title="Placement et purification" onClick={() => setPierreVue(vu ? null : p.id)}>?</button>
                      <b>{p.nom}</b>
                      <button type="button" className="pplus" title={pris ? "Retirer" : "Choisir"}
                        onClick={() => setE((x) => ({ ...x, pierres: pris ? x.pierres.filter((y) => y !== p.id) : [...x.pierres, p.id] }))}>{pris ? "✓" : "+"}</button>
                    </div>
                    <div className="prole">{p.role}</div>
                    {vu && <div className="pdet"><i>{p.latin}</i><br />Placement : {p.placement}<br />Purification : {p.purification}</div>}
                  </div>
                );
              })}
            </div>)}
          </div>

          <div className="carte">
            <h2>Ce qui bloque, dans l&apos;ordre</h2>
            {e.ordre.length ? e.ordre.map((n, i) => {
              const d = PAR_NO[n];
              return <div key={n}>{i + 1}. <b>{n}</b> {d.texte_source} — <i>{d.srotas}, {COUCHES[d.couche_no]}</i> <small style={{ color: "#99a" }}>{d.code}</small></div>;
            }) : <div className="vide">Clique un numéro du tableau, ou tape « 5 18 16 » puis Entrée.</div>}
          </div>

          <div className="carte">
            <h2>Srotas touchés : racine → chemin → ouverture</h2>
            {touches.length ? touches.map((no) => {
              const mine = e.ordre.filter((n) => PAR_NO[n].srotas_no === no);
              return (
                <div key={no}>
                  <div className="sr">{String(no).padStart(2, "0")} {SROTAS[no - 1].nom} — bloque : {mine.join(", ")}</div>
                  <div className="chemin">
                    {[1, 2, 3, 4].map((c) => <div key={c} className={etatCouche(e, no, c)}>{COURT[c] === "Fonction" ? "Fonctions" : COURT[c]}</div>)}
                  </div>
                  {mine.map((n) => {
                    const d = PAR_NO[n];
                    const ch = e.gus[n] ?? [];
                    const ferme = e.bdeFerme.includes(n);
                    return (
                      <div key={n} className="etiq">
                        <div className="nom">{COURT[d.couche_no]} <b>{n}</b> {d.texte_source}{libere(e, n) ? " ✓" : ""}</div>
                        <div>{ch.map((g) => (
                          <span key={g} className={`puce ${e.verts.includes(`${n}|${g}`) ? "vert" : ""}`} onClick={() => setE((x) => basculerVert(x, n, g))}>{nomGu(e, n, g)}</span>
                        ))}</div>
                        {ch.includes(BDE) && (
                          <div className="bde">
                            {ferme ? (
                              <button type="button" className="rouvrir" onClick={() => setE((x) => ({ ...x, bdeFerme: x.bdeFerme.filter((y) => y !== n) }))}>Type de Biblical Dark Entity ▾</button>
                            ) : (
                              <>
                                <label>Type de Biblical Dark Entity Consciousness <span className="st">ST5+</span></label>
                                <select value={e.bde[n] ?? ""} onChange={(v) => setE((x) => { const b = { ...x.bde }; if (v.target.value) b[n] = v.target.value; else delete b[n]; return { ...x, bde: b }; })}>
                                  <option value="">— choisir —</option>
                                  {BDE_TYPES.map((t) => <option key={t}>{t}</option>)}
                                </select>
                                <button type="button" className="x" title="Fermer" onClick={() => setE((x) => ({ ...x, bdeFerme: [...x.bdeFerme, n] }))}>✕</button>
                              </>
                            )}
                          </div>
                        )}
                        <Menu id={`gu${n}`} titre="Gu" ouvert={ouvert} setOuvert={setOuvert} classe="plat" panneau="deux">
                          {GU.map((g) => (
                            <label key={g}><input type="checkbox" checked={ch.includes(g)} onChange={(v) => setE((x) => choisirGu(x, n, g, v.target.checked))} /> {g}</label>
                          ))}
                        </Menu>
                      </div>
                    );
                  })}
                </div>
              );
            }) : <div className="vide">—</div>}
          </div>

          <div className="carte">
            <h2>Ponts touchés</h2>
            {ponts.length ? <>
              <p className="aide">Un pont, c&apos;est le même organe dans plusieurs srotas. Les autres numéros du pont sont des pistes à tester au pendule : un clic sur une ligne la met dans ce qui bloque (ou l&apos;en retire).</p>
              {ponts.map((p) => {
                const pris = p.numeros.filter((n) => e.ordre.includes(n));
                // Vert comme le grand tableau (Patrick 05.12) : une ligne libérée est verte ; le pont l'est quand tous ses numéros mis sont libérés.
                const libres = pris.filter((n) => libere(e, n));
                const pontLibre = pris.length > 0 && libres.length === pris.length;
                return (
                  <div key={p.pont} className="pontbloc">
                    <div><span className={`pont ${pontLibre ? "libre" : ""}`}>{p.pont} {p.notion}{pontLibre ? " ✓" : ""}</span> parce que tu as mis {lesNumeros(pris)}{libres.length > 0 && !pontLibre ? ` (libéré : ${lesNumeros(libres)})` : ""}</div>
                    <table className="ponttab">
                      <thead><tr><th>N°</th><th>Case</th><th>Srotas</th></tr></thead>
                      <tbody>{p.numeros.map((n) => (
                        <tr key={n} className={libres.includes(n) ? "pris libre" : pris.includes(n) ? "pris" : e.solution.includes(n) ? "sol" : ""} onClick={() => setE((x) => basculerBlocage(x, n))}
                          title={pris.includes(n) ? "Retirer de ce qui bloque" : "Mettre dans ce qui bloque"}>
                          <td>{n}</td><td>{PAR_NO[n].texte_source}</td><td>{PAR_NO[n].srotas}, {COURT[PAR_NO[n].couche_no]}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                );
              })}
            </> : <div className="vide">Aucun pont parmi les numéros choisis.</div>}
            {horsPont.map((n) => (
              <div key={n} className="horspont">Le <b>{n}</b> ({PAR_NO[n].texte_source}) n&apos;est dans aucun pont : il n&apos;apparaît que dans {PAR_NO[n].srotas}.</div>
            ))}
            {(ponts.length > 0 || horsPont.length > 0) && PONTS_STATUT && <div className="statut">{PONTS_STATUT.charAt(0).toUpperCase() + PONTS_STATUT.slice(1)}.</div>}
          </div>

          <div className="carte">
            <h2>Relevé de la séance
              {texte && <button type="button" className="copier" onClick={() => { navigator.clipboard.writeText(texte); setCopie(true); setTimeout(() => setCopie(false), 1500); }}>{copie ? "Copié" : "Copier"}</button>}
            </h2>
            {texte ? <pre>{texte}</pre> : <div className="vide">—</div>}
          </div>
        </div>

        {/* ── Body Parts et Solution ── */}
        <div className="ds-colonne">
          <div className="carte">
            <h2>Body Parts or System affected</h2>
            <Menu id="parties" titre="Choisir" ouvert={ouvert} setOuvert={setOuvert} classe="plat">
              {PARTIES.map((x) => (
                <div key={x}>
                  <label><input type="checkbox" checked={e.parties.includes(x)} onChange={(v) => setE((y) => choisirPartie(y, x, v.target.checked))} /> {x}</label>
                  {(SOUS_PARTIES[x] ?? []).map((s) => (
                    <div key={s}>
                      <label className="sous"><input type="checkbox" disabled={!e.parties.includes(x)} checked={(e.sous[x] ?? []).includes(s)}
                        onChange={(v) => setE((y) => choisirSous(y, x, s, v.target.checked))} /> {s}</label>
                      {SOUS_SOUS[s] && (
                        <div className="soussous">
                          <div className="sstitre">{SOUS_SOUS[s].titre}</div>
                          {SOUS_SOUS[s].options.map((c) => (
                            <label key={c} className="sous2"><input type="checkbox" disabled={!(e.sous[x] ?? []).includes(s)} checked={(e.sous[cleSousSous(x, s)] ?? []).includes(c)}
                              onChange={(v) => setE((y) => ({ ...y, sous: choisirDansListe(y.sous, cleSousSous(x, s), c, v.target.checked) }))} /> {c}</label>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </Menu>
            <div style={{ marginTop: 6 }}>
              {e.parties.length ? e.parties.map((x) => <span key={x} className="fpuce partie">{libellePartie(e, x)}</span>) : <span className="vide">—</span>}
            </div>
          </div>

          <div className="carte solc">
            <h2>Solution</h2>
            <div style={{ fontSize: 12, color: "#889", marginBottom: 8 }}>Clique ce que la radiesthésie valide : vert.</div>
            {SROTAS.map((s) => (
              <div key={s.no}>
                <div className="solsr">{String(s.no).padStart(2, "0")} {s.nom}</div>
                {DONNEES.filter((d) => d.srotas_no === s.no).map((d) => {
                  const r = e.solution.indexOf(d.numero);
                  return (
                    <div key={d.numero} className={`solit ${r >= 0 ? "on" : ""}`} title={`${d.code} · ${COUCHES[d.couche_no]}`} onClick={() => setE((x) => basculerSolution(x, d.numero))}>
                      <b>{d.numero}</b><span>{d.texte_source}</span>{r >= 0 && <i className="ord">{r + 1}</i>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
