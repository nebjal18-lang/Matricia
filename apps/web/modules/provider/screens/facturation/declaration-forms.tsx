"use client";
import { useActionState,useId,useState,type ReactNode } from "react";
import { Button } from "@/modules/shared/ui/button";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { formatMinor,type BillingDashboard } from "@/modules/provider/data/billing/model";
import { matriciaPaymentAccounts } from "@/modules/provider/data/billing/payment-accounts";
import { minorToMoneyInput } from "@/modules/provider/screens/devis/money";
import { recordPayable,recordPayment,type BillingActionState } from "./actions";
import type { MissionOption } from "./options";
import type { BillingMessages } from "./messages";

const idle: BillingActionState = { status: "idle" };

function Result({ state, locale }: { state: BillingActionState; locale: Locale }) {
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const text = state.status === "success" ? tr("Déclaration enregistrée. Finance vérifie le justificatif, puis le solde se met à jour.", "سُجل التصريح. تتحقق المالية من المستند ثم يُحدَّث الرصيد.")
    : state.status === "pending_scan" ? tr("Justificatif en cours de contrôle. Cliquez de nouveau dans un instant pour terminer.", "المستند قيد الفحص. اضغطوا من جديد بعد لحظات للإتمام.")
    : state.status !== "error" ? ""
    : state.reason === "FAILED" ? tr("Le service ne répond pas. Rien n’est confirmé : réessayez dans un instant.", "الخدمة لا تستجيب. لم يتأكد شيء: أعيدوا المحاولة بعد لحظات.")
    : state.reason === "FORBIDDEN" ? tr("Votre rôle ne permet pas cette opération pour cette entreprise.", "دوركم لا يسمح بهذه العملية لهذه المؤسسة.")
    : state.reason === "UNAUTHENTICATED" ? tr("Reconnectez-vous pour reprendre.", "أعيدوا تسجيل الدخول للمتابعة.")
    : state.reason === "CONFLICT" ? tr("Le dossier a changé. Rechargez la page avant de recommencer.", "تغير الملف. أعيدوا تحميل الصفحة قبل المحاولة من جديد.")
    : tr("Vérifiez les champs, le montant et le justificatif.", "تحققوا من الحقول والمبلغ والمستند.");
  return <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">{text}</p>;
}

function Hidden({ locale, organizationId, keyValue }: { locale: Locale; organizationId: string; keyValue: string }) {
  return <><input type="hidden" name="locale" value={locale} /><input type="hidden" name="organizationId" value={organizationId} /><input type="hidden" name="idempotencyKey" value={keyValue} /></>;
}

function MethodField({ id, m }: { id: string; m: BillingMessages }) {
  return (
    <WorkspaceField id={id} label={m.method}>
      <select id={id} name="paymentMethod" required>
        <option value="BANK_TRANSFER">{m.bankTransfer}</option><option value="CARD">{m.card}</option><option value="CHECK">{m.check}</option><option value="CASH">{m.cash}</option><option value="OTHER">{m.other}</option>
      </select>
    </WorkspaceField>
  );
}

function ProofField({ id, locale }: { id: string; locale: Locale }) {
  return <WorkspaceField id={id} label={locale === "ar" ? "المستند المؤيد" : "Justificatif"} hint={locale === "ar" ? "PDF أو JPEG أو PNG، 10 ميغابايت كحد أقصى." : "PDF, JPEG ou PNG, 10 Mo maximum."}><input id={id} type="file" name="proofFile" required accept="application/pdf,image/jpeg,image/png" aria-describedby={`${id}-hint`} /></WorkspaceField>;
}

function Foot({ state, busy, disabled, locale, children }: { state: BillingActionState; busy: boolean; disabled?: boolean; locale: Locale; children?: ReactNode }) {
  const ar = locale === "ar";
  return (
    <div className="ws-form__foot">
      {children}
      <Button disabled={busy || disabled} className="min-h-11">{busy ? (ar ? "جار الإرسال…" : "Envoi…") : state.status === "pending_scan" ? (ar ? "إتمام التصريح" : "Terminer la déclaration") : (ar ? "إرسال التصريح" : "Envoyer la déclaration")}</Button>
      <Result state={state} locale={locale} />
    </div>
  );
}

/** A client paid the sous-traitant: the receipt is the base of the Matricia commission. */
export function ClientReceiptForm({ organizationId, missions, locale, m, keyValue, preselected = null }: { organizationId: string; missions: readonly MissionOption[]; locale: Locale; m: BillingMessages; keyValue: string; preselected?: { missionId: string; remainingMinor: string } | null }) {
  const ar = locale === "ar", id = useId();
  const [state, action, busy] = useActionState(recordPayable, idle);
  const [missionId, setMissionId] = useState(preselected && missions.some((mission) => mission.id === preselected.missionId) ? preselected.missionId : missions[0]?.id ?? "");
  const currency = missions.find((mission) => mission.id === missionId)?.currency ?? "MAD";
  const known = preselected && preselected.missionId === missionId ? preselected : null;
  if (missions.length === 0) return <p role="status">{ar ? "متاح عند وجود مهمة جارية أو منتهية." : "Disponible dès qu’une mission est en cours ou terminée."}</p>;
  return (
    <form id="provider-client-receipt" action={action} className="ws-form">
      <Hidden locale={locale} organizationId={organizationId} keyValue={keyValue} />
      <input type="hidden" name="eventType" value="CLIENT_RECEIPT_CONFIRMED" />
      <WorkspaceField id={`${id}-mission`} label={m.mission} wide><select id={`${id}-mission`} name="missionId" value={missionId} onChange={(event) => setMissionId(event.target.value)} required>{missions.map((mission) => <option value={mission.id} key={mission.id}>{mission.label}</option>)}</select></WorkspaceField>
      <WorkspaceField id={`${id}-amount`} label={`${ar ? "المبلغ المستلم" : "Montant reçu"} (${currency})`} hint={known ? (ar ? "معبأ بالمبلغ المتبقي؛ صححوه إذا كان الأداء جزئيا." : "Prérempli avec le reste dû. Corrigez si le paiement est partiel.") : (ar ? "مثال: 1 250,50" : "Exemple : 1 250,50")}><input key={missionId} id={`${id}-amount`} name="grossAmount" type="text" inputMode="decimal" dir="ltr" required aria-describedby={`${id}-amount-hint`} defaultValue={known ? minorToMoneyInput(known.remainingMinor, currency) : undefined} /></WorkspaceField>
      <WorkspaceField id={`${id}-date`} label={ar ? "تاريخ الاستلام" : "Reçu le"}><input id={`${id}-date`} name="occurredOn" type="date" required /></WorkspaceField>
      <MethodField id={`${id}-method`} m={m} />
      <WorkspaceField id={`${id}-reference`} label={ar ? "مرجع فاتورتكم أو التحويل" : "Numéro de votre facture ou du virement"}><input id={`${id}-reference`} name="clientReceiptReference" required /></WorkspaceField>
      <ProofField id={`${id}-proof`} locale={locale} />
      <Foot state={state} busy={busy} locale={locale} />
    </form>
  );
}

/** The sous-traitant paid Matricia. On an invoice page only that invoice is offered. */
export function MatriciaPaymentForm({ dashboard, invoiceId, locale, m, keyValue }: { dashboard: BillingDashboard; invoiceId?: string | undefined; locale: Locale; m: BillingMessages; keyValue: string }) {
  const ar = locale === "ar", id = useId();
  const [state, action, busy] = useActionState(recordPayment, idle);
  const open = invoiceId ? dashboard.invoices.filter((row) => row.id === invoiceId) : dashboard.invoices.filter((row) => row.outstandingMinor !== "0");
  const [selected, setSelected] = useState(open[0]?.id ?? "");
  const invoice = open.find((row) => row.id === selected) ?? open[0];
  if (!invoice) return <p role="status">{ar ? "لا توجد فاتورة ماتريسيا للأداء." : "Aucune facture Matricia à payer."}</p>;
  const accounts = dashboard.accounts.filter((account) => account.currency === invoice.currency), automatic = matriciaPaymentAccounts(accounts);
  // The accounts open with the provider profile. Without them nothing could be recorded: say it instead of asking for ledger codes.
  if (!automatic) return <p role="alert">{ar ? "لا يمكن تسجيل هذا الأداء بعد: راسلوا المساعدة ورقم الفاتورة معكم." : "Cette déclaration n’est pas encore possible pour cette facture. Écrivez à l’assistance avec son numéro."}</p>;
  return (
    <form id="provider-payment-proof" action={action} className="ws-form">
      <Hidden locale={locale} organizationId={dashboard.organizationId} keyValue={keyValue} />
      {invoiceId ? <input type="hidden" name="invoiceId" value={invoice.id} /> : (
        <WorkspaceField id={`${id}-invoice`} label={m.invoice} wide><select id={`${id}-invoice`} name="invoiceId" value={invoice.id} onChange={(event) => setSelected(event.target.value)} required>{open.map((row) => <option value={row.id} key={row.id}>{row.number} — {formatMinor(row.outstandingMinor, row.currency, locale)} — {formatDateCasablanca(row.dueOn, locale)}</option>)}</select></WorkspaceField>
      )}
      <WorkspaceField id={`${id}-amount`} label={`${ar ? "المبلغ المؤدى" : "Montant payé"} (${invoice.currency})`} hint={ar ? "معبأ بالمبلغ المتبقي؛ صححوه إذا كان الأداء جزئيا." : "Prérempli avec le reste dû. Corrigez si le paiement est partiel."}><input key={invoice.id} id={`${id}-amount`} name="amount" type="text" inputMode="decimal" dir="ltr" required aria-describedby={`${id}-amount-hint`} defaultValue={minorToMoneyInput(invoice.outstandingMinor, invoice.currency)} /></WorkspaceField>
      <WorkspaceField id={`${id}-date`} label={ar ? "تاريخ الأداء" : "Payé le"}><input id={`${id}-date`} name="paidOn" type="date" required /></WorkspaceField>
      <MethodField id={`${id}-method`} m={m} />
      <WorkspaceField id={`${id}-reference`} label={ar ? "مرجع التحويل" : "Référence du virement"}><input id={`${id}-reference`} name="paymentReference" required /></WorkspaceField>
      <ProofField id={`${id}-proof`} locale={locale} />
      <input type="hidden" name="cashAccountId" value={automatic.cash} /><input type="hidden" name="receivableAccountId" value={automatic.receivable} />
      <Foot state={state} busy={busy} locale={locale} />
    </form>
  );
}
