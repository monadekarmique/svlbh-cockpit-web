// /admin/digisha/savoirs (Patrick, 10.12.2026 : « la page est d'une experience utilsiateur médiocre », puis « oui ») :
// onglets, une question à la fois, « À valider » par savoir, genre d'une ligne du lexique.
import test from "node:test";
import assert from "node:assert/strict";
import { dateEtHeure, genreDuLexique, grouperAValider, nombre, ongletDe, suivante } from "../src/lib/digisha-savoirs-page.ts";

// 11.12.2026, Patrick : « je veux que le nombre de caractère soient affiché dans la fenêtre et la date ».
test("la date d'une définition se lit à l'heure suisse, avec l'heure", () => {
  // « Protocole 450 % », appris_le rendu par la base : 2026-12-10 21:56:28.778093+00
  assert.equal(dateEtHeure("2026-12-10T21:56:28.778093+00:00"), "10.12.26 à 22h56");
  assert.equal(dateEtHeure("2026-07-01T10:05:00Z"), "01.07.26 à 12h05");      // heure d'été : +2
  assert.equal(dateEtHeure("2026-12-10T23:30:00Z"), "11.12.26 à 00h30");      // minuit passé : le jour suivant
  assert.equal(dateEtHeure(null), "—");
  assert.equal(dateEtHeure("pas une date"), "—");
});

test("un nombre de caractères s'écrit avec ses milliers séparés", () => {
  assert.equal(nombre(4808).replace(/\D/g, ""), "4808");
  assert.notEqual(nombre(4808), "4808");
  assert.equal(nombre(812), "812");
});

test("l'onglet se lit dans l'adresse ; inconnu ou absent, c'est « À apprendre »", () => {
  assert.equal(ongletDe("lexique"), "lexique");
  assert.equal(ongletDe("fiches"), "fiches");
  assert.equal(ongletDe(undefined), "apprendre");
  assert.equal(ongletDe("n'importe"), "apprendre");
});

test("après une réponse, la question suivante s'ouvre ; à la fin, la première qui reste", () => {
  const ids = ["a", "b", "c", "d"];
  assert.equal(suivante(ids, new Set(), "b"), "c");
  assert.equal(suivante(ids, new Set(["c"]), "b"), "d");
  assert.equal(suivante(ids, new Set(["a"]), "d"), "b");
  assert.equal(suivante(ids, new Set(["a", "b", "c"]), "d"), null);
  assert.equal(suivante(["a"], new Set(), "a"), null);
});

test("« À valider » : un bloc par savoir, une entrée vue dans deux versions compte une fois", () => {
  const savoirs = {
    hdom: { titre: "Chakras hDOM", versions: [
      { entrees: [{ cle: "CV12", statut: "Temporaire si refermée rapidement" }, { cle: "CV17" }, { cle: "GV16", statut: "Temporaire si scellée" }] },
      { entrees: [{ cle: "CV12", statut: "Temporaire si refermée rapidement" }] },
    ] },
    benshen: { titre: "Benshen", versions: [{ entrees: [{ cle: "GB13", statut: " à valider " }, { cle: 5, statut: "" }] }] },
    rose: { titre: "Rose des Vents", versions: [{ entrees: [{ cle: "NNO" }] }] },
  };
  assert.deepEqual(grouperAValider(savoirs), [
    { savoir: "hdom", titre: "Chakras hDOM", entrees: [
      { cle: "CV12", statut: "Temporaire si refermée rapidement" }, { cle: "GV16", statut: "Temporaire si scellée" }] },
    { savoir: "benshen", titre: "Benshen", entrees: [{ cle: "GB13", statut: "à valider" }] },
  ]);
});

test("une ligne du lexique : définition, mauvaise interprétation ou terme exclu (textes de digisha_lexique)", () => {
  assert.equal(genreDuLexique("Patrick, 10.12.2026 : « la réponse est dans les cartes audit »"), "definition");
  assert.equal(genreDuLexique("MAUVAISE INTERPRÉTATION — Patrick a dit que ma lecture de « x » était fausse."), "mal");
  assert.equal(genreDuLexique("TERME EXCLU par Patrick — ce n'est pas un terme à expliquer."), "exclu");
  assert.equal(genreDuLexique(null), "definition");
});
