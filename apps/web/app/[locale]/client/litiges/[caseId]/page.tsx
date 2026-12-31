import { presentObligation } from "@/modules/admin/data/spaces/present-space-row";
import Link from "@/modules/shared/ui/intent-link";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { ActionPanel } from "@/modules/client/screens/litiges/action-panel";
import { getDisputeMessages } from "@/modules/client/screens/litiges/messages";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { DisputeRecord } from "@/modules/client/screens/litiges/dispute-record";
import { DisputesBoard } from "@/modules/client/screens/spaces/disputes-board";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { createServerDisputesRepository } from "@/modules/shared/lib/disputes/server-repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export default async function DisputePage({ params, searchParams }: { params: Promise<{ locale: string; caseId: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const { locale, caseId } = await params;
  const { organizationId } = await searchParams;
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/litiges/${caseId}` }));
  const repository = await createServerDisputesRepository(space.selectedOrganizationId ?? organizationId);
  const [list, result] = await Promise.all([repository.list(), repository.detail(caseId)]);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/litiges/${caseId}` }));
  if (list.status === "error" && list.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/litiges/${caseId}` }));
  const m = getDisputeMessages(locale);
  const c = spaceCopy(locale);
  if (result.status === "error" && result.reason === "INVALID_INPUT") notFound();
  if (result.status === "error")
    return (
      <ClientAppShell
        locale={locale}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        organizationName={space.organizationName}
        organizations={space.organizations}
        active="disputes"
        title={m.title}
        lead={m.intro}
        kicker={c.kicker}
      >
        <section role="alert" className="client-card">
          <h2>{locale === "ar" ? "تعذر تحميل ملف النزاع" : "Le dossier de litige n’a pas pu être chargé"}</h2>
          <p>
            {result.reason === "FORBIDDEN"
              ? locale === "ar"
                ? "لا تتيح صلاحياتكم الاطلاع على هذا الملف."
                : "Vos habilitations ne permettent pas de consulter ce dossier."
              : locale === "ar"
                ? "القراءة غير متاحة مؤقتا؛ لا يعني ذلك اختفاء الملف."
                : "La lecture est temporairement indisponible ; cela ne signifie pas que le dossier a disparu."}
          </p>
          <Link href={`/${locale}/client/litiges/${caseId}${space.selectedQuery}`} className="client-text-link">
            {locale === "ar" ? "إعادة المحاولة" : "Réessayer"}
          </Link>
        </section>
      </ClientAppShell>
    );
  if (!result.value) notFound();
  const d = result.value;
  const keys = Object.fromEntries(["respond", "appeal", "decide", "propose", "approve", "activate"].map((x) => [x, randomUUID()]));

  return (
    <ClientAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="disputes"
      title={`${locale === "ar" ? "نزاع" : "Litige"} : ${presentObligation(d.obligationKey, locale)}`}
      lead={locale === "ar" ? "ما يؤخذ عليه، وما تم الرد به، والخطوة التالية." : "Ce qui est reproché, ce qui a été répondu, et l’étape suivante."}
      kicker={c.kicker}
    >
      {list.status === "error" ? (
        <p role="alert" className="client-card">
          {locale === "ar" ? "تفاصيل هذا الملف متاحة، لكن تعذر تحديث قائمة النزاعات الأخرى." : "Ce dossier est disponible, mais la liste des autres litiges n’a pas pu être actualisée."}
        </p>
      ) : null}
      <DisputesBoard
        locale={locale}
        query={space.selectedQuery}
        organizationName={space.organizationName}
        cases={list.status === "success" ? list.value.cases : [d]}
        selected={d}
        messages={m}
        canOpen={list.status === "success" ? list.value.canOpen : false}
      >
        <ActionPanel locale={locale} d={d} m={m} keys={keys} />
      </DisputesBoard>
      <DisputeRecord d={d} m={m} locale={locale} />
    </ClientAppShell>
  );
}
