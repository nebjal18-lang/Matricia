import Link from "next/link";
import { Award, Gift, Leaf, Link2, Share2 } from "lucide-react";
import type { ReactNode } from "react";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { formatMinor } from "@/modules/shared/lib/subscriptions/model";
import type { RewardsDashboard } from "@/modules/shared/lib/rewards-referrals-roi/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { conversionStageLabel } from "@/modules/client/screens/recompenses/value-display-labels";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";

function formatBps(value: string) {
  const amount = BigInt(value);
  const negative = amount < BigInt(0);
  const absolute = negative ? -amount : amount;
  const whole = absolute / BigInt(100);
  const fraction = (absolute % BigInt(100)).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export function RewardsBoard({
  locale,
  query,
  dashboard,
  children,
}: {
  locale: Locale;
  query: string;
  dashboard: RewardsDashboard;
  children?: ReactNode;
}) {
  const c = spaceCopy(locale);
  const conversions = dashboard.conversions;
  const link = dashboard.links.find((item) => item.status === "ACTIVE" && item.audience_type === "CLIENT");
  const snapshot = dashboard.roiSnapshots[0];
  const stageLabel = (value: string) => conversionStageLabel(locale, value);
  const referralRewardStateLabel = (state: NonNullable<RewardsDashboard["referralRewardStatuses"]>[number]["state"]) => {
    if (state === "GRANTED") return locale === "ar" ? "تم إصدار الرصيد" : "Crédits émis";
    if (state === "APPROVED_PENDING_EXECUTION") return locale === "ar" ? "موافقة بانتظار الإصدار" : "Approuvée, émission en attente";
    return locale === "ar" ? "مكافأة مرفوضة" : "Récompense refusée";
  };
  const conversionRewardStatus = (stage: RewardsDashboard["conversions"][number]["conversion_stage"]) => {
    if (stage !== "ACTIVE") return locale === "ar" ? "مكافأة غير متاحة بعد" : "Récompense pas encore disponible";
    const rows = dashboard.referralRewardStatuses ?? [];
    if (rows.some((item) => item.state === "GRANTED")) return referralRewardStateLabel("GRANTED");
    if (rows.some((item) => item.state === "APPROVED_PENDING_EXECUTION")) return referralRewardStateLabel("APPROVED_PENDING_EXECUTION");
    if (rows.some((item) => item.state === "REJECTED")) return referralRewardStateLabel("REJECTED");
    return locale === "ar" ? "بانتظار قرار المكافأة" : "En attente de décision";
  };
  const inviteHref = `/${locale}/client/recompenses${query}#regles`;
  const ambassador = conversions.some((item) => item.conversion_stage === "ACTIVE");
  const engaged = dashboard.grants.length > 0;
  const referralGranted = dashboard.referralRewardStatuses?.some((item) => item.state === "GRANTED") ?? false;
  const referralPending = dashboard.referralRewardStatuses?.some((item) => item.state === "APPROVED_PENDING_EXECUTION") ?? false;
  return (
    <main className="client-page">
      <section className="client-board client-board-compare">
        <article className="client-card" id="badges">
          <header className="client-priority-head">
            <h2>{c.badgesTitle}</h2>
            <HashAwareLink href="#badges" className="client-text-link" aria-current="page">{c.seeBadges}</HashAwareLink>
          </header>
          <ul className="client-brief-kpis">
            <li className="client-kpi-card"><span className="client-feed-icon" data-tone="mint"><Award className="size-4" aria-hidden /></span><strong>{c.ambassador}</strong><small>{ambassador ? c.obtained : c.inProgressBadge}</small></li>
            <li className="client-kpi-card"><span className="client-feed-icon" data-tone="violet"><Gift className="size-4" aria-hidden /></span><strong>{c.engagedClient}</strong><small>{engaged ? c.obtained : c.inProgressBadge}</small></li>
            <li className="client-kpi-card"><span className="client-feed-icon" data-tone="sky"><Leaf className="size-4" aria-hidden /></span><strong>{c.impactActor}</strong><small>{snapshot ? c.obtained : c.inProgressBadge}</small></li>
          </ul>
          <p className="client-access-note">{c.clearCriteria}</p>
        </article>
        <article className="client-card">
          <header className="client-priority-head">
            <h2>{c.inviteNetwork}</h2>
            <HashAwareLink href="#regles" className="client-text-link">{c.howItWorks}</HashAwareLink>
          </header>
          <p>{c.inviteNetworkLead}</p>
          <ol className="client-journey">
            <li data-state={link ? "done" : "current"}><span>1</span><small>{locale === "ar" ? "مدعو" : "Invité"}</small></li>
            <li data-state={conversions.some((item) => item.conversion_stage !== "REGISTERED") ? "done" : conversions.length > 0 ? "current" : "todo"}><span>2</span><small>{locale === "ar" ? "مسجّل" : "Inscrit"}</small></li>
            <li data-state={conversions.some((item) => item.conversion_stage === "VERIFIED" || item.conversion_stage === "ACTIVE") ? "current" : "todo"}><span>3</span><small>{locale === "ar" ? "مؤهل" : "Éligible"}</small></li>
            <li data-state={referralGranted ? "done" : referralPending ? "current" : "todo"}><span>4</span><small>{locale === "ar" ? "مكافأة" : "Récompense"}</small></li>
          </ol>
          {referralPending ? <p role="status" className="client-access-note">{locale === "ar" ? "تمت الموافقة على المكافأة؛ إصدار الرصيد ينتظر معالجة فريق المالية." : "Récompense approuvée ; émission des crédits en attente de traitement par la finance."}</p> : null}
          <p><Link2 className="size-4" aria-hidden /> {c.inviteLink}</p>
          <p dir="ltr">{link ? <Link className="underline break-all" href={`/${locale}/invitation/${encodeURIComponent(link.referral_code)}`}>{`/${locale}/invitation/${link.referral_code}`}</Link> : (locale === "ar" ? "يُنشأ الرابط بعد تفعيل رمز إحالة." : "Le lien apparaît après création d’un code d’invitation.")}</p>
          {link ? (
            <p className="client-access-note" role="status">
              {locale === "ar" ? "شاركوا رابط الدعوة أعلاه مع جهة الاتصال." : "Partagez le lien d’invitation ci-dessus avec votre contact."}
            </p>
          ) : (
            <HashAwareLink href={inviteHref} className="client-cta"><Share2 className="size-4" aria-hidden />{c.inviteContact}</HashAwareLink>
          )}
        </article>
      </section>
      <section className="client-board client-board-compare">
        <article className="client-card" id="parrainages">
          <header className="client-priority-head">
            <h2>{c.referralStatus}</h2>
            <HashAwareLink href="#parrainages" className="client-text-link">{c.seeHistory}</HashAwareLink>
          </header>
          {conversions.length === 0 ? <p>{locale === "ar" ? "لا إحالات ظاهرة بعد." : "Aucun parrainage visible pour le moment."}</p> : (
            <div className="client-table-wrap" role="region" tabIndex={0} aria-label={c.referralStatus}>
              <table className="client-space-table">
                <thead><tr><th>{locale === "ar" ? "المرحلة" : "Étape"}</th><th>{c.status}</th></tr></thead>
                <tbody>
                  {conversions.slice(0, 6).map((item) => (
                    <tr key={item.id}>
                      <td>{stageLabel(item.conversion_stage)}</td>
                      <td><span className="client-status-chip" data-tone="mint">{conversionRewardStatus(item.conversion_stage)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
        <article className="client-card" id="roi">
          <header><h2>{c.savingsRoi}</h2></header>
          {snapshot ? (
            <dl className="client-fact-grid">
              <div><small>{c.savingsRoi}</small><span dir="ltr">{formatMinor(snapshot.net_value_minor, snapshot.currency, locale)}</span></div>
              <div><small>{locale === "ar" ? "العائد" : "Rendement"}</small><span dir="ltr">{formatBps(snapshot.roi_basis_points)} %</span></div>
              <div><small>{c.calcMethod}</small><span>{locale === "ar" ? `منهج ${snapshot.formula_version}` : `Méthode ${snapshot.formula_version}`}</span></div>
            </dl>
          ) : <p>{locale === "ar" ? "يُحتسب العائد بعد اعتماد قاعدة قياس." : "Le ROI s’affiche après validation d’une base de mesure."}</p>}
          <p className="client-access-note">{c.dataSources}</p>
          <HashAwareLink href="#roi" className="client-ghost-link">{c.calcMethod}</HashAwareLink>
        </article>
      </section>
      <article className="client-quote-banner">
        <div>
          <h2>{c.togetherFurther}</h2>
          <p>{c.togetherLead}</p>
        </div>
      </article>
      <div id="regles">{children}</div>
    </main>
  );
}
