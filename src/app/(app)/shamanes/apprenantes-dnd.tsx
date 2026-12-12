"use client";

// Apprenantes — vue statique groupée par catégorie. Owner ST6 uniquement.
// DEC Patrick 2026-05-29 : drag-and-drop retiré (rendait le survol mobile
// impraticable et ne fonctionnait pas correctement). Pour changer un tier
// d'apprenante, éditer directement la table apprenante_tier en DB ou
// APPRENANTES dans shamanes.ts.
// DEC Patrick 2026-05-18 (legacy).

import { useState } from "react";
import { TIER_LABEL, TIER_COLOR } from "@/lib/cercle/shamanes";
import type { ParticipantTier } from "@/lib/cercle/shamanes";
import { lookupMembership } from "@/lib/cercle/akashiques";
import type { AkashiqueMembership, Dhatu, DhatuMeta } from "@/lib/cercle/akashiques";
import type { DesaAtom } from "@/lib/cercle/desa";
import { DesaEditModal } from "./desa-edit-modal";
import { BdecGisantsModal } from "./bdec-gisants-modal";
import { setApprenanteNSB, setApprenanteNSBFamilial, setApprenanteNSBFamilialDescription } from "./nsb-action";
import { addApprenanteCachee, removeApprenanteCachee, setApprenanteCacheeCount } from "./apprenante-cachee-action";
import { ApprenanteCacheeCard, type CacheeData } from "./apprenante-cachee-card";

export type DnDApprenante = {
  name: string;
  /** UUIDv5 déterministe (cf. apprenanteSvlbhId) — clé pour les
   *  attributions DESA. Pas un vrai svlbh_id en DB. */
  svlbh_id: string;
  tier: "st4-active" | "st3-active" | "st1-active" | "formation" | "parcours-passif" | "cercle-akashique";
  emoji?: string;
  description?: string | null;
  niveaux_bloques?: number | null;
  /** Champ legacy — conservé pour compatibilité, plus utilisé pour l'affichage. */
  desa_active?: boolean;
  /** Codes DESA accordés (capacité détenue). */
  desa_granted?: string[];
  /** Codes DESA marqués karmiques à libérer — affichés en rouge à gauche du
   *  sigle DESA sur le devant de la carte. DEC Patrick 2026-05-29. */
  desa_karmic?: string[];
  /** Pastilles affichées en colonne gauche (mêmes que sur cartes therapeute). */
  tx?: string;
  cx?: string;
  stx?: string;
  /** Annotations sortantes — cette personne pointe d'autres comme
   *  superviseurs/anchors. Rendus sur les cartes de ces autres, pas ici. */
  nsb_links?: Array<{ name: string; cercle?: string }>;
  /** Pastilles INCOMING — d'autres personnes pointent celle-ci comme
   *  superviseur/anchor (avec cercle optionnel). DEC Patrick 2026-05-29. */
  nsb_followers?: Array<{ name: string; cercle?: string }>;
  /** Pastille verte NSB familiales avec contexte. DEC Patrick 2026-05-29. */
  nsb_familial?: { count: number; description: string };
  /** Apprenantes cachées hébergées par cette apprenante. DEC Patrick 2026-05-29. */
  cachees?: CacheeData[];
  /** Timestamp version pour OCC NSB apprenante (apprenante_tier.updated_at).
   *  Null si pas de row en DB → INSERT lors du premier set. */
  apprenante_tier_updated_at?: string | null;
};

type ZoneKey = "st4-active" | "st3-active" | "st1-active" | "formation" | "parcours-passif" | "cercle-akashique";

// Ordre : ST3 actives en haut, puis ST2, puis ST1, puis les shamanes
// passives, puis ex-passives. DEC Patrick 2026-05-29.
const ZONES: Array<{ key: ZoneKey; emoji: string; title: string }> = [
  // Patrick, 12.12.2026 : « Julia devient apprenante ST4 active » (Giulia Sonderegger, ST4 au profil depuis le 25.09).
  { key: "st4-active", emoji: "💎", title: "Apprenantes ST4 actives" },
  { key: "st3-active", emoji: "🌟", title: "Apprenantes ST3 actives" },
  { key: "formation", emoji: "🌱", title: "Apprenantes ST2 actives" },
  { key: "st1-active", emoji: "🌱", title: "Apprenantes ST1 actives" },
  { key: "parcours-passif", emoji: "💤", title: "Apprenantes ST2 Passives" },
  { key: "cercle-akashique", emoji: "🌌", title: "Apprenantes ST1 Passives" },
];

function CerclesAkashiquesChips({
  membership,
  dhatuMeta,
}: {
  membership: AkashiqueMembership | null;
  dhatuMeta: Record<Dhatu, DhatuMeta>;
}) {
  if (!membership) return null;
  const all = [
    ...membership.membres.map((c) => ({ c, isFormation: false })),
    ...membership.formation.map((c) => ({ c, isFormation: true })),
  ];
  if (all.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {all.map(({ c, isFormation }) => {
        const primary = c.dhatus[0];
        const meta = dhatuMeta[primary];
        if (!meta) return null;
        return (
          <span
            key={c.name}
            className="inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-medium"
            style={{
              borderColor: meta.color,
              color: meta.color,
              backgroundColor: isFormation ? "transparent" : `${meta.color}10`,
              opacity: isFormation ? 0.7 : 1,
              borderStyle: isFormation ? "dashed" : "solid",
            }}
          >
            {c.dhatus.map((d) => dhatuMeta[d]?.emoji ?? "").join("")} {c.name}
          </span>
        );
      })}
    </div>
  );
}

export function ApprenantesDnD({
  initial,
  dhatuMeta,
  desaCatalog,
  canWriteCachees = false,
}: {
  initial: DnDApprenante[];
  dhatuMeta: Record<Dhatu, DhatuMeta>;
  desaCatalog: Record<string, DesaAtom>;
  canWriteCachees?: boolean;
}) {
  // Rendu statique : items = initial sans state local. Le drag inter-zones
  // n'est plus nécessaire (DEC Patrick 2026-05-29).
  return (
    <div className="space-y-5 pt-2">
      <p className="text-[10px] font-normal text-neutral-500">
        🔒 Vue Owner — non visible aux thérapeutes.
      </p>
      {ZONES.map((z) => {
        const c = TIER_COLOR[z.key as ParticipantTier];
        const inZone = initial.filter((it) => it.tier === z.key);
        return (
          <section key={z.key} className="space-y-2">
            <h2 className="text-base font-semibold" style={{ color: c }}>
              {z.emoji} {z.title} ({inZone.length})
            </h2>
            <div className="rounded-xl p-2">
              {inZone.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs italic text-neutral-500">
                  Aucune apprenante.
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {inZone.map((a) => (
                    <li key={a.name}>
                      <ApprenanteCardInner
                        a={a}
                        color={c}
                        dhatuMeta={dhatuMeta}
                        desaCatalog={desaCatalog}
                        canWriteCachees={canWriteCachees}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function ApprenanteCardInner({
  a,
  color,
  dhatuMeta,
  desaCatalog,
  canWriteCachees = false,
}: {
  a: DnDApprenante;
  color: string;
  dhatuMeta: Record<Dhatu, DhatuMeta>;
  desaCatalog: Record<string, DesaAtom>;
  canWriteCachees?: boolean;
}) {
  const memb = lookupMembership(a.name);
  const [desaOpen, setDesaOpen] = useState(false);
  const [bdecOpen, setBdecOpen] = useState(false);
  const [nsbEditing, setNsbEditing] = useState(false);
  const [nsbFamEditing, setNsbFamEditing] = useState(false);
  const [nsbFamDescEditing, setNsbFamDescEditing] = useState(false);
  const [cacheesEditing, setCacheesEditing] = useState(false);
  const cachees = a.cachees ?? [];

  // BDEC = système parallèle clone de DESA (consciences gisantes vertes,
  // 4 codes DEII/EP/Des/Dra). Ses codes karmiques s'affichent dans la
  // rangée VERTE au-dessus de la rangée rouge DESA. DEC Patrick 2026-05-29.
  const bdecCodes = new Set(
    Object.values(desaCatalog)
      .filter((c) => c.system === "BDEC")
      .map((c) => c.code),
  );
  const desaKarmic = (a.desa_karmic ?? []).filter((c) => !bdecCodes.has(c));
  const bdecKarmic = (a.desa_karmic ?? []).filter((c) => bdecCodes.has(c));
  return (
    <div
      className="flex items-start gap-3 rounded-xl border bg-white p-4 shadow-sm"
      style={{ borderLeftColor: color, borderLeftWidth: 4 }}
    >
      {(a.tx || a.cx || a.stx) ? (
        <div className="flex flex-col gap-0.5 font-mono text-[9px] font-bold">
          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-900" title="Tx — capacité à recevoir / risque">
            {a.tx ?? "T?"}
          </span>
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900" title="Cx — capacité à transmettre">
            {a.cx ?? "C?"}
          </span>
          <span className="rounded bg-violet-100 px-1.5 py-0.5 text-violet-900" title="ST — parcours / rôle">
            {a.stx ?? "ST?"}
          </span>
        </div>
      ) : (
        <span className="text-2xl">{a.emoji ?? "·"}</span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold text-neutral-900">{a.name}</p>
          {/* Section apprenantes = Owner-only (page-level gate). DESA toujours
              rendu (outil admin). Codes karmiques en rouge, max 3 par ligne
              avec retour à la ligne. DESA sigle à la fin de la dernière ligne. */}
          <div className="flex flex-shrink-0 flex-col items-end gap-1">
            {/* NSB éditable inline — Owner peut cliquer pour saisir ou
                effacer (vide = retire l'override). DEC Patrick 2026-05-29. */}
            {nsbEditing ? (
              <form
                action={setApprenanteNSB}
                onSubmit={() => setNsbEditing(false)}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <input type="hidden" name="name" value={a.name} />
                <input type="hidden" name="expected_updated_at" value={a.apprenante_tier_updated_at ?? ""} />
                <input
                  type="number"
                  name="value"
                  defaultValue={a.niveaux_bloques ?? ""}
                  min={0}
                  autoFocus
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={(e) => e.currentTarget.form?.requestSubmit()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      setNsbEditing(false);
                    }
                  }}
                  className="w-16 rounded-full border border-rose-400 bg-rose-50 px-2 py-0.5 text-center font-mono text-[11px] font-bold text-rose-900 focus:outline-none focus:ring-2 focus:ring-rose-400"
                  placeholder="NBB"
                />
                <button type="submit" className="sr-only" tabIndex={-1}>
                  Sauver
                </button>
              </form>
            ) : (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setNsbEditing(true);
                }}
                className={
                  "rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold transition hover:ring-2 hover:ring-rose-300 " +
                  (a.niveaux_bloques != null
                    ? "border-rose-300 bg-rose-50 text-rose-900"
                    : "border-dashed border-rose-200 bg-white text-rose-400")
                }
                title="Cliquer pour saisir / modifier le NBB (vide = effacer)"
              >
                NBB {a.niveaux_bloques ?? "+"}
              </button>
            )}
            {/* BDEC — clone parallèle de DESA, thème vert (consciences
                gisantes). Rangée(s) AU-DESSUS de DESA. Sur les lignes de
                continuation, un placeholder invisible occupe la place de
                BDEC pour aligner les sous-codes (ex. Dra sous Des).
                DEC Patrick 2026-05-29. */}
            {(() => {
              const chunks: string[][] = [];
              for (let i = 0; i < bdecKarmic.length; i += 3) {
                chunks.push(bdecKarmic.slice(i, i + 3));
              }
              const bdecButton = (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setBdecOpen(true);
                  }}
                  className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900 transition hover:ring-2 hover:ring-emerald-300"
                  title="Attribuer les capacités BDEC — consciences gisantes (Owner)"
                >
                  BDEC
                </button>
              );
              if (chunks.length === 0) return bdecButton;
              return chunks.map((row, idx) => (
                <div key={`bdec-${idx}`} className="flex items-center gap-1">
                  {row.map((code) => (
                    <span
                      key={code}
                      className="rounded-md border-2 border-emerald-500 bg-emerald-50 px-1 py-0.5 font-mono text-[10px] font-bold text-emerald-700"
                      title={`${code} — conscience gisante BDEC karmique à apaiser`}
                    >
                      {code}
                    </span>
                  ))}
                  {idx === 0 ? (
                    bdecButton
                  ) : (
                    <span
                      aria-hidden
                      className="invisible rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold"
                    >
                      BDEC
                    </span>
                  )}
                </div>
              ));
            })()}
            {/* DESA — système d'origine, thème rouge (Dark Entities & Spirit
                Attachments). Codes karmiques en rouge, max 3 par ligne. */}
            {(() => {
              const chunks: string[][] = [];
              for (let i = 0; i < desaKarmic.length; i += 3) {
                chunks.push(desaKarmic.slice(i, i + 3));
              }
              const desaButton = (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDesaOpen(true);
                  }}
                  className="rounded-md bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-900 transition hover:ring-2 hover:ring-indigo-300"
                  title="Attribuer les capacités DESA (Owner)"
                >
                  DESA
                </button>
              );
              if (chunks.length === 0) return desaButton;
              return chunks.map((row, idx) => (
                <div key={`desa-${idx}`} className="flex items-center gap-1">
                  {row.map((code) => (
                    <span
                      key={code}
                      className="rounded-md border-2 border-red-500 bg-red-50 px-1 py-0.5 font-mono text-[10px] font-bold text-red-600"
                      title={`${code} — DESA karmique encore à libérer`}
                    >
                      {code}
                    </span>
                  ))}
                  {idx === 0 ? (
                    desaButton
                  ) : (
                    <span
                      aria-hidden
                      className="invisible rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold"
                    >
                      DESA
                    </span>
                  )}
                </div>
              ));
            })()}
          </div>
        </div>
        <p className="mt-0.5 text-[11px] font-semibold" style={{ color }}>
          {TIER_LABEL[a.tier as ParticipantTier]}
        </p>
        <CerclesAkashiquesChips membership={memb} dhatuMeta={dhatuMeta} />
        {/* NSB famille — pastille verte autonome (branche transgén propre).
            Placée juste après les cercles akashiques pour s'afficher sous
            la pastille Māṁsa (ou autre cercle pertinent) côté Julie/Léa,
            ou sous la zone cercles (vide) pour Carine. DEC Patrick 2026-05-29. */}
        {/* NSB famille — éditable inline, même technique que GL / niveaux_bloques
            (DEC Patrick 2026-06-03) : valeur persistée apprenante_tier.nsb_familial_count,
            OCC sur updated_at, vide = retire l'override. Section déjà gatée Owner/Cercle SR. */}
        <div className="mt-1.5 flex flex-col gap-0.5">
          {a.nsb_familial ? (
            nsbFamDescEditing ? (
              <form
                action={setApprenanteNSBFamilialDescription}
                onSubmit={() => setNsbFamDescEditing(false)}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <input type="hidden" name="name" value={a.name} />
                <input type="hidden" name="expected_updated_at" value={a.apprenante_tier_updated_at ?? ""} />
                <input
                  type="text"
                  name="value"
                  defaultValue={a.nsb_familial.description}
                  autoFocus
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={(e) => e.currentTarget.form?.requestSubmit()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      setNsbFamDescEditing(false);
                    }
                  }}
                  className="w-full rounded-md border border-emerald-400 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  placeholder="Libellé NBB famille"
                />
                <button type="submit" className="sr-only" tabIndex={-1}>
                  Sauver
                </button>
              </form>
            ) : (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setNsbFamDescEditing(true);
                }}
                className={
                  "w-fit text-left text-[10px] font-medium transition hover:underline " +
                  (a.nsb_familial.description
                    ? "text-emerald-700"
                    : "italic text-emerald-400")
                }
                title="Cliquer pour modifier le libellé (vide = libellé statique)"
              >
                {a.nsb_familial.description || "+ libellé"}
              </button>
            )
          ) : null}
          {nsbFamEditing ? (
            <form
              action={setApprenanteNSBFamilial}
              onSubmit={() => setNsbFamEditing(false)}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <input type="hidden" name="name" value={a.name} />
              <input type="hidden" name="expected_updated_at" value={a.apprenante_tier_updated_at ?? ""} />
              <input
                type="number"
                name="value"
                defaultValue={a.nsb_familial?.count ?? ""}
                min={0}
                autoFocus
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onFocus={(e) => e.currentTarget.select()}
                onBlur={(e) => e.currentTarget.form?.requestSubmit()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setNsbFamEditing(false);
                  }
                }}
                className="w-20 rounded-md border border-emerald-400 bg-emerald-50 px-2 py-0.5 text-center font-mono text-[11px] font-bold text-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                placeholder="NBB fam."
              />
              <button type="submit" className="sr-only" tabIndex={-1}>
                Sauver
              </button>
            </form>
          ) : (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setNsbFamEditing(true);
              }}
              className={
                "inline-flex w-fit items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold transition hover:ring-2 hover:ring-emerald-300 " +
                (a.nsb_familial
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-dashed border-emerald-200 bg-white text-emerald-400")
              }
              title="Cliquer pour saisir / modifier le NBB famille (vide = effacer)"
            >
              NBB famille · {a.nsb_familial?.count ?? "+"}
            </button>
          )}
        </div>
        {a.description ? (
          <p className="mt-1.5 text-[10px] italic text-neutral-600">{a.description}</p>
        ) : null}
        {/* Pastilles NSB INCOMING : Carine a-t-elle pointé cette personne
            comme superviseur/anchor ? Si oui, on affiche une mini-pastille
            par lien (avec contexte cercle si fourni). */}
        {(a.nsb_followers ?? []).length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {(a.nsb_followers ?? []).map((follower, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700"
                title={
                  follower.cercle
                    ? `NBB de relation avec ${follower.name} (cercle ${follower.cercle})`
                    : `NBB de relation avec ${follower.name}`
                }
              >
                NBB · {follower.name}
                {follower.cercle ? (
                  <span className="font-normal text-rose-500">· {follower.cercle}</span>
                ) : null}
              </span>
            ))}
          </div>
        ) : null}
        {/* Compteur "Apprenant.e.s cachées" + mini-cards (clone du
            comportement carte thérapeute). Owner + Cercle SR.
            DEC Patrick 2026-05-29. */}
        <div
          className="mt-2 flex items-center gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {canWriteCachees && cachees.length > 0 ? (
            <form
              action={removeApprenanteCachee}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <input type="hidden" name="id" value={cachees[cachees.length - 1].id} />
              <button
                type="submit"
                onPointerDown={(e) => e.stopPropagation()}
                className="flex h-5 w-5 items-center justify-center rounded border border-neutral-300 bg-white text-neutral-600 transition hover:bg-rose-50 hover:text-rose-600"
                title="Retirer la dernière apprenante cachée"
              >
                −
              </button>
            </form>
          ) : null}
          {canWriteCachees && cacheesEditing ? (
            <form
              action={setApprenanteCacheeCount}
              onSubmit={() => setCacheesEditing(false)}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <input type="hidden" name="host_svlbh_id" value={a.svlbh_id} />
              <input
                type="number"
                name="count"
                defaultValue={cachees.length}
                min={0}
                autoFocus
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onFocus={(e) => e.currentTarget.select()}
                onBlur={(e) => e.currentTarget.form?.requestSubmit()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setCacheesEditing(false);
                  }
                }}
                className="w-16 rounded-full bg-neutral-100 px-2 py-0.5 text-center font-mono text-[11px] font-bold text-neutral-900 ring-1 ring-neutral-400 focus:outline-none focus:ring-2"
              />
              <button type="submit" className="sr-only" tabIndex={-1}>
                Sauver
              </button>
            </form>
          ) : canWriteCachees ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setCacheesEditing(true);
              }}
              className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[11px] font-bold text-neutral-700 transition hover:ring-2 hover:ring-neutral-300"
              title="Cliquer pour saisir un nombre exact de cachées"
            >
              🫥 Cachées · {cachees.length}
            </button>
          ) : (
            <span
              className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono text-[11px] font-bold text-neutral-700"
              title="Apprenant.e.s cachées hébergées sur cette carte"
            >
              🫥 Cachées · {cachees.length}
            </span>
          )}
          {canWriteCachees ? (
            <form
              action={addApprenanteCachee}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <input type="hidden" name="host_svlbh_id" value={a.svlbh_id} />
              <button
                type="submit"
                onPointerDown={(e) => e.stopPropagation()}
                className="flex h-5 w-5 items-center justify-center rounded border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-50"
                title="Ajouter une apprenante cachée"
              >
                +
              </button>
            </form>
          ) : null}
        </div>
        {cachees.length > 0 ? (
          <div className="mt-1 flex flex-col gap-1">
            {cachees.map((c) => (
              <ApprenanteCacheeCard
                key={c.id}
                cachee={c}
                hostName={a.name}
                desaCatalog={desaCatalog}
                canWrite={canWriteCachees}
              />
            ))}
          </div>
        ) : null}
      </div>
      <DesaEditModal
        open={desaOpen}
        onClose={() => setDesaOpen(false)}
        svlbhId={a.svlbh_id}
        praticienneName={a.name}
        initialGranted={a.desa_granted ?? []}
        initialKarmic={a.desa_karmic ?? []}
        catalog={desaCatalog}
      />
      <BdecGisantsModal
        open={bdecOpen}
        onClose={() => setBdecOpen(false)}
        svlbhId={a.svlbh_id}
        praticienneName={a.name}
        initialGranted={a.desa_granted ?? []}
        initialKarmic={a.desa_karmic ?? []}
        catalog={desaCatalog}
      />
    </div>
  );
}
