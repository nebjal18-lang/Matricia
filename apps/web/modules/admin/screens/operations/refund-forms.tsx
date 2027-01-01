"use client";
import { useActionState,useId,useState } from "react";
import { submitRefundAction,submitRefundReconciliationAction,type RefundState } from "./refund-actions";
const initial: RefundState = { status: "idle" };
type RefundProps = { locale: "fr" | "ar"; paymentId?: string; requestId?: string; currency?: string; initialKey: string };
export function RefundForm(props: RefundProps) {
  const [key, setKey] = useState(props.initialKey);
  return <RefundFormContent key={key} {...props} intentKey={key} onRestart={() => setKey(crypto.randomUUID())} />;
}
function RefundFormContent({ locale, paymentId, requestId, currency, intentKey, onRestart }: RefundProps & { intentKey: string; onRestart: () => void }) {
  const key = intentKey;
  const id = useId();
  const [state, action, pending] = useActionState(submitRefundAction, initial);
  const ar = locale === "ar";
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={key} />
      {requestId ? (
        <input type="hidden" name="requestId" value={requestId} />
      ) : (
        <>
          <input type="hidden" name="paymentId" value={paymentId} />
          <input type="hidden" name="action" value="request" />
          <div className="ws-field">
            <label htmlFor={`${id}-amount`}>
              {ar ? "المبلغ" : "Montant"} ({currency})
            </label>
            <input id={`${id}-amount`} name="amount" dir="ltr" inputMode="decimal" required pattern="(?:0|[1-9][0-9]*)[.][0-9]{2}" aria-describedby={`amount-help-${paymentId}`} />
            <small id={`amount-help-${paymentId}`}>{ar ? "اكتبوا المبلغ بمنزلتين عشريتين، مثل 12.50." : "Saisissez deux décimales, par exemple 12.50."}</small>
          </div>
          <div className="ws-field ws-form__wide">
            <label htmlFor={`${id}-reason`}>{ar ? "سبب الاسترداد" : "Motif du remboursement"}</label>
            <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} rows={3} />
          </div>
        </>
      )}
      <div className="ws-form__foot">
        <button type="submit" name={requestId ? "action" : undefined} value={requestId ? "approve" : undefined} disabled={pending || !key} className="admin-primary-cta">
          {requestId ? (ar ? "الموافقة على الاسترداد" : "Approuver le remboursement") : ar ? "طلب الاسترداد" : "Demander le remboursement"}
        </button>
        {requestId ? (
          <button type="submit" name="action" value="cancel" disabled={pending || !key} className="admin-soft-cta">
            {ar ? "رفض" : "Refuser"}
          </button>
        ) : null}
      </div>
      {state.status === "success" && !requestId ? (
        <button type="button" onClick={onRestart} className="admin-soft-cta">
          {ar ? "طلب استرداد آخر" : "Nouvelle demande de remboursement"}
        </button>
      ) : null}
      <p role={state.status === "error" ? "alert" : "status"} className="ws-form__status ws-form__wide">
        {state.status === "success"
          ? ar
            ? "تم تسجيل القرار. يتم تأكيد الاسترداد بعد التحقق من المزود."
            : "Décision enregistrée. Le remboursement sera confirmé après vérification du fournisseur."
          : state.status === "error"
            ? ar
              ? "تم رفض الإجراء أو تعذر تنفيذه. تحققوا من الحالة والصلاحيات ورقابة شخصين."
              : "Action refusée ou indisponible. Vérifiez l’état, les droits et l’approbation distincte."
            : ""}
      </p>
    </form>
  );
}

type ReconciliationProps = { locale: "fr" | "ar"; refundRequestId?: string; reconciliationId?: string; initialKey: string };
export function RefundReconciliationForm(props: ReconciliationProps) {
  const [key, setKey] = useState(props.initialKey);
  return <RefundReconciliationContent key={key} {...props} intentKey={key} onRestart={() => setKey(crypto.randomUUID())} />;
}
function RefundReconciliationContent({ locale, refundRequestId, reconciliationId, intentKey, onRestart }: ReconciliationProps & { intentKey: string; onRestart: () => void }) {
  const key = intentKey;
  const id = useId();
  const [state, action, pending] = useActionState(submitRefundReconciliationAction, initial);
  const ar = locale === "ar";
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={key} />
      {reconciliationId ? (
        <input type="hidden" name="reconciliationId" value={reconciliationId} />
      ) : (
        <>
          <input type="hidden" name="refundRequestId" value={refundRequestId} />
          <input type="hidden" name="action" value="request" />
          <p className="client-access-note ws-form__wide">
            {ar
              ? "انسخوا معرّف الاسترداد الفعلي من حساب PayPal. لا يتم إرسال استرداد جديد؛ تتحقق المنصة من العملية عبر API."
              : "Copiez l’identifiant du remboursement réel depuis le compte PayPal. La plateforme vérifie l’opération par API ; aucun nouveau remboursement n’est envoyé."}
          </p>
          <div className="ws-field">
            <label htmlFor={`${id}-providerRefundId`}>{ar ? "معرّف استرداد PayPal" : "Identifiant de remboursement PayPal"}</label>
            <input id={`${id}-providerRefundId`} name="providerRefundId" dir="ltr" required pattern="[A-Z0-9-]{8,200}" maxLength={200} />
          </div>
          <div className="ws-field ws-form__wide">
            <label htmlFor={`${id}-reason`}>{ar ? "سبب المصالحة" : "Motif du rapprochement"}</label>
            <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} rows={3} />
          </div>
        </>
      )}
      <div className="ws-form__foot">
        <button
          type="submit"
          name={reconciliationId ? "action" : undefined}
          value={reconciliationId ? "approve" : undefined}
          disabled={pending || !key}
          className="admin-primary-cta"
        >
          {reconciliationId ? (ar ? "الموافقة على التحقق لدى PayPal" : "Approuver la vérification PayPal") : ar ? "طلب المصالحة" : "Demander le rapprochement"}
        </button>
        {reconciliationId ? (
          <button type="submit" name="action" value="cancel" disabled={pending || !key} className="admin-soft-cta">
            {ar ? "رفض" : "Refuser"}
          </button>
        ) : null}
      </div>
      {state.status === "success" && !reconciliationId ? (
        <button type="button" onClick={onRestart} className="admin-soft-cta">
          {ar ? "التحقق من معرّف آخر" : "Vérifier un autre identifiant"}
        </button>
      ) : null}
      <p role={state.status === "error" ? "alert" : "status"} className="ws-form__status ws-form__wide">
        {state.status === "success"
          ? ar
            ? "تم تسجيل الطلب. ستتحقق المنصة من الإثبات لدى PayPal."
            : "Demande enregistrée. La plateforme vérifiera la preuve auprès de PayPal."
          : state.status === "error"
            ? ar
              ? "المصالحة مرفوضة أو غير متاحة."
              : "Rapprochement refusé ou indisponible."
            : ""}
      </p>
    </form>
  );
}
