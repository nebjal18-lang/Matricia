import { z } from "zod";
import { loadMyPlatformAccess,hasPlatformRole } from "@/modules/shared/lib/account-security/platform-access";
import { CreditCard } from "lucide-react";
import { auditWords } from "@/modules/admin/data/audit/words";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatDateTimeCasablanca,formatMinorAmount,shortReference } from "@/modules/shared/lib/format/display";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { PaymentNativeForm } from "./payment-native-form";
const attempt = z.object({
  id: z.string().uuid(),
  preparation_id: z.string().uuid(),
  state: z.string(),
  reason_code: z.string().nullable(),
  created_at: z.string(),
  gateway: z.string(),
  provider_environment: z.string(),
  amount_minor: z.string().regex(/^\d+$/),
  currency: z.string(),
  provider_intent_id: z.string().nullable(),
});
const captures = z.object({
  id: z.string().uuid(),
  state: z.string(),
  reason_code: z.string().nullable(),
  amount_minor: z.string().regex(/^\d+$/),
  currency: z.string(),
  gateway: z.string(),
  provider_environment: z.string(),
  created_at: z.string(),
  cash_journal_recorded: z.boolean(),
});
export async function PaymentReceipts({ locale }: { locale: "fr" | "ar" }) {
  const access = await loadMyPlatformAccess();
  if (access.status !== "ok" || !access.requirementSatisfied || !hasPlatformRole(access.roles, ["SUPER_ADMIN", "FINANCE_MANAGER", "MATRICIA_ADMIN", "READ_ONLY_AUDITOR"])) return null;
  const results = await Promise.allSettled([
    access.client.rpc("get_subscription_checkout_operations_v1").abortSignal(AbortSignal.timeout(5000)),
    access.client.rpc("get_verified_payment_inbox_operations_v1").abortSignal(AbortSignal.timeout(5000)),
  ]);
  const checkout =
    results[0].status === "fulfilled" && !results[0].value.error ? z.object({ can_act: z.boolean(), attempts: z.array(attempt), captures: z.array(captures) }).safeParse(results[0].value.data) : null;
  const inbox =
    results[1].status === "fulfilled" && !results[1].value.error
      ? z
          .object({
            can_act: z.boolean(),
            native_pending: z.array(
              z.object({ id: z.string().uuid(), purchase_kind: z.enum(["SUBSCRIPTION", "CREDIT_PACK"]), preparation_id: z.string().uuid(), provider_intent_id: z.string(), native_status: z.string() }),
            ),
            counts: z.array(z.object({ status: z.string(), count: z.string(), oldest_seconds: z.string() })),
            pending: z.array(
              z.object({ id: z.string().uuid(), gateway: z.string(), provider_environment: z.string(), event_type: z.string(), status: z.string(), reason_code: z.string().nullable() }),
            ),
          })
          .safeParse(results[1].value.data)
      : null;
  const ar = locale === "ar";
  const say = (fr: string, arabic: string) => (ar ? arabic : fr);
  return (
    <section id="encaissements" className="client-stack scroll-mt-24" aria-labelledby="online-payments-title">
      <WorkspaceHeading id="online-payments-title" Icon={CreditCard} title={say("Paiements en ligne en attente", "مدفوعات إلكترونية معلقة")} detail={say("Un paiement en retard n’est pas forcément refusé. Vérifiez son état chez PayPal avant d’en ouvrir un autre.", "الدفع المتأخر ليس مرفوضاً بالضرورة. تحققوا من حالته لدى PayPal قبل فتح دفع آخر.")} />
      {!checkout?.success ? (
        <p role="status">{say("État des tentatives indisponible.", "حالة محاولات الدفع غير متاحة.")}</p>
      ) : !checkout.data.attempts.length && !checkout.data.captures.length ? (
        <p>{say("Aucun paiement d’abonnement à vérifier.", "لا توجد مدفوعات اشتراك للتحقق منها.")}</p>
      ) : (
        <ul className="ws-cards">
          {checkout.data.attempts.map((row) => (
            <li key={row.id}>
              <PaymentHead title={say("Paiement commencé", "دفع بدأ")} state={checkoutState(row.state, locale)} />
              <PaymentLines locale={locale} amount={formatMinorAmount(row.amount_minor, row.currency, locale)} when={row.created_at} test={row.provider_environment !== "PRODUCTION"} reason={row.reason_code} reference={row.id} />
              {checkout.data.can_act && row.gateway === "PAYPAL" ? <PaymentNativeForm preparationId={row.preparation_id} orderId={row.provider_intent_id} locale={locale} /> : null}
            </li>
          ))}
          {checkout.data.captures.map((row) => (
            <li key={row.id}>
              <PaymentHead title={say("Paiement reçu", "دفعة مستلمة")} state={checkoutState(row.state, locale)} />
              <PaymentLines locale={locale} amount={formatMinorAmount(row.amount_minor, row.currency, locale)} when={row.created_at} test={row.provider_environment !== "PRODUCTION"} reason={row.reason_code} reference={row.id} />
              <p>
                {row.cash_journal_recorded
                  ? say("Inscrit au journal d’attente. L’abonnement n’est pas encore confirmé.", "مسجل في دفتر الانتظار. لم يتأكد الاشتراك بعد.")
                  : say("Preuve conservée. L’écriture comptable attend une configuration approuvée.", "الإثبات محفوظ. القيد المحاسبي ينتظر إعداداً معتمداً.")}
              </p>
            </li>
          ))}
        </ul>
      )}
      {!inbox?.success ? (
        <p role="status">{say("État des messages de PayPal indisponible.", "حالة رسائل PayPal غير متاحة.")}</p>
      ) : inbox.data.pending.length ? (
        <section aria-labelledby="payment-messages-title">
          <h3 id="payment-messages-title">{say("Messages de paiement à traiter", "رسائل دفع للمعالجة")}</h3>
          <p>{say("Ces messages vérifiés attendent leur traitement. Une reprise passe par les envois à relancer.", "تنتظر هذه الرسائل الموثقة معالجتها. تمر إعادة المحاولة عبر قائمة الإرسال.")}</p>
          <ul className="ws-lines ws-lines--list">
            {inbox.data.pending.map((row) => (
              <li key={row.id}><span>{codeWords(row.event_type, locale)}</span><span className="client-status-chip" data-tone="peach">{codeWords(row.reason_code ?? row.status, locale)}</span></li>
            ))}
          </ul>
        </section>
      ) : (
        <p>{say("Aucun message de paiement en attente.", "لا توجد رسائل دفع معلقة.")}</p>
      )}
      {inbox?.success && inbox.data.native_pending.length ? (
        <ul className="ws-cards">
          {inbox.data.native_pending.map((row) => (
            <li key={row.id}>
              <PaymentHead title={row.purchase_kind === "CREDIT_PACK" ? say("Achat de crédits", "شراء رصيد") : say("Abonnement", "اشتراك")} state={codeWords(row.native_status, locale)} />
              <p>{say("PayPal confirme ce paiement. Il reste à le rattacher à l’achat.", "أكد PayPal هذه الدفعة. يبقى ربطها بعملية الشراء.")}</p>
              {inbox.data.can_act ? <PaymentNativeForm preparationId={row.preparation_id} orderId={row.provider_intent_id} purchaseKind={row.purchase_kind} locale={locale} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

type Locale = "fr" | "ar";

const checkoutStates: Record<string, readonly [string, string]> = {
  PREPARED: ["Préparé", "مهيأ"],
  CREATE_REQUESTED: ["Envoyé à PayPal", "أرسل إلى PayPal"],
  REGISTERED: ["Attend le client", "بانتظار العميل"],
  CAPTURE_REQUESTED: ["Encaissement demandé", "طلب التحصيل"],
  SETTLED: ["Encaissé", "محصّل"],
  RECONCILIATION_REQUIRED: ["À rapprocher", "يتطلب المطابقة"],
  CANCELLED_VERIFIED: ["Annulé", "ملغى"],
};

function codeWords(code: string, locale: Locale) {
  const known = localizeStatus(code, locale);
  return known === code ? auditWords(code, locale) : known;
}

function checkoutState(state: string, locale: Locale) {
  return checkoutStates[state]?.[locale === "ar" ? 1 : 0] ?? codeWords(state, locale);
}

function PaymentHead({ title, state }: { title: string; state: string }) {
  return <div className="ws-cards__head"><h3>{title}</h3><span className="client-status-chip" data-tone="sky">{state}</span></div>;
}

function PaymentLines({ locale, amount, when, test, reason, reference }: { locale: Locale; amount: string; when: string; test: boolean; reason: string | null; reference: string }) {
  const ar = locale === "ar";
  return (
    <dl className="ws-lines">
      <div><dt>{ar ? "المبلغ" : "Montant"}</dt><dd><bdi>{amount}</bdi></dd></div>
      <div><dt>{ar ? "التاريخ" : "Date"}</dt><dd><time dateTime={when}>{formatDateTimeCasablanca(when, locale)}</time></dd></div>
      {test ? <div><dt>PayPal</dt><dd>{ar ? "وضع التجربة" : "Mode test"}</dd></div> : null}
      {reason ? <div><dt>{ar ? "السبب" : "Raison"}</dt><dd>{codeWords(reason, locale)}</dd></div> : null}
      <div><dt>{ar ? "المرجع" : "Référence"}</dt><dd dir="ltr" title={reference}>{shortReference(reference)}</dd></div>
    </dl>
  );
}
