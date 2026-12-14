// Test de l'envoi d'articles aux apprenantes ST3+ (carte 8bf8cb45). `node --test scripts/test-envoi-article.mjs`.
// Chaque test tient un mot de Patrick du 14.12.2026 (fenêtre de cockpit).
import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../src/lib/envoi-article/regles.ts";

test("« Les 2 de Dettes akakarmiques » : SP4 Gongsun et la Palette, lus sur priv", () => {
  assert.deepEqual(R.ARTICLES.map((a) => a.slug), ["sp4-gongsun-et-les-huit-points-confluents", "palette-de-lumiere-presentation"]);
  for (const a of R.ARTICLES) {
    assert.ok(R.lienPriv(a).startsWith("https://priv.svlbh.com/"), a.slug);
    assert.ok(R.lienPriv(a).endsWith("?envoi=mentor"), "le bandeau se lit dans l'adresse");
  }
});

test("« Court, sans prénom » : le texte exact", () => {
  const a = R.articleDe("sp4-gongsun-et-les-huit-points-confluents");
  assert.equal(R.messageEnvoi(a),
    "Envoyé par ton mentor : « SP4 Gongsun et les huit points confluents » — https://priv.svlbh.com/lire/dettes-akakarmiques/sp4-gongsun-et-les-huit-points-confluents?envoi=mentor");
});

const p = (id, stx, extra = {}) => ({ svlbh_id: id, first_name: id, last_name: null, stx, pro_status: "ACTIVE", compte_test: false, is_review: false, ...extra });

test("« seulement les 5 actives » : ST3 à ST5, ACTIVE, hors test et revue ; pas Patrick (ST6)", () => {
  const profils = [
    p("a", "ST5"), p("b", "ST4"), p("c", "ST3"),
    p("passive", "ST3", { pro_status: "PASSIVE" }), p("revoquee", "ST3", { pro_status: "REVOKED" }),
    p("banc", "ST4", { compte_test: true }), p("revue", "ST4", { is_review: true }),
    p("patrick", "ST6"), p("st2", "ST2"),
  ];
  assert.deepEqual(R.destinataires(profils, []).map((d) => d.svlbh_id), ["a", "b", "c"]);
});

test("le numéro : un JID de téléphone d'abord, sinon tiré du numéro ; les LID ne servent pas", () => {
  assert.equal(R.jidDe([{ svlbh_id: "x", jid: "123@lid" }, { svlbh_id: "x", jid: "41790000000@s.whatsapp.net" }]), "41790000000@s.whatsapp.net");
  assert.equal(R.jidDe([{ svlbh_id: "x", jid: "123@lid", phone: "+41 79 000 00 00" }]), "41790000000@s.whatsapp.net");
  assert.equal(R.jidDe([{ svlbh_id: "x", phone: "0041 79 000 00 00" }]), "41790000000@s.whatsapp.net");
  assert.equal(R.jidDe([{ svlbh_id: "x", jid: "123@lid" }]), null);
  assert.equal(R.jidDe([]), null);
  const [d] = R.destinataires([p("sans", "ST4")], [{ svlbh_id: "autre", jid: "41790000000@s.whatsapp.net" }]);
  assert.equal(d.jid, null, "sans numéro : pas d'envoi");
});

test("« par défaut elles sortent toutes par z3 »", () => {
  assert.equal(R.PONT_PAR_DEFAUT, "z3");
  assert.deepEqual([...R.PONTS], ["z3", "z4"], "les deux ponts que le cockpit sait joindre (registre bridge, 14.12)");
});

test("la page ne montre que la fin du numéro", () => {
  assert.equal(R.finDuNumero("41791234567@s.whatsapp.net"), "…45 67");
  assert.equal(R.finDuNumero(null), "");
});

test("une notification par personne, article et jour", () => {
  assert.equal(R.cleAntiDoublon("sp4", "id1", "2026-12-14"), "article_mentor:sp4:id1:2026-12-14");
});

test("les deux articles sont sur priv : l'envoi est ouvert (priv b223810, 14.12 16:40, carte 56adf5c1)", () => {
  // Un article ajouté à ARTICLES naît fermé (surPriv: false) jusqu'à sa publication sur priv ; ce test suit la liste.
  assert.deepEqual(R.ARTICLES.map((a) => a.surPriv), [true, true]);
});
