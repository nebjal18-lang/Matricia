"use client";
import { useActionState,useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminPendingBillingIntent } from "@/modules/admin/data/providers/model";
import { formatMinor } from "@/modules/provider/data/billing/model";
import { resumeAdminBillingIntent,cancelAdminBillingIntent,type AdminBillingIntentState } from "./actions";
function IntentRow({ item, locale }: { item: AdminPendingBillingIntent; locale: Locale }) {
  const ar = locale === "ar",
    router = useRouter();
  const [state, resume, pending] = useActionState(resumeAdminBillingIntent, { status: "idle" } as AdminBillingIntentState);
  const [cancelState, cancel, cancelling] = useActionState(cancelAdminBillingIntent, { status: "idle" } as AdminBillingIntentState);
  useEffect(() => {
    if (state.status === "success" || cancelState.status === "success") router.refresh();
  }, [state.status, cancelState.status, router]);
  const blocked = item.expired || item.status === "REJECTED" || ["INFECTED", "ERROR"].includes(item.scanStatus);
  return (
    <article className="client-card">
      <h3>
        {item.providerName} · {item.reference} · {formatMinor(item.amountMinor, item.currency, locale)}
      </h3>
      <p>
        {item.scanStatus === "CLEAN" ? (ar ? "الدليل سليم" : "Justificatif contrôlé") : blocked ? "" : ar ? "الدليل قيد الفحص" : "Justificatif en cours de contrôle"}
        {blocked ? (ar ? "الدليل مرفوض أو منتهي" : "Justificatif refusé ou expiré") : ""}
      </p>
      <p>
        {ar
          ? "لم يسجل شيء بعد: يخضع الدليل لفحص الفيروسات ثم يصادق شخص آخر."
          : "Rien n’est encore enregistré : le justificatif passe un contrôle antivirus, puis une autre personne valide."}
      </p>
      <div className="flex flex-wrap gap-3">
        {!blocked ? (
          <form action={resume}>
            <input type="hidden" name="intentId" value={item.id} />
            <button type="submit" className="client-cta" disabled={pending}>{ar ? "تحقق وإنهاء" : "Vérifier et finaliser"}</button>
          </form>
        ) : null}
        <form action={cancel}>
          <input type="hidden" name="intentId" value={item.id} />
          <button type="submit" className="client-ghost-link" disabled={cancelling}>{ar ? "إلغاء هذه الدفعة" : "Annuler ce paiement"}</button>
        </form>
      </div>
      <p role={state.status === "error" || cancelState.status === "error" ? "alert" : "status"} aria-live="polite">
        {state.status === "pending_scan"
          ? ar
            ? "الفحص ما زال معلقاً، لم يسجل أي قيد."
            : "Analyse en attente ; aucun mouvement enregistré."
          : state.status === "error" || cancelState.status === "error"
            ? ar
              ? "تعذر التنفيذ. تحققوا من الحالة والصلاحيات."
              : "Opération refusée. Vérifiez vos droits et l’état du justificatif."
            : state.status === "success" || cancelState.status === "success"
              ? ar
                ? "تم تسجيل العملية."
                : "Opération enregistrée."
              : ""}
      </p>
    </article>
  );
}
export function AdminPendingBillingIntents({ items, locale, unavailable }: { items: AdminPendingBillingIntent[]; locale: Locale; unavailable?: boolean }) {
  if (!unavailable && items.length === 0) return null;
  return (
    <section className="client-stack">
      <h2>{locale === "ar" ? "مدفوعات تنتظر الفحص" : "Paiements en attente de contrôle"}</h2>
      {unavailable ? (
        <p role="alert">{locale === "ar" ? "تعذر تحميل بعض المدفوعات المعلقة. أعيدوا تحميل الصفحة قبل إدخال دفعة أخرى." : "Certains paiements en attente ne se sont pas chargés. Rechargez la page avant d’en saisir un autre."}</p>
      ) : null}
      {items.map((item) => (
        <IntentRow key={item.id} item={item} locale={locale} />
      ))}
    </section>
  );
}
