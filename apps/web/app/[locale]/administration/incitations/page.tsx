import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { loadAdminIncentives } from "@/modules/admin/data/incentives/server-repository";
import { IncentivesPanel } from "@/modules/admin/screens/incitations/incentives-panel";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const path = `/${locale}/administration/incitations`;
  const [incentives, testAccounts] = await Promise.all([loadAdminIncentives(), loadTestAccounts()]);
  if (incentives.status === "error" && incentives.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: path }));
  const ar = locale === "ar";
  return (
    <AdminModulePage
      locale={locale} active="finance" path="incitations"
      title={ar ? "الشارات والدعوات" : "Badges et parrainage"}
      lead={ar ? "كافئوا المقاولين من الباطن الموثوقين والمؤسسات التي تدعو غيرها. كل مكافأة تمر عبر قرار شخص." : "Récompensez les sous-traitants fiables et les entreprises qui en invitent d’autres. Chaque récompense passe par la décision d’une personne."}
    >
      {incentives.status === "error" ? (
        <div className="client-page"><WorkspaceFailure locale={locale} reason={incentives.reason} returnPath={path} /></div>
      ) : (
        <IncentivesPanel
          testAccounts={testAccounts} locale={locale} d={incentives.value}
          keys={{
            rule: randomUUID(), policy: randomUUID(), evaluate: randomUUID(), refresh: randomUUID(), checklist: randomUUID(),
            decisions: Object.fromEntries(incentives.value.evaluations.map((row) => [String(row.id), randomUUID()])),
          }}
        />
      )}
    </AdminModulePage>
  );
}
