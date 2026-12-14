// Les articles HTML de Dettes AkaKarm passent par la garde d'entrée du cockpit (carte 1db830e6, 14.12.2026).
// `node --test scripts/test-articles-akakarm.mjs`.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const page = fs.readFileSync("src/app/(app)/dettes-akakarm-articles/page.tsx", "utf8");
const fichiers = [...page.matchAll(/"\/dettes-akakarm-docs\/([a-z0-9-]+\.html)"/g)].map((m) => m[1]);

test("chaque article listé par la page est servi par la route gardée, depuis contenus/", () => {
  assert.ok(fichiers.length >= 2, "la page liste ses articles");
  for (const f of fichiers) assert.ok(fs.existsSync(`contenus/dettes-akakarm-docs/${f}`), f);
  assert.ok(fs.existsSync("src/app/(app)/dettes-akakarm-docs/[fichier]/route.ts"));
});

test("aucun article ne reste dans public/, où seule une session suffisait", () => {
  assert.equal(fs.existsSync("public/dettes-akakarm-docs"), false);
});
