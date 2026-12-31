"use client";

import { useActionState } from "react";
import { BadgeCheck,Layers } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { Button } from "@/modules/shared/ui/button";
import { planChangeMode,type SubscriptionDashboard } from "@/modules/shared/lib/subscriptions/model";
import { changePlanAction,ensureTrialAction,type SubscriptionActionState } from "./actions";
import type { SubscriptionMessages } from "./messages";
import { formatMinorExact as formatMinor } from "@/modules/shared/lib/solution-insights/model";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { planName,subscriptionIntervalLabel,subscriptionReasonLabel,type SubscriptionDateLabels } from "./display";
import { PaymentCaptureReturn } from "./payment-capture-return";
import { PaymentIntentButton } from "./payment-intent-button";
import type { CheckoutGateway } from "@/modules/shared/lib/payment-availability";

const idle: SubscriptionActionState = { status: "idle" };

export function SubscriptionPanel({
  dashboard,
  locale,
  messages,
  keys,
  dateLabels,
  gateways,
  showCredits = false,
}: {
  dashboard: SubscriptionDashboard;
  locale: "fr" | "ar";
  messages: SubscriptionMessages;
  keys: Record<string, string>;
  dateLabels: SubscriptionDateLabels;
  gateways?: readonly CheckoutGateway[];
  /** False while credits are frozen: no offer mentions them. */
  showCredits?: boolean;
}) {
  const ar = locale === "ar";
  const [trialState, trialAction, trialPending] = useActionState(ensureTrialAction, idle);
  const [changeState, changeAction, changePending] = useActionState(changePlanAction, idle);
  const availableGateways: readonly CheckoutGateway[] = gateways ?? ["PAYPAL"];
  const subscription = dashboard.subscription;
  const currentPlan = subscription?.currentPlan ?? null;
  const pendingPlan = subscription?.pendingPlan ?? null;
  const date = (value: string | null) =>
    value ? (dateLabels[value] ?? (locale === "fr" ? "Date indisponible" : "التاريخ غير متاح")) : locale === "fr" ? "Aucune date enregistrée" : "لا يوجد تاريخ مسجل";

  return (
    <div className="client-stack">
      <PaymentCaptureReturn locale={locale} organizationId={dashboard.organizationId} messages={messages} />
      <section className="client-card" aria-labelledby="subscription-current">
        <WorkspaceHeading id="subscription-current" Icon={BadgeCheck} tone={subscription?.status === "ACTIVE" ? "mint" : "coral"} title={messages.current} {...(subscription ? subscription.status === "ACTIVE" ? {} : { detail: messages.selectPaidPlan } : { detail: dashboard.capabilities.canStartTrial ? messages.trialRule : messages.noPermission })} />
        {subscription ? (
          <dl className="ws-lines">
            <Metric label={ar ? "الخطة" : "Offre"} value={currentPlan ? planName(currentPlan.code) : ar ? "غير متاحة" : "Non disponible"} />
            <Metric label={messages.status} value={workflowStatusLabel(subscription.status, locale)} />
            <Metric label={messages.interval} value={subscriptionIntervalLabel(subscription.billingInterval, locale)} />
            {subscription.currentPeriodEnd ? <Metric label={messages.expires} value={date(subscription.currentPeriodEnd)} /> : null}
            {subscription.pendingPlanVersionId ? <Metric label={messages.pendingPlan} value={pendingPlan ? planName(pendingPlan.code) : ar ? "غير متاحة" : "Non disponible"} /> : null}
            {subscription.pendingChangeEffectiveAt ? <Metric label={messages.effectiveAt} value={date(subscription.pendingChangeEffectiveAt)} /> : null}
          </dl>
        ) : dashboard.capabilities.canStartTrial ? (
          <form action={trialAction} className="client-stack">
            <p>{messages.noSubscription}</p>
            <Hidden locale={locale} dashboard={dashboard} idempotencyKey={keys.trial} />
            <Button disabled={trialPending} className="justify-self-start">{trialPending ? messages.pending : messages.trial}</Button>
            <Feedback state={trialState} messages={messages} />
          </form>
        ) : <p>{messages.noSubscription}</p>}
        {subscription?.transitions.length ? (
          <details className="ws-more">
            <summary>{messages.history}</summary>
            <ol className="ws-timeline">
              {subscription.transitions.map((event) => (
                <li key={event.id} data-state="done">
                  <strong>{workflowStatusLabel(event.toStatus, locale)}</strong>
                  <small>{subscriptionReasonLabel(event.reasonCode, locale)} · <time dateTime={event.occurredAt}>{date(event.occurredAt)}</time></small>
                </li>
              ))}
            </ol>
          </details>
        ) : null}
      </section>

      <section className="client-card" aria-labelledby="subscription-plans">
        <WorkspaceHeading id="subscription-plans" Icon={Layers} title={messages.plans} />
        <ul className="ws-cards">
          {dashboard.plans.map((plan) => {
            const mode = currentPlan ? planChangeMode(currentPlan.monthlyPriceMinor, plan.monthlyPriceMinor) : null;
            const canChange = dashboard.capabilities.canChangePlan && subscription?.status === "ACTIVE" && subscription.planVersionId !== plan.id && mode !== null;
            const canActivate =
              dashboard.capabilities.canChangePlan &&
              subscription !== null &&
              (dashboard.capabilities.canCheckout ?? ["TRIAL_ACTIVE", "TRIAL_EXPIRED", "PAST_DUE", "SUSPENDED"].includes(subscription.status));
            return (
              <li key={plan.id} data-selected={subscription?.planVersionId === plan.id ? "true" : undefined}>
                <div className="ws-cards__head">
                  <h3>{planName(plan.code)}</h3>
                  {subscription?.planVersionId === plan.id ? <span className="client-status-chip" data-tone="mint">{ar ? "خطتكم" : "Votre offre"}</span> : plan.code === "GOLD" ? <span className="client-status-chip" data-tone="violet">{messages.recommended}</span> : null}
                </div>
                <p><strong className="text-xl"><bdi dir="ltr">{formatMinor(plan.monthlyPriceMinor, plan.currency, locale)}</bdi></strong> {messages.monthly}</p>
                <p><bdi dir="ltr">{formatMinor(plan.annualPriceMinor, plan.currency, locale)}</bdi> {messages.annual}</p>
                <dl className="ws-lines">
                  {showCredits ? <Metric label={messages.credits} value={plan.monthlyCreditGrant} /> : null}
                  <Metric label={messages.validFrom} value={date(plan.validFrom)} />
                  {plan.validTo ? <Metric label={messages.validTo} value={date(plan.validTo)} /> : null}
                </dl>
                {canActivate ? (
                  <div className="client-stack">
                    {availableGateways.length === 0 ? (
                      <p role="status">
                        {locale === "ar"
                          ? "لا توجد وسيلة دفع متاحة الآن. أعيدوا المحاولة لاحقاً أو اطلبوا المساعدة."
                          : "Aucun moyen de paiement n’est disponible pour le moment. Réessayez plus tard ou demandez de l’aide."}
                      </p>
                    ) : null}
                    {availableGateways.map((gateway) => (
                      <PaymentIntentButton
                        key={gateway}
                        gateway={gateway}
                        locale={locale}
                        organizationId={dashboard.organizationId}
                        planVersionId={plan.id}
                        billingInterval="MONTHLY"
                        messages={messages}
                      />
                    ))}
                    {availableGateways.map((gateway) => (
                      <PaymentIntentButton
                        key={gateway}
                        gateway={gateway}
                        locale={locale}
                        organizationId={dashboard.organizationId}
                        planVersionId={plan.id}
                        billingInterval="ANNUAL"
                        messages={messages}
                      />
                    ))}
                  </div>
                ) : null}
                {canChange && mode === "UPGRADE_IMMEDIATE" ? (
                  <div className="client-stack">
                    <p>{messages.upgradeCheckoutRequired}</p>
                    <a className="client-ghost-link" href="#paid-upgrade-options">
                      {locale === "fr" ? "Consulter les changements approuvés" : "الاطلاع على التغييرات المعتمدة"}
                    </a>
                  </div>
                ) : null}
                {canChange && mode === "DOWNGRADE_NEXT_CYCLE" ? (
                  <form action={changeAction} className="client-stack">
                    <Hidden locale={locale} dashboard={dashboard} idempotencyKey={keys[plan.id] ?? keys.trial} />
                    <input type="hidden" name="subscriptionId" value={subscription.id} />
                    <input type="hidden" name="targetPlanVersionId" value={plan.id} />
                    <input type="hidden" name="changeMode" value={mode} />
                    <p>{messages.nextCycle}</p>
                    <Button disabled={changePending} className="min-h-11 w-full">
                      {changePending ? messages.pending : messages.change}
                    </Button>
                    <Feedback state={changeState} messages={messages} />
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
        {!dashboard.capabilities.canChangePlan && subscription ? <p className="client-access-note">{messages.noPermission}</p> : null}
      </section>

    </div>
  );
}

function Hidden({ locale, dashboard, idempotencyKey }: { locale: string; dashboard: SubscriptionDashboard; idempotencyKey: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="organizationId" value={dashboard.organizationId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
    </>
  );
}
function Feedback({ state, messages }: { state: SubscriptionActionState; messages: SubscriptionMessages }) {
  return state.status === "error" ? (
    <p role="alert" className="client-access-note">
      {state.reason === "CHECKOUT_REQUIRED" ? messages.upgradeCheckoutRequired : state.reason === "FUNDING_REQUIRED" ? messages.fundingRequired : messages.error}
    </p>
  ) : state.status === "success" ? (
    <p role="status" className="client-access-note">
      {messages.saved}
    </p>
  ) : null;
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd dir="auto">
        {value}
      </dd>
    </div>
  );
}
