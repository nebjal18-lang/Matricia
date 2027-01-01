import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { DsrErasurePanel } from "@/modules/admin/screens/privacy/erasure/panel";
export default async function ErasurePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <AdminModulePage
      locale={locale}
      active="actors"
      actorCurrent="privacy"
      path="confidentialite/effacement"
      title={locale === "ar" ? "عمليات الحذف" : "Effacements"}
      lead={locale === "ar" ? "أعدوا وراجعوا وأثبتوا حذف بيانات شخص." : "Préparez, relisez et prouvez l’effacement des données d’une personne."}
    >
      <div className="client-page">
        <DsrErasurePanel locale={locale} staff />
        <Link className="client-ghost-link justify-self-start" href={`/${locale}/administration/confidentialite`}>
          {locale === "ar" ? "العودة إلى الخصوصية" : "Retour à la confidentialité"}
        </Link>
      </div>
    </AdminModulePage>
  );
}
