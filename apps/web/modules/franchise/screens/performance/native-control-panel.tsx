import { FileText } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { casablancaDateFormat,formatDateTimeCasablanca,humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { franchiseAxes,type NativeControlResult } from "@/modules/franchise/data/performance/native-control";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { NativePlanOwnerControls } from "./native-owner-controls";
import { NativePlanProgressForm,NativePlanDecisionForm } from "./native-plan-form";
const axisLabels = {
  fr: {
    CLIENT_NETWORK: "Développement clients et réseau",
    LIBRARY_QUALITY: "Qualité de la bibliothèque",
    PROVIDER_NETWORK: "Réseau de sous-traitants",
    DELIVERY_PERFORMANCE: "Livraisons dans les délais",
    CLIENT_SATISFACTION: "Satisfaction client",
    COMPLIANCE_FINANCE: "Conformité contractuelle et financière",
  },
  ar: {
    CLIENT_NETWORK: "تطوير العملاء والشبكة",
    LIBRARY_QUALITY: "جودة المكتبة",
    PROVIDER_NETWORK: "شبكة مقدمي الخدمات",
    DELIVERY_PERFORMANCE: "التسليم في الموعد",
    CLIENT_SATISFACTION: "رضا العملاء",
    COMPLIANCE_FINANCE: "الامتثال التعاقدي والمالي",
  },
};
const metricLabels = {
  fr: {
    servicesTotal: "Services dans le périmètre",
    servicesPublished: "Services publiés",
    servicesTranslated: "Services avec libellés FR/AR",
    servicesWithoutQualifiedProvider: "Services sans prestataire qualifié",
    questionnairesStarted: "Questionnaires commencés",
    questionnairesAbandoned: "Questionnaires abandonnés ou expirés",
    providerCandidates: "Candidatures prestataires",
    providerQualified: "Qualifications approuvées et valides",
    rfqCount: "Consultations ouvertes",
    rfqInvitations: "Invitations à répondre",
    rfqResponses: "Réponses aux consultations",
    submittedQuotes: "Versions de devis soumises",
    missionCount: "Missions créées",
    dueMilestones: "Jalons arrivés à échéance",
    onTimeAcceptedMilestones: "Jalons acceptés à temps",
    milestoneCorrections: "Corrections de jalons",
    feedbackCount: "Évaluations client",
    prospects: "Prospects créés",
    verifiedProspects: "Prospects vérifiés",
    diagnostics: "Diagnostics terminés",
  },
  ar: {
    servicesTotal: "الخدمات في النطاق",
    servicesPublished: "الخدمات المنشورة",
    servicesTranslated: "خدمات بعناوين فرنسية وعربية",
    servicesWithoutQualifiedProvider: "خدمات دون مقدم مؤهل",
    questionnairesStarted: "استبيانات بدأت",
    questionnairesAbandoned: "استبيانات متروكة أو منتهية",
    providerCandidates: "ترشيحات مقدمي الخدمات",
    providerQualified: "تأهيلات معتمدة وسارية",
    rfqCount: "استشارات مفتوحة",
    rfqInvitations: "دعوات لتقديم عرض",
    rfqResponses: "ردود الاستشارات",
    submittedQuotes: "نسخ عروض مقدمة",
    missionCount: "مهام أنشئت",
    dueMilestones: "مراحل حل أجلها",
    onTimeAcceptedMilestones: "مراحل قبلت في الموعد",
    milestoneCorrections: "تصحيحات المراحل",
    feedbackCount: "تقييمات العملاء",
    prospects: "عملاء محتملون جدد",
    verifiedProspects: "عملاء محتملون تم التحقق منهم",
    diagnostics: "تشخيصات مكتملة",
  },
};
export function FranchiseNativePerformancePanel({ locale, result, returnPath }: { locale: Locale; result: NativeControlResult; returnPath: string }) {
  const ar = locale === "ar";
  if (result.status === "error")
    return <WorkspaceFailure locale={locale} reason={result.reason === "VALIDATION" ? "INVALID_RESPONSE" : result.reason} returnPath={returnPath} supportReference="FRANCHISE_NATIVE_CONTROL" />;
  const format = (score: number | null) =>
    score === null ? (ar ? "غير مقاس" : "Non mesuré") : new Intl.NumberFormat(ar ? "ar-MA" : "fr-MA", { style: "percent", maximumFractionDigits: 2 }).format(score / 10000);
  const { dashboard } = result;
  const invitationLabel = {
    fr: { sent: "Invitations externes envoyées", opened: "Invitations ouvertes par leur destinataire vérifié", registered: "Inscriptions rattachées", queued: "Envois en attente" },
    ar: { sent: "دعوات خارجية أرسلت", opened: "دعوات فتحها المستلم المتحقق منه", registered: "تسجيلات مرتبطة", queued: "إرسال قيد الانتظار" },
  };
  const planEventsHref = (planId: string, afterEventId: string) => {
    const href = new URL(returnPath, "https://matricia.invalid");
    href.searchParams.set("eventPlanId", planId);
    href.searchParams.set("afterEventId", afterEventId);
    return `${href.pathname}${href.search}`;
  };
  const next = new URL(returnPath, "https://matricia.invalid");
  if (dashboard.nextCursor) {
    next.searchParams.set("before", dashboard.nextCursor.before);
    next.searchParams.set("beforeId", dashboard.nextCursor.id);
  }
  return (
    <section className="client-card" aria-label={ar ? "الرقابة الآلية للامتياز" : "Contrôle automatique de la franchise"}>
      <WorkspaceHeading
        id="franchise-reports"
        Icon={FileText}
        title={ar ? "التقارير الدورية" : "Rapports périodiques"}
        detail={ar ? "تُنتج يومياً وشهرياً وفصلياً من الوقائع المسجلة. ما لم يُقس لا يُحتسب صفراً." : "Produits chaque jour, mois et trimestre à partir des faits enregistrés. Ce qui n’est pas mesuré n’est jamais compté comme zéro."}
      />
      {!dashboard.reports.length ? (
        <p role="status" className="client-access-note">
          {ar ? "التقارير غير متاحة بعد لهذا التكليف. تواصلوا مع المسؤول إذا استمر ذلك." : "Les rapports ne sont pas encore disponibles pour ce mandat. Contactez votre responsable si cela persiste."}
        </p>
      ) : null}
      {dashboard.reports.map((report) => (
        <article key={report.id} className="ws-row client-stack">
          <h3>
            {report.kind === "DAILY" ? (ar ? "تقرير يومي" : "Rapport quotidien") : report.kind === "MONTHLY" ? (ar ? "تقرير شهري" : "Rapport mensuel") : ar ? "تدقيق فصلي" : "Audit trimestriel"} ·{" "}
            <bdi>
              {formatCivilDay(report.period_start, locale)} — {formatCivilDay(report.period_end, locale)}
            </bdi>
          </h3>
          <p>
            {report.completeness === "PARTIAL"
              ? ar
                ? "تغطية جزئية: لا تُحتسب درجة إجمالية دون قياس المحاور الستة."
                : "Couverture partielle : aucun score global n’est attribué sans mesure des six axes."
              : ar
                ? "المحاور الستة مقاسة."
                : "Les six axes sont mesurés."}{" "}
            {ar ? "الدرجة الإجمالية" : "Score global"} : <strong>{format(report.global_score_bps)}</strong>
          </p>
          <dl className="ws-lines">
            {franchiseAxes.map((axis) => (
              <div key={axis}>
                <dt>{axisLabels[locale][axis]}</dt>
                <dd>{format(report.axis_scores[axis])}</dd>
                {axis === "COMPLIANCE_FINANCE" ? (
                  <p className="client-access-note">
                    {ar
                      ? "يغطي هذا المؤشر التكليف ورسوم الدخول المستحقة فقط؛ لا يثبت إقفال الحسابات أو مطابقة التحويلات."
                      : "Cet indicateur couvre le mandat et le droit d’entrée échu ; il ne certifie ni la clôture des comptes ni le rapprochement des reversements."}
                  </p>
                ) : null}
              </div>
            ))}
          </dl>
          {report.methodology.alerts.length ? (
            <section aria-label={ar ? "تنبيهات مفسرة" : "Alertes explicables"}>
              <h4>{ar ? "تنبيهات وفق القاعدة المجمدة" : "Alertes selon la règle figée"}</h4>
              <ul>
                {report.methodology.alerts.map((alert) => (
                  <li key={alert.axis}>
                    {axisLabels[locale][alert.axis]} : {format(alert.scoreBps)} {ar ? "دون الحد" : "sous le seuil"} {format(alert.thresholdBps)} ·{" "}
                    {alert.severity === "CRITICAL" ? (ar ? "حرج" : "Critique") : ar ? "انتباه" : "Attention"}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <p className="client-access-note">
            {ar ? "نسخة القاعدة" : "Version du modèle"} {report.methodology.modelVersion} · {ar ? "جُمعت في" : "Collecté le"}{" "}
            <time dateTime={report.generated_at}>{casablancaDateFormat(ar ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(report.generated_at))}</time>
          </p>
          <p className="client-access-note">
            {ar
              ? "المخزون هو حالته عند الجمع؛ الأحداث محددة بالفترة بالتوقيت المغربي. لا تقيس هذه الإحصاءات إسناداً اقتصادياً شخصياً."
              : "L’inventaire décrit son état à la collecte ; les événements suivent la période en heure marocaine. Ces agrégats ne prouvent pas une attribution économique personnelle."}
          </p>
          {report.metrics.contractualMandate === false ? (
            <p role="note">
              {ar ? "تكليف تجريبي غير تعاقدي: لا يُستخدم لإثبات الامتثال التعاقدي الحقيقي." : "Mandat de démonstration non contractuel : il ne sert pas de preuve de conformité contractuelle réelle."}
            </p>
          ) : null}
          <details className="ws-more">
            <summary>{ar ? "مؤشرات المصدر ومنهجية الحساب" : "Indicateurs sources et méthode de calcul"}</summary>
            <dl className="ws-lines">
              {Object.entries(metricLabels[locale]).map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{typeof report.metrics[key] === "number" || typeof report.metrics[key] === "string" ? String(report.metrics[key]) : "—"}</dd>
                </div>
              ))}
            </dl>
            {report.metrics.networkInvitations && typeof report.metrics.networkInvitations === "object" ? (
              <dl className="ws-lines">
                {Object.entries(invitationLabel[locale]).map(([key, label]) => {
                  const source = report.metrics.networkInvitations as Record<string, unknown>;
                  return (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>{source.available === true && typeof source[key] === "number" ? String(source[key]) : ar ? "غير متاح" : "Non disponible"}</dd>
                    </div>
                  );
                })}
              </dl>
            ) : null}
            <p className="client-access-note">
              {report.comparison.status === "AVAILABLE"
                ? ar
                  ? `المقارنة مجهولة الهوية تضم ${report.comparison.cohortSize} امتيازات.`
                  : `La comparaison anonyme porte sur ${report.comparison.cohortSize} franchises.`
                : ar
                  ? "المقارنة محجوبة ما دامت المجموعة أصغر من خمسة امتيازات قابلة للمقارنة."
                  : "La comparaison reste masquée tant que le groupe comprend moins de cinq franchises comparables."}
            </p>
            <a className="client-ghost-link" href={`/api/franchise/control-reports/${report.id}`}>
              {ar ? "تنزيل التقرير الكامل وإثبات المصدر" : "Télécharger le rapport complet et sa preuve source"}
            </a>
          </details>
        </article>
      ))}
      {dashboard.nextCursor ? (
        <Link className="client-ghost-link" href={`${next.pathname}${next.search}`}>
          {ar ? "تقارير أقدم" : "Rapports précédents"}
        </Link>
      ) : null}
      {dashboard.plans.map((plan) => (
        <article className="ws-row client-stack" key={plan.id}>
          <h3>{ar ? "مقترح خطة تصحيحية للمراجعة البشرية" : "Proposition de plan correctif à examiner"}</h3>
          <p>
            {ar ? "الموعد المقترح" : "Échéance proposée"} : <time dateTime={plan.due_on}>{humanizeIsoDatesInText(plan.due_on, locale)}</time>
          </p>
          <NativePlanOwnerControls locale={locale} planId={plan.id} context={plan.ownerContext} />
          <ul>
            {plan.objectives.map((objective) => (
              <li key={objective.axis}>
                {axisLabels[locale][objective.axis]}{ar ? ` : ${format(objective.observedScoreBps)}، الهدف ${format(objective.targetScoreBps)}` : ` : ${format(objective.observedScoreBps)}, objectif ${format(objective.targetScoreBps)}`}
              </li>
            ))}
          </ul>
          <p>
            {ar
              ? "لا تصبح الخطة معتمدة إلا بقرار إدارة مخوّلة. تُقبل النتيجة بعد إعادة قياس مصادرها."
              : "La proposition attend une décision d’un administrateur habilité. L’achèvement se vérifie par une nouvelle mesure des sources."}
          </p>
          <ol>
            {plan.events.map((event) => (
              <li key={event.id}>
                <time dateTime={event.created_at}>{formatDateTimeCasablanca(event.created_at, locale)}</time> · <span dir="auto">{event.comment}</span>
                {event.progress_percent !== null ? ` · ${event.progress_percent}%` : ""}
              </li>
            ))}
          </ol>
          {plan.nextEventAfter ? (
            <Link className="client-ghost-link" href={planEventsHref(plan.id, plan.nextEventAfter)}>
              {ar ? "الجزء التالي من سجل المتابعة" : "Suite de l’historique de suivi"}
            </Link>
          ) : null}
          {dashboard.capabilities.canWrite ? <NativePlanProgressForm locale={locale} planId={plan.id} canProgress={plan.ownerContext.canProgress} /> : null}
          {dashboard.capabilities.canDecide && (plan.ownerContext.canApprovePlan || plan.ownerContext.canCompletePlan || plan.ownerContext.canRejectPlan) ? (
            <NativePlanDecisionForm
              locale={locale}
              planId={plan.id}
              canApprove={plan.ownerContext.canApprovePlan}
              canReject={plan.ownerContext.canRejectPlan}
              canComplete={plan.ownerContext.canCompletePlan}
            />
          ) : null}
        </article>
      ))}
    </section>
  );
}
