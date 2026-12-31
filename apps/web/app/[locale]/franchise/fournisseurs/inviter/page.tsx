import { MailPlus } from "lucide-react";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { errorReasonLabel } from "@/modules/shared/lib/format/readable";
import { randomUUID } from "node:crypto";
import { FranchiseHowItWorks } from "@/modules/franchise/ui/franchise-page-goal";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { loadFranchiseCrm } from "@/modules/franchise/data/crm/repository";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { FranchiseInviteForms } from "@/modules/franchise/screens/network/invite-form";
import { franchiseMandateName,requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("fournisseurs/inviter");

export default async function FranchiseInvitePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result } = await requireFranchiseLibrary({
    returnPath: `/${locale}/franchise/fournisseurs/inviter`,
    returnQuery: query,
    locale,
    organizationId: query.organizationId,
    franchiseId: query.franchiseId,
  });
  const crm = await loadFranchiseCrm();
  if (crm.status === "error" && crm.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: space.currentPath }));
  const c = franchiseCopy(locale);
  const mandateName = franchiseMandateName(result);
  const writable = crm.status === "success" ? crm.dashboard.franchises.find((item) => item.canWrite && item.territory) : null;
  return (
    <FranchiseAppShell
      languagePath={space.currentPath}
      locale={locale}
      selectedQuery={space.selectedQuery}
      mandates={space.mandates}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="network"
      title={c.inviteTitle}
      lead={c.inviteLead}
      kicker={c.inviteHint}
      mandateName={mandateName}
    >
      <main className="client-page client-stack">
            {crm.status === "error" ? (
              <Alert variant="destructive">
                <AlertTitle>{errorReasonLabel(crm.reason, locale)}</AlertTitle>
                <AlertDescription>{c.inviteUnavailable}</AlertDescription>
              </Alert>
            ) : !writable?.territory ? (
              <WorkspaceEmpty Icon={MailPlus} title={c.inviteUnavailable} />
            ) : (
              <FranchiseInviteForms
                locale={locale}
                organizationId={space.selectedOrganizationId}
                franchiseId={writable.id}
                territoryVersionId={writable.territory.id}
                ownerUserId={crm.dashboard.currentUserId}
                keys={{ invite: randomUUID(), csv: randomUUID() }}
              />
            )}
      </main>
      <FranchiseHowItWorks locale={locale}>
        <ol className="franchise-wizard-next">
          <li>
            {locale === "ar"
              ? "أدخلوا اسم المهني وبريده الإلكتروني، أو استوردوا قائمة (50 سطراً على الأكثر)."
              : "Saisissez le nom et l'e-mail du professionnel, ou importez une liste (50 lignes au plus)."}
          </li>
          <li>{locale === "ar" ? "تُرسَل الدعوة بالبريد الإلكتروني؛ ثم يُكمل المهني ملف تأهيله." : "L'invitation part par e-mail ; le professionnel complète ensuite son dossier de qualification."}</li>
          <li>
            {locale === "ar"
              ? "بعد تأهيله يظهر في «شبكة المهنيين» ويمكنه تلقي طلبات عملائكم."
              : "Une fois qualifié, il apparaît dans « Réseau de professionnels » et peut recevoir les demandes de vos clients."}
          </li>
          <li>
            {locale === "ar"
              ? "لم تُحسم بعد قاعدة ربط العميل بالامتياز الذي دعاه: لا تُعرض هنا أي حصة إضافية."
              : "La règle qui rattache un client à la franchise qui l'a invité n'est pas encore arrêtée : aucune part supplémentaire n'est affichée ici."}
          </li>
        </ol>
      </FranchiseHowItWorks>
    </FranchiseAppShell>
  );
}
