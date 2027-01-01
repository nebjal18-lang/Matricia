import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { Boxes,CalendarSync,PencilLine,ShoppingBasket,Sparkles } from "lucide-react";
import { loadAdminBoxesDashboard } from "@/modules/admin/data/boxes/repository";
import { loadAdminSupervisionDashboard } from "@/modules/admin/data/supervision/repository";
import { DEMO_BOX_TERRITORIES,isDemoWholesaleEnabled } from "@/modules/admin/data/wholesale/demo-network";
import { loadAdminWholesaleCatalog } from "@/modules/admin/data/wholesale/repository";
import { financeAuditOrganizationContext } from "@/modules/admin/screens/finance/audit-organization-context";
import { FinanceAuditOrganizationSelector } from "@/modules/admin/screens/finance/audit-organization-selector";
import { BoxWholesaleWorkshop } from "@/modules/admin/screens/finance/box-wholesale-workshop";
import { BoxesPanel } from "@/modules/admin/screens/finance/boxes-panel";
import { getCommerceMessages } from "@/modules/admin/screens/finance/commerce-messages";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import { WorkspaceFailure,type WorkspaceFailureReason } from "@/modules/shared/ui/workspace-failure";
import { WorkspaceDisclosure,WorkspaceFigures } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";

export const dynamic = "force-dynamic";

const failure = (reason: string): WorkspaceFailureReason => (reason === "UNAUTHENTICATED" || reason === "FORBIDDEN" || reason === "MFA_REQUIRED" || reason === "INVALID_RESPONSE" ? reason : "QUERY_FAILED");

/** Boxes: the offers that gather several services, and the workshop that composes them from wholesale prices. */
export default async function AdminFinanceOffersPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; territory?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const requested = query.territory?.trim().toUpperCase() ?? "";
  const territory = requested || (isDemoWholesaleEnabled() ? DEMO_BOX_TERRITORIES[5].code : "");

  const [boxes, access, supervision, wholesale, testAccounts] = await Promise.all([
    loadAdminBoxesDashboard(),
    loadMyPlatformAccess(),
    loadAdminSupervisionDashboard({ sections: ["organizations"] }),
    loadAdminWholesaleCatalog({ territoryCode: territory || "ZZ_EMPTY", subject: null }),
    loadTestAccounts(),
  ]);
  if (access.status === "error" && access.reason === "UNAUTHENTICATED") {
    redirect(connexionHref(locale, { next: `/${locale}/administration/finance/offres` }));
  }

  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const commerce = getCommerceMessages(locale);
  const context = financeAuditOrganizationContext(
    query.organizationId,
    supervision.status === "success" ? { status: "success", organizations: supervision.value.organizations } : { status: "error" },
  );
  const organizationId = context.organizationId;
  const catalog = wholesale.status === "success" && territory ? wholesale.value : null;
  const regions = wholesale.status === "success" && wholesale.value?.territories.length ? wholesale.value.territories : DEMO_BOX_TERRITORIES.map((item) => ({ code: item.code, name_fr: item.nameFr, name_ar: item.nameAr }));
  const waiting = (status: string) => status === "DRAFT" || status === "UNDER_REVIEW";

  return (
    <AdminModulePage
      locale={locale} active="finance" path="finance/offres" querySuffix={organizationId ? `organizationId=${organizationId}` : undefined}
      title={t("Boxes", "الصناديق")} lead={t("Une Box réunit plusieurs services. Composez-la, publiez-la, liez-la à un abonnement.", "الصندوق يجمع عدة خدمات. ركّبوه وانشروه واربطوه باشتراك.")}
    >
      {boxes.status === "success" ? (
        <WorkspaceFigures title={t("Boxes en chiffres", "الصناديق بالأرقام")} items={[
          { id: "live", label: t("Boxes en vente", "صناديق معروضة"), value: boxes.value.boxes.filter((item) => item.status === "ACTIVE").length, tone: "mint", Icon: Boxes },
          { id: "draft", label: t("Boxes à publier", "صناديق للنشر"), value: boxes.value.boxes.filter((item) => waiting(item.status)).length, tone: "peach", Icon: PencilLine },
          { id: "services", label: t("Services prêts", "خدمات جاهزة"), value: boxes.value.benefits.filter((item) => item.status === "ACTIVE").length, tone: "violet", Icon: Sparkles },
          { id: "plans", label: t("Abonnements avec une Box", "اشتراكات مع صندوق"), value: boxes.value.plan_matrix.filter((item) => item.status === "ACTIVE").length, tone: "coral", Icon: CalendarSync },
        ]} />
      ) : null}
      <FinanceAuditOrganizationSelector testAccounts={testAccounts} locale={locale} context={context} workshop="offres" preserveParams={{ territory: requested || undefined }} />
      <WorkspaceDisclosure id="composer" Icon={ShoppingBasket} tone="coral" open={Boolean(requested)} title={t("Composer une Box", "تركيب صندوق")} detail={t("Choisissez une région, cochez les services : le prix se calcule seul.", "اختاروا منطقة وحددوا الخدمات: يُحسب السعر تلقائياً.")}>
        <form method="get" className="ws-form" data-inline>
          {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
          <WorkspaceField id="box-region" label={t("Région", "المنطقة")}>
            <select id="box-region" name="territory" required defaultValue={territory}>
              <option value="" disabled>{t("Choisir une région", "اختيار منطقة")}</option>
              {regions.map((item) => <option key={item.code} value={item.code}>{ar ? item.name_ar : item.name_fr}</option>)}
            </select>
          </WorkspaceField>
          <div className="ws-form__foot"><button type="submit" className="admin-soft-cta">{t("Voir les services", "عرض الخدمات")}</button></div>
        </form>
        {wholesale.status === "error" ? <p role="alert">{t("Les tarifs de gros n’ont pas pu être chargés. Rechargez la page.", "تعذر تحميل أسعار الجملة. أعيدوا تحميل الصفحة.")}</p>
          : catalog ? <BoxWholesaleWorkshop key={territory} locale={locale} catalog={catalog} auditOrganizationId={organizationId} m={commerce} createKey={randomUUID()} />
          : null}
      </WorkspaceDisclosure>
      {boxes.status === "success" ? (
        <BoxesPanel
          locale={locale} dashboard={boxes.value} m={commerce} auditOrganizationId={organizationId}
          keys={{
            benefit: randomUUID(), box: randomUUID(), link: randomUUID(), wallet: randomUUID(),
            ...Object.fromEntries([...boxes.value.boxes, ...boxes.value.benefits].filter((item) => waiting(item.status)).map((item) => [item.id, randomUUID()])),
          }}
        />
      ) : <WorkspaceFailure locale={locale} reason={failure(boxes.reason)} returnPath={`/${locale}/administration/finance/offres`} />}
    </AdminModulePage>
  );
}
