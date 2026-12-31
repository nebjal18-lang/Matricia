import { notFound } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import Link from "next/link";
import { ShieldQuestion } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { DsrErasurePanel } from "@/modules/admin/screens/privacy/erasure/panel";
import { DsrRestrictionPanel } from "@/modules/admin/screens/privacy/restrictions/panel";
import { DsrDeliveryScreen } from "@/modules/admin/screens/privacy/delivery/screen";
export default async function MyDataRequestsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar";
  return (
    <ConnectedAppShell
      locale={locale}
      currentPath={`/${locale}/confidentialite/demandes`}
      title={ar ? "طلباتي بشأن بياناتي" : "Mes demandes sur mes données"}
      lead={
        ar
          ? "اطلبوا نسخة أو تصحيحا أو محوا، واطلعوا على ردودنا."
          : "Demandez une copie, une correction ou un effacement, et retrouvez nos réponses."
      }
      clientActive="company"
      providerActive="settings"
      franchiseActive="governance"
    >
      <div className="client-stack">
        <section className="client-card" aria-labelledby="data-rights-title">
          <WorkspaceHeading id="data-rights-title" Icon={ShieldQuestion} title={ar ? "تقديم طلب" : "Faire une demande"} detail={ar ? "راسلوا فريق الخصوصية من عنوان حسابكم. تتحقق ماتريسيا من هويتكم ثم يظهر الطلب في هذه الصفحة." : "Écrivez à l’équipe confidentialité avec l’adresse de votre compte. Matricia vérifie votre identité, puis la demande apparaît sur cette page."}>
            <Link href={`/${locale}/contact`} className="client-cta">{ar ? "مراسلة فريق الخصوصية" : "Écrire à l’équipe confidentialité"}</Link>
          </WorkspaceHeading>
          <ul className="ws-cards">
            <li><h3>{ar ? "نسخة من بياناتي" : "Une copie de mes données"}</h3><p>{ar ? "الحساب والأدوار والموافقات والرسائل والسجلات المالية." : "Compte, rôles, consentements, messages et éléments financiers."}</p></li>
            <li><h3>{ar ? "تصحيح معلومة" : "Corriger une information"}</h3><p>{ar ? "اذكروا المعلومة الخاطئة والصحيحة." : "Indiquez l’information fausse et la bonne."}</p></li>
            <li><h3>{ar ? "تقييد الاستعمال أو المحو" : "Limiter l’usage ou effacer"}</h3><p>{ar ? "بعض الوثائق المحاسبية والتعاقدية يفرض القانون الاحتفاظ بها." : "La loi impose de conserver certaines pièces comptables et contractuelles."}</p></li>
          </ul>
        </section>
        <DsrDeliveryScreen locale={locale} staff={false} {...(query.page !== undefined && { page: query.page })} />
        <DsrRestrictionPanel locale={locale} />
        <DsrErasurePanel locale={locale} />
      </div>
    </ConnectedAppShell>
  );
}
