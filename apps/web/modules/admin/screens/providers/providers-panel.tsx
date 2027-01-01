"use client";
import { commissionAccountId,commissionAccountLabel } from "@/modules/shared/lib/finance/commission-accounts";
import { ChooseDecisionOption } from "@/modules/shared/ui/choose-decision-option";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { getEligibilityReason } from "@/modules/provider/screens/qualification/messages";
import { isTestAccount } from "@/modules/shared/lib/test-accounts";
import { readableDate } from "@/modules/shared/lib/format/readable";
import { RestrictionCard } from "./restriction-card";
import { qualificationDecisionStates } from "./qualification-questionnaire-review-model";
import { QualificationQuestionnaireReview } from "./qualification-questionnaire-review";
import Link from "@/modules/shared/ui/intent-link";

import { AdminProviderRecipientReview } from "./recipient-review-panel";
import { LegacyBillingAdoptionPanel } from "./legacy-billing-panel";
import { AdminPendingBillingIntents } from "./pending-billing-intents";
import { BadgeCheck,Building2,CalendarClock,CircleHelp,FileText,Hourglass,Link2,ReceiptText,ShieldAlert,Wallet } from "lucide-react";
import { useActionState,useId,useState } from "react";
import { plural } from "@/modules/shared/lib/format/plural";
import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import type { AdminProvider,AdminProviderDashboard,AdminProviderDocument,AdminProviderReviewSla,AdminProviderService } from "@/modules/admin/data/providers/model";
import { formatMinor } from "@/modules/provider/data/billing/model";
import { actorOrganizationLabel } from "@/modules/admin/data/spaces/actor-presentation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import {
advanceAdminCollectionCase,
decideAdminPaymentPlan,
decideCompany,
decideQualification,
issueAdminCreditNote,
openAdminCollectionCase,
reconcileAdminPayment,
recordAdminPayment,
reviewDocument,
type AdminProviderActionState,
} from "./actions";
import type { AdminProviderMessages } from "./messages";
import { ReviewSlaForm } from "./review-sla-form";
import { describeProviderReviewDelay,describeProviderReviewSummary,providerReviewDelay,summarizeProviderReviewDelays } from "@/modules/admin/data/providers/review-delay";

const idle: AdminProviderActionState = { status: "idle" };
function Feedback({ state, messages }: { state: AdminProviderActionState; messages: AdminProviderMessages }) {
  const value =
    state.status === "success"
      ? state.outcome === "PROVIDER_FINANCIAL_DECLARATION_SUBMITTED"
        ? messages.declaredPendingReview
        : messages.success
      : state.status === "error"
        ? messages[
            state.reason === "VALIDATION"
              ? "validation"
              : state.reason === "MFA_REQUIRED"
                ? "mfaRequired"
                : state.reason === "FORBIDDEN" || state.reason === "UNAUTHENTICATED"
                  ? "forbidden"
                  : state.reason === "CONFLICT"
                    ? "conflict"
                    : state.reason === "BILLING_POLICY_REQUIRED"
                      ? "billingPolicyRequired"
                      : "failed"
          ]
        : "";
  return (
    <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className="ws-form__status">
      {value}
    </p>
  );
}
const providerStatusLabels: Record<string, [string, string]> = {
  UNDER_REVIEW: ["En revue", "قيد المراجعة"],
  VERIFIED: ["Vérifié", "متحقق"],
  REJECTED: ["Refusé", "مرفوض"],
  SUSPENDED: ["Suspendu", "موقوف"],
  NOT_SIGNED: ["Non signé", "غير موقّع"],
  PENDING: ["En attente", "معلّق"],
  SIGNED: ["Signé", "موقّع"],
  EXPIRED: ["Expiré", "منتهٍ"],
  TERMINATED: ["Résilié", "منتهٍ"],
  SUBMITTED: ["Soumis", "مُرسل"],
  CLEAN: ["Aucun virus trouvé", "لم يُعثر على فيروس"],
  UNKNOWN: ["Inconnu", "غير معروف"],
};
function localizeProviderStatus(code: string, locale: Locale) {
  const hit = providerStatusLabels[code];
  return hit ? (locale === "ar" ? hit[1] : hit[0]) : localizeStatus(code, locale);
}
function Status({ children, good = false, locale = "fr" }: { children: string; good?: boolean; locale?: Locale }) {
  const tone =
    good || ["VERIFIED", "SIGNED", "APPROVED", "CLEAN"].includes(children) ? "mint" : ["REJECTED", "SUSPENDED", "EXPIRED", "TERMINATED"].includes(children) ? "coral" : "peach";
  return (
    <span className="client-status-chip" data-tone={tone}>
      {localizeProviderStatus(children, locale)}
    </span>
  );
}
function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="ws-field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}
function Hidden({ name, value }: { name: string; value: string | number }) {
  return <input type="hidden" name={name} value={value} />;
}

function ReviewDelayNote({ provider, now, locale, reviewSla }: { provider: AdminProvider; now: Date | null; locale: Locale; reviewSla: AdminProviderReviewSla | null }) {
  if (!now) return null;
  const delay = providerReviewDelay({
    companyStatus: provider.companyStatus,
    reviewRequestedAt: provider.reviewRequestedAt,
    reviewDueAt: provider.reviewDueAt,
    slaBusinessDays: reviewSla?.businessDays,
    warningRatio: reviewSla ? reviewSla.warningPercent / 100 : undefined,
    now,
  });
  if (!delay) return null;
  const text = describeProviderReviewDelay(delay, locale);
  return (
    <p className="client-access-note" data-review-delay={delay.state}>
      <span className="client-status-chip" data-tone={delay.state === "OVERDUE" ? "coral" : delay.state === "DUE_SOON" ? "peach" : "sky"}>
        {text.label}
      </span>{" "}
      {text.detail}
    </p>
  );
}
function CompanyCard({
  provider,
  messages,
  keyValue,
  locale,
  now = null,
  reviewSla = null,
}: {
  provider: AdminProvider;
  messages: AdminProviderMessages;
  keyValue: string;
  locale: Locale;
  now?: Date | null;
  reviewSla?: AdminProviderReviewSla | null;
}) {
  const prefix = useId();
  const [state, action, pending, commandKey] = useProviderCommand(decideCompany, keyValue);
  const orgLabel = actorOrganizationLabel(provider.organizationName, locale);
  return (
    <article>
      <div className="ws-cards__head">
        <h3>{orgLabel}</h3>
        <a className="client-text-link" href={`/${locale}/administration/providers/${provider.organizationId}/identite`}>
          {locale === "ar" ? "مراجعة الهوية" : "Revoir l’identité"}
        </a>
      </div>
      <div className="ws-actions">
        <Status locale={locale} good={provider.companyStatus === "VERIFIED"}>
          {provider.companyStatus}
        </Status>
        <Status locale={locale}>{provider.partnerContractStatus}</Status>
        <Status locale={locale}>{provider.overallStatus}</Status>
      </div>
      <ReviewDelayNote provider={provider} now={now} locale={locale} reviewSla={reviewSla} />
      <details className="ws-more">
        <summary>{messages.decideCompany}</summary>
        <form action={action} className="ws-form">
          <Hidden name="organizationId" value={provider.organizationId} />
          <Hidden name="expectedRowVersion" value={provider.rowVersion} />
          <Hidden name="idempotencyKey" value={commandKey} />
          <Field id={`${prefix}-company`} label={messages.companyDecision}>
            <select id={`${prefix}-company`} name="companyStatus" required defaultValue="UNDER_REVIEW">
              <option value="UNDER_REVIEW">{localizeProviderStatus("UNDER_REVIEW", locale)}</option>
              <option value="VERIFIED">{localizeProviderStatus("VERIFIED", locale)}</option>
              <option value="REJECTED">{localizeProviderStatus("REJECTED", locale)}</option>
              <option value="SUSPENDED">{localizeProviderStatus("SUSPENDED", locale)}</option>
            </select>
          </Field>
          <Field id={`${prefix}-contract`} label={messages.partnerContract}>
            <select id={`${prefix}-contract`} name="partnerContractStatus" required defaultValue={provider.partnerContractStatus}>
              <option value="NOT_SIGNED">{localizeProviderStatus("NOT_SIGNED", locale)}</option>
              <option value="PENDING">{localizeProviderStatus("PENDING", locale)}</option>
              <option value="SIGNED">{localizeProviderStatus("SIGNED", locale)}</option>
              <option value="EXPIRED">{localizeProviderStatus("EXPIRED", locale)}</option>
              <option value="TERMINATED">{localizeProviderStatus("TERMINATED", locale)}</option>
            </select>
          </Field>
          <Field id={`${prefix}-expiry`} label={messages.contractExpiry}>
            <input id={`${prefix}-expiry`} name="partnerContractExpiresAt" inputMode="text" />
          </Field>
          <Field id={`${prefix}-rule`} label={messages.rule}>
            <input id={`${prefix}-rule`} name="ruleVersion" required minLength={3} maxLength={80} />
          </Field>
          <div className="ws-form__wide">
            <Field id={`${prefix}-reason`} label={messages.reason}>
              <textarea rows={3} id={`${prefix}-reason`} name="reason" required minLength={3} maxLength={2000} />
            </Field>
          </div>
          <div className="ws-form__wide">
            <button type="submit" className="admin-primary-cta" disabled={pending}>
              {pending ? messages.processing : messages.submitDecision}
            </button>
            <Feedback state={state} messages={messages} />
          </div>
        </form>
      </details>
      <RestrictionCard provider={provider} locale={locale} keyValue={keyValue} />
    </article>
  );
}

function DocumentCard({ document, messages, keyValue, locale = "fr" }: { document: AdminProviderDocument; messages: AdminProviderMessages; keyValue: string; locale?: Locale }) {
  const prefix = useId();
  const [state, action, pending, commandKey] = useProviderCommand(reviewDocument, keyValue);
  return (
    <article>
      <div className="ws-cards__head">
        <h3>{providerDocumentLabel(document.code, locale)}</h3>
        <Status locale={locale}>{document.status}</Status>
      </div>
      <p>{document.providerName}</p>
      <dl className="ws-lines">
        <div>
          <dt>{messages.version}</dt>
          <dd>{document.version}</dd>
        </div>
        <div>
          <dt>{messages.expires}</dt>
          <dd>{document.expiresOn ? readableDate(document.expiresOn, locale) : messages.noExpiry}</dd>
        </div>
      </dl>
      <p className="client-access-note">
        {locale === "ar" ? "فحص الملف" : "Contrôle du fichier"} : {localizeProviderStatus(document.scanStatus ?? "UNKNOWN", locale)}
      </p>
      {document.scanStatus === "CLEAN" ? (
        <a className="admin-soft-cta" href={`/api/provider/documents/${document.id}`} target="_blank" rel="noopener noreferrer">
          {locale === "ar" ? "فتح الملف" : "Ouvrir le fichier"}
        </a>
      ) : null}
      <details className="ws-more">
        <summary>{messages.reviewDocument}</summary>
        <form action={action} className="ws-form">
          <Hidden name="documentVersionId" value={document.id} />
          <Hidden name="idempotencyKey" value={commandKey} />
          <Field id={`${prefix}-status`} label={messages.reviewStatus}>
            <select id={`${prefix}-status`} name="status" required defaultValue="">
              <ChooseDecisionOption locale={locale} />
              <option value="VERIFIED">{localizeProviderStatus("VERIFIED", locale)}</option>
              <option value="REJECTED">{localizeProviderStatus("REJECTED", locale)}</option>
            </select>
          </Field>
          <Field id={`${prefix}-rule`} label={messages.rule}>
            <input id={`${prefix}-rule`} name="ruleVersion" required />
          </Field>
          <div className="ws-form__wide">
            <Field id={`${prefix}-rationale`} label={messages.reason}>
              <textarea rows={3} id={`${prefix}-rationale`} name="rationale" required minLength={3} maxLength={2000} />
            </Field>
          </div>
          <div className="ws-form__wide">
            <button type="submit" className="admin-primary-cta" disabled={pending}>
              {pending ? messages.processing : messages.review}
            </button>
            <Feedback state={state} messages={messages} />
          </div>
        </form>
      </details>
    </article>
  );
}

function restrictedTypes(provider: AdminProvider): Array<"FINANCIAL" | "QUALITY"> {
  return [
    provider.financialStatus && provider.financialStatus !== "OK" ? ("FINANCIAL" as const) : null,
    provider.qualityStatus && provider.qualityStatus !== "OK" ? ("QUALITY" as const) : null,
  ].filter((value) => value !== null);
}

function useProviderCommand(command: (state: AdminProviderActionState, data: FormData) => Promise<AdminProviderActionState>, seed: string, onSuccess?: () => void) {
  const [key, setKey] = useState(seed);
  const [state, action, pending] = useActionState(async (previous: AdminProviderActionState, data: FormData): Promise<AdminProviderActionState> => {
    let result: AdminProviderActionState;
    try {
      result = await command(previous, data);
    } catch {
      return { status: "error", reason: "FAILED" };
    }
    if (result.status === "success") {
      setKey(crypto.randomUUID());
      onSuccess?.();
    }
    return result;
  }, idle);
  return [state, action, pending, key] as const;
}
function serviceLabel(service: AdminProviderService, locale: Locale) {
  // Un code technique n'est jamais affiché : on prend l'autre langue, puis un libellé neutre.
  const name = locale === "ar" ? (service.serviceName?.ar ?? service.serviceName?.fr) : (service.serviceName?.fr ?? service.serviceName?.ar);
  return name || (locale === "ar" ? "خدمة بدون اسم" : "Service sans nom");
}
function ServiceCard({ service, messages, keyValue, locale }: { service: AdminProviderService; messages: AdminProviderMessages; keyValue: string; locale: Locale }) {
  const prefix = useId(),
    ar = locale === "ar";
  const [draftStatus, setStatus] = useState("INFORMATION_REQUIRED"),
    [score, setScore] = useState(""),
    [ready, setReady] = useState(false),
    [reviewedRowVersion, setRowVersion] = useState(service.qualificationRowVersion ?? 0);
  const allowed = qualificationDecisionStates(service.qualificationStatus),
    status = allowed.includes(draftStatus) ? draftStatus : (allowed[0] ?? "INFORMATION_REQUIRED"),
    rowVersion = ready ? reviewedRowVersion : (service.qualificationRowVersion ?? 0);
  const [state, action, pending, commandKey] = useProviderCommand(decideQualification, keyValue, () => {
    setReady(false);
    setScore("");
    setStatus("INFORMATION_REQUIRED");
  });
  const needsEvidence = status === "APPROVED" || status === "CONDITIONAL";
  const decisions = ar
    ? [
        ["PENDING", "فتح مراجعة جديدة"],
        ["INFORMATION_REQUIRED", "معلومات إضافية مطلوبة"],
        ["APPROVED", "معتمد"],
        ["CONDITIONAL", "معتمد بشروط"],
        ["SUSPENDED", "موقوف"],
        ["EXPIRED", "منتهي"],
        ["REJECTED", "مرفوض"],
      ]
    : [
        ["PENDING", "Ouvrir une nouvelle revue"],
        ["INFORMATION_REQUIRED", "Informations complémentaires requises"],
        ["APPROVED", "Approuvée"],
        ["CONDITIONAL", "Approuvée sous conditions"],
        ["SUSPENDED", "Suspendue"],
        ["EXPIRED", "Expirée"],
        ["REJECTED", "Refusée"],
      ];
  return (
    <article>
      <div className="ws-cards__head">
        <h3>{serviceLabel(service, locale)}</h3>
        <Status locale={locale} good={service.eligible}>
          {service.eligible ? messages.eligible : messages.notEligible}
        </Status>
      </div>
      <p>{service.providerName}</p>
      <div className="ws-actions">
        <Status locale={locale}>{service.requestStatus}</Status>
        <Status locale={locale}>{service.qualificationStatus}</Status>
      </div>
      <h4>{messages.eligibility}</h4>
      {service.eligibilityReasons.length ? (
        <ul>
          {service.eligibilityReasons.map((reason) => (
            <li key={reason}>{getEligibilityReason(locale, reason)}</li>
          ))}
        </ul>
      ) : (
        <p className="client-access-note">{messages.noReason}</p>
      )}

      {service.qualificationId ? (
        <details className="ws-more">
          <summary>{messages.decideQualification}</summary>
          <form action={action} className="ws-form">
            <Hidden name="qualificationId" value={service.qualificationId} />
            <Hidden name="idempotencyKey" value={commandKey} />
            <Hidden name="expectedRowVersion" value={rowVersion} />
            <Field id={`${prefix}-status`} label={messages.qualificationDecision}>
              <select id={`${prefix}-status`} name="status" value={status} onChange={(event) => setStatus(event.target.value)}>
                {decisions
                  .filter(([value]) => allowed.includes(value))
                  .map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
              </select>
            </Field>
            <Field id={`${prefix}-score`} label={ar ? "نتيجة التأهيل البشرية المعتمدة (%)" : "Score de qualification retenu après revue humaine (%)"}>
              <input
                id={`${prefix}-score`}
                name="scorePercent"
                value={score}
                onChange={(event) => setScore(event.target.value)}
                inputMode="decimal"
                disabled={!needsEvidence}
                required={needsEvidence}
                pattern="(?:[0-9]{1,2}(?:[.,][0-9]{1,2})?|100(?:[.,]0{1,2})?)"
              />
            </Field>
            <QualificationQuestionnaireReview
              key={commandKey}
              qualificationId={service.qualificationId}
              locale={locale}
              required={needsEvidence}
              onReviewed={(selection) => {
                setReady(Boolean(selection));
                setScore(selection?.engineScorePercent ?? "");
                if (selection) setRowVersion(selection.rowVersion);
              }}
            />
            <div className="ws-form__wide">
              <Field id={`${prefix}-blocking`} label={messages.blockingConditions}>
                <textarea rows={3} id={`${prefix}-blocking`} name="blockingConditions" />
              </Field>
            </div>
            <Field id={`${prefix}-expires`} label={messages.decisionExpiry}>
              <input id={`${prefix}-expires`} name="expiresAt" type="datetime-local" />
            </Field>
            <div className="ws-form__wide">
              <Field id={`${prefix}-reason`} label={messages.reason}>
                <textarea rows={3} id={`${prefix}-reason`} name="rationale" required minLength={3} maxLength={2000} />
              </Field>
            </div>
            <div className="ws-form__wide">
              <button type="submit" className="admin-primary-cta" disabled={pending || allowed.length === 0 || (needsEvidence && !ready)}>
                {pending ? messages.processing : messages.submitDecision}
              </button>
              <Feedback state={state} messages={messages} />
            </div>
          </form>
        </details>
      ) : null}
    </article>
  );
}

function FinanceActions({
  dashboard,
  locale,
  messages,
  keys,
}: {
  dashboard: AdminProviderDashboard;
  locale: Locale;
  messages: AdminProviderMessages;
  keys: Record<string, string>;
}) {
  const prefix = useId();
  const [paymentState, paymentAction, paymentPending] = useActionState(recordAdminPayment, idle);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState("");
  const paymentInvoice = dashboard.invoices.find((item) => item.id === paymentInvoiceId);
  const invoiceAccounts = paymentInvoice ? dashboard.accounts.filter((item) => item.providerOrganizationId === paymentInvoice.providerOrganizationId) : [];
  const cashAccount = paymentInvoice ? commissionAccountId(invoiceAccounts, "CASH", paymentInvoice.currency) : undefined;
  const receivableAccount = paymentInvoice ? commissionAccountId(invoiceAccounts, "RECEIVABLE", paymentInvoice.currency) : undefined;
  const paymentAccounts = cashAccount && receivableAccount ? { cash: cashAccount, receivable: receivableAccount } : null;
  const [reconcileState, reconcileAction, reconcilePending] = useActionState(reconcileAdminPayment, idle);
  const [creditState, creditAction, creditPending] = useActionState(issueAdminCreditNote, idle);
  const [planState, planAction, planPending] = useActionState(decideAdminPaymentPlan, idle);
  const [collectionState, collectionAction, collectionPending] = useActionState(openAdminCollectionCase, idle);
  const [advanceState, advanceAction, advancePending] = useActionState(advanceAdminCollectionCase, idle);
  const providerOptions = dashboard.providers;
  const requestedPlans = dashboard.paymentPlans.filter((item) => item.status === "REQUESTED");
  const openCases = dashboard.collectionCases.filter((item) => item.status !== "CLOSED");
  const overdueInvoices = dashboard.invoices.filter((item) => item.paymentStatus === "OVERDUE" && BigInt(item.outstandingMinor) > BigInt(0));
  return (
    <div className="client-stack">
      <p>
        {locale === "ar"
          ? "تصدر الفواتير الدورية آلياً بعد الكشف الأولي. تراجع التصريحات والاعتراضات في وحدة المالية المستقلة."
          : "Les factures périodiques sont émises automatiquement après pré-relevé. Les déclarations et contestations se traitent dans la console financière indépendante."}
      </p>
      <Link href={`/${locale}/administration/finance/prestataires#allocation`} className="admin-soft-cta">
        {locale === "ar" ? "فتح مالية مقدمي الخدمات" : "Ouvrir les finances des prestataires"}
      </Link>
      <LegacyBillingAdoptionPanel
        locale={locale}
        sources={[
          ...dashboard.invoices.map((i) => ({ id: i.id, kind: "invoice" as const, label: `${i.providerName} · ${i.number}` })),
          ...dashboard.statements.map((i) => ({ id: i.id, kind: "statement" as const, label: `${i.providerName} · ${i.number}` })),
          ...dashboard.creditNotes.map((i) => ({ id: i.id, kind: "credit_note" as const, label: `${i.providerName} · ${i.number}` })),
        ]}
      />
      <AdminProviderRecipientReview locale={locale} providers={dashboard.providers} />
      <AdminPendingBillingIntents items={dashboard.pendingBillingIntents ?? []} unavailable={dashboard.billingIntentsUnavailable} locale={locale} />
      <p className="client-access-note">{messages.immutableHelp}</p>
      <div className="client-stack">
        {paymentState.status === "pending_scan" ? (
          <WorkspaceDisclosure Icon={Wallet} tone="mint" title={messages.recordPayment} open>
            <form action={paymentAction} className="client-stack">
              <p role="status">
                {locale === "ar" ? "تم حفظ الإثبات الخاص. ننتظر نتيجة فحص موثوقة قبل تسجيل الدفع." : "Preuve privée enregistrée. Le paiement attend un résultat antivirus fiable."}
              </p>
              <p>
                {paymentState.payment.paymentReference} · {formatMinor(paymentState.payment.amountMinor, paymentState.payment.currency, locale)}
              </p>
              <button type="submit" className="admin-primary-cta" disabled={paymentPending}>
                {locale === "ar" ? "التحقق من الفحص وإتمام التسجيل" : "Vérifier le scan et finaliser"}
              </button>
              <button type="submit" name="intent" value="RESET_PAYMENT" disabled={paymentPending} className="admin-soft-cta">
                {locale === "ar" ? "إلغاء هذه العملية" : "Annuler cette saisie"}
              </button>
            </form>
          </WorkspaceDisclosure>
        ) : (
          <WorkspaceDisclosure Icon={Wallet} tone="mint" title={messages.recordPayment} open={paymentState.status !== "idle"}>
            <form action={paymentAction} className="client-stack">
              <Hidden name="idempotencyKey" value={keys.payment} />
              <div className="ws-form">
                <Field id={`${prefix}-payment-org`} label={messages.organization}>
                  <select id={`${prefix}-payment-org`} name="organizationId" required defaultValue="">
                    <option value="" disabled>
                      {messages.choose}
                    </option>
                    {providerOptions.map((item) => (
                      <option key={item.organizationId} value={item.organizationId}>
                        {item.organizationName}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id={`${prefix}-reference`} label={messages.paymentReference}>
                  <input id={`${prefix}-reference`} name="paymentReference" required />
                </Field>
                <Field id={`${prefix}-paid-on`} label={messages.paidOn}>
                  <input id={`${prefix}-paid-on`} name="paidOn" type="date" required />
                </Field>
                <Field id={`${prefix}-method`} label={messages.method}>
                  <select id={`${prefix}-method`} name="paymentMethod">
                    <option value="BANK_TRANSFER">{messages.bankTransfer}</option>
                    <option value="CARD">{messages.card}</option>
                    <option value="CHECK">{messages.check}</option>
                    <option value="CASH">{messages.cash}</option>
                    <option value="OTHER">{messages.other}</option>
                  </select>
                </Field>
                <Field id={`${prefix}-payment-invoice`} label={messages.invoice}>
                  <select
                    id={`${prefix}-payment-invoice`}
                    name="invoiceId"
                    required

                    value={paymentInvoiceId}
                    onChange={(event) => setPaymentInvoiceId(event.target.value)}
                  >
                    <option value="" disabled>
                      {messages.choose}
                    </option>
                    {dashboard.invoices.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.providerName} · {item.number} · {item.currency}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id={`${prefix}-amount`} label={messages.amount}>
                  <input id={`${prefix}-amount`} name="amount" inputMode="decimal" placeholder="1 250,50" required />
                </Field>
                <Field id={`${prefix}-proof`} label={messages.proofFile}>
                  <input id={`${prefix}-proof`} name="proofFile" type="file" accept="application/pdf,image/jpeg,image/png" required />
                </Field>
                {paymentAccounts ? (
                  <>
                    <Hidden name="cashAccountId" value={paymentAccounts.cash} />
                    <Hidden name="receivableAccountId" value={paymentAccounts.receivable} />
                  </>
                ) : paymentInvoice ? (
                  [
                    ["cashAccountId", messages.cashAccount],
                    ["receivableAccountId", messages.receivableAccount],
                  ].map(([name, label]) => (
                    <Field key={name} id={`${prefix}-payment-${name}`} label={label}>
                      <select id={`${prefix}-payment-${name}`} name={name} required defaultValue="">
                        <option value="" disabled>
                          {messages.choose}
                        </option>
                        {dashboard.accounts
                          .filter((item) => item.providerOrganizationId === paymentInvoice.providerOrganizationId && item.currency === paymentInvoice.currency)
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {commissionAccountLabel(item.code, locale)} · {item.currency}
                            </option>
                          ))}
                      </select>
                    </Field>
                  ))
                ) : null}
              </div>
              <p className="client-access-note">{messages.amountHelp}</p>
              <button type="submit" className="admin-primary-cta" disabled={paymentPending}>
                {paymentPending ? messages.processing : messages.recordPayment}
              </button>
              <Feedback state={paymentState} messages={messages} />
            </form>
          </WorkspaceDisclosure>
        )}
        <WorkspaceDisclosure Icon={Link2} tone="violet" title={messages.reconcile}>
          <form action={reconcileAction} className="client-stack">
            <Hidden name="idempotencyKey" value={keys.reconcile} />
            <div className="ws-form">
              <Field id={`${prefix}-payment`} label={messages.payment}>
                <select id={`${prefix}-payment`} name="paymentId" required defaultValue="">
                  <option value="" disabled>
                    {messages.choose}
                  </option>
                  {dashboard.payments
                    .filter((item) => BigInt(item.unallocatedMinor) > BigInt(0))
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.providerName} · {item.reference} · {formatMinor(item.unallocatedMinor, item.currency, locale)}
                      </option>
                    ))}
                </select>
              </Field>
              <Field id={`${prefix}-invoice`} label={messages.invoice}>
                <select id={`${prefix}-invoice`} name="invoiceId" required defaultValue="">
                  <option value="" disabled>
                    {messages.choose}
                  </option>
                  {dashboard.invoices
                    .filter((item) => BigInt(item.outstandingMinor) > BigInt(0))
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.providerName} · {item.number} · {formatMinor(item.outstandingMinor, item.currency, locale)}
                      </option>
                    ))}
                </select>
              </Field>
              <Field id={`${prefix}-reconcile-amount`} label={messages.amount}>
                <input id={`${prefix}-reconcile-amount`} name="amount" inputMode="decimal" placeholder="1 250,50" required />
              </Field>
            </div>
            <p className="client-access-note">{messages.amountHelp}</p>
            <button type="submit" className="admin-primary-cta" disabled={reconcilePending}>
              {reconcilePending ? messages.processing : messages.reconcile}
            </button>
            <Feedback state={reconcileState} messages={messages} />
          </form>
        </WorkspaceDisclosure>
        <WorkspaceDisclosure Icon={ReceiptText} tone="peach" title={messages.issueCreditNote}>
          <form action={creditAction} className="client-stack">
            <Hidden name="idempotencyKey" value={keys.credit} />
            <div className="ws-form">
              <Field id={`${prefix}-credit-invoice`} label={messages.invoice}>
                <select id={`${prefix}-credit-invoice`} name="invoiceId" required defaultValue="">
                  <option value="" disabled>
                    {messages.choose}
                  </option>
                  {dashboard.invoices.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.providerName} · {item.number}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id={`${prefix}-credit-number`} label={messages.creditNumber}>
                <input type="hidden" name="creditNumber" value="AUTO" />
                <input id={`${prefix}-credit-number`} readOnly value={locale === "ar" ? "يخصص الرقم عند الإصدار" : "Numéro attribué à l’émission"} />
              </Field>
              <Field id={`${prefix}-credit-issued`} label={messages.issuedOn}>
                <input id={`${prefix}-credit-issued`} name="issuedOn" type="date" required />
              </Field>
              <Field id={`${prefix}-credit-subtotal`} label={messages.subtotal}>
                <input id={`${prefix}-credit-subtotal`} name="subtotal" inputMode="decimal" placeholder="1 000,00" required />
              </Field>
              <div className="ws-form__wide">
                <Field id={`${prefix}-credit-reason`} label={messages.reason}>
                  <textarea rows={3} id={`${prefix}-credit-reason`} name="reason" required minLength={10} maxLength={2000} />
                </Field>
              </div>
            </div>
            <p className="client-access-note">{messages.creditHint}</p>
            <button type="submit" className="admin-primary-cta" disabled={creditPending}>
              {creditPending ? messages.processing : messages.issueCreditNote}
            </button>
            <Feedback state={creditState} messages={messages} />
          </form>
        </WorkspaceDisclosure>
        <WorkspaceDisclosure Icon={CalendarClock} tone="violet" title={messages.decidePlan}>
          <form action={planAction} className="client-stack">
            <Hidden name="idempotencyKey" value={keys.plan} />
            {requestedPlans.length === 0 ? (
              <p className="client-access-note">{messages.requestedPlansEmpty}</p>
            ) : (
              <div className="ws-form">
                <Field id={`${prefix}-plan`} label={messages.plan}>
                  <select id={`${prefix}-plan`} name="planId" required defaultValue="">
                    <option value="" disabled>
                      {messages.choose}
                    </option>
                    {requestedPlans.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.providerName} · {item.invoiceNumber}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id={`${prefix}-plan-status`} label={messages.decidePlan}>
                  <select id={`${prefix}-plan-status`} name="status" required defaultValue="">
                    <ChooseDecisionOption locale={locale} />
                    <option value="APPROVED">{messages.approvePlan}</option>
                    <option value="REJECTED">{messages.rejectPlan}</option>
                  </select>
                </Field>
                <div className="ws-form__wide">
                  <Field id={`${prefix}-plan-reason`} label={messages.reason}>
                    <textarea rows={3} id={`${prefix}-plan-reason`} name="reason" required minLength={10} maxLength={2000} />
                  </Field>
                </div>
              </div>
            )}
            {requestedPlans.length ? (
              <button type="submit" className="admin-primary-cta" disabled={planPending}>
                {planPending ? messages.processing : messages.decidePlan}
              </button>
            ) : null}
            <Feedback state={planState} messages={messages} />
          </form>
        </WorkspaceDisclosure>
        <WorkspaceDisclosure Icon={ShieldAlert} tone="coral" title={messages.openCollection}>
          <form action={collectionAction} className="client-stack">
            <Hidden name="idempotencyKey" value={keys.collection} />
            <div className="ws-form">
              <Field id={`${prefix}-collection-invoice`} label={messages.invoice}>
                <select id={`${prefix}-collection-invoice`} name="invoiceId" required defaultValue="">
                  <option value="" disabled>
                    {messages.choose}
                  </option>
                  {overdueInvoices.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.providerName} · {item.number}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="ws-form__wide">
                <Field id={`${prefix}-collection-reason`} label={messages.reason}>
                  <textarea rows={3} id={`${prefix}-collection-reason`} name="reason" required minLength={10} maxLength={2000} />
                </Field>
              </div>
            </div>
            <p className="client-access-note">{messages.collectionHint}</p>
            <button type="submit" className="admin-primary-cta" disabled={collectionPending || overdueInvoices.length === 0}>
              {collectionPending ? messages.processing : messages.openCollection}
            </button>
            <Feedback state={collectionState} messages={messages} />
          </form>
        </WorkspaceDisclosure>
        <WorkspaceDisclosure Icon={ShieldAlert} tone="coral" title={messages.advanceCollection}>
          <form action={advanceAction} className="client-stack">
            <Hidden name="idempotencyKey" value={keys.advance} />
            <div className="ws-form">
              <Field id={`${prefix}-case`} label={messages.collectionCase}>
                <select id={`${prefix}-case`} name="caseId" required defaultValue="">
                  <option value="" disabled>
                    {messages.choose}
                  </option>
                  {openCases.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.providerName} · {item.invoiceNumber} · {item.status.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id={`${prefix}-advance-status`} label={messages.advanceCollection}>
                <select id={`${prefix}-advance-status`} name="status" required defaultValue="FORMAL_NOTICE">
                  <option value="FORMAL_NOTICE">{messages.formalNotice}</option>
                  <option value="COLLECTION">{messages.collection}</option>
                  <option value="CLOSED">{messages.closeCollection}</option>
                </select>
              </Field>
              <div className="ws-form__wide">
                <Field id={`${prefix}-advance-reason`} label={messages.reason}>
                  <textarea rows={3} id={`${prefix}-advance-reason`} name="reason" required minLength={10} maxLength={2000} />
                </Field>
              </div>
            </div>
            <button type="submit" className="admin-primary-cta" disabled={advancePending || openCases.length === 0}>
              {advancePending ? messages.processing : messages.advanceCollection}
            </button>
            <Feedback state={advanceState} messages={messages} />
          </form>
        </WorkspaceDisclosure>
      </div>
    </div>
  );
}

export function ProvidersPanel({
  dashboard,
  locale,
  messages,
  keys,
}: {
  dashboard: AdminProviderDashboard;
  locale: Locale;
  messages: AdminProviderMessages;
  keys: Record<string, string>;
}) {
  const operationalProviders = dashboard.providers.filter((item) => !isTestAccount(dashboard.testAccounts, { id: item.organizationId }));
  const now = dashboard.loadedAt ? new Date(dashboard.loadedAt) : null;
  const delayOf = (item: AdminProvider) =>
    now
      ? providerReviewDelay({
          companyStatus: item.companyStatus,
          reviewRequestedAt: item.reviewRequestedAt,
          reviewDueAt: item.reviewDueAt,
          slaBusinessDays: dashboard.reviewSla?.businessDays,
          warningRatio: dashboard.reviewSla ? dashboard.reviewSla.warningPercent / 100 : undefined,
          now,
        })
      : null;
  const delayRank = (item: AdminProvider) => {
    const state = delayOf(item)?.state;
    return state === "OVERDUE" ? 0 : state === "DUE_SOON" ? 1 : 2;
  };
  const providersToReview = operationalProviders
    .filter((item) => item.companyStatus !== "VERIFIED" || item.partnerContractStatus !== "SIGNED")
    .sort((a, b) => delayRank(a) - delayRank(b));
  const reviewSummary = describeProviderReviewSummary(summarizeProviderReviewDelays(operationalProviders.map(delayOf), dashboard.reviewSla?.businessDays ?? null), locale);
  const servicesToReview = dashboard.services.filter(
    (item) => (!item.eligible || item.qualificationStatus !== "APPROVED") && !isTestAccount(dashboard.testAccounts, { names: [item.providerName] }),
  );
  const documentsToReview = dashboard.documents.filter(
    (item) => ["SUBMITTED", "UNDER_REVIEW"].includes(item.status) && !isTestAccount(dashboard.testAccounts, { names: [item.providerName] }),
  );
  const restrictedProviders = operationalProviders.filter((item) => restrictedTypes(item).length > 0);
  const overdue = dashboard.invoices.filter((item) => item.paymentStatus === "OVERDUE").length;
  const hiddenFixtures = dashboard.providers.length - operationalProviders.length;
  return (
    <div className="client-stack">
      <WorkspaceFigures
        title={messages.overview}
        items={[
          ...(operationalProviders.length === 1
            ? []
            : [{ id: "providers", label: messages.providerCount, value: String(operationalProviders.length), tone: "violet" as const, Icon: Building2 }]),
          {
            id: "services",
            label: messages.qualificationCount,
            value: String(servicesToReview.length),
            tone: servicesToReview.length ? "peach" : "mint",
            Icon: BadgeCheck,
            href: "#services-heading",
          },
          {
            id: "documents",
            label: messages.documentCount,
            value: String(documentsToReview.length),
            tone: documentsToReview.length ? "peach" : "mint",
            Icon: FileText,
            href: "#documents-heading",
          },
          { id: "overdue", label: messages.overdueCount, value: String(overdue), tone: overdue ? "coral" : "mint", Icon: Wallet, href: "#finance-heading" },
        ]}
      />
      {hiddenFixtures > 0 ? (
        <p role="status" className="client-access-note">
          {locale === "ar"
            ? `${hiddenFixtures} مقدم خدمة اختباري مخفي.`
            : plural(
                hiddenFixtures,
                locale,
                { one: "{n} compte de test masqué.", other: "{n} comptes de test masqués." },
                { one: "حساب اختباري واحد مخفي.", two: "حسابان اختباريان مخفيان.", few: "{n} حسابات اختبارية مخفية.", other: "{n} حسابًا اختباريًا مخفيًا." },
              )}
        </p>
      ) : null}
      {dashboard.limitsReached.length ? <p className="client-access-note">{messages.limited}</p> : null}
      {dashboard.capabilities.readOnly ? <p className="client-access-note">{messages.readOnly}</p> : null}
      <section className="client-card client-stack" aria-labelledby="providers-heading">
        <WorkspaceHeading
          id="providers-heading"
          Icon={Building2}
          title={messages.providers}
          detail={!providersToReview.length ? messages.providersEmpty : dashboard.capabilities.qualificationDecision ? undefined : messages.noQualificationRights}
        />
        {reviewSummary ? <p className="client-access-note">{reviewSummary}</p> : null}
        {dashboard.capabilities.reviewSlaEdit ? <ReviewSlaForm locale={locale} sla={dashboard.reviewSla ?? null} /> : null}
        {providersToReview.length ? (
          <div className="ws-cards">
            {providersToReview.map((item) =>
              dashboard.capabilities.qualificationDecision ? (
                <CompanyCard
                  locale={locale}
                  now={now}
                  reviewSla={dashboard.reviewSla ?? null}
                  key={item.organizationId}
                  provider={item}
                  messages={messages}
                  keyValue={keys[`company:${item.organizationId}`]!}
                />
              ) : (
                <article key={item.organizationId}>
                  <h3>{actorOrganizationLabel(item.organizationName, locale)}</h3>
                  <div className="ws-actions">
                    <Status locale={locale}>{item.companyStatus}</Status>
                    <Status locale={locale}>{item.partnerContractStatus}</Status>
                  </div>
                  <ReviewDelayNote provider={item} now={now} locale={locale} reviewSla={dashboard.reviewSla ?? null} />
                </article>
              ),
            )}
          </div>
        ) : null}
      </section>
      <section className="client-card client-stack" aria-labelledby="restrictions-heading">
        <WorkspaceHeading
          id="restrictions-heading"
          Icon={ShieldAlert}
          tone="coral"
          title={messages.restrictions}
          detail={restrictedProviders.length ? undefined : messages.restrictionsEmpty}
        />
        {restrictedProviders.length ? (
          <div className="ws-cards">
            {restrictedProviders.map((item) =>
              dashboard.capabilities.qualificationDecision ? (
                <article key={item.organizationId}>
                  <h3>{actorOrganizationLabel(item.organizationName, locale)}</h3>
                  <p>
                    {restrictedTypes(item)
                      .map((type) => (type === "FINANCIAL" ? messages.restrictionFinancial : messages.restrictionQuality))
                      .join(" · ")}
                  </p>
                  <RestrictionCard locale={locale} provider={item} keyValue={keys[`restriction:${item.organizationId}`]!} />
                </article>
              ) : (
                <article key={item.organizationId}>
                  <h3>{actorOrganizationLabel(item.organizationName, locale)}</h3>
                  <p>
                    {restrictedTypes(item)
                      .map((type) => (type === "FINANCIAL" ? messages.restrictionFinancial : messages.restrictionQuality))
                      .join(" · ")}
                  </p>
                </article>
              ),
            )}
          </div>
        ) : null}
      </section>
      <section className="client-card client-stack" aria-labelledby="documents-heading">
        <WorkspaceHeading id="documents-heading" Icon={FileText} tone="peach" title={messages.documents} detail={documentsToReview.length ? undefined : messages.documentsEmpty} />
        {documentsToReview.length ? (
          <div className="ws-cards">
            {documentsToReview.map((item) =>
              dashboard.capabilities.qualificationDecision ? (
                <DocumentCard locale={locale} key={item.id} document={item} messages={messages} keyValue={keys[`document:${item.id}`]!} />
              ) : (
                <article key={item.id}>
                  <h3>{item.providerName}</h3>
                  <p>{providerDocumentLabel(item.code, locale)}</p>
                  <Status locale={locale}>{item.status}</Status>
                </article>
              ),
            )}
          </div>
        ) : null}
      </section>
      <section className="client-card client-stack" aria-labelledby="services-heading">
        <WorkspaceHeading id="services-heading" Icon={BadgeCheck} tone="mint" title={messages.services} detail={servicesToReview.length ? undefined : messages.servicesEmpty} />
        {servicesToReview.length ? (
          <div className="ws-cards">
            {servicesToReview.map((item) =>
              dashboard.capabilities.qualificationDecision ? (
                <ServiceCard locale={locale} key={item.id} service={item} messages={messages} keyValue={keys[`qualification:${item.id}`]!} />
              ) : (
                <article key={item.id}>
                  <h3>
                    {item.providerName} · {serviceLabel(item, locale)}
                  </h3>
                  <Status good={item.eligible}>{item.eligible ? messages.eligible : messages.notEligible}</Status>
                </article>
              ),
            )}
          </div>
        ) : null}
      </section>
      <section className="client-stack" aria-labelledby="finance-heading">
        <div className="client-card">
          <WorkspaceHeading id="finance-heading" Icon={Wallet} title={messages.finance} detail={dashboard.capabilities.financeAction ? undefined : messages.noFinanceRights}>
            {dashboard.capabilities.financeAction ? (
              <HashAwareLink href="#finance-actions" className="admin-soft-cta">
                {locale === "ar" ? "الانتقال إلى الإجراءات" : "Aller aux actions"}
              </HashAwareLink>
            ) : null}
          </WorkspaceHeading>
        </div>
        {dashboard.totalsByCurrency.map((total) => (
          <WorkspaceFigures
            key={total.currency}
            title={`${messages.finance} · ${total.currency}`}
            items={[
              { id: "invoiced", label: messages.invoiced, value: <bdi>{formatMinor(total.invoicedMinor, total.currency, locale)}</bdi>, tone: "violet", Icon: FileText },
              { id: "outstanding", label: messages.outstanding, value: <bdi>{formatMinor(total.outstandingMinor, total.currency, locale)}</bdi>, tone: "coral", Icon: Hourglass },
              { id: "received", label: messages.received, value: <bdi>{formatMinor(total.receivedMinor, total.currency, locale)}</bdi>, tone: "mint", Icon: Wallet },
              { id: "unallocated", label: messages.unallocated, value: <bdi>{formatMinor(total.unallocatedMinor, total.currency, locale)}</bdi>, tone: "peach", Icon: CircleHelp },
            ]}
          />
        ))}
        {dashboard.capabilities.financeAction ? (
          <div id="finance-actions" className="scroll-mt-24">
            <FinanceActions dashboard={dashboard} locale={locale} messages={messages} keys={keys} />
          </div>
        ) : null}
        {dashboard.capabilities.financeAction && !dashboard.totalsByCurrency.length ? <p className="client-access-note">{messages.noFinancialTotals}</p> : null}
      </section>
    </div>
  );
}
