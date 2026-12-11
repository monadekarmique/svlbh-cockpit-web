// « Ajouter au lexique » on /admin/digisha/savoirs (Patrick, 10.12.2026). The page must know, before writing, whether the
// base will answer a question, replace a learned text, or add a new term: same key as digisha_terme_cle_large().
// Every expected key below was returned by the base itself on 10.12.2026 at 22h56 (271 terms compared, 0 apart).
import test from "node:test";
import assert from "node:assert/strict";
import { cleLarge, compte, effetPrevu, longueur, messageDeLaBase, saisieRefusee, TERME_MAX, TEXTE_MAX } from "../src/lib/digisha-cle.ts";

const DE_LA_BASE = [
  ["La Gématrie", "gématrie"], ["les lettres Malachim", "lettresmalachim"], ["L'Âme", "âme"], ["l’égrégore", "égrégore"],
  ["d'Avalon", "avalon"], ["de la Lumière", "lumière"], ["Des Sephiroth", "sephiroth"], ["du Chi", "chi"],
  ["une forteresse", "forteresse"], ["un Gu", "gu"], ["« le Nun »", "nun"], ["Prāna (souffle)", "prāna"], ["(rien)", ""],
  ["SLSA5+", "slsa5"], ["z95 — phénicien", "z95phénicien"], ["le", "le"], ["lelien", "lelien"],
  ["Les  doubles   espaces", "doublesespaces"], ["  la tête", "tête"], ["ST4", "st4"], ["Œil d'Horus", "œildhorus"],
  ["ÉGO errant", "égoerrant"], ["de lapin", "delapin"], ["lambda", "lambda"], ["unité", "unité"], ["desert", "desert"],
  ["dune", "dune"], ["passage de la charge 135 × 10⁻¹⁵ V de GB à LR", "passagedelacharge13510vdegbàlr"],
];

test("la clé d'un terme est celle que la base calcule", () => {
  for (const [terme, cle] of DE_LA_BASE) assert.equal(cleLarge(terme), cle, terme);
});

test("une saisie vide, trop longue ou sans lettre est refusée avant d'écrire", () => {
  assert.equal(saisieRefusee("  ", "x"), "le terme est vide");
  assert.equal(saisieRefusee("Nun", " \n "), "la définition est vide");
  assert.match(saisieRefusee("a".repeat(TERME_MAX + 1), "x"), /121 caractères, 120 au plus/);
  assert.match(saisieRefusee("Nun", "x".repeat(TEXTE_MAX + 1)), /5501 caractères, 5500 au plus/);
  assert.match(saisieRefusee("(rien)", "x"), /aucune lettre/);
  assert.equal(saisieRefusee("Nun", "la quatorzième lettre"), null);
});

// Pose 2026-12-11a (Patrick, 11.12.2026 : « il te faut me modifier cette limite à 5500 caractères »). Mesuré au jeu à blanc
// de 01h11 : 5000 caractères gardés entiers, 5600 coupés à 5500 ; « Protocole 450 % » (4808) passe.
test("la limite est celle de la base : 5500 caractères, comptés comme elle les compte", () => {
  assert.equal(TEXTE_MAX, 5500);
  assert.equal(saisieRefusee("Protocole 450 %", "x".repeat(4808)), null);
  assert.equal(saisieRefusee("Nun", "x".repeat(5500)), null);
  // length() de Postgres compte les caractères, pas les unités UTF-16 : 🙏 en vaut un
  assert.equal(longueur("🙏"), 1);
  assert.equal(saisieRefusee("Nun", "🙏".repeat(5500)), null);
});

test("le compteur de la fenêtre : ce que la base gardera, et ce qui dépasse", () => {
  assert.deepEqual(compte("  Nun \n"), { n: 3, trop: 0, presque: false });
  assert.deepEqual(compte("x".repeat(4950)), { n: 4950, trop: 0, presque: false });
  assert.deepEqual(compte("x".repeat(4951)), { n: 4951, trop: 0, presque: true });
  assert.deepEqual(compte("x".repeat(5500)), { n: 5500, trop: 0, presque: true });
  assert.deepEqual(compte("x".repeat(5600)), { n: 5600, trop: 100, presque: false });
});

const L = (terme, statut, repondu_le = null, reponse = null) => ({ terme, statut, reponse, repondu_le });

test("une question ouverte du même terme reçoit la définition : rien n'est remplacé", () => {
  const lignes = [L("le Nun", "apprise", "2026-12-01T10:00:00+00:00", "ancien"), L("Nun", "releve")];
  assert.deepEqual(effetPrevu("nun", lignes), { effet: "repond", question: "Nun" });
});

test("un terme déjà appris se remplace : la page montre le texte le plus récent, celui que la base remplacerait", () => {
  const lignes = [
    L("Nun", "apprise", "2026-11-01T10:00:00+00:00", "plus ancien"),
    L("le Nun", "apprise", "2026-12-01T10:00:00+00:00", "le plus récent"),
    L("Nun", "ecartee"),
  ];
  const e = effetPrevu("« Nun »", lignes);
  assert.equal(e.effet, "remplace");
  assert.equal(e.ancien.reponse, "le plus récent");
});

test("un terme inconnu, ou seulement écarté, est un terme nouveau", () => {
  assert.deepEqual(effetPrevu("Samekh", [L("Nun", "apprise", "2026-12-01T10:00:00+00:00", "x")]), { effet: "nouveau" });
  assert.deepEqual(effetPrevu("Samekh", [L("Samekh", "ecartee"), L("Samekh", "mal_interprete")]), { effet: "nouveau" });
});

test("ce que la page dit de chaque réponse de la base", () => {
  assert.deepEqual(messageDeLaBase("nouveau"), { ok: true, message: "ajouté au lexique — DiGiSha le lit au plus tard dans 5 minutes" });
  assert.equal(messageDeLaBase("appris").ok, true);
  assert.match(messageDeLaBase("redefini").message, /remplace l'ancienne/);
  assert.equal(messageDeLaBase("refus").ok, false);
  assert.equal(messageDeLaBase("vide").ok, false);
  assert.match(messageDeLaBase("autre").message, /inattendue/);
});
