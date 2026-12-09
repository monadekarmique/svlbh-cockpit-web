// La touche Entrée sur /admin/digisha/savoirs : la même règle que DiGiSha web (Patrick, 09.12.2026).
// Même cas que svlbh-pro-web/src/lib/ai/digisha-saisie.test.ts.
import test from "node:test";
import assert from "node:assert/strict";
import { gesteEntree, sautDeLigne } from "../src/lib/digisha-saisie.ts";

const t = (plus = {}) => ({ key: "Enter", metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...plus });

test("↩ seul envoie", () => assert.equal(gesteEntree(t()), "envoyer"));

test("⌘↩, Ctrl+↩ et ⌥↩ vont à la ligne sans envoyer", () => {
  for (const k of ["metaKey", "ctrlKey", "altKey"]) assert.equal(gesteEntree(t({ [k]: true })), "a-la-ligne");
});

test("⇧↩, une composition en cours et une autre touche gardent le comportement du champ", () => {
  assert.equal(gesteEntree(t({ shiftKey: true })), "natif");
  assert.equal(gesteEntree(t({ isComposing: true })), "natif");
  assert.equal(gesteEntree(t({ keyCode: 229 })), "natif");
  assert.equal(gesteEntree(t({ key: "a", metaKey: true })), "natif");
});

test("le saut de ligne se pose au curseur, à la place de la sélection", () => {
  const z = { value: "un deux", selectionStart: 2, selectionEnd: 3,
    setRangeText(x, a, b) { this.value = this.value.slice(0, a) + x + this.value.slice(b); this.selectionStart = this.selectionEnd = a + x.length; } };
  assert.equal(sautDeLigne(z), "un\ndeux");
  assert.equal(z.selectionStart, 3);
});
