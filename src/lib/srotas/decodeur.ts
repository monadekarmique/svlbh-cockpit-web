// Décodeur des srotas — données et règles pures (sans React).
//
// Source : decodeur-srotas-spec.json, tiré du prototype que Patrick a bâti avec la voix
// « bee srotas » le 02.12.2026 et validé vers 16h50 (« nous avons un bon prototype pour en
// faire une extension »). Le même fichier servira au portage dans le socle (Clé électro Mac,
// Priv 5 Clélect — carte 63aa5993). Ne pas recopier ces listes ailleurs : les lire ici.

// La spec n'est PAS importée ici (carte cf0517a1, 02.12) : importée par ce module, elle partait dans un fichier
// JavaScript public, téléchargeable sans connexion. La page serveur la lit après le contrôle d'accès et la
// passe au décodeur, qui appelle installerSpec() avant tout. Import de TYPE seulement : effacé à la compilation.
import type SpecJson from "./decodeur-srotas-spec.json";
export type Spec = typeof SpecJson;

export type Donnee = {
  numero: number;
  code: string;
  srotas_no: number;
  srotas: string;
  couche_no: 1 | 2 | 3 | 4;
  couche: string;
  texte_source: string;
  notion: string;
};
export type Pont = { pont: string; notion: string; numeros: number[]; srotas: string[] };
export type RangEmotion = { r: number; organes: string; A: string[]; B: string[] };

export let SROTAS: { no: number; nom: string }[] = [];
export let DONNEES: Donnee[] = [];
export let PONTS: Pont[] = [];
/** Where the bridges stand (spec numerotation.ponts_statut), shown under them; null when the spec says nothing — the
 *  Chrome extension drops this build note from its spec (carte 92350c35, 11.12.2026). */
export let PONTS_STATUT: string | null = null;
export let PAR_NO: Record<number, Donnee> = {};

export const COUCHES: Record<number, string> = { 1: "Fonctions", 2: "Mūla · racine", 3: "Marga · chemin", 4: "Mukha · ouverture" };
export const COURT: Record<number, string> = { 1: "Fonction", 2: "Mūla", 3: "Marga", 4: "Mukha" };

export let POINT_ARRIVEE: string = "";
export let POINT_CONSOLIDATION: string = "";
/** Points d'arrivée connus, chacun avec son point de consolidation (Patrick, 03.12 : « Incisive latérale
 *  mandibulaire et un Point de consolidation à la canine mandibulaire »). */
export let PAIRES_POINTS: { arrivee: string; consolidation: string }[] = [];
/** Listes des deux menus : les points des paires, puis les points seuls (Patrick 11.12), sans doublon. */
export let POINTS_ARRIVEE: string[] = [];
export let POINTS_CONSOLIDATION: string[] = [];

/** Choisir le point d'arrivée : un point connu amène son point de consolidation ; un texte libre ne touche à rien. */
export function choisirArrivee(e: Etat, arrivee: string): Etat {
  const p = PAIRES_POINTS.find((x) => x.arrivee === arrivee);
  return p ? { ...e, arrivee, consolidation: p.consolidation } : { ...e, arrivee };
}

export let GU: string[] = [];
export const BDE = "Biblical Dark Entity";
export let BDE_TYPES: string[] = [];

export let FREQ: Record<string, string[]> = {};
export let EMO_SUR: number[] = [];
export let EMO_MAX: number = 0;
export let CLE_CHROMA: string = "";
export let PALETTE_URL: string = "";

/** Menu de l'en-tête, à droite de « Ce qui bloque » (DEC Patrick 04.12.2026 : « je veux que svlbh.com/110hz
 *  et svlbh.com/110hz/duo s'affichent comme menu à droite de ce qui bloque »). Titres = <title> des pages, lus le 04.12. */
export const LIENS_110HZ: { url: string; titre: string; sous: string }[] = [
  { url: "https://svlbh.com/110hz", titre: "110 Hz", sous: "Chambres résonantes & bascule des hémisphères" },
  { url: "https://svlbh.com/110hz/duo", titre: "110 Hz · Duo", sous: "Une résonance — ou deux ? · Instrument duo" },
];
export let CHARTE_EMOTIONS: RangEmotion[] = [];
/** Programmes négatifs (PN) proposés sur un numéro — libellés du catalogue du socle. */
export let PN: Record<string, { value: string; label: string; category: string }[]> = {};
/** Listes à cocher par numéro (Abondance Phase VIII, AOC impermanents, Auto-Soin…) — Patrick 05.12.2026.
 *  Une coche se garde sous « id|value » : deux listes d'un même numéro ne se mélangent pas. */
export type ItemListe = { value: string; label: string; description?: string };
export type Liste = { id: string; titre: string; source: string; items: ItemListe[] };
export let LISTES: Record<string, Liste[]> = {};
export const cleListe = (id: string, value: string) => `${id}|${value}`;
export function libelleListe(n: number | string, k: string): string {
  const [id, ...r] = k.split("|");
  const v = r.join("|");
  const l = (LISTES[n] ?? []).find((x) => x.id === id);
  return l?.items.find((i) => i.value === v)?.label ?? v;
}
/** Lectures à lire sous un numéro (ex. 102 Fallopian tubes : fibromes) — texte seul, rien à cocher. */
export type BlocGradient = { type: "gradient"; id: string; titre: string; releve: string; source: string; pas: number };
export type BlocLecture = { type: "h4" | "p"; text: string } | { type: "ul"; items: string[] } | { type: "ol"; items: string[] } | { type: "wushen" } | BlocGradient
  /** Une lecture repliée dans une section (Applications cliniques de SP4, Patrick 12.12.2026). */
  | { type: "volet"; lecture: Lecture };
/** Une clé du soin matinal choisie sous un bloc gradient (hex de la clé, libellé de séance et date). */
export type CleGradient = { id: string; hex: string; label: string };
/** La clé choisie et le gradient calculé au moment du choix (okhsl.ts, gradientComplementaire). */
export type GradientChoisi = CleGradient & { gradient: string[] };
/** Les Cinq Esprits (五神) — fiches du socle, mot pour mot. */
export type Esprit = {
  id: string; niveau: number; name: string; zh: string; organ: string; element: string; color: string;
  emotion: string; virtue: string; sense: string; tissue: string; season: string; sound: string;
  psyche: string; pathologie: string; guAssoc: string; fragmentRisk: string;
};
export type WuShen = { titre: string; sous: string; ordre_defaut: string[]; esprits: Esprit[]; sheng: Record<string, string>; ke: Record<string, string>; legende: string };
/** Un terme souligné dans une lecture : un clic ouvre une fenêtre de choix (ex. Fréquences vibratoires → animaux totems). */
export type TermeLecture = { id: string; terme: string; releve?: string; titre: string; multiple: boolean; source: string; groupes: { titre: string; items: ItemListe[] }[] };
export type Lecture = { id: string; titre: string; intro: string; source: string; sections: { titre: string; blocs: BlocLecture[] }[]; termes?: TermeLecture[]; wushen?: WuShen; livre?: string };
export let LECTURES: Record<string, Lecture[]> = {};
/** Au-dessus du titre « Décodeur des srotas » : Les syndromes selon MTC (Patrick 12.12.2026). */
export let AU_DESSUS: Lecture | null = null;
export const wuShenDe = (n: number | string): WuShen | undefined => (LECTURES[n] ?? []).find((l) => l.wushen)?.wushen;
/** L'ordre de l'arborescence Wu Shen d'un numéro : celui de la séance, sinon l'ordre par défaut. */
export function ordreWuShen(e: Etat, n: number | string): string[] {
  return e.wushen[n] ?? wuShenDe(n)?.ordre_defaut ?? [];
}
/** Monter (−1) ou descendre (+1) un esprit ; revenu à l'ordre par défaut, la séance l'oublie. */
export function deplacerEsprit(e: Etat, n: number, i: number, sens: -1 | 1): Etat {
  const o = [...ordreWuShen(e, n)];
  const j = i + sens;
  if (j < 0 || j >= o.length) return e;
  [o[i], o[j]] = [o[j], o[i]];
  const w = { ...e.wushen };
  if (o.join() === (wuShenDe(n)?.ordre_defaut ?? []).join()) delete w[n]; else w[n] = o;
  return { ...e, wushen: w };
}
/** La relation Wu Xing entre deux esprits voisins — mêmes phrases que l'app (WuShenSection.relation). */
export function relationWuXing(w: WuShen, a: Esprit, b: Esprit): { texte: string; genre: "sheng" | "ke" | "aucune" } {
  if (w.sheng[a.element] === b.element) return { texte: `${a.name} (${a.element}) génère 生 → ${b.name} (${b.element})`, genre: "sheng" };
  if (w.ke[a.element] === b.element) return { texte: `${a.name} (${a.element}) contrôle 剋 ⊳ ${b.name} (${b.element})`, genre: "ke" };
  if (w.sheng[b.element] === a.element) return { texte: `${a.name} (${a.element}) est nourri par ${b.name} (${b.element})`, genre: "sheng" };
  if (w.ke[b.element] === a.element) return { texte: `${a.name} (${a.element}) est contrôlé par ${b.name} (${b.element})`, genre: "ke" };
  return { texte: `${a.name} → ${b.name} : pas de relation Sheng/Ke directe`, genre: "aucune" };
}
export function dynamiqueWuXing(w: WuShen, ordre: string[]) {
  const s = ordre.map((id) => w.esprits.find((x) => x.id === id)).filter((x): x is Esprit => !!x);
  return s.slice(1).map((b, i) => relationWuXing(w, s[i], b));
}
/** Les pierres de l'App Ancrage (pierresReference du socle) et la charge de la séance. */
export type Pierre = { id: string; nom: string; latin: string; tags: string[]; role: string; placement: string; purification: string };
export let PIERRES: Pierre[] = [];
export let NIVEAUX_CHARGE: { des: number; texte: string; couleur: string }[] = [];
/** Charge = numéros qui bloquent et ne sont pas libérés (l'app compte ses phrases non libérées). */
export let FORTERESSES = "";
export const basculerForteresse = (e: Etat, n: number): Etat =>
  ({ ...e, forteresses: e.forteresses.includes(n) ? e.forteresses.filter((x) => x !== n) : [...e.forteresses, n] });
export let CHARGES_MANUELLES: { id: string; texte: string; couleur: string }[] = [];
/** Le niveau choisi à la main (Patrick 06.12) prime sur le compte. */
export function charge(e: Etat): { n: number; texte: string; couleur: string; manuelle: boolean } {
  const n = e.ordre.filter((x) => !libere(e, x)).length;
  const m = CHARGES_MANUELLES.find((x) => x.id === e.chargeManuelle);
  if (m) return { n, texte: m.texte, couleur: m.couleur, manuelle: true };
  const c = NIVEAUX_CHARGE.find((x) => n >= x.des) ?? { texte: "", couleur: "" };
  return { n, texte: c.texte, couleur: c.couleur, manuelle: false };
}
export const cleTerme = (n: number | string, id: string) => `${n}|${id}`;
export function termeDe(n: number | string, id: string): TermeLecture | undefined {
  return (LECTURES[n] ?? []).flatMap((l) => l.termes ?? []).find((x) => x.id === id);
}
export function libelleTerme(n: number | string, id: string, v: string): string {
  return termeDe(n, id)?.groupes.flatMap((g) => g.items).find((i) => i.value === v)?.label ?? v;
}
/** Choisir dans la fenêtre d'un terme : plusieurs choix, ou un seul (un second clic sur le même le retire). */
export function choisirTerme(e: Etat, n: number, id: string, v: string, on: boolean): Etat {
  const k = cleTerme(n, id);
  const t = termeDe(n, id);
  if (t && !t.multiple) {
    const c = { ...e.termes };
    if (on) c[k] = [v]; else delete c[k];
    return { ...e, termes: c };
  }
  return { ...e, termes: choisirDansListe(e.termes, k, v, on) };
}
/** Le texte découpé autour des mots retenus (les plus longs d'abord), pour les surligner. */
export function decouper(texte: string, mots: string[]): { t: string; marque: boolean }[] {
  const tries = [...mots].filter(Boolean).sort((a, b) => b.length - a.length);
  if (!tries.length) return [{ t: texte, marque: false }];
  const re = new RegExp(`(${tries.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");
  return texte.split(re).filter((x) => x !== "").map((x) => ({ t: x, marque: tries.includes(x) }));
}
/** Réactivation des fréquences bloquées (onglet Ma voie de Désancrage) : sur quels numéros, et les
 *  réactivations individuelles publiées (lues en base le 04.12.2026). Âme = une réactivation ;
 *  Sur-Âme = un croisement A × B ; Monade = un croisement de croisements (A × B) × (C × D). */
export let REACT_TITRE: string = "";
export let REACT_SUR: string[] = [];
export type StageVoie = { st: number; libelle: string; signature: string; frequence_hz: number | null };
export let STAGES_VOIE: StageVoie[] = [];
export type Voie = { ame: string[]; surAme: string[]; monade: string[] }; // "17" · "17x18" · "17x18/19x20"
export type NiveauVoie = keyof Voie;
export const NIVEAUX_VOIE: { cle: NiveauVoie; titre: string }[] = [
  { cle: "ame", titre: "Âme" }, { cle: "surAme", titre: "Sur-Âme" }, { cle: "monade", titre: "Monade" },
];

const stageLib = (st: string) => STAGES_VOIE.find((x) => String(x.st) === st)?.libelle ?? `ST${st}`;
const croisLib = (c: string) => c.split("x").map(stageLib).join(" × ");
/** Libellé d'un choix : « LI6 », « LI6 × HT7 », « (LI6 × HT7) × (ST5 × LI6) ». */
export function libelleVoie(niveau: NiveauVoie, cle: string): string {
  if (niveau === "ame") return stageLib(cle);
  if (niveau === "surAme") return croisLib(cle);
  return cle.split("/").map((c) => `(${croisLib(c)})`).join(" × ");
}

const voieVide = (): Voie => ({ ame: [], surAme: [], monade: [] });
/** Ajoute (on) ou retire un choix d'un niveau ; un numéro sans plus aucun choix disparaît. */
export function choisirVoie(e: Etat, n: number | string, niveau: NiveauVoie, cle: string, on: boolean): Etat {
  const v = { ...voieVide(), ...(e.voie[n] ?? {}) };
  const L = v[niveau].filter((x) => x !== cle);
  const next: Voie = { ...v, [niveau]: on ? [...L, cle] : L };
  const vide = !next.ame.length && !next.surAme.length && !next.monade.length;
  const voie = { ...e.voie };
  if (vide) delete voie[String(n)]; else voie[String(n)] = next;
  return { ...e, voie };
}
export const cleCroisement = (a: string, b: string) => `${a}x${b}`;
export const cleMonade = (a: string, b: string, c: string, d: string) => `${a}x${b}/${c}x${d}`;
export let CHOIX_UNIQUE: Record<string, { titre: string; options: string[] }> = {};
export let PARTIES: string[] = [];
export let SOUS_PARTIES: Record<string, string[]> = {};
/** Troisième niveau : sous un sous-choix (ex. Hidden), une rubrique et ses cases. */
export let SOUS_SOUS: Record<string, { titre: string; options: string[] }> = {};
/** Clé des cases du troisième niveau dans `sous` : « partie › sous-choix ». */
export const cleSousSous = (x: string, s: string) => `${x} › ${s}`;

/** L'état d'une séance — tout ce que Patrick choisit à l'écran. */
export type Etat = {
  arrivee: string;
  consolidation: string;
  ordre: number[];               // ce qui bloque, dans l'ordre
  solution: number[];            // validé en radiesthésie, dans l'ordre
  gus: Record<string, string[]>; // Gu posés sur l'étiquette d'un numéro qui bloque
  verts: string[];               // "n|Gu" libérés
  bde: Record<string, string>;   // type de Biblical Dark Entity par étiquette
  bdeFerme: number[];            // étiquettes où la ligne du type est refermée
  emos: Record<string, string[]>;
  forteresses: number[];            // numéros où les émotions sont activées comme forteresses (geste symbolique)
  freqs: Record<string, string[]>;
  pns: Record<string, string[]>;  // PN choisis par numéro (valeurs « 10.1 »…)
  listes: Record<string, string[]>; // listes cochées par numéro (clés « id|value »)
  termes: Record<string, string[]>; // choix faits sous un terme souligné d'une lecture (clé « n|id »)
  pierres: string[];                // pierres choisies (ids de pierresReference)
  chargeManuelle: string;           // niveau de charge choisi à la main ("" = compté)
  gradients: Record<string, GradientChoisi>; // clé du soin matinal choisie sous un bloc gradient (clé « n|id »)
  wushen: Record<string, string[]>; // ordre des Cinq Esprits choisi en séance, par numéro (absent = ordre par défaut)
  voie: Record<string, Voie>;     // réactivations choisies par numéro : Âme, Sur-Âme, Monade
  choix1: Record<string, string>;
  disemb: boolean;
  parties: string[];
  sous: Record<string, string[]>;
};

export const etatVide = (): Etat => ({
  arrivee: POINT_ARRIVEE, consolidation: POINT_CONSOLIDATION, ordre: [], solution: [], gus: {}, verts: [],
  bde: {}, bdeFerme: [], emos: {}, forteresses: [], freqs: {}, pns: {}, listes: {}, termes: {}, wushen: {}, pierres: [], chargeManuelle: "", gradients: {}, voie: {}, choix1: {}, disemb: false, parties: [], sous: {},
});

/** Un numéro que la spec en place connaît (clé « 5 » ou « 5|Spell » : le numéro est devant la barre). */
const connu = (k: number | string) => PAR_NO[Number(String(k).split("|")[0])] !== undefined;
function clesConnues<T>(o: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(o).filter(([k]) => connu(k)));
}

/** Relit une séance gardée (localStorage) écrite par une version plus ancienne du décodeur :
 *  « UNexpressed » devenu « Unexpressed » (06.12) ; sur 26 et 34, « Abuse » devenu « Addiction »
 *  (Patrick 12.12.2026 : « Addictions ») — la case cochée suit. Le 7 garde son « Abuse ».
 *  Un numéro que la spec ne connaît plus (donnée retirée ou renumérotée) est oublié : sans cela
 *  srotasTouches() lit PAR_NO[n].srotas_no sur un numéro absent et la page reste blanche, sans le bouton
 *  « Remettre à zéro » (vu par fable le 03.12, carte 86b69d94). Appeler après installerSpec(). */
export function relireSeance(s: string): Etat {
  const e: Etat = { ...etatVide(), ...JSON.parse(s.replaceAll('"UNexpressed"', '"Unexpressed"')) };
  const listes = clesConnues(e.listes);
  for (const n of ["26", "34"]) {
    if (listes[n]) listes[n] = [...new Set(listes[n].map((v) => (v === "aoc|Abuse" ? "aoc|Addiction" : v)))];
  }
  return {
    ...e, listes,
    ordre: e.ordre.filter(connu), solution: e.solution.filter(connu),
    bdeFerme: e.bdeFerme.filter(connu), forteresses: e.forteresses.filter(connu), verts: e.verts.filter(connu),
    gus: clesConnues(e.gus), bde: clesConnues(e.bde), emos: clesConnues(e.emos), freqs: clesConnues(e.freqs),
    pns: clesConnues(e.pns), termes: clesConnues(e.termes), gradients: clesConnues(e.gradients),
    wushen: clesConnues(e.wushen), voie: clesConnues(e.voie), choix1: clesConnues(e.choix1),
  };
}

/** Une étiquette est libérée quand elle porte au moins un Gu et que tous sont verts. */
export function libere(e: Etat, n: number): boolean {
  const g = e.gus[n] ?? [];
  return g.length > 0 && g.every((x) => e.verts.includes(`${n}|${x}`));
}

export function srotasTouches(e: Etat): number[] {
  return [...new Set(e.ordre.map((n) => PAR_NO[n].srotas_no))];
}

/** Couleur d'une case de la barre racine → ouverture : "" neutre, "on" rouge, "so" vert. */
export function etatCouche(e: Etat, srotasNo: number, couche: number): "" | "on" | "so" {
  const k = e.ordre.filter((n) => PAR_NO[n].srotas_no === srotasNo && PAR_NO[n].couche_no === couche);
  const toutesLibres = k.length > 0 && k.every((n) => libere(e, n));
  if (couche === 1 && e.disemb && !toutesLibres) return "on";
  if (!k.length) return "";
  return toutesLibres ? "so" : "on";
}

export function pontsTouches(e: Etat): Pont[] {
  return PONTS.filter((p) => p.numeros.some((n) => e.ordre.includes(n)));
}

export const nomGu = (e: Etat, n: number, g: string) => (g === BDE && e.bde[n] ? `${g} · ${e.bde[n]}` : g);

/** Le relevé de séance, en texte. */
export function releve(e: Etat): string {
  const L: string[] = [];
  const touches = srotasTouches(e);
  const P = pontsTouches(e);
  const rien = !e.ordre.length && !e.solution.length && !Object.keys(e.gus).length && !Object.keys(e.freqs).length && !Object.keys(e.pns).length && !Object.keys(e.listes).length && !Object.keys(e.termes).length && !Object.keys(e.wushen).length && !e.pierres.length && !e.chargeManuelle && !Object.keys(e.gradients).length && !Object.keys(e.voie).length &&
    !Object.keys(e.emos).length && !e.forteresses.length && !Object.keys(e.choix1).length && !e.disemb && !e.parties.length;
  if (rien) return "";
  L.push(`Point d'arrivée : ${e.arrivee}`);
  if (e.consolidation) L.push(`Point de consolidation : ${e.consolidation}`);
  if (e.pierres.length || e.chargeManuelle) {
    L.push(`Pierres (${charge(e).texte}${charge(e).manuelle ? ", choisie" : ""}) :${e.pierres.length ? "" : " aucune pierre choisie"}`);
    e.pierres.forEach((id) => { const p = PIERRES.find((x) => x.id === id); if (p) L.push(`  ${p.nom} — ${p.placement} · purification : ${p.purification}`); });
  }
  if (e.ordre.length) {
    L.push(`Ce qui bloque : ${e.ordre.join(", ")}`);
    e.ordre.forEach((n, i) => { const d = PAR_NO[n]; L.push(`  ${i + 1}. ${n} ${d.texte_source} — ${d.srotas} / ${COUCHES[d.couche_no]} (${d.code})`); });
  }
  if (touches.length) L.push(`Srotas touchés : ${touches.map((no) => SROTAS[no - 1].nom).join(", ")}`);
  if (P.length) L.push(`Ponts : ${P.map((p) => `${p.pont} ${p.notion}`).join(", ")}`);
  const avecGu = e.ordre.filter((n) => e.gus[n]?.length);
  if (avecGu.length) {
    L.push("Gu qui perturbent :");
    avecGu.forEach((n) => {
      const d = PAR_NO[n];
      L.push(`  ${COURT[d.couche_no]} ${n} ${d.texte_source} (${d.srotas})${libere(e, n) ? " — libérée" : ""} ← ${e.gus[n].map((g) => nomGu(e, n, g) + (e.verts.includes(`${n}|${g}`) ? " ✓" : "")).join(", ")}`);
    });
  }
  if (e.disemb) L.push(`Disembodied Entities : activé — Fonctions en rouge sur ${touches.length} srotas touché(s)`);
  Object.entries(e.choix1).forEach(([n, v]) => L.push(`${CHOIX_UNIQUE[n]?.titre} — ${n} ${PAR_NO[+n].texte_source} (${PAR_NO[+n].srotas}) : ${v}`));
  if (e.forteresses.length) L.push(`${FORTERESSES} : activé sur ${e.forteresses.map((n) => `${n} ${PAR_NO[n].texte_source} (${PAR_NO[n].srotas})`).join(", ")}`);
  if (Object.keys(e.emos).length) {
    L.push("Émotions (Emotion Code) :");
    Object.entries(e.emos).forEach(([n, v]) => L.push(`  ${n} ${PAR_NO[+n].texte_source} (${PAR_NO[+n].srotas}) ← ${v.join(", ")}`));
  }
  if (Object.keys(e.freqs).length) {
    L.push("Fréquences vibratoires :");
    Object.entries(e.freqs).forEach(([n, v]) => L.push(`  ${n} ${PAR_NO[+n].texte_source} (${PAR_NO[+n].srotas}) ← ${v.join(", ")}`));
  }
  if (Object.keys(e.pns).length) {
    L.push("Programmes négatifs :");
    Object.entries(e.pns).forEach(([n, v]) => L.push(`  ${n} ${PAR_NO[+n].texte_source} (${PAR_NO[+n].srotas}) ← ${v.map((x) => PN[n]?.find((p) => p.value === x)?.label ?? x).join(" ; ")}`));
  }
  Object.entries(e.listes).forEach(([n, v]) => {
    (LISTES[n] ?? []).forEach((l) => {
      const pris = v.filter((k) => k.startsWith(`${l.id}|`));
      if (pris.length) L.push(`${l.titre} — ${n} ${PAR_NO[+n].texte_source} (${PAR_NO[+n].srotas}) : ${pris.map((k) => libelleListe(n, k)).join(" ; ")}`);
    });
  });
  Object.entries(e.wushen).forEach(([n, o]) => {
    const w = wuShenDe(n);
    if (!w) return;
    const nom = (id: string) => { const s = w.esprits.find((x) => x.id === id); return s ? `N${s.niveau} ${s.zh} ${s.name}` : id; };
    L.push(`Wu Shen — ${n} ${PAR_NO[+n].texte_source} (${PAR_NO[+n].srotas}) : ${o.map(nom).join(" › ")}`);
    o.forEach((id) => { const s = w.esprits.find((x) => x.id === id); if (s) L.push(`  ${nom(id)} — Pathologie : ${s.pathologie}`); });
    dynamiqueWuXing(w, o).forEach((r) => L.push(`  ${r.texte}`));
  });
  Object.entries(e.termes).forEach(([k, v]) => {
    const [n, id] = k.split("|");
    L.push(`${termeDe(n, id)?.releve ?? termeDe(n, id)?.terme ?? id} — ${n} ${PAR_NO[+n].texte_source} (${PAR_NO[+n].srotas}) : ${v.map((x) => libelleTerme(n, id, x)).join(" ; ")}`);
  });
  Object.entries(e.gradients).forEach(([k, c]) => {
    const [n, id] = k.split("|");
    const b = LECTURES[n]?.flatMap((l) => l.sections.flatMap((s) => s.blocs)).find((x): x is BlocGradient => x.type === "gradient" && x.id === id);
    L.push(`${b?.releve ?? id} — ${n} ${PAR_NO[+n].texte_source} (${PAR_NO[+n].srotas}) : clé ${c.hex}${c.label ? ` (${c.label})` : ""}`);
    L.push(`  ${c.gradient.join(" › ")}`);
  });
  if (Object.keys(e.voie).length) {
    L.push(`${REACT_TITRE} (Ma voie) :`);
    Object.entries(e.voie).forEach(([n, v]) => {
      L.push(`  ${n} ${PAR_NO[+n].texte_source} (${PAR_NO[+n].srotas})`);
      NIVEAUX_VOIE.forEach(({ cle, titre }) => {
        if (v[cle]?.length) L.push(`    ${titre} : ${v[cle].map((x) => libelleVoie(cle, x)).join(" ; ")}`);
      });
    });
  }
  if (e.parties.length) L.push(`Body Parts or System affected : ${e.parties.map((x) => libellePartie(e, x)).join(", ")}`);
  if (e.solution.length) {
    L.push(`Solution (validée) : ${e.solution.join(", ")}`);
    e.solution.forEach((n, i) => { const d = PAR_NO[n]; L.push(`  ${i + 1}. ${n} ${d.texte_source} — ${d.srotas} / ${COUCHES[d.couche_no]}`); });
  }
  return L.join("\n");
}

// ── Gestes (fonctions pures : état → nouvel état) ──

const sans = <T,>(o: Record<string, T>, k: string | number) => { const c = { ...o }; delete c[String(k)]; return c; };

export function basculerBlocage(e: Etat, n: number): Etat {
  if (!e.ordre.includes(n)) return { ...e, ordre: [...e.ordre, n] };
  return {
    ...e, ordre: e.ordre.filter((x) => x !== n), gus: sans(e.gus, n), bde: sans(e.bde, n),
    bdeFerme: e.bdeFerme.filter((x) => x !== n), verts: e.verts.filter((k) => !k.startsWith(`${n}|`)),
  };
}

export function ajouterBlocages(e: Etat, nums: number[]): Etat {
  const ok = nums.filter((n) => PAR_NO[n] && !e.ordre.includes(n));
  return { ...e, ordre: [...e.ordre, ...new Set(ok)] };
}

export function basculerSolution(e: Etat, n: number): Etat {
  return { ...e, solution: e.solution.includes(n) ? e.solution.filter((x) => x !== n) : [...e.solution, n] };
}

export function choisirGu(e: Etat, n: number, g: string, on: boolean): Etat {
  const cur = e.gus[n] ?? [];
  const next = on ? [...cur.filter((x) => x !== g), g] : cur.filter((x) => x !== g);
  let r: Etat = { ...e, gus: next.length ? { ...e.gus, [n]: next } : sans(e.gus, n) };
  if (!on) {
    r = { ...r, verts: r.verts.filter((k) => k !== `${n}|${g}`) };
    if (g === BDE) r = { ...r, bde: sans(r.bde, n) };
  }
  return r;
}

export function basculerVert(e: Etat, n: number, g: string): Etat {
  const k = `${n}|${g}`;
  return { ...e, verts: e.verts.includes(k) ? e.verts.filter((x) => x !== k) : [...e.verts, k] };
}

/** Emotion Code : 9 au plus, ou la clé chromatique seule. */
export function choisirEmotion(e: Etat, n: number, emo: string, on: boolean): Etat {
  let L = e.emos[n] ?? [];
  if (emo === CLE_CHROMA) L = on ? [CLE_CHROMA] : [];
  else if (on) {
    const sansCle = L.filter((x) => x !== CLE_CHROMA);
    if (sansCle.length >= EMO_MAX) return e;
    L = [...sansCle.filter((x) => x !== emo), emo];
  } else L = L.filter((x) => x !== emo);
  return { ...e, emos: L.length ? { ...e.emos, [n]: L } : sans(e.emos, n) };
}

export function choisirDansListe(liste: Record<string, string[]>, n: number | string, v: string, on: boolean): Record<string, string[]> {
  const cur = liste[n] ?? [];
  const next = on ? [...cur.filter((x) => x !== v), v] : cur.filter((x) => x !== v);
  return next.length ? { ...liste, [n]: next } : sans(liste, n);
}

export function choisirPartie(e: Etat, x: string, on: boolean): Etat {
  return {
    ...e,
    parties: on ? [...e.parties.filter((y) => y !== x), x] : e.parties.filter((y) => y !== x),
    sous: on ? e.sous : Object.fromEntries(Object.entries(e.sous).filter(([k]) => k !== x && !k.startsWith(cleSousSous(x, "")))),
  };
}

/** Coche ou décoche un sous-choix ; décoché, ses cases du troisième niveau s'effacent. */
export function choisirSous(e: Etat, x: string, s: string, on: boolean): Etat {
  const sous = choisirDansListe(e.sous, x, s, on);
  return { ...e, sous: on ? sous : sans(sous, cleSousSous(x, s)) };
}

/** Libellé d'un sous-choix avec sa rubrique du troisième niveau, ex. « Hidden [Underlying cause : Limiting Belief] ». */
export function libelleSous(e: Etat, x: string, s: string): string {
  const c = e.sous[cleSousSous(x, s)];
  return c?.length && SOUS_SOUS[s] ? `${s} [${SOUS_SOUS[s].titre} : ${c.join(", ")}]` : s;
}

export const libellePartie = (e: Etat, x: string) =>
  e.sous[x]?.length ? `${x} (${e.sous[x].map((s) => libelleSous(e, x, s)).join(", ")})` : x;

let installee: Spec | null = null;
/** Pose les données du décodeur. Appelée par l'écran (spec reçue de la page serveur) et par les tests. */
export function installerSpec(spec: Spec): void {
  if (installee === spec) return;
  SROTAS = spec.numerotation.srotas as { no: number; nom: string }[];
  DONNEES = spec.numerotation.donnees as Donnee[];
  PONTS = spec.numerotation.ponts as Pont[];
  const statut = (spec.numerotation as { ponts_statut?: unknown }).ponts_statut;
  PONTS_STATUT = typeof statut === "string" && statut.trim() ? statut.trim() : null;
  POINT_ARRIVEE = spec.points.arrivee_defaut;
  POINT_CONSOLIDATION = spec.points.consolidation_defaut;
  PAIRES_POINTS = spec.points.paires as { arrivee: string; consolidation: string }[];
  POINTS_ARRIVEE = [...new Set([...PAIRES_POINTS.map((p) => p.arrivee), ...spec.points.seuls.arrivee])];
  POINTS_CONSOLIDATION = [...new Set([...PAIRES_POINTS.map((p) => p.consolidation), ...spec.points.seuls.consolidation])];
  GU = spec.gu.liste as string[];
  BDE_TYPES = spec.gu.biblical_dark_entity.types as string[];
  FREQ = spec.frequences_vibratoires as Record<string, string[]>;
  EMO_SUR = spec.emotion_code.sur as number[];
  EMO_MAX = spec.emotion_code.max as number;
  CLE_CHROMA = spec.emotion_code.ou_exclusif as string;
  FORTERESSES = spec.emotion_code.forteresses.bouton as string;
  PALETTE_URL = spec.emotion_code.lien_palette as string;
  CHARTE_EMOTIONS = spec.emotion_code.charte as RangEmotion[];
  PN = spec.programmes_negatifs.sur as Record<string, { value: string; label: string; category: string }[]>;
  LISTES = spec.listes.sur as Record<string, Liste[]>;
  PIERRES = spec.pierres.liste as Pierre[];
  NIVEAUX_CHARGE = spec.pierres.charge.niveaux as { des: number; texte: string; couleur: string }[];
  CHARGES_MANUELLES = spec.pierres.charge.manuelle.niveaux as { id: string; texte: string; couleur: string }[];
  LECTURES = spec.lectures.sur as Record<string, Lecture[]>;
  AU_DESSUS = (spec.au_dessus?.lecture ?? null) as Lecture | null;
  REACT_TITRE = spec.reactivations.titre as string;
  REACT_SUR = spec.reactivations.sur as string[];
  STAGES_VOIE = spec.reactivations.stages as StageVoie[];
  CHOIX_UNIQUE = spec.choix_unique as Record<string, { titre: string; options: string[] }>;
  PARTIES = spec.body_parts_or_system_affected.liste as string[];
  SOUS_PARTIES = spec.body_parts_or_system_affected.sous_choix as Record<string, string[]>;
  SOUS_SOUS = (spec.body_parts_or_system_affected.sous_sous_choix ?? {}) as Record<string, { titre: string; options: string[] }>;
  PAR_NO = Object.fromEntries(DONNEES.map((d) => [d.numero, d]));
  installee = spec;
}

// ── Taille d'écran (Patrick, 05.12.2026) ──
// Le décodeur est fait pour un écran d'au moins 13 pouces. Le navigateur ne connaît pas la diagonale : il donne
// l'écran en points. Un iPad 13 pouces fait 1 366 ou 1 376 points sur son grand côté, un iPad 11 pouces 1 180 à
// 1 210, un portable de 13 pouces 1 440 et plus. Le seuil se place entre les deux familles.
export const GRAND_COTE_MIN = 1300;
/** Vrai quand l'écran (pas la fenêtre) est plus petit qu'un 13 pouces ; une mesure absente ne propose rien. */
export function ecranSousTreizePouces(largeur: number, hauteur: number): boolean {
  if (!Number.isFinite(largeur) || !Number.isFinite(hauteur) || largeur <= 0 || hauteur <= 0) return false;
  return Math.max(largeur, hauteur) < GRAND_COTE_MIN;
}
