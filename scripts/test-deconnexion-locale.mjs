// « Se déconnecter » ne ferme que la session de ce navigateur (carte 45e0fb37, 06.12.2026) : tout appel à
// auth.signOut( dans src/ doit porter scope: "local". Le défaut de supabase-js est « global » (toutes les sessions de
// la personne, apps comprises).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const RACINE = new URL("..", import.meta.url).pathname;

function fichiers(dossier) {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const p = join(dossier, e.name);
    if (e.isDirectory()) return e.name === "node_modules" || e.name.startsWith(".") ? [] : fichiers(p);
    return /\.(ts|tsx|js|mjs)$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [p] : [];
  });
}

export function appelsSansPorteeLocale(texte) {
  const fautifs = [];
  const re = /auth\s*\.\s*signOut\s*\(([^)]*)\)/g;
  for (let m; (m = re.exec(texte)); ) if (!/scope\s*:\s*["']local["']/.test(m[1])) fautifs.push(m[0]);
  return fautifs;
}

test("le témoin sait dire oui et non sur des cas connus", () => {
  assert.deepEqual(appelsSansPorteeLocale('await supabase.auth.signOut({ scope: "local" });'), []);
  assert.deepEqual(appelsSansPorteeLocale("await supabase.auth.signOut({ scope: 'local' });"), []);
  assert.deepEqual(appelsSansPorteeLocale("await supabase.auth.signOut();"), ["auth.signOut()"]);
  assert.deepEqual(appelsSansPorteeLocale('sb.auth.signOut({ scope: "global" })'), ['auth.signOut({ scope: "global" })']);
});

test("aucun « Se déconnecter » du site ne ferme les sessions des apps", () => {
  const vus = [];
  for (const f of fichiers(join(RACINE, "src"))) {
    const texte = readFileSync(f, "utf8");
    if (!/auth\s*\.\s*signOut\s*\(/.test(texte)) continue;
    vus.push(f);
    assert.deepEqual(appelsSansPorteeLocale(texte), [], f);
  }
  assert.ok(vus.length >= 1, "aucun appel à auth.signOut trouvé : le témoin ne regarde plus au bon endroit");
});
