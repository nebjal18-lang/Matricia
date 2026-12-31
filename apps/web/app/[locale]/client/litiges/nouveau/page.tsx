import { loadDisputeOpenContext } from "@/modules/client/screens/litiges/open-context";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import Link from "@/modules/shared/ui/intent-link";
import { Scale } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { getDisputeMessages } from "@/modules/client/screens/litiges/messages";
import { toContractCard } from "@/modules/client/data/contracts/card-model";
import { loadContractMissions } from "@/modules/shared/lib/contracts-missions/repository";
import { OpenForm } from "@/modules/client/screens/litiges/open-form";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { createServerDisputesRepository } from "@/modules/shared/lib/disputes/server-repository";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export default async function NewDispute({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/litiges/nouveau` }));
  const result = await (await createServerDisputesRepository(space.selectedOrganizationId ?? query.organizationId)).list();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/litiges/nouveau` }));
  const m = getDisputeMessages(locale);
  if (result.status === "error") {
    return (
      <ClientAppShell
        locale={locale}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        organizationName={space.organizationName}
        organizations={space.organizations}
        active="disputes"
        title={m.newCase}
        kicker={spaceCopy(locale).kicker}
      >
        <WorkspaceFailure
          locale={locale}
          reason={result.reason === "FORBIDDEN" ? "FORBIDDEN" : "UNAVAILABLE"}
          returnPath={`/${locale}/client/litiges/nouveau${space.selectedQuery}`}
          supportReference="CLIENT-DISPUTE-OPEN"
        />
      </ClientAppShell>
    );
  }
  if (!result.value.canOpen) redirect(`/${locale}/client/litiges${space.selectedQuery}`);
  const [context, contracts] = space.selectedOrganizationId
    ? await Promise.all([loadDisputeOpenContext(space.selectedOrganizationId), loadContractMissions(locale, space.selectedOrganizationId)])
    : [null, null];
  const missionTitles: Record<string, string> = {};
  if (contracts?.status === "success") {
    for (const mission of contracts.dashboard.missions) {
      const contract = contracts.dashboard.contracts.find((item) => item.id === mission.contractId);
      if (contract) missionTitles[mission.id] = toContractCard(contract, mission, locale).title;
    }
  }
  return (
    <ClientAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="disputes"
      title={m.newCase}
      kicker={spaceCopy(locale).kicker}
    >
      <main className="client-page client-stack">
        <p className="provider-breadcrumb"><Link href={`/${locale}/client/litiges${space.selectedQuery}`} className="client-text-link">{locale === "ar" ? "نزاعاتي" : "Mes litiges"}</Link></p>
        <section className="client-card" aria-labelledby="open-dispute-title">
          <WorkspaceHeading id="open-dispute-title" Icon={Scale} tone="coral" title={locale === "ar" ? "ما الذي لم يُحترم؟" : "Qu’est-ce qui n’a pas été respecté ?"} detail={locale === "ar" ? "صفوا الوقائع وأرفقوا دليلا. يتوصل المقاول بالملف وله أجل للرد." : "Décrivez les faits et joignez une preuve. Le prestataire reçoit le dossier et dispose d’un délai pour répondre."} />
            {context ? (
              <OpenForm locale={locale} context={context} missionTitles={missionTitles} m={m} keyValue={randomUUID()} />
            ) : (
              <p role="alert">
                {locale === "ar" ? "تعذر تحميل الالتزامات والوثائق المسموح بها. أعد المحاولة." : "Impossible de charger les obligations et pièces autorisées. Réessayez le chargement."}
              </p>
            )}
          </section>
      </main>
    </ClientAppShell>
  );
}
