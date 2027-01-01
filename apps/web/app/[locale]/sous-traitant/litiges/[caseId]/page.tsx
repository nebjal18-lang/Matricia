import { presentObligation } from "@/modules/admin/data/spaces/present-space-row";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { ActionPanel } from "@/modules/client/screens/litiges/action-panel";
import { DisputeRecord } from "@/modules/client/screens/litiges/dispute-record";
import { DisputesBoard } from "@/modules/client/screens/spaces/disputes-board";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { getProviderDisputeMessages } from "@/modules/provider/screens/litiges/messages";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { createServerDisputesRepository } from "@/modules/shared/lib/disputes/server-repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Litige", ar: "نزاع" });
}

export default async function ProviderDisputePage({ params, searchParams }: { params: Promise<{ locale: string; caseId: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const [{ locale, caseId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/litiges/${caseId}` }));
  const m = getProviderDisputeMessages(locale);
  const retryHref = `/${locale}/sous-traitant/litiges/${caseId}${space.selectedQuery || (query.organizationId ? `?organizationId=${encodeURIComponent(query.organizationId)}` : "")}`;
  const blocked = providerContextReadState(space, query.organizationId);
  if (blocked)
    return (
      <ProviderAppShell
        locale={locale}
        organizations={space.organizations}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        active="disputes"
        title={m.title}
        lead={m.intro}
      >
        <ProviderReadState locale={locale} state={blocked} retryHref={retryHref} />
      </ProviderAppShell>
    );
  const repository = await createServerDisputesRepository(space.selectedOrganizationId!, "provider");
  const [list, result] = await Promise.all([repository.list(), repository.detail(caseId)]);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/litiges/${caseId}` }));
  if (list.status === "error" && list.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/litiges/${caseId}` }));
  if (result.status === "error" && result.reason === "INVALID_INPUT") notFound();
  if (result.status === "error")
    return (
      <ProviderAppShell
        locale={locale}
        organizations={space.organizations}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        active="disputes"
        title={m.title}
        lead={m.intro}
      >
        <ProviderReadState locale={locale} state={result.reason === "FORBIDDEN" ? "forbidden" : "unavailable"} retryHref={retryHref} />
      </ProviderAppShell>
    );
  if (!result.value) notFound();
  const d = result.value;
  const keys = Object.fromEntries(["respond", "appeal", "decide", "propose", "approve", "activate"].map((x) => [x, randomUUID()]));
  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="disputes"
      title={`${locale === "ar" ? "نزاع" : "Litige"} : ${presentObligation(d.obligationKey, locale)}`}
      lead={locale === "ar" ? "ما يؤخذ عليكم، وما تم الرد به، والخطوة التالية." : "Ce qui vous est reproché, ce qui a été répondu, et l’étape suivante."}
    >
      {list.status === "error" ? (
        <p role="alert" className="client-card">
          {locale === "ar" ? "تفاصيل الملف متاحة، لكن تعذر تحديث قائمة النزاعات. أعد المحاولة." : "Ce dossier est disponible, mais la liste des autres litiges n’a pas pu être actualisée. Réessayez."}
        </p>
      ) : null}
      <DisputesBoard
        viewer="provider"
        locale={locale}
        query={space.selectedQuery}
        organizationName={space.organizationName}
        cases={list.status === "success" ? list.value.cases : [d]}
        selected={d}
        messages={m}
        canOpen={false}
        hrefPrefix={`/${locale}/sous-traitant/litiges`}
      >
        <ActionPanel locale={locale} d={d} m={m} keys={keys} />
      </DisputesBoard>
      <DisputeRecord d={d} m={m} locale={locale} />
    </ProviderAppShell>
  );
}
