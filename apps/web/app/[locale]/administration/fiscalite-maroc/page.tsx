import { casablancaDayKey } from "@/modules/shared/lib/format/display";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { loadMoroccoTaxDashboard } from "@/modules/shared/lib/morocco-tax/repository";
import { getMoroccoTaxMessages } from "@/modules/admin/screens/fiscalite-maroc/messages";
import { TaxPanel } from "@/modules/admin/screens/fiscalite-maroc/tax-panel";
import { sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";

export default async function MoroccoTaxPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const m = getMoroccoTaxMessages(locale);
  const context = await sensitivePageContext({ locale, path: "fiscalite-maroc", active: "finance", title: m.title, lead: m.subtitle, roles: ["SUPER_ADMIN", "MATRICIA_ADMIN", "FINANCE_MANAGER"] });
  if (context.status === "blocked") return context.view;
  const result = await loadMoroccoTaxDashboard();
  const keys: Record<string, string> = { proposal: randomUUID() };
  if (result.status === "success")
    result.dashboard.rules.forEach((rule) => {
      keys[rule.id] = randomUUID();
    });
  return context.wrap(
    <div className="client-page">
      {result.status === "error" ? (
        <WorkspaceFailure locale={locale} reason={result.reason === "AAL2_REQUIRED" ? "MFA_REQUIRED" : result.reason} returnPath={context.selfPath} />
      ) : (
        <TaxPanel dashboard={result.dashboard} locale={locale} m={m} keys={keys} today={casablancaDayKey(new Date())} />
      )}
    </div>,
  );
}
