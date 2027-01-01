import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { MailCheck,UserPlus } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { listProviderClientInvitations } from "@/modules/provider/data/client-invitations/repository";
import { inviteProviderClientAction } from "@/modules/provider/screens/client-invitations/actions";
import { providerClientInvitationCopy } from "@/modules/provider/screens/client-invitations/copy";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { Button } from "@/modules/shared/ui/button";

export const dynamic = "force-dynamic";

function dateLabel(value: string, locale: "fr" | "ar") {
  return casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", numberingSystem: "latn" }).format(new Date(value));
}

/** Sous-traitant › Inviter mon client: send an invitation and follow its status. */
export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Inviter mon client", ar: "دعوة عميلي" });
}

export default async function ProviderInviteClientPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; resultat?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const c = providerClientInvitationCopy[locale];
  const path = `/${locale}/sous-traitant/inviter-client`;
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: path }));
  const shell = {
    locale,
    organizations: space.organizations,
    selectedQuery: space.selectedQuery,
    selectedOrganizationId: space.selectedOrganizationId,
    userEmail: space.userEmail,
    active: "inviteClient" as const,
    title: c.title,
    lead: c.lead,
  };
  const contextState = providerContextReadState(space, query.organizationId);
  if (contextState || !space.selectedOrganizationId) {
    return (
      <ProviderAppShell {...shell}>
        <main className="client-page">
          <ProviderReadState
            locale={locale}
            organizations={space.organizations}
            state={contextState ?? "no-organization"}
            retryHref={`${path}${space.selectedQuery}`}
            reason={space.readError ?? undefined}
          />
        </main>
      </ProviderAppShell>
    );
  }
  const organizationId = space.selectedOrganizationId;
  const list = await listProviderClientInvitations(organizationId);
  const result = typeof query.resultat === "string" && query.resultat in c.results ? c.results[query.resultat as keyof typeof c.results] : null;
  const success = query.resultat === "QUEUED";
  return (
    <ProviderAppShell {...shell}>
      <main className="client-page client-stack">
        {result ? (
          <p id="resultat" role={success ? "status" : "alert"} className="client-access-note">
            {result}
          </p>
        ) : null}
        <section className="client-card" aria-labelledby="invite-client-form-title">
          <WorkspaceHeading id="invite-client-form-title" Icon={UserPlus} title={c.formTitle} detail={c.how} />
          <form action={inviteProviderClientAction} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="organizationId" value={organizationId} />
            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <div className="ws-field"><label htmlFor="invite-client-email">{c.email}</label><input id="invite-client-email" name="email" type="email" required maxLength={320} autoComplete="email" dir="ltr" /></div>
            <fieldset>
              <legend>{c.recipientLocale}</legend>
              <div className="flex flex-wrap gap-4">
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="recipientLocale" value="fr" defaultChecked={locale === "fr"} className="size-5" />
                  {c.french}
                </label>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="recipientLocale" value="ar" defaultChecked={locale === "ar"} className="size-5" />
                  {c.arabic}
                </label>
              </div>
            </fieldset>
            <p className="ws-form__wide">
              {c.mfa}{" "}
              <Link className="client-text-link" href={`/${locale}/securite/compte?next=${encodeURIComponent(`${path}${space.selectedQuery}`)}`}>
                {c.security}
              </Link>
            </p>
            <div className="ws-form__foot"><Button type="submit">{c.submit}</Button></div>
          </form>
        </section>
        <section className="client-card" aria-labelledby="invite-client-list-title">
          <WorkspaceHeading id="invite-client-list-title" Icon={MailCheck} tone="peach" title={c.listTitle} {...(list.status === "success" && list.rows.length === 0 ? { detail: c.empty } : {})} />
          {list.status === "error" ? (
            <p role="alert">{c.loadFailed}</p>
          ) : list.rows.length === 0 ? null : (
            <ul className="client-feed">
              {list.rows.map((row) => (
                <li key={row.id}>
                  <span dir="ltr" className="min-w-0 break-all">
                    {row.contact_email}
                  </span>
                  <span>
                    {c.display[row.display]} · {c.sentOn} {dateLabel(row.created_at, locale)}
                    {row.display === "SENT" || row.display === "PENDING" ? ` · ${c.expires} ${dateLabel(row.expires_at, locale)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </ProviderAppShell>
  );
}
