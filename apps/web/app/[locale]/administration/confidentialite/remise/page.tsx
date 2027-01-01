import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { DsrDeliveryScreen } from "@/modules/admin/screens/privacy/delivery/screen";
export default async function AdminDataDeliveryPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  return (
    <AdminModulePage
      locale={locale}
      active="actors"
      actorCurrent="privacy"
      path="confidentialite/remise"
      title={locale === "ar" ? "تسليم الردود" : "Remise des réponses"}
      lead={
        locale === "ar"
          ? "راجعوا نسخة البيانات ثم سلموها في المساحة الخاصة للشخص. لا يُرسل أي بريد."
          : "Relisez la copie des données, puis remettez-la dans l’espace privé de la personne. Aucun e-mail n’est envoyé."
      }
    >
      <div className="client-page">
        <DsrDeliveryScreen locale={locale} staff page={query.page} />
        <Link className="client-ghost-link justify-self-start" href={`/${locale}/administration/confidentialite`}>
          {locale === "ar" ? "العودة إلى الخصوصية" : "Retour à la confidentialité"}
        </Link>
      </div>
    </AdminModulePage>
  );
}
