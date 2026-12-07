import type { WorkMetrics } from "@/modules/admin/data/command-center/work-metrics";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

function hours(value: number | null, fr: boolean) {
  if (value === null) return "—";
  if (value < 48) return fr ? `${value} h` : `${value} س`;
  const days = Math.round(value / 24);
  return fr ? `${days} j` : `${days} ي`;
}

export function WorkMetricsPanel({ metrics, truncated, locale }: { metrics: WorkMetrics | null; truncated: boolean; locale: Locale }) {
  const fr = locale !== "ar";
  const trendLabel = {
    better: fr ? "En amélioration : moins de dossiers clos en retard que la semaine précédente." : "تحسن: ملفات متأخرة أقل من الأسبوع الماضي.",
    worse: fr ? "En dégradation : plus de dossiers clos en retard que la semaine précédente." : "تراجع: ملفات متأخرة أكثر من الأسبوع الماضي.",
    stable: fr ? "Stable par rapport à la semaine précédente." : "مستقر مقارنة بالأسبوع الماضي.",
    unknown: fr ? "Pas assez de dossiers clos pour comparer les deux dernières semaines." : "لا توجد ملفات مغلقة كافية للمقارنة.",
  } as const;
  return (
    <details className="client-card admin-work-metrics mb-4 p-4">
      <summary className="min-h-11 cursor-pointer font-semibold">{fr ? "Mesure du traitement (8 semaines)" : "قياس المعالجة (8 أسابيع)"}</summary>
      {!metrics ? (
        <p role="status" className="mt-3">{fr ? "La mesure n’a pas pu être calculée. Les dossiers restent consultables dans la file ci-dessous." : "تعذر حساب القياس. تبقى الملفات متاحة في القائمة أدناه."}</p>
      ) : (
        <div className="mt-3 grid gap-3">
          <dl className="grid gap-3 sm:grid-cols-3">
            <div><dt className="text-sm">{fr ? "Dossiers ouverts en retard" : "ملفات مفتوحة متأخرة"}</dt><dd className="text-2xl font-semibold">{metrics.openOverdue}</dd></div>
            <div><dt className="text-sm">{fr ? "Délai médian de prise en charge" : "المدة الوسيطة للتكفل"}</dt><dd className="text-2xl font-semibold">{hours(metrics.medianClaimHours, fr)}</dd></div>
            <div><dt className="text-sm">{fr ? "Tendance" : "الاتجاه"}</dt><dd>{trendLabel[metrics.trend]}</dd></div>
          </dl>
          <div className="overflow-x-auto" role="region" aria-label={fr ? "Dossiers clos par semaine" : "الملفات المغلقة حسب الأسبوع"} tabIndex={0}>
            <table className="admin-table w-full text-sm">
              <thead>
                <tr>
                  <th scope="col">{fr ? "Semaine du" : "أسبوع"}</th>
                  <th scope="col">{fr ? "Clos" : "مغلقة"}</th>
                  <th scope="col">{fr ? "Clos en retard" : "مغلقة متأخرة"}</th>
                  <th scope="col">{fr ? "Durée médiane" : "المدة الوسيطة"}</th>
                </tr>
              </thead>
              <tbody>
                {metrics.weeks.map((week) => (
                  <tr key={week.weekStart}>
                    <td dir="ltr">{week.weekStart}</td>
                    <td>{week.resolved}</td>
                    <td>{week.resolvedLate}</td>
                    <td>{hours(week.medianHours, fr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {truncated ? <p className="text-sm">{fr ? "Volume élevé : la mesure porte sur les 5 000 dossiers les plus récents." : "حجم مرتفع: يشمل القياس آخر 5000 ملف."}</p> : null}
        </div>
      )}
    </details>
  );
}
