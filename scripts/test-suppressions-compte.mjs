// Test de la page /suppressions-compte (Patrick, 08.12.2026). `node --test scripts/test-suppressions-compte.mjs`.
import test from "node:test";
import assert from "node:assert/strict";
import { joursRestants, jourZurich, trier, libelleJours, urgence, estOuverte } from "../src/lib/suppressions-compte.ts";

const d = (id, etat, demandee_le, a_effacer_avant) => ({
  demande_id: id, compte: null, svlbh_id: null, consultante_id: null, app: "Désancrage", demandee_le, a_effacer_avant,
  etat, annulee_le: null, effacee_le: null, confirmee_le: null,
});

test("jours restants jusqu'à la date limite", () => {
  assert.equal(joursRestants("2027-01-05", "2026-12-08"), 28);
  assert.equal(joursRestants("2026-12-08", "2026-12-08"), 0);
  assert.equal(joursRestants("2026-12-07", "2026-12-08"), -1);
});

test("le jour se lit à Zurich, pas en UTC", () => {
  // 23h30 UTC le 31.12 = 00h30 le 01.01 à Zurich
  assert.equal(jourZurich(new Date("2026-12-31T23:30:00Z")), "2027-01-01");
});

test("ouvertes : demandée ou confirmée ; annulée et effacée sont closes", () => {
  assert.equal(estOuverte({ etat: "demandee" }), true);
  assert.equal(estOuverte({ etat: "confirmee" }), true);
  assert.equal(estOuverte({ etat: "annulee" }), false);
  assert.equal(estOuverte({ etat: "effacee" }), false);
});

test("la plus urgente d'abord, les closes à part", () => {
  const { ouvertes, closes } = trier([
    d("a", "demandee", "2026-12-06T19:00:00Z", "2027-01-05"),
    d("b", "annulee", "2026-12-06T14:00:00Z", "2027-01-05"),
    d("c", "demandee", "2026-11-20T10:00:00Z", "2026-12-20"),
  ], "2026-12-08");
  assert.deepEqual(ouvertes.map((x) => [x.demande_id, x.jours]), [["c", 12], ["a", 28]]);
  assert.deepEqual(closes.map((x) => x.demande_id), ["b"]);
});

test("libellés et urgence", () => {
  assert.equal(libelleJours(28), "28 jours restants");
  assert.equal(libelleJours(1), "1 jour restant");
  assert.equal(libelleJours(0), "dernier jour");
  assert.equal(libelleJours(-2), "dépassée de 2 jours");
  assert.equal(urgence(5), "rouge");
  assert.equal(urgence(10), "ambre");
  assert.equal(urgence(28), "neutre");
});
