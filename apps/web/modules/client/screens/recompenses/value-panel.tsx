import { casablancaDateFormat, formatMinorAmount, shortReference } from "@/modules/shared/lib/format/display";
import { ReferralStatusPanel } from "./referral-status-panel";
import { formatExactMoney } from "@/modules/shared/lib/contracts-missions/model";
import { Badge } from "@/modules/shared/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/modules/shared/ui/card";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { RewardsDashboard } from "@/modules/shared/lib/rewards-referrals-roi/model";
import type { ValueMessages } from "./messages";
import { BaselineDecisionForm, BaselineSubmissionForm, ConversionForm, ReferralLinkForm, RoiForm, SavingsForm } from "./value-forms";
import {
  audienceTypeLabel,
  baselineDecisionLabel,
  conversionStageLabel,
  conversionTransitionLabel,
  linkStatusLabel,
  rewardReferenceTypeLabel,
  ruleStatusLabel,
  subjectTypeLabel,
  triggerEventLabel,
} from "./value-display-labels";

const exact = (value: string) => value;
const refs = (value: unknown[]) => value.map((item) => (typeof item === "string" ? item : JSON.stringify(item))).join(" · ");

export function ValuePanel({ dashboard: d, locale, m }: { dashboard: RewardsDashboard; locale: Locale; m: ValueMessages }) {
  const date = casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" });
  const recommendationBaselines = d.baselines.filter((b) => b.subject_type === "RECOMMENDATION");
  return (
    <div className="space-y-8">
      <Card>
        <CardHeader><CardTitle>{m.security}</CardTitle></CardHeader>
        <CardContent>
          <p className={d.aal === "aal2" ? "text-primary" : "text-amber-700 dark:text-amber-300"}>{d.aal === "aal2" ? m.aal2Ready : m.aal2Missing}</p>
          <p className="mt-2 text-sm text-muted-foreground">{m.exact}</p>
          <p className="mt-1 text-sm text-muted-foreground">{m.rpcLedger}</p>
        </CardContent>
      </Card>
      <section aria-labelledby="reward-rules" className="space-y-4">
        <h2 id="reward-rules" className="text-2xl font-semibold">{m.rules}</h2>
        {d.rules.length === 0 ? <p className="rounded-xl border bg-card p-5 text-muted-foreground">{m.empty}</p> : (
          <div className="grid gap-4 lg:grid-cols-2">
            {d.rules.map((rule) => (
              <Card key={rule.id}>
                <CardHeader>
                  <div className="flex flex-wrap justify-between gap-2">
                    <CardTitle className="font-mono text-base" dir="ltr">{rule.rule_code}</CardTitle>
                    <Badge variant={rule.status === "ACTIVE" ? "default" : "secondary"}>{ruleStatusLabel(locale, rule.status)}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p>{m.version} <strong>{rule.version_number}</strong> · {m.trigger} {triggerEventLabel(locale, rule.trigger_event)} · {m.audience} {audienceTypeLabel(locale, rule.audience_type)}</p>
                  <dl className="grid grid-cols-2 gap-3">
                    <Metric label={m.bonus} value={exact(rule.bonus_credits)} />
                    <Metric label={m.recipientCap} value={exact(rule.per_recipient_cap_credits)} />
                    <Metric label={m.globalCap} value={exact(rule.global_cap_credits)} />
                    <Metric label={m.window} value={`${rule.window_days} ${m.days}`} />
                    <Metric label={m.cooldown} value={`${rule.cooldown_hours} ${m.hours}`} />
                    <Metric label={m.validity} value={`${rule.credit_validity_days} ${m.days}`} />
                  </dl>
                  <p>{m.approval} : {rule.requires_approval ? m.required : m.automatic}</p>
                  <Proof label={m.hash} value={rule.content_hash} />
                  <p className="text-muted-foreground">{rule.change_reason}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
      <ReferralStatusPanel locale={locale} rows={d.referralRewardStatuses} />
      <section aria-labelledby="reward-grants" className="space-y-4">
        <h2 id="reward-grants" className="text-2xl font-semibold">{m.grants}</h2>
        {d.grants.length === 0 ? <p className="rounded-xl border bg-card p-5 text-muted-foreground">{m.empty}</p> : (
          <div className="grid gap-3 md:grid-cols-2">
            {d.grants.map((grant) => (
              <Card key={grant.id}>
                <CardHeader>
                  <div className="flex justify-between gap-2">
                    <CardTitle className="font-mono text-base" dir="ltr">{grant.rule_code}</CardTitle>
                    <Badge>{m.quantity} {exact(grant.quantity)}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>{m.trigger} : {rewardReferenceTypeLabel(locale, grant.trigger_reference_type)}</p>
                  <details className="ws-more">
                    <summary>{m.lot}</summary>
                    <p dir="ltr">{shortReference(grant.credit_lot_id)}</p>
                    <p dir="ltr">{shortReference(String(grant.credit_ledger_entry_id))}</p>
                    {grant.approval_reference ? <p dir="ltr">{shortReference(grant.approval_reference)}</p> : null}
                  </details>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
      <section aria-labelledby="referrals" className="space-y-4">
        <h2 id="referrals" className="text-2xl font-semibold">{m.referrals}</h2>
        {d.canCreateReferral ? <ReferralLinkForm organizationId={d.organizationId} locale={locale} keyValue={crypto.randomUUID()} m={m} /> : null}
        {d.links.length === 0 ? <p className="rounded-xl border bg-card p-5 text-muted-foreground">{m.empty}</p> : (
          <div className="grid gap-4 lg:grid-cols-2">
            {d.links.map((link) => (
              <Card key={link.id}>
                <CardHeader>
                  <div className="flex justify-between gap-2">
                    <CardTitle className="font-mono" dir="ltr">{link.referral_code}</CardTitle>
                    <Badge>{linkStatusLabel(locale, link.status)}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p>{m.campaign} : {link.campaign_reference}</p>
                  <p>{m.audience} : {audienceTypeLabel(locale, link.audience_type)}</p>
                  <p>{m.expires} : {date.format(new Date(link.expires_at))}</p>
                  <p>{m.maxConversions} : {link.max_conversions}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        {d.conversions.length === 0 ? <p className="rounded-xl border bg-card p-5 text-muted-foreground">{m.empty}</p> : d.conversions.map((conversion) => {
          const history = d.conversionEvents.filter((event) => event.referral_conversion_id === conversion.id);
          const next = conversion.conversion_stage === "REGISTERED" ? "PROFILE_STARTED" : conversion.conversion_stage === "PROFILE_STARTED" ? "VERIFIED" : conversion.conversion_stage === "VERIFIED" ? "ACTIVE" : null;
          const profileAllowed = next === "PROFILE_STARTED" && conversion.target_organization_id === d.organizationId;
          const sensitiveAllowed = next !== "PROFILE_STARTED" && next !== null && d.canReviewSensitive && conversion.registered_by !== d.currentUserId;
          const verifiedActor = history.find((event) => event.to_stage === "VERIFIED")?.actor_user_id;
          const activeAllowed = next !== "ACTIVE" || verifiedActor !== d.currentUserId;
          const showAction = !!d.measurementContext && next !== null && (profileAllowed || sensitiveAllowed) && activeAllowed;
          return (
            <Card key={conversion.id}>
              <CardHeader>
                <div className="flex flex-wrap justify-between gap-2">
                  <CardTitle>{m.conversion}</CardTitle>
                  <Badge>{conversionStageLabel(locale, conversion.conversion_stage)}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <h3 className="mt-3 font-medium">{m.history}</h3>
                {history.length === 0 ? <p className="text-sm text-muted-foreground">{m.empty}</p> : (
                  <ul className="mt-2 space-y-2">
                    {history.map((event) => (
                      <li key={event.id} className="rounded-lg border p-3 text-sm">
                        <p>{conversionTransitionLabel(locale, event.from_stage, event.to_stage)}</p>
                        <p>{m.proof} : {refs(event.evidence_refs)}</p>
                        <Proof label={m.hash} value={event.evidence_hash} />
                      </li>
                    ))}
                  </ul>
                )}
                {showAction ? (
                  <ConversionForm id={conversion.id} rowVersion={conversion.row_version} toStage={next} locale={locale} keyValue={crypto.randomUUID()} m={m} documents={d.measurementContext!.documents} organizationId={d.organizationId} />
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </section>
      <section aria-labelledby="baselines" className="space-y-4">
        <h2 id="baselines" className="text-2xl font-semibold">{m.baselines}</h2>
        {d.canSubmitBaseline && d.measurementContext ? (
          <BaselineSubmissionForm organizationId={d.organizationId} locale={locale} keyValue={crypto.randomUUID()} m={m} context={d.measurementContext} />
        ) : null}
        {d.submissions.map((submission) => {
          const decision = d.decisions.find((item) => item.submission_id === submission.id);
          const canDecide = !decision && d.canReviewSensitive && submission.submitted_by !== d.currentUserId;
          return (
            <Card key={submission.id}>
              <CardHeader>
                <div className="flex flex-wrap justify-between gap-2">
                  <CardTitle><span dir="ltr">{submission.metric_code}</span></CardTitle>
                  <Badge variant={decision?.decision === "REJECTED" ? "destructive" : "secondary"}>
                    {decision ? baselineDecisionLabel(locale, decision.decision) : m.pendingReview}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>{m.baselineMinor} : <strong dir="ltr">{formatMinorAmount(submission.baseline_amount_minor, submission.currency, locale)}</strong></p>
                <p>{m.subjectType} : {subjectTypeLabel(locale, submission.subject_type)}</p>
                <p>{m.proof} : {refs(submission.evidence_refs)}</p>
                <Proof label={m.hash} value={submission.evidence_hash} />
                {decision ? <p>{m.rationale} : {decision.rationale}</p> : null}
                {canDecide ? <BaselineDecisionForm submissionId={submission.id} locale={locale} keyValue={crypto.randomUUID()} m={m} /> : null}
              </CardContent>
            </Card>
          );
        })}
        {d.baselines.map((baseline) => (
          <Card key={baseline.id}>
            <CardHeader>
              <div className="flex justify-between gap-2">
                <CardTitle>{m.verified} · <span dir="ltr">{baseline.metric_code}</span></CardTitle>
                <Badge>{m.version} {baseline.version_number}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p><strong dir="ltr">{exact(baseline.baseline_amount_minor)} {baseline.currency}</strong> · {baseline.period_start} — {baseline.period_end}</p>
              <p>{m.sourceReference} : {baseline.source_reference}</p>
              <p>{m.methodology} : <span dir="ltr">{baseline.methodology_version}</span></p>
              <Proof label={m.hash} value={baseline.evidence_hash} />
            </CardContent>
          </Card>
        ))}
      </section>
      <section aria-labelledby="roi" className="space-y-4">
        <h2 id="roi" className="text-2xl font-semibold">{m.roi}</h2>
        {d.canCalculateRoi && d.measurementContext && recommendationBaselines.length ? (
          <RoiForm baselines={recommendationBaselines} recommendations={d.recommendations} locale={locale} keyValue={crypto.randomUUID()} m={m} documents={d.measurementContext.documents} organizationId={d.organizationId} />
        ) : null}
        {d.roiSnapshots.length === 0 ? <p className="rounded-xl border bg-card p-5 text-muted-foreground">{m.empty}</p> : (
          <div className="grid gap-4 lg:grid-cols-2">
            {d.roiSnapshots.map((snapshot) => (
              <Card key={snapshot.id}>
                <CardHeader>
                  <div className="flex justify-between gap-2">
                    <CardTitle>{m.roi}</CardTitle>
                    <Badge>{formatBps(snapshot.roi_basis_points)}%</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <Metric label={m.baselineMinor} value={exact(d.baselines.find((b) => b.id === snapshot.baseline_id)?.baseline_amount_minor ?? "—")} />
                    <Metric label={m.actualMinor} value={exact(snapshot.actual_amount_minor)} />
                    <Metric label={m.realized} value={exact(snapshot.realized_value_minor)} />
                    <Metric label={m.costMinor} value={exact(snapshot.implementation_cost_minor)} />
                    <Metric label={m.net} value={exact(snapshot.net_value_minor)} />
                    <Metric label={m.currency} value={snapshot.currency} />
                  </dl>
                  <p className="mt-3">{m.formula} : <span dir="ltr">{snapshot.formula_version}</span></p>
                  <Proof label={m.hash} value={snapshot.evidence_hash} />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
      <section aria-labelledby="verified-savings" className="space-y-4">
        <h2 id="verified-savings" className="text-2xl font-semibold">{locale === "ar" ? "التوفير الموثق" : "Économies vérifiées"}</h2>
        {d.canCalculateRoi && d.measurementContext ? (
          <SavingsForm baselines={d.baselines} locale={locale} keyValue={crypto.randomUUID()} m={m} documents={d.measurementContext.documents} organizationId={d.organizationId} />
        ) : null}
        {(d.savings ?? []).length === 0 ? <p className="rounded-xl border bg-card p-5 text-muted-foreground">{m.empty}</p> : (d.savings ?? []).map((item) => (
          <Card key={item.id}>
            <CardContent>
              <p>{item.actual_period_start} — {item.actual_period_end}</p>
              <p><strong>{formatExactMoney(item.savings_amount_minor, item.currency, locale)}</strong></p>
              <p>{item.source_reference}</p>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-muted-foreground">{label}</dt><dd className="font-medium" dir="ltr">{value}</dd></div>;
}

function Proof({ label, value }: { label: string; value: string }) {
  return <p className="break-all text-xs text-muted-foreground"><span>{label} : </span><span className="font-mono" dir="ltr">{value}</span></p>;
}

function formatBps(value: string) {
  const amount = BigInt(value);
  const negative = amount < BigInt(0);
  const absolute = negative ? -amount : amount;
  const whole = absolute / BigInt(100);
  const fraction = (absolute % BigInt(100)).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}
