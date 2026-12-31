import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { BadgePercent,Coins,Gift,Wallet } from "lucide-react";
import { loadAdminBoxesDashboard } from "@/modules/admin/data/boxes/repository";
import { loadAdminCommerceCatalog } from "@/modules/admin/data/catalog/repository";
import { loadAdminSupervisionDashboard } from "@/modules/admin/data/supervision/repository";
import { financeAuditOrganizationContext } from "@/modules/admin/screens/finance/audit-organization-context";
import { FinanceAuditOrganizationSelector } from "@/modules/admin/screens/finance/audit-organization-selector";
import { CommerceCatalogPanel } from "@/modules/admin/screens/finance/commerce-catalog-panel";
import { getCommerceMessages } from "@/modules/admin/screens/finance/commerce-messages";
import { CreditAttributionsPanel } from "@/modules/admin/screens/finance/credit-attributions-panel";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import { WorkspaceFailure,type WorkspaceFailureReason } from "@/modules/shared/ui/workspace-failure";
import { WorkspaceFigures } from "@/modules/shared/ui/workspace-figures";

export const dynamic = "force-dynamic";

const failure = (reason: string): WorkspaceFailureReason => (reason === "UNAUTHENTICATED" || reason === "FORBIDDEN" || reason === "MFA_REQUIRED" || reason === "INVALID_RESPONSE" ? reason : "QUERY_FAILED");

/** Credits: packs on sale, promotions, credits given and used. */
export default async function AdminFinanceCreditsPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const [catalog, boxes, access, supervision, testAccounts] = await Promise.all([
    loadAdminCommerceCatalog(),
    loadAdminBoxesDashboard(),
    loadMyPlatformAccess(),
    loadAdminSupervisionDashboard({ sections: ["organizations"] }),
    loadTestAccounts(),
  ]);
  if (access.status === "error" && access.reason === "UNAUTHENTICATED") {
    redirect(connexionHref(locale, { next: `/${locale}/administration/finance/credits` }));
  }

  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const context = financeAuditOrganizationContext(
    query.organizationId,
    supervision.status === "success" ? { status: "success", organizations: supervision.value.organizations } : { status: "error" },
  );
  const organizationId = context.organizationId;
  const total = (values: string[]) => values.reduce((sum, value) => sum + BigInt(value), BigInt(0)).toLocaleString(ar ? "ar-MA" : "fr-MA");

  return (
    <AdminModulePage
      locale={locale} active="finance" path="finance/credits" querySuffix={organizationId ? `organizationId=${organizationId}` : undefined}
      title={t("Crédits", "الأرصدة")} lead={t("Packs en vente, promotions, crédits offerts et derniers mouvements.", "الحزم المعروضة والعروض والأرصدة المهداة وآخر الحركات.")}
    >
      <WorkspaceFigures title={t("Crédits en chiffres", "الأرصدة بالأرقام")} items={[
        ...(boxes.status === "success" ? [
          { id: "available", label: t("Crédits disponibles", "أرصدة متاحة"), value: total(boxes.value.wallets.map((item) => item.balance)), note: t(`${boxes.value.wallets.length} comptes`, `${boxes.value.wallets.length} حسابات`), tone: "mint" as const, Icon: Wallet },
          { id: "added", label: t("Derniers crédits ajoutés", "آخر الأرصدة المضافة"), value: total(boxes.value.lots.map((item) => item.quantity)), tone: "violet" as const, Icon: Gift },
        ] : []),
        ...(catalog.status === "success" ? [
          { id: "packs", label: t("Packs en vente", "حزم معروضة"), value: catalog.value.packs.filter((item) => item.status === "ACTIVE").length, tone: "peach" as const, Icon: Coins },
          { id: "promotions", label: t("Promotions en cours", "عروض سارية"), value: catalog.value.promotions.filter((item) => item.status === "ACTIVE").length, tone: "coral" as const, Icon: BadgePercent },
        ] : []),
      ]} />
      <FinanceAuditOrganizationSelector testAccounts={testAccounts} locale={locale} context={context} workshop="credits" />
      {catalog.status === "success" ? (
        <CommerceCatalogPanel
          locale={locale} catalog={catalog.value} wallets={boxes.status === "success" ? boxes.value.wallets : []} m={getCommerceMessages(locale)} auditOrganizationId={organizationId}
          keys={{
            pack: randomUUID(), promotion: randomUUID(), parameter: randomUUID(),
            ...Object.fromEntries([...catalog.value.packs, ...catalog.value.promotions, ...catalog.value.parameters].map((item) => [item.id, randomUUID()])),
          }}
        />
      ) : <WorkspaceFailure locale={locale} reason={failure(catalog.reason)} returnPath={`/${locale}/administration/finance/credits`} />}
      {boxes.status === "success" ? <CreditAttributionsPanel locale={locale} dashboard={boxes.value} auditOrganizationId={organizationId} /> : <WorkspaceFailure locale={locale} reason={failure(boxes.reason)} returnPath={`/${locale}/administration/finance/credits`} />}
    </AdminModulePage>
  );
}
