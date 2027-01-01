import { notFound } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { CentralQuestionnaireReviews } from "@/modules/franchise/screens/library/central-questionnaire-reviews";

export default async function CentralQuestionnaireReviewPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar";
  return (
    <AdminModulePage
      locale={locale}
      active="catalog"
      path="catalogue/questionnaires/revues"
      title={ar ? "استبيانات للمراجعة" : "Questionnaires à relire"}
      lead={ar ? "يكتب صاحب الامتياز الاستبيان، وتراجعونه بالفرنسية والعربية قبل نشره." : "Un franchisé écrit le questionnaire, vous le relisez en français et en arabe avant sa mise en ligne."}
    >
      <div className="client-page">
        <CentralQuestionnaireReviews locale={locale} page={query.page} />
      </div>
    </AdminModulePage>
  );
}
