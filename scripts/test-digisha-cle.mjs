// « Ajouter au lexique » on /admin/digisha/savoirs (Patrick, 10.12.2026). The page must know, before writing, whether the
// base will answer a question, replace a learned text, or add a new term: same key as digisha_terme_cle_large().
// Every expected key below was returned by the base itself on 10.12.2026 at 22h56 (271 terms compared, 0 apart).
import test from "node:test";
import assert from "node:assert/strict";
import { cleLarge, effetPrevu, messageDeLaBase, saisieRefusee, TERME_MAX, TEXTE_MAX } from "../src/lib/digisha-cle.ts";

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
  assert.match(saisieRefusee("Nun", "x".repeat(TEXTE_MAX + 1)), /4001 caractères, 4000 au plus/);
  assert.match(saisieRefusee("(rien)", "x"), /aucune lettre/);
  assert.equal(saisieRefusee("Nun", "la quatorzième lettre"), null);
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
