import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { providerInvitationLinkSchema } from "@/modules/client/screens/provider-invitation/model";
import { ProviderClientInvitationForm } from "@/modules/client/screens/provider-invitation/form";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false, follow: false, noarchive: true } };

/** Landing page of the "Inviter mon client" email: the invited client accepts for one of its organizations. */
export default async function ProviderClientInvitationPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ invitationId?: string; token?: string }> }) {
  const { locale } = await params, query = await searchParams;
  if (!isLocale(locale)) notFound();
  const fr = locale === "fr";
  const parsed = providerInvitationLinkSchema.safeParse({ ...query, locale });
  if (!parsed.success) {
    return <main className="flex min-h-dvh items-center bg-muted/40 px-4 py-10">
      <section className="mx-auto w-full max-w-xl space-y-4 rounded-2xl border bg-card p-6" aria-labelledby="provider-invitation-invalid">
        <h1 id="provider-invitation-invalid" className="text-2xl font-semibold">{fr ? "Lien d’invitation invalide" : "رابط الدعوة غير صالح"}</h1>
        <p>{fr ? "Vérifiez le lien reçu ou demandez une nouvelle invitation à votre prestataire." : "تحققوا من الرابط المستلم أو اطلبوا دعوة جديدة من مقدّم خدماتكم."}</p>
        <Link className="inline-flex min-h-11 items-center underline" href={`/${locale}`}>{fr ? "Retour à l’accueil" : "العودة إلى الرئيسية"}</Link>
      </section>
    </main>;
  }
  const suffix = new URLSearchParams({ invitationId: parsed.data.invitationId, token: parsed.data.token }).toString();
  const client = await getSupabaseServerClient();
  const auth = await client.auth.getUser();
  if (!auth.data.user) redirect(connexionHref(locale, { next: `/${locale}/invitation-prestataire?${suffix}` }));
  const alternate = locale === "fr" ? "ar" : "fr";
  return <main className="min-h-dvh bg-muted/40 px-4 py-8"><div className="mx-auto max-w-2xl space-y-6">
    <nav className="flex flex-wrap justify-between gap-4">
      <Link className="inline-flex min-h-11 items-center underline" href={`/${locale}`}>{fr ? "Accueil" : "الرئيسية"}</Link>
      <Link className="inline-flex min-h-11 items-center underline" href={`/${alternate}/invitation-prestataire?${suffix}`} hrefLang={alternate}>{fr ? "العربية" : "Français"}</Link>
    </nav>
    <ProviderClientInvitationForm locale={locale} invitationId={parsed.data.invitationId} token={parsed.data.token} idempotencyKey={randomUUID()} />
  </div></main>;
}
