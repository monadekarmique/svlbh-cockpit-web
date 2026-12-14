// Envoyer un article aux apprenantes ST3+ (carte 8bf8cb45) — les règles, en fonctions PURES, sans import :
// scripts/test-envoi-article.mjs les rejoue. Chaque règle est un mot de Patrick du 14.12.2026 (fenêtre de cockpit) :
//   · « Les 2 de Dettes akakarmiques » : SP4 Gongsun et la présentation de la Palette de lumière, lus sur priv ;
//   · « Court, sans prénom » : « Envoyé par ton mentor : « <titre> » — <lien> » ;
//   · « 1 et 2 » : un bandeau « Envoyé par ton mentor » en haut de l'article sur priv ET une notification push ;
//   · « seulement les 5 actives » : ST3 et plus, statut ACTIVE, hors comptes de test et de revue ;
//   · « par défaut elles sortent toutes par z3 ».

export type Article = {
  slug: string;
  titre: string;
  /** Adresse de l'article sur priv, gardée ST3 par priv (src/lib/gardes-de-lecture.ts de svlbh-priv-web). */
  cheminPriv: string;
  /** Vrai quand l'article est publié sur priv : tant qu'il est faux, le cockpit n'envoie pas (le lien serait mort). */
  surPriv: boolean;
};

export const ARTICLES: readonly Article[] = [
  {
    slug: "sp4-gongsun-et-les-huit-points-confluents",
    titre: "SP4 Gongsun et les huit points confluents",
    cheminPriv: "/lire/dettes-akakarmiques/sp4-gongsun-et-les-huit-points-confluents",
    surPriv: true, // en ligne sur priv depuis le 14.12.2026 à 16:40 (priv b223810, carte 56adf5c1)
  },
  {
    slug: "palette-de-lumiere-presentation",
    titre: "La Palette de Lumière — présentation, symbolique & mode d'emploi",
    cheminPriv: "/lire/dettes-akakarmiques/palette-de-lumiere-presentation",
    surPriv: true, // en ligne sur priv depuis le 14.12.2026 à 16:40 (priv b223810, carte 56adf5c1)
  },
];

export const PRIV_ORIGINE = "https://priv.svlbh.com";
/** Le paramètre que priv lit pour afficher le bandeau « Envoyé par ton mentor ». */
export const PARAM_ENVOI = "envoi=mentor";
export const TITRE_PUSH = "Envoyé par ton mentor";
/** Événement de la fonction push-to-praticienne : hors de son tableau APP_ATTITREE, il sonne Priv-1, sinon priv sur le web. */
export const EVENEMENT_PUSH = "article_mentor";

export const PONTS = ["z3", "z4"] as const;
export type Pont = (typeof PONTS)[number];
export const PONT_PAR_DEFAUT: Pont = "z3";

export const STADES_DESTINATAIRES = ["ST3", "ST4", "ST5"] as const;

export const articleDe = (slug: string): Article | undefined => ARTICLES.find((a) => a.slug === slug);

export const lienPriv = (a: Article): string => `${PRIV_ORIGINE}${a.cheminPriv}?${PARAM_ENVOI}`;

/** Le texte exact qui part sur WhatsApp. */
export const messageEnvoi = (a: Article): string =>
  `${TITRE_PUSH} : « ${a.titre} » — ${lienPriv(a)}`;

export type Profil = {
  svlbh_id: string; first_name: string | null; last_name: string | null; stx: string | null;
  pro_status: string | null; compte_test: boolean | null; is_review: boolean | null;
};
export type Numero = { svlbh_id: string; jid?: string | null; phone?: string | null };

export type Destinataire = {
  svlbh_id: string; nom: string; stx: string;
  /** JID de téléphone (« 41…@s.whatsapp.net ») ou null : sans numéro, pas d'envoi. */
  jid: string | null;
};

const JID_TEL = /^[0-9]+@s\.whatsapp\.net$/;

/** Le JID d'une personne : un JID de téléphone connu d'abord, sinon celui qu'on tire d'un numéro. Les LID ne servent pas. */
export function jidDe(numeros: Numero[]): string | null {
  for (const n of numeros) if (n.jid && JID_TEL.test(n.jid)) return n.jid;
  for (const n of numeros) {
    const chiffres = (n.phone ?? "").replace(/\D/g, "").replace(/^00/, "");
    if (chiffres.length >= 8) return `${chiffres}@s.whatsapp.net`;
  }
  return null;
}

/** Les destinataires : ST3+ actives, réelles, triées par stade puis par nom. */
export function destinataires(profils: Profil[], numeros: Numero[]): Destinataire[] {
  const parId = new Map<string, Numero[]>();
  for (const n of numeros) parId.set(n.svlbh_id, [...(parId.get(n.svlbh_id) ?? []), n]);
  return profils
    .filter((p) => (STADES_DESTINATAIRES as readonly string[]).includes(p.stx ?? "")
      && p.pro_status === "ACTIVE" && !p.compte_test && !p.is_review)
    .map((p) => ({
      svlbh_id: p.svlbh_id,
      nom: [p.first_name, p.last_name].filter(Boolean).join(" ") || p.svlbh_id,
      stx: p.stx as string,
      jid: jidDe(parId.get(p.svlbh_id) ?? []),
    }))
    .sort((a, b) => b.stx.localeCompare(a.stx) || a.nom.localeCompare(b.nom, "fr"));
}

/** « …12 34 » : assez pour reconnaître le numéro, sans l'afficher en entier. */
export const finDuNumero = (jid: string | null): string => {
  const c = (jid ?? "").split("@")[0];
  return c.length >= 4 ? `…${c.slice(-4, -2)} ${c.slice(-2)}` : "";
};

/** Une notification par personne, par article et par jour : un double clic ne la fait pas sonner deux fois. */
export const cleAntiDoublon = (slug: string, svlbhId: string, jour: string): string =>
  `${EVENEMENT_PUSH}:${slug}:${svlbhId}:${jour}`;
