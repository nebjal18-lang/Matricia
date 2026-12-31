import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { CalendarCheck2,TrendingUp } from "lucide-react";
import { loadAdminClosureDashboard } from "@/modules/admin/data/closure/repository";
import { loadAdminFinanceDashboard } from "@/modules/admin/data/finance/repository";
import { loadAdminPnlDashboard } from "@/modules/admin/data/pnl/repository";
import { adminDemoToggleQuery,isAdminDemoRevealed } from "@/modules/admin/data/spaces/demo-visibility";
import { ClosurePanel } from "@/modules/admin/screens/finance/closure-panel";
import { getCommerceMessages } from "@/modules/admin/screens/finance/commerce-messages";
import { FinancePanel } from "@/modules/admin/screens/finance/finance-panel";
import { getAdminFinanceMessages } from "@/modules/admin/screens/finance/messages";
import { PnlPanel } from "@/modules/admin/screens/finance/pnl-panel";
import { AdminDemoToggle } from "@/modules/admin/ui/admin-demo-toggle";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { fixturesHiddenLabel } from "@/modules/shared/lib/directory-presentation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFailure,type WorkspaceFailureReason } from "@/modules/shared/ui/workspace-failure";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";

export const dynamic = "force-dynamic";

const failure = (reason: string): WorkspaceFailureReason => (reason === "UNAUTHENTICATED" || reason === "FORBIDDEN" || reason === "MFA_REQUIRED" || reason === "INVALID_RESPONSE" ? reason : "QUERY_FAILED");

/** Money of the day: what came in, what is owed, what must be matched; then late invoices and the result of each library. */
export default async function AdminFinancePage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ demo?: string; fixtures?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const showDemo = isAdminDemoRevealed(query);
  const [result, pnl, closure] = await Promise.all([loadAdminFinanceDashboard({ showDemo, showTestAccounts: query.fixtures === "1" }), loadAdminPnlDashboard(), loadAdminClosureDashboard()]);
  const path = `/${locale}/administration/finance`;
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: path }));

  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const m = getAdminFinanceMessages(locale), commerce = getCommerceMessages(locale);
  return (
    <AdminModulePage locale={locale} active="finance" path="finance" title={m.title} lead={m.intro}>
      <AdminDemoToggle locale={locale} href={`${path}${adminDemoToggleQuery("", !showDemo)}`} revealed={showDemo} />
      {result.status === "success" && result.value.hidden_test_rows ? (
        <p role="status" className="client-access-note">
          {fixturesHiddenLabel(result.value.hidden_test_rows, locale)}{" "}
          <Link className="client-text-link" href={`${path}?fixtures=1`}>{t("Les afficher", "إظهارها")}</Link>
        </p>
      ) : null}
      {result.status === "error" ? <WorkspaceFailure locale={locale} reason={failure(result.reason)} returnPath={path} />
        : <FinancePanel locale={locale} dashboard={result.value} m={m} identity={{ idempotencyKey: randomUUID(), correlationId: randomUUID() }} />}
      <WorkspaceDisclosure id="cloture" Icon={CalendarCheck2} tone="peach" title={t("Impayés et relevés", "المتأخرات والكشوف")} detail={t("Factures de commission en retard et relevés des sous-traitants.", "فواتير العمولة المتأخرة وكشوف المقاولين.")}>
        {closure.status === "success" ? <ClosurePanel locale={locale} dashboard={closure.value} m={commerce} keyValue={randomUUID()} /> : <WorkspaceFailure locale={locale} reason={failure(closure.reason)} returnPath={path} />}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="pnl" Icon={TrendingUp} title={t("Résultat de chaque bibliothèque", "نتيجة كل مكتبة")} detail={t("Recettes, coûts et partage, période par période.", "المداخيل والتكاليف والتقاسم فترة بفترة.")}>
        {pnl.status === "success" ? <PnlPanel locale={locale} dashboard={pnl.value} m={commerce} keyValue={randomUUID()} /> : <WorkspaceFailure locale={locale} reason={failure(pnl.reason)} returnPath={path} />}
        <p><Link className="client-text-link" href={`${path}/rapprochements-couts`}>{t("Rapprocher les coûts", "مطابقة التكاليف")}</Link></p>
      </WorkspaceDisclosure>
    </AdminModulePage>
  );
}
