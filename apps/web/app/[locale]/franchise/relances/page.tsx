import { FranchiseAccessPage } from "@/modules/franchise/ui/franchise-access-page";
import { FranchiseHowItWorks } from "@/modules/franchise/ui/franchise-page-goal";
import { spacePageGoal } from "@/modules/franchise/data/spaces/page-goals";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { loadFranchiseFollowups } from "@/modules/franchise/data/followups/repository";
import { FollowupsBoard } from "@/modules/franchise/screens/spaces/boards";
import { FollowupPanel } from "@/modules/franchise/screens/relances/panel";
import { getFollowupMessages } from "@/modules/franchise/screens/relances/messages";
import { franchiseMandateName,loadFranchiseSpaceFromLibrary,requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("relances");

export default async function FranchiseFollowupsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result: library } = await requireFranchiseLibrary({
    returnPath: `/${locale}/franchise/relances`,
    returnQuery: query,
    locale,
    organizationId: query.organizationId,
    franchiseId: query.franchiseId,
  });
  if (library.status === "error") return <FranchiseAccessPage locale={locale} space={space} reason={library.reason} active="followups" returnPath={space.currentPath} />;
  const m = getFollowupMessages(locale);
  const r = await loadFranchiseFollowups(library.status === "success" ? library.workspace.mandate.franchiseId : "00000000-0000-4000-8000-000000000000");
  if (r.status === "error" && r.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: space.currentPath }));
  const c = franchiseCopy(locale);
  const mandateName = franchiseMandateName(library);
  const board = await loadFranchiseSpaceFromLibrary({ locale, query: space.selectedQuery, result: library });
  return (
    <FranchiseAppShell
      languagePath={space.currentPath}
      locale={locale}
      selectedQuery={space.selectedQuery}
      mandates={space.mandates}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="followups"
      {...(spacePageGoal("followups", board, locale, space.selectedQuery) ?? {})}
      title={c.folTitle}
      lead={c.folLead}
      kicker={c.kicker}
      mandateName={mandateName}
    >
      <FollowupsBoard locale={locale} query={space.selectedQuery} mandateName={mandateName} board={board} />
      <div id="relances" className="client-page">
        {r.status === "error" ? (
          <WorkspaceFailure locale={locale} reason={r.reason === "FORBIDDEN" ? "FORBIDDEN" : "UNAVAILABLE"} returnPath={`/${locale}/franchise/relances${space.selectedQuery}`} />
        ) : (
          <FollowupPanel
            dashboard={r.dashboard}
            locale={locale}
            m={m}
            keys={{
              propose: Object.fromEntries(r.dashboard.franchises.filter((f) => f.canWrite).map((f) => [f.id, randomUUID()])),
              preference: Object.fromEntries(r.dashboard.prospects.map((p) => [p.id, randomUUID()])),
              decision: Object.fromEntries(r.dashboard.policies.filter((p) => p.status === "PENDING_APPROVAL" && p.proposedBy !== r.dashboard.currentUserId).map((p) => [p.id, randomUUID()])),
            }}
          />
        )}
      </div>
      <FranchiseHowItWorks locale={locale}>
        <ol className="franchise-wizard-next">
          <li>
            {locale === "ar"
              ? "تنطلق المتابعات تلقائياً حسب سياستكم: المدد بين تذكيرين والعدد الأقصى للمحاولات."
              : "Les relances partent automatiquement selon votre politique : délais entre deux rappels et nombre maximal de tentatives."}
          </li>
          <li>
            {locale === "ar"
              ? "لا يُرسَل أي تذكير خلال ساعات الهدوء، ولا إلى جهة اتصال لم تُعطِ موافقتها."
              : "Aucun rappel n'est envoyé pendant vos heures calmes, ni à un contact qui n'a pas donné son accord."}
          </li>
          <li>
            {locale === "ar"
              ? "لتغيير السياسة عدِّلوها واذكروا السبب: تُطبَّق النسخة الجديدة ابتداءً من تاريخ سريانها."
              : "Pour changer la politique, modifiez-la et indiquez la raison : la nouvelle version s'applique à partir de sa date d'effet."}
          </li>
        </ol>
      </FranchiseHowItWorks>
    </FranchiseAppShell>
  );
}
