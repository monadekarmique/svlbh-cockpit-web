// Envoyer un article aux apprenantes ST3+ (carte 8bf8cb45, Patrick 12.12 puis 14.12.2026) : une à une ou en bloc, par
// WhatsApp, avec un lien vers l'article sur priv (gardé jusqu'à la connexion par priv), un bandeau et une notification
// « Envoyé par ton mentor ». Réservé au ST6. Les numéros complets restent côté serveur : la page n'en montre que la fin.

import { requireSt6 } from "@/lib/owner-gate";
import { ARTICLES, finDuNumero, messageEnvoi, PONT_PAR_DEFAUT } from "@/lib/envoi-article/regles";
import { lireDestinataires } from "./destinataires";
import { EnvoiArticleClient, type Ligne } from "./envoi-client";

export const dynamic = "force-dynamic";

export default async function EnvoiArticlePage() {
  await requireSt6();
  const lignes: Ligne[] = (await lireDestinataires()).map((d) => ({
    svlbh_id: d.svlbh_id, nom: d.nom, stx: d.stx, finNumero: d.jid ? finDuNumero(d.jid) : null,
  }));
  const articles = ARTICLES.map((a) => ({ slug: a.slug, titre: a.titre, surPriv: a.surPriv, message: messageEnvoi(a) }));
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Envoyer un article</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Aux apprenantes ST3+ actives, une à une ou en bloc, par WhatsApp. Le lien ouvre l&apos;article sur priv,
          avec le bandeau « Envoyé par ton mentor » ; une notification sonne sur son appareil.
        </p>
      </header>
      <EnvoiArticleClient articles={articles} lignes={lignes} pontParDefaut={PONT_PAR_DEFAUT} />
    </main>
  );
}
