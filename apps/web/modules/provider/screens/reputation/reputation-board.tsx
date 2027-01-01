import Link from "@/modules/shared/ui/intent-link";
import { Award,BarChart3,ListChecks,MessageSquareQuote,ShieldQuestion,Star } from "lucide-react";
import { reputationMethod } from "@/modules/provider/data/reputation/method";
import { basisPointsPercent,reputationDimensions,type ProviderReputationDashboard } from "@/modules/provider/data/reputation/model";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { getReputationMessages } from "./messages";

/** The company's score, what clients said about its quotes, its badges, and how each criterion is measured. */
export function ReputationBoard({ locale, query, dashboard }: { locale: Locale; query: string; dashboard: ProviderReputationDashboard }) {
  const ar = locale === "ar", tr = (fr: string, arabic: string) => (ar ? arabic : fr);
  const c = providerCopy(locale), m = getReputationMessages(locale);
  // One card per scope: the newest version of the global score, then of each service.
  const latest = [...dashboard.snapshots].sort((a, b) => b.version - a.version).filter((item, index, list) => list.findIndex((other) => other.serviceId === item.serviceId) === index).sort((a, b) => Number(Boolean(a.serviceId)) - Number(Boolean(b.serviceId)));
  const overall = latest.find((item) => item.serviceId === null) ?? latest[0] ?? null;
  const published = dashboard.badges.filter((badge) => badge.decision === "PUBLISHED");
  const steps: Array<[string, string]> = [[c.stepClosed, c.stepClosedLead], [c.stepAsked, c.stepAskedLead], [c.stepChecked, c.stepCheckedLead], [c.stepVisible, c.stepVisibleLead]];
  return (
    <main className="client-page client-stack">
      <WorkspaceFigures title={c.repTitle} items={[
        { id: "score", label: tr("Ma note globale", "تقييمي العام"), value: overall ? <bdi dir="ltr">{basisPointsPercent(overall.scores.overall)}</bdi> : tr("Pas encore de note", "لا تقييم بعد"), note: overall ? tr(`Calculée sur ${overall.evidenceCount} fait${overall.evidenceCount > 1 ? "s" : ""} vérifié${overall.evidenceCount > 1 ? "s" : ""}`, `محتسبة على ${overall.evidenceCount} وقائع مثبتة`) : tr("Elle apparaît après votre première mission terminée", "يظهر بعد أول مهمة منتهية"), tone: "violet", Icon: Star },
        { id: "feedback", label: tr("Retours reçus", "الملاحظات المتوصل بها"), value: dashboard.feedback.length, tone: "coral", Icon: MessageSquareQuote },
        { id: "badges", label: tr("Badges obtenus", "الشارات المحصلة"), value: published.length, tone: "mint", Icon: Award },
      ]} />
      {latest.length ? (
        <div className="ws-pair">
          {latest.map((snapshot) => (
            <section key={snapshot.id} className="client-card" aria-labelledby={`score-${snapshot.id}`}>
              <WorkspaceHeading id={`score-${snapshot.id}`} Icon={BarChart3} title={snapshot.serviceId ? ((ar ? snapshot.serviceLabelAr : snapshot.serviceLabelFr) ?? m.service) : m.global} detail={tr(`Mis à jour le ${formatDateCasablanca(snapshot.calculatedAt, "fr")}`, `آخر تحديث ${formatDateCasablanca(snapshot.calculatedAt, "ar")}`)} />
              <ul className="ws-bars">
                {reputationDimensions.map((dimension) => {
                  const score = snapshot.scores[dimension.toLowerCase() as Lowercase<typeof dimension>];
                  return <li key={dimension}><span>{m.dimensions[dimension]}</span><strong><bdi dir="ltr">{basisPointsPercent(score)}</bdi></strong><i aria-hidden style={{ inlineSize: `${Math.max(1, score / 100)}%` }} /></li>;
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : null}
      {dashboard.feedback.length === 0 ? (
        <WorkspaceEmpty Icon={MessageSquareQuote} title={c.reviewsEmpty} detail={tr("Après un choix de devis, Matricia vous explique ce qui a compté pour le client.", "بعد اختيار عرض، تشرح لكم ماتريسيا ما كان حاسما للعميل.")}><Link className="client-cta" href={`/${locale}/sous-traitant/consultations${query}`}>{tr("Voir les demandes", "عرض الطلبات")}</Link></WorkspaceEmpty>
      ) : (
        <section className="client-card" id="retours" aria-labelledby="reputation-feedback-title">
          <WorkspaceHeading id="reputation-feedback-title" Icon={MessageSquareQuote} tone="coral" title={tr("Ce qui a compté dans le choix des clients", "ما كان حاسما في اختيار العملاء")} detail={m.privacy} />
          <ul className="ws-cards">
            {dashboard.feedback.map((item, index) => (
              <li key={`${item.publishedAt}-${index}`}>
                <h3>{tr(`Votre devis : ${item.rankingPosition}${item.rankingPosition === 1 ? "er" : "e"} sur ${item.rankedQuoteCount}`, `عرضكم: المرتبة ${item.rankingPosition} من ${item.rankedQuoteCount}`)}</h3>
                <dl className="ws-lines">
                  {item.axes.map((axis, axisIndex) => <div key={`${axis.dimension}-${axisIndex}`}><dt>{m.dimensions[axis.dimension]}</dt><dd>{ar ? axis.messageAr : axis.messageFr}</dd></div>)}
                  <div><dt>{tr("Publié le", "تاريخ النشر")}</dt><dd>{formatDateCasablanca(item.publishedAt, locale)}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}
      {dashboard.badges.length ? (
        <section className="client-card" id="badges" aria-labelledby="reputation-badges-title">
          <WorkspaceHeading id="reputation-badges-title" Icon={Award} tone="mint" title={c.badges} detail={c.badgesLead} />
          <ul className="ws-cards">
            {dashboard.badges.map((badge) => {
              const state = !badge.eligible ? m.notEligible : badge.decision === "PUBLISHED" ? tr("Obtenu", "محصل") : badge.decision === "REVOKED" ? tr("Retiré", "مسحوب") : tr("En attente de décision", "في انتظار القرار");
              return (
                <li key={badge.evaluationId}>
                  <h3>{ar ? badge.labelAr : badge.labelFr}</h3>
                  <span className="client-status-chip" data-tone={badge.eligible && badge.decision === "PUBLISHED" ? "mint" : badge.decision === "REVOKED" ? "coral" : "peach"}>{state}</span>
                  {badge.rationale ? <p>{badge.rationale}</p> : null}
                </li>
              );
            })}
          </ul>
          <p className="client-access-note">{c.badgesNote}</p>
        </section>
      ) : null}
      <WorkspaceDisclosure Icon={ListChecks} tone="peach" title={tr("Comment améliorer ma note", "كيف أحسن تقييمي")} detail={tr("Six critères, chacun avec son poids et un conseil.", "ستة معايير، لكل منها وزن ونصيحة.")}>
        <ul className="ws-cards">
          {reputationMethod.map((item) => (
            <li key={item.dimension}>
              <h3>{m.dimensions[item.dimension]} · <bdi dir="ltr">{item.weightPercent} %</bdi></h3>
              <p>{ar ? item.measure.ar : item.measure.fr}</p>
              <p><strong>{tr("Pour progresser : ", "للتحسن: ")}</strong>{ar ? item.improve.ar : item.improve.fr}</p>
            </li>
          ))}
        </ul>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure Icon={ShieldQuestion} title={c.howReviews} detail={c.howReviewsLead}>
        <ol className="ws-timeline">{steps.map(([title, text]) => <li key={title} data-state={dashboard.feedback.length ? "done" : "todo"}><strong>{title}</strong><small>{text}</small></li>)}</ol>
        <p>{c.reviewsFoot}</p>
      </WorkspaceDisclosure>
    </main>
  );
}
