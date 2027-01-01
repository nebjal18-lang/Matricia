import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { DsrRestrictionPanel } from "@/modules/admin/screens/privacy/restrictions/panel";
export default async function ProcessingRestrictionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <AdminModulePage
      locale={locale}
      active="actors"
      actorCurrent="privacy"
      path="confidentialite/restrictions"
      title={locale === "ar" ? "الاستعمالات المقيدة" : "Usages limités"}
      lead={locale === "ar" ? "أوقفوا استعمالاً اختيارياً للبيانات عندما يطلب ذلك شخص." : "Arrêtez un usage facultatif des données quand une personne le demande."}
    >
      <div className="client-page">
        <DsrRestrictionPanel locale={locale} staff />
        <Link className="client-ghost-link justify-self-start" href={`/${locale}/administration/confidentialite`}>
          {locale === "ar" ? "العودة إلى الخصوصية" : "Retour à la confidentialité"}
        </Link>
      </div>
    </AdminModulePage>
  );
}
