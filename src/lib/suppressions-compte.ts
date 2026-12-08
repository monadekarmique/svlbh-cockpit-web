// Demandes de suppression de compte (table demande_suppression_compte) — page /suppressions-compte.
// Patrick, 08.12.2026 : « comment puis-savoir si qqn a appuyé sur le bouton supprimer mon compte ? sur une de nos app ? »,
// puis, à « une page « Suppressions de compte » sur le cockpit, avec les demandes ouvertes et les jours restants » :
// « oui deux fois oui ». Pur : testé par scripts/test-suppressions-compte.mjs.

export type Demande = {
  demande_id: string;
  compte: string | null;
  svlbh_id: string | null;
  consultante_id: string | null;
  app: string | null;
  demandee_le: string;
  a_effacer_avant: string; // date (AAAA-MM-JJ) : 30 jours après la demande
  etat: string; // demandee · annulee · effacee · confirmee
  annulee_le: string | null;
  effacee_le: string | null;
  confirmee_le: string | null;
};

/** Le jour d'aujourd'hui à Zurich, en AAAA-MM-JJ. */
export function jourZurich(maintenant: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(maintenant);
}

/** Jours qui restent jusqu'à la date limite d'effacement (négatif = dépassée). */
export function joursRestants(aEffacerAvant: string, aujourdhui: string): number {
  const a = Date.parse(aEffacerAvant + "T00:00:00Z");
  const b = Date.parse(aujourdhui + "T00:00:00Z");
  return Math.round((a - b) / 86_400_000);
}

/** Une demande est ouverte tant qu'elle n'est ni annulée ni effacée. */
export function estOuverte(d: Pick<Demande, "etat">): boolean {
  return d.etat === "demandee" || d.etat === "confirmee";
}

/** Les demandes ouvertes, la plus urgente d'abord ; puis les autres, la plus récente d'abord. */
export function trier(demandes: Demande[], aujourdhui: string): { ouvertes: (Demande & { jours: number })[]; closes: Demande[] } {
  const ouvertes = demandes
    .filter(estOuverte)
    .map((d) => ({ ...d, jours: joursRestants(d.a_effacer_avant, aujourdhui) }))
    .sort((x, y) => x.jours - y.jours || x.demandee_le.localeCompare(y.demandee_le));
  const closes = demandes.filter((d) => !estOuverte(d)).sort((x, y) => y.demandee_le.localeCompare(x.demandee_le));
  return { ouvertes, closes };
}

/** Le libellé des jours restants. */
export function libelleJours(jours: number): string {
  if (jours < 0) return `dépassée de ${-jours} jour${jours === -1 ? "" : "s"}`;
  if (jours === 0) return "dernier jour";
  return `${jours} jour${jours === 1 ? "" : "s"} restant${jours === 1 ? "" : "s"}`;
}

/** La couleur des jours restants : rouge à 7 jours ou moins. */
export function urgence(jours: number): "rouge" | "ambre" | "neutre" {
  if (jours <= 7) return "rouge";
  if (jours <= 14) return "ambre";
  return "neutre";
}

export const ETATS: Record<string, string> = {
  demandee: "demandée",
  confirmee: "confirmée",
  annulee: "annulée",
  effacee: "effacée",
};
