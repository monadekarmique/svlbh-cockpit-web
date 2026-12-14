// Source unique de vérité pour la navigation cockpit.
// Utilisé par :
//   - src/app/(app)/dashboard/page.tsx (tiles avec icône + desc)
//   - src/app/(app)/layout.tsx (NAV header avec juste label)
// Modifier l'ordre/ajouter/retirer un module ici met à jour les 2.

export type CockpitNavGroup =
  | "shamanes"
  | "routines"
  | "chakras"
  | "akakarm"
  | "cabinet"
  | "support"
  | "monde15"
  | "owner";

export type CockpitNavItem = {
  href: string;
  label: string;
  /** Label court pour le NAV header (défaut : label) */
  navLabel?: string;
  icon: string;
  desc: string;
  color: string;
  group: CockpitNavGroup;
  /** Item réservé : visible seulement si la personne y a droit (ex. /srotas : ST6 + Anne). */
  reserve?: "srotas";
};

export const COCKPIT_NAV: CockpitNavItem[] = [
  // ── Bloc Shamanes ──
  {
    href: "/shamanes",
    label: "Shamanes du ◉",
    navLabel: "Shamanes",
    icon: "👥",
    desc: "8 codes praticien·nes + badges sessions pending",
    color: "#000099",
    group: "shamanes",
  },
  {
    href: "/scores",
    label: "Scores de Lumière",
    navLabel: "Scores",
    icon: "💡",
    desc: "SLA · SLSA · SLPMO · SLM avec seuils",
    color: "#C28D43",
    group: "shamanes",
  },
  {
    href: "/historique",
    label: "Historique sessions",
    navLabel: "Historique",
    icon: "📜",
    desc: "Timeline · diff log · provocations",
    color: "#6B3A8A",
    group: "shamanes",
  },

  {
    href: "/audit-entites",
    label: "Audit Entités Relationnelles",
    navLabel: "Audit Entités",
    icon: "🔬",
    desc: "Big data 9D×33C — entités familiales, CBS lignées, signatures chromatiques",
    color: "#8B3A62",
    group: "shamanes",
  },

  // ── Bloc Routines ──
  {
    href: "/routines",
    label: "Routine matin",
    navLabel: "Routines",
    icon: "🔄",
    desc: "Quotas billing certifiées + checks énergie M/F",
    color: "#7C3AED",
    group: "routines",
  },
  // Sous Routine matin (Patrick 02.12.2026 : « Met le dans le Menu NAV Routines / Sous Routines du matin »).
  {
    href: "/srotas",
    label: "Décodeur des srotas",
    navLabel: "Srotas",
    icon: "🜄",
    desc: "16 srotas · 149 données · ce qui bloque, Gu, solution — ST6 et Anne",
    color: "#2F4FF0",
    group: "routines",
    reserve: "srotas",
  },
  {
    href: "/traces",
    label: "API Traces",
    navLabel: "Traces",
    icon: "📊",
    desc: "Observabilité backend — requêtes, erreurs, latences",
    color: "#6366F1",
    group: "routines",
  },
  {
    href: "/tores",
    label: "Tores énergétiques",
    navLabel: "Tores",
    icon: "🌀",
    desc: "4 dimensions : Champ · Glycémie · Sclérose · Sclérose tissulaire",
    color: "#0E7490",
    group: "routines",
  },
  {
    href: "/demandes",
    label: "Fenêtres efficaces",
    navLabel: "Fenêtres",
    icon: "⏳",
    desc: "Cas parfaits Si Zhu 四柱 · prochaines fenêtres temporelles (Zi Wu Liu Zhu)",
    color: "#1D9E75",
    group: "routines",
  },

  // ── Bloc Chakras (MTC) ──
  {
    href: "/hdom",
    label: "Décodage hDOM",
    navLabel: "hDOM",
    icon: "🜃",
    desc: "Séance complète au pendule — 15 générations, Gui, 33 chakras, pierres. ST5+",
    color: "#BE185D",
    group: "chakras",
  },
  {
    href: "/chakras",
    label: "Chakras / Dimensions",
    navLabel: "Chakras",
    icon: "◈",
    desc: "46 chakras hDOM sur 11 dimensions (D22, D9-D1, D99)",
    color: "#BE185D",
    group: "chakras",
  },
  {
    href: "/benshen",
    label: "Benshen · Chrono-Acupuncture",
    navLabel: "Benshen",
    icon: "🧠",
    desc: "GB13 本神 · 4 Piliers Bazi 四柱 · acupoints chrono-optimaux + sélecteur de méridien",
    color: "#4A7C3F",
    group: "chakras",
  },
  {
    href: "/chrono-fu",
    label: "Chrono Fu",
    icon: "⏰",
    desc: "6 organes Fu MTC · Zi Wu Liu Zhu · organe actif live",
    color: "#4A7C3F",
    group: "chakras",
  },
  {
    href: "/linggui-bafa",
    label: "Linggui Bafa 灵龟八法",
    navLabel: "Linggui Bafa",
    icon: "灵",
    desc: "8 points de confluence MTC · paire active selon Tian Gan / Di Zhi",
    color: "#C28D43",
    group: "chakras",
  },
  {
    href: "/pierres",
    label: "Pierres d'enseignement",
    navLabel: "Pierres",
    icon: "💎",
    desc: "8 pierres de protection — Tourmaline, Obsidienne, Nuummite…",
    color: "#1E3A8A",
    group: "chakras",
  },

  // ── Owner (ST6 only — gate côté layout via requireOwner) ──
  {
    href: "/admin",
    label: "Admin",
    icon: "🛠️",
    desc: "Gestion stx praticiennes, révocations, whitelist cockpit_access",
    color: "#9333EA",
    group: "owner",
  },
  {
    // 04.12.2026 — Patrick : « j'ai besoin dans cockpit d'une page qui me permette de revoir les savoirs de DiGiSha et
    // travailler sur les savoir à construire ».
    href: "/admin/digisha/savoirs",
    label: "Savoirs de DiGiSha",
    navLabel: "Savoirs DiGiSha",
    icon: "🧠",
    desc: "Ce que DiGiSha sait (savoirs des apps, lexique, fiches) et ce qui reste à construire (termes, entrées à valider)",
    color: "#6D28D9",
    group: "owner",
  },
  {
    href: "/pathologies-entites",
    label: "Pathologies & entités",
    navLabel: "Pathologies",
    icon: "📖",
    desc: "Monter une séquence depuis les canaux, les fils et DiGiSha — puis la publier dans un groupe ou y ajouter quelqu'un",
    color: "#86198F",
    // Patrick, 21.10.2026 : « tu peux envoyer le lien à Anne vers cockpit / pathologies-entités » — une page pour tout le
    // monde (ST5+), le périmètre tenu par la base : une praticienne y voit ses groupes, jamais les ponts de Patrick.
    group: "shamanes",
  },
  {
    href: "/releve-hebdo",
    label: "Relevé du lundi",
    navLabel: "Relevé",
    icon: "🗂️",
    desc: "Les groupes découverts sur les ponts : inscrire au ramassage ou écarter, groupe par groupe",
    color: "#15803D",
    group: "owner",
  },
  {
    href: "/suppressions-compte",
    label: "Suppressions de compte",
    navLabel: "Suppressions",
    icon: "🗑️",
    // Patrick, 08.12.2026 : « comment puis-savoir si qqn a appuyé sur le bouton supprimer mon compte ? », puis « oui ».
    desc: "Chaque appui sur « Supprimer mon compte » dans une app : les demandes ouvertes et les jours qui restent",
    color: "#B91C1C",
    group: "owner",
  },
  {
    href: "/semaine-acceleration",
    label: "Semaine d'accélération · auteur",
    navLabel: "Semaine d'accélération",
    icon: "✦",
    desc: "Les 36 modules et leurs liens : à retester à 300 %, blocs à vérifier, liens sans bloc, chapitres des livres",
    color: "#8B3A62",
    group: "owner",
  },
  {
    href: "/canaux-recoltes",
    label: "Canaux récoltés",
    navLabel: "Canaux",
    icon: "🎚️",
    desc: "Pour chaque groupe et chaque fil : récolté, transcrit, résumé du jour — un interrupteur par usage",
    color: "#0E7490",
    group: "owner",
  },
  {
    href: "/resumes-abo",
    label: "Résumés à relire",
    navLabel: "Résumés",
    icon: "📝",
    desc: "« Ce que tu as manqué » : relire le résumé du jour de chaque groupe Abo, le corriger, le publier aux membres",
    color: "#7C3AED",
    group: "owner",
  },
  {
    href: "/etat-flotte",
    label: "État de la flotte",
    navLabel: "Flotte",
    icon: "🛰️",
    desc: "Pins, socles, tags hors convention — généré par la mesure, jamais saisi",
    color: "#475569",
    group: "owner",
  },
  {
    href: "/ce-qui-attend-dehors",
    label: "Ce qui attend dehors",
    navLabel: "Dehors",
    icon: "📬",
    desc: "L'argent promis pas encore arrivé, les factures sans paiement, les apps envoyées jamais ouvertes — mesuré, jamais saisi",
    color: "#B45309",
    group: "owner",
  },
  {
    href: "/compliance",
    label: "Compliance",
    icon: "📋",
    desc: "DPIA, registre Art. 30, journaux audit, DPA",
    color: "#0891B2",
    group: "owner",
  },
  {
    href: "/facturation",
    label: "Facturation",
    icon: "💰",
    desc: "Paiements praticiennes, PostFinance, exports comptables",
    color: "#15803D",
    group: "owner",
  },
  {
    href: "/tva",
    label: "Décompte TVA",
    navLabel: "TVA",
    icon: "🧾",
    desc: "Détail ligne à ligne du semestre — chaque encaissement, retrouvable en banque",
    color: "#15803D",
    group: "monde15",
  },
  {
    href: "/modele",
    label: "Modèle économique",
    navLabel: "Modèle",
    icon: "🌍",
    desc: "Charges fixes, point de bascule, marge par prestation",
    color: "#1D4ED8",
    group: "monde15",
  },
  {
    href: "/campagne-5jours",
    label: "Campagne cinq matins",
    navLabel: "Cinq matins",
    icon: "📣",
    desc: "Session du 14.11.2026 : ce qui est parti chaque jour sur TikTok, Instagram, WhatsApp et Snap, et ce que ça rend.",
    color: "#b39ddb",
    group: "monde15",
  },
  {
    href: "/versions",
    label: "Versions du modèle",
    navLabel: "Versions",
    icon: "🗂️",
    desc: "Chaque version figée : ce qui change, et ce qui restait ouvert",
    color: "#475569",
    group: "monde15",
  },
  {
    href: "/simulateur",
    label: "Simulateur d’acquisition",
    navLabel: "Simulateur",
    icon: "📈",
    desc: "TikTok et Snap → découverte → ST2 : quand la bascule arrive",
    color: "#7C3AED",
    group: "monde15",
  },
  {
    href: "/mois",
    label: "Ce qui reste par mois",
    navLabel: "Ce qui reste",
    icon: "📉",
    desc: "Encaissé moins TVA, charges et reversements — mois par mois",
    color: "#0F766E",
    group: "monde15",
  },
  {
    href: "/tresorerie",
    label: "Trésorerie par semaine",
    navLabel: "Trésorerie",
    icon: "💧",
    desc: "Flux de l’activité semaine par semaine — et ce que tu détiens pour Cornelia ou Anne",
    color: "#0E7490",
    group: "monde15",
  },
  {
    href: "/charges",
    label: "Charges & impôt préalable",
    navLabel: "Charges",
    icon: "🧮",
    desc: "Qualifier chaque dépense des relevés — TVA récupérable",
    color: "#B45309",
    group: "monde15",
  },
  {
    href: "/statutspostfinance",
    label: "Statut PostFinance",
    navLabel: "PostFinance",
    icon: "🏦",
    desc: "Santé de la solution bancaire suisse — encaissements, échecs, rapprochement",
    color: "#FFCC00",
    group: "owner",
  },

  // ── Support (co-browsing) — visible à toutes les praticiennes
  {
    href: "/z3-inbox",
    label: "Queue z3 — certifiées-pro",
    navLabel: "Queue z3",
    icon: "📥",
    desc: "Inbox WhatsApp +41 79 930 28 00 (bridge z3) — lecture + réponses, réservé au canal z4",
    color: "#25D366",
    group: "support",
  },
  {
    href: "/support",
    label: "Support · Co-browsing",
    navLabel: "Support",
    icon: "💬",
    desc: "Partager mon onglet navigateur avec Patrick / Anne pour accompagnement en direct (WebRTC, données CH, 60 min max, consentement explicite)",
    color: "#2563EB",
    group: "support",
  },

  // ── Préparation Soins au Cabinet (ST6 strict — DEC Patrick 2026-08-06 :
  //    « préparation Soins au Cabinet pour ST5+ gated ST6 ». Les soins sont
  //    délivrés au cabinet pour des ST5+ ; la préparation est gatée ST6
  //    via requireSt6, nav visible ST6 seulement — includeCabinet). ──
  {
    href: "/soins-cabinet",
    label: "Préparation Soins au Cabinet",
    navLabel: "Prépa Soins Cabinet",
    icon: "🕯️",
    desc: "Préparations des soins délivrés au cabinet pour ST5+ — sources, verbatims, lecture VLBH, points à mesurer",
    color: "#7A0F26",
    group: "cabinet",
  },

  // ── Bloc Dettes AkaKarm ──
  {
    href: "/dettes-akakarm-articles",
    label: "Articles AkaKarm",
    navLabel: "Articles",
    icon: "📄",
    desc: "Palette de Lumière (port), audits & lectures sur les dettes akakarmiques",
    color: "#8B3A62",
    group: "akakarm",
  },
  // Envoyer un article aux apprenantes ST3+ actives (carte 8bf8cb45, Patrick 14.12.2026) — ST6.
  {
    href: "/envoi-article",
    label: "Envoyer un article",
    navLabel: "Envoi",
    icon: "📨",
    desc: "Aux apprenantes ST3+ actives par WhatsApp (z3 par défaut) : lien vers priv, « Envoyé par ton mentor »",
    color: "#8B3A62",
    group: "akakarm",
  },
];

/** Items du NAV header (label court, sans Dashboard car ajouté séparément). */
export function navItems(): { href: string; label: string }[] {
  return COCKPIT_NAV.map((i) => ({
    href: i.href,
    label: i.navLabel ?? i.label,
  }));
}

/** Métadonnées des 6 groupes affichés en dropdowns dans le NAV header. */
export const GROUP_LABELS: Record<CockpitNavGroup, string> = {
  shamanes: "Shamanes",
  routines: "Routines",
  chakras: "Chakras MTC",
  akakarm: "Dettes AkaKarm",
  cabinet: "Préparation Soins au Cabinet",
  support: "Support",
  monde15: "15ème Monde",
  owner: "Owner",
};

export type CockpitNavGroupRendered = {
  id: CockpitNavGroup;
  label: string;
  items: CockpitNavItem[];
};

/** Items regroupés par group, dans l'ordre du COCKPIT_NAV.
 * Si includeOwner=false, exclut le groupe "owner" (modules ST6).
 * DEC Patrick 2026-05-12 — apparaît auto dans la nav pour ST6 + Cercle SR.
 * Si includeCabinet=false, exclut le groupe "cabinet" (Préparation Soins au
 * Cabinet, ST6 STRICT — DEC Patrick 2026-08-06, Cercle SR ne suffit pas). */
export function groupedNav(options?: { includeOwner?: boolean; includeCabinet?: boolean; includeSrotas?: boolean }): CockpitNavGroupRendered[] {
  const includeOwner = options?.includeOwner ?? false;
  const includeSrotas = options?.includeSrotas ?? false;
  const includeCabinet = options?.includeCabinet ?? false;
  // Owner (ST6) fusionné EN TÊTE du groupe Support — gate conservé via includeOwner
  // (les non-ST6 ne voient pas les items Owner ; les pages restent gatées par requireOwner).
  // « 15ème Monde » — le monde économique : modèle, encaissements, charges,
  // ce qui reste. Gaté comme Owner (DEC Patrick 09.09.2026).
  const order: CockpitNavGroup[] = ["shamanes", "routines", "chakras", "akakarm", "cabinet", "monde15", "support"];
  return order
    .filter((id) => id !== "cabinet" || includeCabinet)
    .filter((id) => id !== "monde15" || includeOwner)
    .map((id) => {
      let items = COCKPIT_NAV.filter((i) => i.group === id && (i.reserve !== "srotas" || includeSrotas));
      if (id === "support") {
        const ownerItems = includeOwner
          ? COCKPIT_NAV.filter((i) => i.group === "owner")
          : [];
        items = [...ownerItems, ...items];
      }
      return { id, label: GROUP_LABELS[id], items };
    })
    .filter((g) => g.items.length > 0);
}
