// Liens de recherche Google dans les explications données à DiGiSha (Patrick, 09.12.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { lienGoogle, ligneGoogle, poserLigneGoogle, morceaux } from "../src/lib/liens.ts";

test("l'adresse encode la recherche, accents et espaces compris", () => {
  assert.equal(lienGoogle("  Musculus  deltoïdus "), "https://www.google.com/search?q=Musculus%20delto%C3%AFdus");
  assert.equal(ligneGoogle("Prāna"), "🔎 Google « Prāna » : https://www.google.com/search?q=Pr%C4%81na");
});

test("la ligne se pose sur sa propre ligne, au curseur, à la place de la sélection", () => {
  const r = poserLigneGoogle("Le Prāna est le souffle.", 3, 8, "Prāna");
  assert.equal(r.texte, "Le \n🔎 Google « Prāna » : https://www.google.com/search?q=Pr%C4%81na\n est le souffle.");
  assert.equal(r.texte.slice(0, r.curseur).endsWith("Pr%C4%81na\n"), true);
  assert.equal(poserLigneGoogle("", 0, 0, "x").texte, "🔎 Google « x » : https://www.google.com/search?q=x");
  assert.equal(poserLigneGoogle("ligne\n", 6, 6, "x").texte, "ligne\n🔎 Google « x » : https://www.google.com/search?q=x");
});

test("les adresses deviennent des morceaux à part, sans la ponctuation qui les suit", () => {
  assert.deepEqual(morceaux("voir https://a.ch/b?q=1. et http://c.de"), [
    { texte: "voir " }, { texte: "https://a.ch/b?q=1", lien: "https://a.ch/b?q=1" }, { texte: ". et " },
    { texte: "http://c.de", lien: "http://c.de" },
  ]);
  assert.deepEqual(morceaux("sans lien"), [{ texte: "sans lien" }]);
});
