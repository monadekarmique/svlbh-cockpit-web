// Témoin du modèle d'utilisation de l'IA du simulateur. `node --test scripts/test-modele-ia.mjs` (Node 24 lit le .ts).
import test from "node:test";
import assert from "node:assert/strict";
import { PROFILS_IA_MESURES, coutIaMoyenUsd, iaDuMoisChf, seuilCaZ4 } from "../src/lib/modele-ia.ts";

test("le coût moyen pondéré des trois profils mesurés : (16 + 2×3 + 4×0,6) / 7", () => {
  assert.equal(Math.round(coutIaMoyenUsd(PROFILS_IA_MESURES) * 1000) / 1000, 3.486);
});

test("des poids qui ne font pas 100 restent des poids ; aucun poids → 0, pas une division par zéro", () => {
  assert.equal(coutIaMoyenUsd({ ...PROFILS_IA_MESURES, partIntensive: 0, partReguliere: 0, partLegere: 5 }), 0.6);
  assert.equal(coutIaMoyenUsd({ ...PROFILS_IA_MESURES, partIntensive: 0, partReguliere: 0, partLegere: 0 }), 0);
});

test("l'IA du mois : z3 et z4 au coût moyen, z2 au sien, convertie en francs", () => {
  assert.equal(iaDuMoisChf(100, 10, 5, 4, 0, 0.8), 48);
  assert.equal(iaDuMoisChf(100, 10, 5, 4, 0.5, 1), 110);
});

test("le seuil de CA d'une z4 : l'IA d'une intensive divisée par le taux de contribution", () => {
  assert.equal(seuilCaZ4(16, 1, 0.03).toFixed(2), "533.33");
  assert.equal(seuilCaZ4(16, 1, 0.0075).toFixed(2), "2133.33");
  assert.equal(seuilCaZ4(16, 1, 0), null);
});
