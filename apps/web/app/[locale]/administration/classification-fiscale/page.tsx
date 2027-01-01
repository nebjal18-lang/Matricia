import { notFound } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { ServiceTaxLibraryBatch } from "@/modules/admin/screens/service-tax/library-batch";
import { ServiceTaxConsole } from "@/modules/admin/screens/service-tax/service-tax-console";

export default async function ServiceTaxMappingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const context = await sensitivePageContext({
    locale,
    path: "classification-fiscale",
    active: "finance",
    roles: ["SUPER_ADMIN", "MATRICIA_ADMIN", "FINANCE_MANAGER"],
    title: locale === "ar" ? "تصنيف الخدمات ضريبياً" : "Classer les services",
    lead:
      locale === "ar"
        ? "لكل خدمة فئة ضريبية تحدد نسبة الضريبة في العروض والفواتير."
        : "Chaque service a une catégorie fiscale : elle donne le taux de TVA des devis et des factures.",
  });
  if (context.status === "blocked") return context.view;
  return context.wrap(
    <div className="client-page">
      <ServiceTaxLibraryBatch locale={locale} />
      <ServiceTaxConsole locale={locale} />
    </div>,
  );
}
