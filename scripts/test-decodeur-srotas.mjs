// Test du décodeur des srotas (carte 86b69d94). `node --test scripts/test-decodeur-srotas.mjs` (Node 24 lit le .ts).
// Chaque test est une décision de Patrick du 02.12.2026, prise sur le prototype.
import test from "node:test";
import assert from "node:assert/strict";
import * as D from "../src/lib/srotas/decodeur.ts";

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

test("menus portés : Respiration (10 types, un seul), Body temperature, Emotions", () => {
  assert.equal(D.CHOIX_UNIQUE["1"].options.length, 10);
  assert.ok(D.FREQ["10"] && D.FREQ["127"]);
  assert.deepEqual(D.EMO_SUR, [2]);
  assert.deepEqual(D.BDE_TYPES, ["Angel", "Antichrist", "Great Adversary"]);
});
