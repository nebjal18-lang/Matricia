"use client";
import { useRef,useState,type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { z } from "zod";
import { formatCivilDay,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { subscriptionGrantInput as input,subscriptionGrantContextSchema as contextSchema,subscriptionGrantIssuedSchema as issuedSchema,subscriptionGrantCommand } from "./subscription-grant-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseBrowserClient } from "@/modules/shared/lib/supabase/client";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
export function SubscriptionGrantPanel({ locale, organizations }: { locale: Locale; organizations: Array<{ id: string; name: string }> }) {
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr),
    router = useRouter();
  const [organization, setOrganization] = useState(""),
    [event, setEvent] = useState(""),
    [month, setMonth] = useState("1"),
    [context, setContext] = useState<z.infer<typeof contextSchema> | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const pending = useRef<{ payload: string; key: string } | null>(null),
    generation = useRef(0);
  const clear = () => {
    generation.current += 1;
    setContext(null);
    setError("");
    setNotice("");
    pending.current = null;
  };
  function reason(value: string) {
    if (value.includes("ORIGINAL_TERMS_REVIEW_REQUIRED"))
      return tr("Les conditions d’origine de ce paiement doivent être vérifiées avant une nouvelle attribution.", "يجب التحقق من الشروط الأصلية لهذا الدفع قبل منح جديد.");
    if (value.includes("STALE_SUBSCRIPTION_CREDIT_GRANT_TERMS")) return tr("Les conditions ont changé. Rechargez-les avant de confirmer.", "تغيرت الشروط. أعد تحميلها قبل التأكيد.");
    if (value.includes("LEGACY_GRANT_REVIEW_REQUIRED")) return tr("La provenance des anciens lots doit être revue avant une nouvelle attribution.", "يجب مراجعة مصدر الدفعات القديمة قبل منح جديد.");
    if (value.includes("ORGANIZATION_NOT_ACTIVE")) return tr("L’organisation Client doit être active avant l’attribution.", "يجب أن تكون مؤسسة العميل نشطة قبل المنح.");
    if (value.includes("CLIENT_WALLET_NOT_FOUND")) return tr("Ouvrez d’abord le compte de crédits du client.", "يجب إنشاء محفظة العميل قبل المنح.");
    if (value.includes("ALREADY_ISSUED")) return tr("Ce mois du paiement a déjà été attribué.", "سبق منح هذا الشهر من الدفع.");
    if (value.includes("NOT_DUE")) return tr("Ce mois du cycle payé n’est pas encore exigible.", "لم يحل موعد هذا الشهر من الدورة المدفوعة.");
    if (/PAYMENT_SOURCE_REQUIRED|PAYMENT_INCOMPATIBLE/u.test(value))
      return tr("La capture confirmée doit correspondre au cycle d’abonnement de cette organisation.", "يجب أن يطابق الدفع المؤكد دورة اشتراك هذه المؤسسة.");
    if (/PLAN_GRANT_REQUIRED|ROLLOVER_POLICY_REQUIRED/u.test(value))
      return tr("Le plan payé et sa règle de report approuvée doivent définir les conditions du lot.", "يجب أن تحدد الخطة المدفوعة وقاعدة الترحيل المعتمدة شروط الدفعة.");
    if (/DENIED|42501/u.test(value)) return tr("Une habilitation Finance et la MFA sont requises.", "يلزم تفويض المالية والتحقق المعزز.");
    return tr("Attribution refusée. Rechargez les références et vérifiez la période.", "رفض المنح. حدّث المراجع وتحقق من الفترة.");
  }
  async function load(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = input.safeParse({ organizationId: organization, paymentEventId: event, monthIndex: month });
    if (!parsed.success) {
      setError(tr("Choisissez un client, un numéro de paiement et un mois de 1 à 12.", "اختر مؤسسة ومعرف دفع دقيقا وشهرا صحيحا موجبا."));
      return;
    }
    const current = ++generation.current;
    setBusy(true);
    setError("");
    setContext(null);
    try {
      const result = await getSupabaseBrowserClient().rpc("get_subscription_credit_grant_context_v1", {
        p_organization_id: parsed.data.organizationId,
        p_payment_event_id: parsed.data.paymentEventId,
        p_month_index: parsed.data.monthIndex,
      });
      if (result.error) throw Error(result.error.message);
      if (current === generation.current) setContext(contextSchema.parse(result.data));
    } catch (e) {
      if (current === generation.current) setError(reason(e instanceof Error ? e.message : String(e)));
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }
  async function issue() {
    if (!context || !context.can_issue || context.already_issued || context.legacy_review_required || busy) return;
    const parsed = input.safeParse({ organizationId: organization, paymentEventId: event, monthIndex: month });
    if (!parsed.success || context.terms.payment_event_id !== parsed.data.paymentEventId || context.terms.grant_month_index !== parsed.data.monthIndex) return;
    setBusy(true);
    setError("");
    try {
      const args = subscriptionGrantCommand(parsed.data, context);
      const payload = JSON.stringify(args);
      if (pending.current?.payload !== payload) pending.current = { payload, key: crypto.randomUUID() };
      const result = await getSupabaseBrowserClient().rpc("issue_subscription_credit_grant_v1", { ...args, p_idempotency_key: pending.current.key });
      if (result.error) throw Error(result.error.message);
      issuedSchema.parse(result.data);
      setNotice(tr("Lot d’abonnement réellement attribué. Aucun revenu supplémentaire reconnu.", "منحت دفعة الاشتراك فعليا دون إثبات إيراد إضافي."));
      setContext({ ...context, already_issued: true, can_issue: false });
      pending.current = null;
      router.refresh();
    } catch (e) {
      setError(reason(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  }
  const terms = context?.terms;
  return (
    <div className="client-stack" aria-busy={busy}>
      <p>{tr("Normalement automatique. À faire à la main si un mois payé n’a pas donné ses crédits.", "عادة تلقائي. يُنجز يدوياً إذا لم تُضف أرصدة شهر مدفوع.")}</p>
      <form className="ws-form" onSubmit={(submitted) => void load(submitted)}>
        <WorkspaceField id="cycle-client" label={tr("Client", "العميل")}>
          <select id="cycle-client" required value={organization} disabled={busy} onChange={(changed) => { clear(); setOrganization(changed.target.value); }}>
            <option value="" disabled>{tr("Choisir", "اختاروا")}</option>
            {organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </WorkspaceField>
        <WorkspaceField id="cycle-payment" label={tr("Numéro du paiement confirmé", "رقم الدفع المؤكد")}><input id="cycle-payment" type="text" value={event} onChange={(changed) => { clear(); setEvent(changed.target.value); }} required inputMode="numeric" pattern="[1-9][0-9]{0,18}" dir="ltr" disabled={busy} /></WorkspaceField>
        <WorkspaceField id="cycle-month" label={tr("Mois de l’abonnement", "شهر الاشتراك")} hint={tr("1 pour le premier mois payé.", "1 لأول شهر مدفوع.")}><input id="cycle-month" type="number" min={1} max={12} step={1} value={month} onChange={(changed) => { clear(); setMonth(changed.target.value); }} required disabled={busy} dir="ltr" aria-describedby="cycle-month-hint" /></WorkspaceField>
        <div className="ws-form__foot"><button type="submit" disabled={busy} className="admin-soft-cta">{tr("Vérifier", "تحقق")}</button></div>
      </form>
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {context && terms ? (
        <section className="ws-panel">
          <dl className="ws-lines">
            <div><dt>{tr("Crédits", "الأرصدة")}</dt><dd>{terms.quantity}</dd></div>
            <div><dt>{tr("Mois payé", "الشهر المدفوع")}</dt><dd>{formatCivilDay(terms.grant_period_start.slice(0, 10), locale)} {tr("au", "إلى")} {formatCivilDay(terms.grant_period_end.slice(0, 10), locale)}</dd></div>
            <div><dt>{tr("À utiliser avant le", "تُستعمل قبل")}</dt><dd>{formatDateTimeCasablanca(terms.expires_at, locale)}</dd></div>
          </dl>
          {context.already_issued ? <p role="status">{tr("Ces crédits ont déjà été ajoutés.", "سبقت إضافة هذه الأرصدة.")}</p> : null}
          {context.blocked_reasons.map((item) => <p key={item}>{reason(item)}</p>)}
          {context.can_issue && !context.already_issued && !context.legacy_review_required ? (
            <form className="ws-form" onSubmit={(submitted) => { submitted.preventDefault(); void issue(); }}>
              <label className="ws-check"><input type="checkbox" required /><span>{tr("Le paiement et le mois sont les bons.", "الدفع والشهر صحيحان.")}</span></label>
              <div className="ws-form__foot"><button type="submit" disabled={busy} className="admin-primary-cta">{tr("Ajouter les crédits", "إضافة الأرصدة")}</button></div>
            </form>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
