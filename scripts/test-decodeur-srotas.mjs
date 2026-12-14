// Test du décodeur des srotas (carte 86b69d94). `node --test scripts/test-decodeur-srotas.mjs` (Node 24 lit le .ts).
// Chaque test est une décision de Patrick du 02.12.2026, prise sur le prototype.
import test from "node:test";
import assert from "node:assert/strict";
import * as D from "../src/lib/srotas/decodeur.ts";
import spec from "../src/lib/srotas/decodeur-srotas-spec.json" with { type: "json" };
import fs from "node:fs";
D.installerSpec(spec);

test("16 srotas, 149 données numérotées 1–149, codes uniques", () => {
  assert.equal(D.SROTAS.length, 16);
  assert.equal(D.DONNEES.length, 149);
  assert.deepEqual(D.DONNEES.map((d) => d.numero), Array.from({ length: 149 }, (_, i) => i + 1));
  assert.equal(new Set(D.DONNEES.map((d) => d.code)).size, 149);
  assert.equal(D.PAR_NO[5].texte_source, "Left chamber of heart");
  assert.equal(D.PAR_NO[31].texte_source, "Immunity");
});

test("les 17 Gu sont ceux d'Audit entités", async () => {
  const { GU_TYPES } = await import("../src/lib/cercle/audit-entites.ts");
  assert.deepEqual(D.GU, [...GU_TYPES]);
});

test("une étiquette passe au vert seulement quand TOUS ses Gu sont verts", () => {
  let e = D.ajouterBlocages(D.etatVide(), [5, 18, 16]);
  e = D.choisirGu(e, 5, "Spell", true);
  e = D.choisirGu(e, 5, "Stain", true);
  e = D.basculerVert(e, 5, "Spell");
  assert.equal(D.libere(e, 5), false);
  assert.equal(D.etatCouche(e, 1, 2), "on");
  e = D.basculerVert(e, 5, "Stain");
  assert.equal(D.libere(e, 5), true);
  assert.equal(D.etatCouche(e, 1, 2), "so");
  assert.equal(D.libere(e, 16), false); // sans Gu, pas libérée
});

test("srotas touchés = ceux des numéros qui bloquent ; ponts P01 et P07 pour 5, 18, 16", () => {
  const e = D.ajouterBlocages(D.etatVide(), [5, 18, 16]);
  assert.deepEqual(D.srotasTouches(e), [1, 2]);
  assert.deepEqual(D.pontsTouches(e).map((p) => p.pont).sort(), ["P01", "P07"]);
});

test("retirer un numéro qui bloque retire ses Gu, leur vert et son type", () => {
  let e = D.ajouterBlocages(D.etatVide(), [5]);
  e = D.choisirGu(e, 5, D.BDE, true);
  e = D.basculerVert(e, 5, D.BDE);
  e = { ...e, bde: { 5: "Angel" } };
  e = D.basculerBlocage(e, 5);
  assert.deepEqual(e.gus, {}); assert.deepEqual(e.verts, []); assert.deepEqual(e.bde, {});
});

test("Emotion Code : 9 au plus, ou la clé chromatique seule", () => {
  let e = D.etatVide();
  const toutes = D.CHARTE_EMOTIONS.flatMap((r) => ["A", "B"].flatMap((c) => r[c].map((x) => `${r.r}${c} ${x}`)));
  assert.equal(toutes.length, 60);
  for (const k of toutes.slice(0, 10)) e = D.choisirEmotion(e, 2, k, true);
  assert.equal(e.emos[2].length, 9);
  e = D.choisirEmotion(e, 2, D.CLE_CHROMA, true);
  assert.deepEqual(e.emos[2], [D.CLE_CHROMA]);
});

test("Disembodied Entities : le bouton Fonctions des srotas touchés passe au rouge", () => {
  let e = D.ajouterBlocages(D.etatVide(), [5]);
  assert.equal(D.etatCouche(e, 1, 1), "");
  e = { ...e, disemb: true };
  assert.equal(D.etatCouche(e, 1, 1), "on");
});

test("Spiritual Body décoché efface ses sous-choix ; le relevé dit tout", () => {
  let e = D.choisirPartie(D.etatVide(), "Spiritual Body", true);
  e = { ...e, sous: D.choisirDansListe(e.sous, "Spiritual Body", "Hidden", true) };
  assert.match(D.releve(e), /Spiritual Body \(Hidden\)/);
  e = D.choisirPartie(e, "Spiritual Body", false);
  assert.deepEqual(e.sous, {});
  assert.equal(D.releve(D.etatVide()), "");
});

test("Hidden › Underlying cause : deux cases, au relevé, effacées avec Hidden ou Spiritual Body", () => {
  assert.deepEqual(D.SOUS_SOUS.Hidden, { titre: "Underlying cause", options: ["Limiting Belief", "Unprocessed Memories"] });
  let e = D.choisirPartie(D.etatVide(), "Spiritual Body", true);
  e = D.choisirSous(e, "Spiritual Body", "Hidden", true);
  e = D.choisirSous(e, "Spiritual Body", "Secret", true);
  const k = D.cleSousSous("Spiritual Body", "Hidden");
  e = { ...e, sous: D.choisirDansListe(e.sous, k, "Limiting Belief", true) };
  e = { ...e, sous: D.choisirDansListe(e.sous, k, "Unprocessed Memories", true) };
  assert.match(D.releve(e), /Spiritual Body \(Hidden \[Underlying cause : Limiting Belief, Unprocessed Memories\], Secret\)/);
  const sansHidden = D.choisirSous(e, "Spiritual Body", "Hidden", false);
  assert.deepEqual(sansHidden.sous, { "Spiritual Body": ["Secret"] });
  assert.deepEqual(D.choisirPartie(e, "Spiritual Body", false).sous, {});
});

test("Pierres : la charge choisie à la main prime sur le compte et va au relevé", () => {
  assert.deepEqual(D.CHARGES_MANUELLES.map((x) => x.id), ["legere", "moderee", "haute", "ultra", "submergee"]);
  let e = D.ajouterBlocages(D.etatVide(), [5]);
  assert.equal(D.charge(e).manuelle, false);
  e = { ...e, chargeManuelle: "ultra" };
  assert.equal(D.charge(e).texte, "⚠️ Charge ultra");
  assert.match(D.releve(e), /Pierres \(⚠️ Charge ultra, choisie\) : aucune pierre choisie/);
  e = { ...e, chargeManuelle: "" };
  assert.doesNotMatch(D.releve(e), /Pierres/);
});

test("2 Emotions : le bouton Émotions forteresses s'active, va au relevé, se désactive", () => {
  assert.equal(D.FORTERESSES, "Émotions forteresses");
  let e = D.basculerForteresse(D.etatVide(), 2);
  assert.deepEqual(e.forteresses, [2]);
  assert.match(D.releve(e), /Émotions forteresses : activé sur 2 /);
  e = D.basculerForteresse(e, 2);
  assert.deepEqual(e.forteresses, []);
  assert.equal(D.releve(e), "");
});

test("menus portés : Respiration (10 types, un seul), Body temperature, Emotions", () => {
  assert.equal(D.CHOIX_UNIQUE["1"].options.length, 10);
  assert.ok(D.FREQ["10"] && D.FREQ["127"]);
  assert.deepEqual(D.EMO_SUR, [2]);
  assert.deepEqual(D.BDE_TYPES, ["Angel", "Antichrist", "Great Adversary"]);
});

test("accès /srotas : ST6 + Anne (DEC Patrick 02.12) + Giulia (DEC Patrick 05.12), et personne d'autre", async () => {
  const { peutVoirSrotas, SROTAS_OUVERT_A } = await import("../src/lib/srotas/acces.ts");
  assert.equal(SROTAS_OUVERT_A.length, 2);
  assert.equal(peutVoirSrotas({ stx: "ST6", svlbh_id: "x" }), true);
  assert.equal(peutVoirSrotas({ stx: "ST5", svlbh_id: "57bd2f8e-53c5-49f8-a778-ed8c2cd75bcc" }), true);
  assert.equal(peutVoirSrotas({ stx: "ST4", svlbh_id: "8f494efd-df0c-4f07-bbb1-8ff7a2a44892" }), true);
  assert.equal(peutVoirSrotas({ stx: "ST4", svlbh_id: "autre" }), false);
  assert.equal(peutVoirSrotas({ stx: "ST5", svlbh_id: "autre" }), false);
  assert.equal(peutVoirSrotas({ stx: "ST4", svlbh_id: null }), false);
  assert.equal(peutVoirSrotas(null), false);
  const { groupedNav } = await import("../src/lib/cockpit-nav.ts");
  const hrefs = (o) => groupedNav(o).flatMap((g) => g.items.map((i) => i.href));
  assert.ok(hrefs({ includeSrotas: true }).includes("/srotas"));
  assert.ok(!hrefs({}).includes("/srotas"));
  const routines = groupedNav({ includeSrotas: true }).find((g) => g.id === "routines").items.map((i) => i.href);
  assert.equal(routines[routines.indexOf("/routines") + 1], "/srotas", "sous Routine matin");
});

test("points seuls (Patrick 11.12) : dans les menus, choisir l'arrivée ne change pas la consolidation", () => {
  assert.deepEqual(D.POINTS_ARRIVEE.slice(-4), ["Muqueuse gastrique – tissu conjonctif", "Muqueuse gastrique – épithélium", "Muqueuse gastro-intestinale", "Estomac – œsophage"]);
  assert.equal(D.POINTS_CONSOLIDATION.length, 7);
  assert.ok(D.POINTS_CONSOLIDATION.includes("Intestin grêle – iléon"));
  assert.equal(D.POINTS_CONSOLIDATION.at(-1), "Rectum et canal anal", "Patrick 12.12");
  const e = D.choisirArrivee(D.etatVide(), "Muqueuse gastrique – épithélium");
  assert.equal(e.consolidation, D.POINT_CONSOLIDATION);
});

test("18 GI mucous membrane : le texte de Patrick (11.12), mot pour mot", () => {
  const l = D.LECTURES["18"][0];
  assert.equal(l.titre, "La muqueuse gastro-intestinale");
  assert.match(l.intro, /^La \*\*muqueuse gastro-intestinale\*\* \(GI mucous membrane\)/);
  const b = l.sections[0].blocs;
  assert.deepEqual(b.map((x) => x.type), ["p", "ul", "p", "ol", "p"]);
  assert.equal(b[1].items.length, 6);
  assert.equal(b[3].items[1], "une **lamina propria** (tissu conjonctif),");
});

test("27 GI tract : la jonction iléocæcale, texte de Patrick (11.12) mot pour mot", () => {
  const l = D.LECTURES["27"][0];
  assert.equal(l.titre, "La jonction iléocæcale");
  assert.match(l.intro, /^Le \*\*tube digestif \(GI tract\)\*\* est relié/);
  const b = l.sections[0].blocs;
  assert.deepEqual(b.map((x) => x.type), ["ul", "p", "p", "p", "p"]);
  assert.equal(b[3].text, "**estomac → intestin grêle (duodénum, jéjunum, iléon) → jonction iléocæcale → cæcum → côlon → rectum → canal anal.**");
});

test("points : deux paires arrivée → consolidation (Patrick 03.12)", () => {
  assert.deepEqual(D.PAIRES_POINTS.map((p) => p.arrivee), ["Os frontal", "Incisive latérale mandibulaire"]);
  const e = D.choisirArrivee(D.etatVide(), "Incisive latérale mandibulaire");
  assert.equal(e.consolidation, "Canine mandibulaire");
  assert.equal(D.choisirArrivee(e, "Os frontal").consolidation, "Méat acoustique externe");
  assert.match(D.releve(D.basculerBlocage(e, 5)), /Point d'arrivée : Incisive latérale mandibulaire\nPoint de consolidation : Canine mandibulaire/);
});

test("PN sur 5 : 10.1 et 10.9 du catalogue, au choix, dans le relevé (Patrick 04.12)", () => {
  assert.deepEqual(D.PN["5"].map((p) => p.value), ["10.1", "10.9"]);
  assert.deepEqual(D.PN["141"], D.PN["5"], "aussi sur 141 Heart");
  assert.deepEqual(D.PN["145"].map((p) => p.label), ["5.2 Je fuis dès qu'une relation devient sérieuse"], "145 Marmani");
  assert.equal(D.PN["5"][1].label, "10.9 Je m'efforce d'être indispensable pour ne pas être quitté(e)");
  let e = D.etatVide();
  e = { ...e, pns: D.choisirDansListe(e.pns, 5, "10.9", true) };
  assert.match(D.releve(e), /Programmes négatifs :\n  5 Left chamber of heart \(Prāna\) ← 10\.9 Je m'efforce/);
  e = { ...e, pns: D.choisirDansListe(e.pns, 5, "10.9", false) };
  assert.equal(D.releve(e), "");
});

test("listes à cocher sur 7, 9, 16, 26, 34 (Patrick 05.12)", () => {
  assert.deepEqual(Object.keys(D.LISTES).sort((a, b) => a - b), ["7", "9", "16", "26", "34"]);
  const abo = D.LISTES["16"][0];
  assert.equal(abo.items.length, 10, "les 10 Mondes du tableau de la Phase VIII");
  assert.match(abo.items[0].label, /Ne mérite pas l'abondance — «\u202fJe n'ai pas le droit de prospérer\u202f»/);
  assert.deepEqual(D.LISTES["7"][0].items.map((i) => i.label), ["Abuse Consciousness", "Binge Eating Consciousness"]);
  assert.deepEqual(D.LISTES["26"], D.LISTES["34"]);
  assert.deepEqual(D.LISTES["26"][0].items.map((i) => [i.value, i.label]), [["Addiction", "Addiction Consciousness"]], "26/34 : Addiction (Patrick 12.12)");
  const vieille = JSON.stringify({ listes: { 7: ["aoc|Abuse"], 26: ["aoc|Abuse"], 34: ["aoc|Abuse", "aoc|Addiction"] } });
  assert.deepEqual(D.relireSeance(vieille).listes, { 7: ["aoc|Abuse"], 26: ["aoc|Addiction"], 34: ["aoc|Addiction"] });
  assert.match(D.LISTES["9"][0].items[0].label, /suture coronale et l'os tympanal droit/);
  let e = D.etatVide();
  e = { ...e, listes: D.choisirDansListe(e.listes, 16, D.cleListe("abondance", "M6"), true) };
  e = { ...e, listes: D.choisirDansListe(e.listes, 7, D.cleListe("aoc", "Binge Eating"), true) };
  const r = D.releve(e);
  assert.match(r, /Blocage d'Abondance sur les Foramina \(Phase VIII\) — 16 Soft palate \(talu\) \(Ambu\) : M\.\u202f6 · Dettes récurrentes/);
  assert.match(r, /impermanents — 7 Respiratory tract \(Prāna\) : Binge Eating Consciousness/);
  e = { ...e, listes: D.choisirDansListe(D.choisirDansListe(e.listes, 16, D.cleListe("abondance", "M6"), false), 7, D.cleListe("aoc", "Binge Eating"), false) };
  assert.equal(D.releve(e), "");
});

test("une séance gardée qui porte un numéro inconnu se relit sans page blanche (fable 03.12)", () => {
  const vieille = JSON.stringify({
    ordre: [5, 150, 18], solution: [150, 5], gus: { 5: ["Spell"], 150: ["Stain"] }, verts: ["5|Spell", "150|Stain"],
    bde: { 150: "Angel" }, bdeFerme: [150], emos: { 150: ["x"] }, forteresses: [150, 5], freqs: { 150: ["y"] },
    pns: { 150: ["10.1"] }, listes: { 150: ["aoc|Abuse"], 26: ["aoc|Abuse"] }, termes: { "150|t": ["z"] },
    gradients: { "150|g": {} }, wushen: { 150: [] }, voie: { 150: { ame: [], surAme: [], monade: [] } }, choix1: { 150: "v" },
  });
  assert.throws(() => D.srotasTouches(JSON.parse(vieille)), TypeError, "sans le filtre, la page tombe");
  const e = D.relireSeance(vieille);
  assert.deepEqual(e.ordre, [5, 18]);
  assert.deepEqual(e.solution, [5]);
  assert.deepEqual(e.gus, { 5: ["Spell"] });
  assert.deepEqual(e.verts, ["5|Spell"]);
  assert.deepEqual(e.forteresses, [5]);
  assert.deepEqual(e.listes, { 26: ["aoc|Addiction"] });
  for (const k of ["bde", "emos", "freqs", "pns", "termes", "gradients", "wushen", "voie", "choix1"]) assert.deepEqual(e[k], {}, k);
  assert.deepEqual(e.bdeFerme, []);
  assert.deepEqual(D.srotasTouches(e), [1, 2]);
  assert.doesNotThrow(() => D.releve(e));
  assert.equal(D.libere(e, 5), true);
});

test("pont P20 : 19 le montre, un clic sur 119 le met aussi dans ce qui bloque (Patrick 05.12)", () => {
  let e = D.basculerBlocage(D.etatVide(), 19);
  const p = D.pontsTouches(e).find((x) => x.pont === "P20");
  assert.deepEqual(p.numeros, [19, 119]);
  e = D.basculerBlocage(e, 119);
  assert.deepEqual(e.ordre, [19, 119]);
  assert.deepEqual(D.pontsTouches(e).map((x) => x.pont), ["P20"]);
});

test("102 Fallopian tubes : lecture Fibromes, trois sections recopiées du Guide (Patrick 05.12)", async () => {
  assert.equal(D.PAR_NO[102].texte_source, "Fallopian tubes");
  const [l] = D.LECTURES["102"];
  assert.equal(l.titre, "Approche symbolique pour Fibromes utérins et énergies femmasc bloquées");
  assert.deepEqual(l.sections.map((s) => s.titre), ["Le regard symbolique", "Le regard pragmatique", "Lecture MTC des fibromes — les méridiens impliqués"]);
  assert.ok(l.sections[2].blocs.some((b) => b.type === "h4" && b.text.startsWith("CV15 Jiuwei")));
  assert.equal(l.sections[2].blocs.at(-1).type, "wushen", "Wu Shen interactif à la fin de la lecture MTC");
  const tout = JSON.stringify(l.sections);
  assert.ok(!/En savoir plus|Lire aussi/.test(tout), "phrases de liens absents retirées (Patrick 12.12)");
  assert.match(tout, /entre les séances\."/);
  assert.match(tout, /dans les cas de fibromes\."/);
  assert.deepEqual(l.wushen.esprits.map((s) => s.name), ["Po", "Hun", "Shen", "Zhi", "Yi"]);
  assert.deepEqual(Object.keys(D.LECTURES), ["12", "18", "27", "37", "102"]);
  assert.equal(D.LECTURES["12"][0].livre, "enoch", "12 Energy : Livre d'Enoch (Patrick 05.12)");
  const enoch = JSON.parse(fs.readFileSync(new URL("../src/lib/srotas/livres/enoch-laurence-1883.json", import.meta.url), "utf8"));
  assert.equal(enoch.chapitres.length, 107);
  assert.equal(enoch.chapitres.reduce((a, c) => a + c.versets.length, 0), 1173);
  assert.match(enoch.chapitres[0].versets[0].t, /^The word of the blessing of Enoch/);
  assert.ok(enoch.chapitres.every((c) => c.versets.every((v) => !/ \(\d+\)/.test(v.t))), "pas de renvoi de note dans le texte");
  assert.equal(D.LECTURES["37"][0].titre, "L'allèle ApoE", "37 Arteriole/Venous junction : lecture ApoE (DeepSeek, 05.12)");
  assert.equal(D.PAR_NO[37].texte_source, "Arteriole/Venous junction");
  let e = D.choisirTerme(D.etatVide(), 37, "allele", "e2", true);
  e = D.choisirTerme(e, 37, "allele", "e4", true);
  assert.deepEqual(e.termes["37|allele"], ["e4"], "un seul allèle à la fois");
  {
    const O = await import("../src/lib/srotas/okhsl.ts");
    const b = D.LECTURES["37"][0].sections[1].blocs.find((x) => x.type === "gradient");
    assert.equal(b.id, "lymph");
    const f = { ...D.etatVide(), gradients: { "37|lymph": { id: "k1", hex: "#4DE431", label: "essai, 04.12.2026", gradient: O.gradientComplementaire("#4DE431", b.pas) } } };
    const r = D.releve(f);
    assert.match(r, /Libération lymphatique \(gradient OKHSL à complémentarité\) — 37 Arteriole\/Venous junction \(Rasa\) : clé #4DE431 \(essai, 04.12.2026\)\n  #4DE431 › /);
    assert.equal(r.split("\n").find((x) => x.startsWith("  #4DE431")).split(" › ").length, 9);
  }
  assert.match(D.releve(e), /Allèle ApoE — 37 Arteriole\/Venous junction \(Rasa\) : ε4 \(le facteur de risque\)/);
});

test("102 : termes soulignés — totems (plusieurs) et portails permanents (un seul) (Patrick 05.12)", () => {
  const [l] = D.LECTURES["102"];
  assert.deepEqual(l.termes.map((x) => x.terme), ["Fréquences vibratoires", "Portails énergétiques", "Mémoires de lignée"]);
  assert.equal(l.termes[2].groupes.length, 5, "les 5 alphabets sacrés");
  assert.equal(l.termes[2].groupes.flatMap((g) => g.items).length, 112);
  assert.equal(D.libelleTerme(102, "alphabet", "he:01"), "א Aleph · 1");
  assert.equal(l.termes[0].groupes.flatMap((g) => g.items).length, 36, "les 36 totems de la Roue");
  assert.ok(l.sections[0].blocs[0].text.includes("Fréquences vibratoires") && l.sections[0].blocs[0].text.includes("Portails énergétiques"), "les deux termes sont dans le texte");
  assert.deepEqual(D.decouper("A. Fréquences vibratoires. B", ["Fréquences vibratoires"]).map((b) => b.marque), [false, true, false]);
  let e = D.etatVide();
  e = D.choisirTerme(e, 102, "totems", "Wolf", true);
  e = D.choisirTerme(e, 102, "totems", "Owl", true);
  e = D.choisirTerme(e, 102, "portails", "1", true);
  e = D.choisirTerme(e, 102, "portails", "2", true);
  assert.deepEqual(e.termes["102|portails"], ["2"], "un seul portail");
  const r = D.releve(e);
  assert.match(r, /Fréquences vibratoires — 102 Fallopian tubes \(Artava\) : Wolf \(Loup\) ; Owl \(Hibou\)/);
  assert.match(r, /Portails énergétiques — 102 Fallopian tubes \(Artava\) : 2\. Porte du Sommet \(GV20\)/);
  e = D.choisirTerme(D.choisirTerme(D.choisirTerme(e, 102, "portails", "2", false), 102, "totems", "Wolf", false), 102, "totems", "Owl", false);
  assert.equal(D.releve(e), "");
});

test("102 : Wu Shen réordonnable, dynamique Wu Xing et relevé (capture iPad de Patrick, 05.12)", () => {
  let e = D.etatVide();
  assert.deepEqual(D.ordreWuShen(e, 102), ["po", "hun", "shen", "zhi", "yi"]);
  // l'ordre de la capture : Po › Shen › Zhi › Yi › Hun
  e = D.deplacerEsprit(e, 102, 1, 1); e = D.deplacerEsprit(e, 102, 2, 1); e = D.deplacerEsprit(e, 102, 3, 1);
  assert.deepEqual(D.ordreWuShen(e, 102), ["po", "shen", "zhi", "yi", "hun"]);
  const r = D.releve(e);
  assert.match(r, /Wu Shen — 102 Fallopian tubes \(Artava\) : N1 魄 Po › N3 神 Shen › N4 志 Zhi › N5 意 Yi › N2 魂 Hun/);
  assert.match(r, /  Po \(Métal\) est nourri par Shen|  Po \(Métal\) est contrôlé par Shen \(Feu\)/);
  assert.match(r, /  Zhi \(Eau\) est contrôlé par Yi \(Terre\)/);
  assert.match(r, /  N3 神 Shen — Pathologie : Insomnie · anxiété · confusion · perte de la connexion à soi/, "la pathologie reste dans le relevé (Patrick 05.12)");
  assert.equal(D.deplacerEsprit(e, 102, 0, -1), e, "le premier ne monte pas");
  e = D.deplacerEsprit(e, 102, 4, -1); e = D.deplacerEsprit(e, 102, 3, -1); e = D.deplacerEsprit(e, 102, 2, -1);
  assert.deepEqual(e.wushen, {}, "revenu à l'ordre par défaut : rien dans la séance");
  assert.equal(D.releve(e), "");
});

test("Pierres de l'App Ancrage : 8 pierres, charge comme l'app, relevé (Patrick 05.12)", () => {
  assert.deepEqual(D.PIERRES.map((p) => p.nom), ["Tourmaline noire", "Obsidienne noire", "Nuummite (3.5 Ga)", "Shungite élite I", "Aegyrine", "Apache Tears", "Labradorite", "Kyanite noire"]);
  let e = D.etatVide();
  assert.equal(D.charge(e).texte, "Charge modérée");
  e = D.ajouterBlocages(e, [1, 2, 3, 4, 5, 6]);
  assert.equal(D.charge(e).texte, "⚡️ Charge sévère — sélectionner 3+ pierres");
  e = D.ajouterBlocages(e, [7, 8, 9, 10]);
  assert.equal(D.charge(e).n, 10);
  assert.match(D.charge(e).texte, /Charge critique/);
  let f = { ...D.etatVide(), pierres: ["tourm"] };
  assert.match(D.releve(f), /Pierres \(Charge modérée\) :\n  Tourmaline noire — Périmètre cabinet \+ sous la table · purification : Eau salée 12 h · Soleil 4 h/);
  assert.equal(D.releve({ ...f, pierres: [] }), "");
});

test("83 : réactivations Âme / Sur-Âme / Monade composées (Patrick 04.12)", () => {
  assert.deepEqual(D.REACT_SUR, ["83"]);
  assert.equal(D.STAGES_VOIE.length, 13);
  assert.equal(D.libelleVoie("ame", "20"), "LI6");
  assert.equal(D.libelleVoie("surAme", D.cleCroisement("20", "21")), "LI6 × HT7");
  assert.equal(D.libelleVoie("monade", D.cleMonade("20", "21", "28", "17")), "(LI6 × HT7) × (ST5 × ST17-1618 · ST17)");
  let e = D.etatVide();
  e = D.choisirVoie(e, 83, "ame", "20", true);
  e = D.choisirVoie(e, 83, "surAme", D.cleCroisement("20", "21"), true);
  e = D.choisirVoie(e, 83, "monade", D.cleMonade("20", "21", "28", "17"), true);
  assert.match(D.releve(e), /Réactivation des fréquences bloquées \(Ma voie\) :\n  83 Sympathetic nervous system \(Majjā\)\n    Âme : LI6\n    Sur-Âme : LI6 × HT7\n    Monade : \(LI6 × HT7\) × \(ST5 × ST17-1618 · ST17\)/);
  for (const [niv, k] of [["ame", "20"], ["surAme", "20x21"], ["monade", "20x21/28x17"]]) e = D.choisirVoie(e, 83, niv, k, false);
  assert.deepEqual(e.voie, {});
});

test("en-tête : menu 110 Hz (Patrick 04.12)", () => {
  assert.deepEqual(D.LIENS_110HZ.map((l) => l.url), ["https://svlbh.com/110hz", "https://svlbh.com/110hz/duo"]);
});

test("la spec n'est importée par aucun module client (carte cf0517a1)", () => {
  const regles = fs.readFileSync(new URL("../src/lib/srotas/decodeur.ts", import.meta.url), "utf8");
  assert.doesNotMatch(regles, /^import (?!type )[^\n]*decodeur-srotas-spec/m);
  const ecran = fs.readFileSync(new URL("../src/app/(app)/srotas/decodeur-srotas.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(ecran, /decodeur-srotas-spec/);
  const page = fs.readFileSync(new URL("../src/app/(app)/srotas/page.tsx", import.meta.url), "utf8");
  assert.ok(page.indexOf("requireSrotas()") > 0 && !page.includes('"use client"'));
});

test("OKHSL : aller-retour hex ⇄ OKHSL et gradient vers la complémentaire (37, Patrick 05.12)", async () => {
  const O = await import("../src/lib/srotas/okhsl.ts");
  for (const h of ["#4DE431", "#CE5DD3", "#000099", "#FF0066", "#808080"]) {
    const back = O.okhslVersHex(O.okhslDepuisHex(h));
    const a = O.rgb8(h), b = O.rgb8(back);
    assert.ok(a.every((x, i) => Math.abs(x - b[i]) <= 1), `${h} → ${back}`);
  }
  const g = O.gradientComplementaire("#4DE431", 9);
  assert.equal(g.length, 9);
  assert.equal(g[0], "#4DE431");
  const h0 = O.okhslDepuisHex(g[0]).h, h8 = O.okhslDepuisHex(g[8]).h;
  assert.ok(Math.abs(((h8 - h0 + 360) % 360) - 180) < 2, `complémentaire : ${h0} → ${h8}`);
});

test("écran : l'avis « au moins 13 pouces » se propose sous un grand côté de 1 300 points (Patrick 05.12)", () => {
  // Écrans de 13 pouces et plus : rien à proposer. (largeur, hauteur) en points, tels que le navigateur les donne.
  for (const [l, h] of [[1032, 1376], [1376, 1032], [1024, 1366], [1470, 956], [1440, 900], [1728, 1117], [2560, 1440]])
    assert.equal(D.ecranSousTreizePouces(l, h), false, `${l}×${h}`);
  // iPad 11 pouces, iPad 10,9 pouces, iPad mini, iPhone : on propose un écran plus grand.
  for (const [l, h] of [[834, 1210], [1210, 834], [820, 1180], [744, 1133], [393, 852]])
    assert.equal(D.ecranSousTreizePouces(l, h), true, `${l}×${h}`);
  // Une mesure absente ou absurde ne propose rien : l'avis ne s'affiche pas à tort.
  for (const [l, h] of [[0, 0], [NaN, 800], [-1, 900], [undefined, undefined]])
    assert.equal(D.ecranSousTreizePouces(l, h), false, `${l}×${h}`);
  // La page ne grossit ce qui se touche que sous (pointer: coarse) : la souris sur grand écran ne change pas.
  const css = fs.readFileSync(new URL("../src/app/(app)/srotas/decodeur-srotas.module.css", import.meta.url), "utf8");
  const repere = "Le décodeur au doigt, sur iPad";
  const apres = css.slice(css.indexOf(repere));
  assert.ok(apres.length > 500 && css.indexOf(repere) > 0);
  const horsMedia = apres.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const selecteurs = [...horsMedia.matchAll(/:global\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(selecteurs.length > 0);
  assert.deepEqual(selecteurs.filter((s) => !/^\.ds-(petit|paysage|couches)\b/.test(s)), [], "hors @media, seules les bandes nouvelles ont une règle");
  // La troisième colonne à la demande (Patrick 05.12, 17h05) ne cache des colonnes que sous (pointer: coarse).
  assert.match(apres, /@media \(pointer: coarse\) \{[^@]*\.ds-tableau \.c2\)[^@]*display: none/);
  const ecran = fs.readFileSync(new URL("../src/app/(app)/srotas/decodeur-srotas.tsx", import.meta.url), "utf8");
  assert.match(ecran, /className=\{`c\$\{c\}/, "chaque cellule porte sa colonne");
  assert.match(ecran, /setCoucheVue\(coucheVue === c \? 0 : c\)/, "toucher la colonne ouverte la referme");
});

test("au-dessus du titre : Les syndromes selon MTC, le texte de Patrick (12.12), mot pour mot", () => {
  const l = D.AU_DESSUS;
  assert.equal(l.titre, "Les syndromes selon MTC");
  assert.match(l.intro, /^Le point \*\*SP4 \(Gongsun\)\*\*, situé sur le méridien de la Rate/);
  assert.deepEqual(l.sections.map((s) => s.titre), [
    "🩺 Les syndromes selon la Médecine Traditionnelle Chinoise (MTC)",
    "🔬 Applications cliniques et syndromes médicaux occidentaux",
    "💎 En résumé",
  ]);
  assert.deepEqual(l.sections.map((s) => s.blocs.map((b) => b.type).join(",")), ["p,ul", "p,ul,volet", "p"], "phrase de fin de l'IA retirée (Patrick 12.12)");
  assert.equal(l.sections[0].blocs[1].items.length, 3);
  assert.equal(l.sections[1].blocs[1].items.length, 3);
  assert.match(l.sections[0].blocs[0].text, /\(ou \*Thoroughfare Vessel\*\)\.$/);
  assert.match(l.sections[0].blocs[1].items[1], /souvent appelé « mer des sangs »/);
  assert.match(l.sections[0].blocs[1].items[0], /C'est son application la plus courante, radiesthésiquement dans 93 % des cas\. Le point/, "Patrick 12.12");
  assert.match(l.sections[2].blocs[0].text, /troubles fonctionnels digestifs et douloureux\.$/);
});

test("Applications cliniques : volet replié à la fin de la section 🔬 (Patrick 12.12), mot pour mot", () => {
  const blocs = D.AU_DESSUS.sections[1].blocs;
  assert.deepEqual(blocs.map((b) => b.type), ["p", "ul", "volet"]);
  const v = blocs[2].lecture;
  assert.equal(v.titre, "Applications cliniques");
  assert.match(v.intro, /^Le point \*\*SP4 \(Gongsun\)\*\* est effectivement au cœur/);
  assert.match(v.intro, /\(SII\)\*\*\. Les recherches modernes/, "sans espace avant le point");
  assert.deepEqual(v.sections.map((s) => s.titre), [
    "🩺 Indications cliniques principales",
    "⚙️ Mécanismes d'action étudiés",
  ], "Marfan retiré (Patrick 12.12)");
  assert.deepEqual(v.sections.map((s) => s.blocs.map((b) => b.type).join(",")), ["p,ul", "p,ul"], "phrase de fin de l'IA retirée (Patrick 12.12)");
  assert.equal(v.sections[1].blocs[1].items.length, 4);
  assert.ok(!JSON.stringify(v.sections).includes("Marfan"));
  assert.ok(!JSON.stringify(D.AU_DESSUS, (k, x) => (k === "source" ? undefined : x)).includes("n'hésitez pas"), "aucune formule de fin de l'IA dans les deux volets");
});
