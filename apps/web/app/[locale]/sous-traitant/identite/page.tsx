import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { BadgeCheck,Building2,FilePen,Fingerprint,Send,ShieldCheck } from "lucide-react";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";

import { ClientProfileForm } from "@/modules/client/screens/onboarding/profile-form";
import { getClientOnboardingMessages } from "@/modules/client/screens/onboarding/messages";
import { saveProviderLegalProfile } from "@/modules/provider/screens/identity/actions";
import { providerIdentityMessages } from "@/modules/provider/screens/identity/messages";
import { providerLegalIdentitySchema } from "@/modules/provider/screens/identity/model";
import { ProviderIdentitySubmitForm } from "@/modules/provider/screens/identity/submit-form";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { organizationDisplayName } from "@/modules/provider/data/spaces/organization-name";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { OrganizationIdentityBlock } from "@/modules/shared/ui/organization-identity";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Identité juridique", ar: "الهوية القانونية" });
}

export default async function ProviderIdentityPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();

  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") {
    redirect(
      connexionHref(locale, {
        next: `/${locale}/sous-traitant/identite${query.organizationId ? `?organizationId=${encodeURIComponent(query.organizationId)}` : ""}`,
      }),
    );
  }

  const m = providerIdentityMessages(locale);
  const contextState = providerContextReadState(space, query.organizationId);
  const result =
    !contextState && space.selectedOrganizationId
      ? await (
          await getSupabaseServerClient()
        ).rpc("get_my_provider_legal_identity_v1", {
          p_organization_id: space.selectedOrganizationId,
        })
      : null;
  const parsed = providerLegalIdentitySchema.safeParse(result?.data);
  const data = !result?.error && parsed.success ? parsed.data : null;
  const failure = contextState ?? (result?.error?.code === "42501" ? "forbidden" : "unavailable");
  const queryString = space.selectedQuery;
  const route = `/${locale}/sous-traitant/identite${queryString}`;
  const qualification = `/${locale}/sous-traitant/qualification${queryString}`;
  const profileCopy = getClientOnboardingMessages(locale);

  const submitted = Boolean(data?.submission && data.submission.profile_version === data.profile_version);

  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={queryString}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="qualify"
      languagePath={route}
      title={m.title}
      lead={m.lead}
    >
      <main className="client-page">
        {!data ? (
          <ProviderReadState locale={locale} state={failure} retryHref={route} />
        ) : (
          <div className="client-stack">
            <WorkspaceFigures title={m.title} items={[
              { id: "state", label: locale === "ar" ? "الحالة" : "État", value: data.currently_verified ? (locale === "ar" ? "تم التحقق" : "Vérifiée") : submitted ? m.submitted : locale === "ar" ? "للإكمال" : "À compléter", tone: data.currently_verified ? "mint" : submitted ? "violet" : "coral", Icon: BadgeCheck },
              { id: "name", label: locale === "ar" ? "الاسم القانوني" : "Raison sociale", value: organizationDisplayName(data.legal_name), tone: "violet", Icon: Building2 },
              { id: "ice", label: "ICE", value: data.ice ? <bdi dir="ltr">{data.ice}</bdi> : locale === "ar" ? "للإكمال" : "À renseigner", tone: "peach", Icon: Fingerprint },
            ]} />
            <section className="client-card" aria-labelledby="identity-state-title">
              <WorkspaceHeading id="identity-state-title" Icon={ShieldCheck} tone={data.currently_verified ? "mint" : "peach"} title={data.currently_verified ? m.verified : submitted ? m.sent : m.draft} detail={m.privacy} />
              <div className="ws-actions">
                <HashAwareLink href={`${qualification}#documents`} className="client-ghost-link">{m.documents}</HashAwareLink>
                <Link href={`/${locale}/sous-traitant/statut-tva${queryString}`} className="client-ghost-link">{providerVatMessages(locale).title}</Link>
              </div>
            </section>

            {data.profile ? (
              <OrganizationIdentityBlock
                locale={locale}
                idPrefix="provider-self-identity"
                identity={{
                  legalName: data.legal_name,
                  displayName: data.legal_name,
                  countryCode: data.profile.registered_address?.country_code ?? "MA",
                  legalForm: data.profile.legal_form,
                  incorporationDate: data.profile.incorporation_date,
                  activity: data.profile.activity,
                  sector: data.profile.sector,
                  registeredCity: data.profile.registered_city,
                  registeredAddress: data.profile.registered_address ? { ...data.profile.registered_address, postal_code: data.profile.registered_address.postal_code ?? null } : null,
                  identifiers: {
                    ICE: data.ice,
                    IF: data.profile.if_number,
                    RC: data.profile.rc_number,
                  },
                  representative: data.profile.representative,
                }}
              />
            ) : null}

            <WorkspaceDisclosure id="informations-legales" Icon={FilePen} title={m.profile} detail={data.currently_verified ? (locale === "ar" ? "افتحوا هذا القسم فقط لتغيير معلومة." : "À ouvrir seulement pour changer une information.") : m.lead} open={!data.currently_verified && !submitted}>
              {data.case_status === "VERIFIED" || data.case_status === "SUSPENDED" || data.case_status === "UNDER_REVIEW" || data.case_status === "RESPONSE_RECEIVED" ? (
                <>
                  <p>{m.revision}</p>
                  <Link href={`/${locale}/contact`} className="client-ghost-link">
                    {m.contact}
                  </Link>
                </>
              ) : (
                <ClientProfileForm
                  organizationId={data.organization_id}
                  locale={locale}
                  idempotencyKey={randomUUID()}
                  profile={data.profile}
                  messages={{
                    ...profileCopy,
                    save: locale === "ar" ? "حفظ" : "Enregistrer",
                    profileDescription: locale === "ar" ? "يُحفظ كل تعديل مع سجله." : "Chaque modification est enregistrée avec son historique.",
                    profileErrors: { ...profileCopy.profileErrors, generic: m.saveError },
                  }}
                  saveAction={saveProviderLegalProfile}
                  iceMissing={!data.ice}
                  expectedProfileVersion={data.profile_version}
                />
              )}
            </WorkspaceDisclosure>

            {data.currently_verified && !data.profile_version ? null : <section className="client-card" aria-labelledby="identity-review-title">
              <WorkspaceHeading id="identity-review-title" Icon={Send} tone="coral" title={m.review} />
              {!data.profile_version || !data.provider_profile_ready ? (
                <Link href={qualification} className="client-ghost-link">
                  {m.qualification}
                </Link>
              ) : data.submission?.profile_version === data.profile_version ? (
                <p role="status">{m.already}</p>
              ) : (
                <ProviderIdentitySubmitForm organizationId={data.organization_id} locale={locale} version={data.profile_version} requestKey={randomUUID()} />
              )}
            </section>}
          </div>
        )}
      </main>
    </ProviderAppShell>
  );
}
