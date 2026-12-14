// Faire sonner une notification par l'orchestrateur push-to-praticienne (svlbh-pro-1), côté serveur seulement.
// Appel serveur-à-serveur : en-tête x-push-secret = PUSH_INTERNAL_SECRET, à poser sur Render (service svlbh-cockpit-web).
// Sans ce secret, rien ne sonne et la raison est rendue telle quelle : l'envoi WhatsApp, lui, part quand même.

export type ResultatPush = { ok: boolean; detail: string };

export async function sonnerPush(
  svlbhId: string,
  event: string,
  payload: { title: string; body: string; url?: string; tag?: string },
  dedupeKey?: string,
): Promise<ResultatPush> {
  const secret = process.env.PUSH_INTERNAL_SECRET;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!secret) return { ok: false, detail: "pas de notification : PUSH_INTERNAL_SECRET absent sur Render" };
  if (!base) return { ok: false, detail: "pas de notification : NEXT_PUBLIC_SUPABASE_URL absent" };
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const resp = await fetch(`${base}/functions/v1/push-to-praticienne`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-push-secret": secret,
        ...(service ? { Authorization: `Bearer ${service}` } : {}),
      },
      body: JSON.stringify({ svlbh_id: svlbhId, event, payload, dedupe_key: dedupeKey }),
    });
    const body = (await resp.json().catch(() => ({}))) as {
      error?: string; skipped?: string; live?: boolean; count?: number; route?: string;
      results?: { ok?: boolean; status?: string | number }[];
    };
    if (!resp.ok) return { ok: false, detail: `notification refusée : ${body.error ?? `HTTP ${resp.status}`}` };
    if (body.skipped === "no device") return { ok: false, detail: "pas de notification : aucun appareil inscrit" };
    if (body.skipped === "duplicate") return { ok: false, detail: "notification déjà sonnée aujourd'hui pour cet article" };
    const parties = (body.results ?? []).filter((r) => r.ok !== false).length;
    if (!body.live) return { ok: false, detail: `notification à blanc (PUSH_LIVE éteint), route ${body.route}` };
    return { ok: parties > 0, detail: `notification : ${parties}/${body.count ?? 0} appareil(s), route ${body.route}` };
  } catch (e) {
    return { ok: false, detail: `notification en échec : ${e instanceof Error ? e.message : String(e)}` };
  }
}
