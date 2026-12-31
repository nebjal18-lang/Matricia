"use client";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatCivilDay,humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";

import { useRef,useState,type FormEvent } from "react";
import { z } from "zod";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseBrowserClient } from "@/modules/shared/lib/supabase/client";
import { boxApprovalContextSchema,boxApprovalCommand,currentBoxApproval,type BoxApprovalContext } from "./box-approval-model";
const approvalResult = z.object({
  outcome: z.literal("BOX_CONFIGURATION_APPROVED"),
  approval_id: z.string().uuid(),
  plan_box_rule_id: z.string().uuid(),
  source_hash: z.string().regex(/^[a-f0-9]{64}$/u),
});
export function BoxConfigurationApproval({ ruleId, locale }: { ruleId: string; locale: Locale }) {
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr),
    [context, setContext] = useState<BoxApprovalContext | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const generation = useRef(0),
    key = useRef<{ fingerprint: string; value: string } | null>(null);
  function fail(message: string) {
    if (message.includes("STALE_")) return tr("La règle ou son contenu a changé. Rechargez avant toute approbation.", "تغيرت القاعدة أو محتواها. أعد التحميل قبل الاعتماد.");
    if (message.includes("AUTHORSHIP_REQUIRED"))
      return tr("La provenance de la liaison historique n’est pas prouvée. Créez une nouvelle liaison gouvernée.", "لم يثبت مصدر الربط القديم. أنشئ ربطا محكوما جديدا.");
    if (message.includes("TYPED_CONFIGURATION_REQUIRED"))
      return tr(
        "La règle doit être typée et la Box compatible. Les configurations avancées exigent leur propre constructeur.",
        "يجب أن تكون القاعدة محددة النوع والباقة متوافقة. تتطلب الإعدادات المتقدمة منشئها الخاص.",
      );
    if (message.includes("SLOT_CONFIGURATION_INVALID"))
      return tr("Vérifiez les choix, bornes, versions autorisées et devises des slots.", "تحقق من اختيارات الخانات وحدودها والنسخ المسموحة والعملات.");
    if (message.includes("SOURCE_NOT_ACTIVE"))
      return tr("La Box, la règle et les avantages retenus doivent être actifs aux dates requises.", "يجب أن تكون الباقة والقاعدة والمزايا المحددة نشطة في التواريخ المطلوبة.");
    if (message.includes("SELF_APPROVAL")) return tr("L’approbateur doit être distinct de l’auteur de la Box et de l’auteur du lien.", "يجب أن يختلف المعتمد عن منشئ الباقة ومنشئ الربط.");
    if (/42501|DENIED/u.test(message)) return tr("Une session MFA et une habilitation Finance ou Super Admin sont requises.", "تلزم جلسة تحقق معزز وصلاحية المالية أو المسؤول الأعلى.");
    return tr("Configuration indisponible. Rechargez les références et vérifiez les habilitations.", "الإعداد غير متاح. حدّث المراجع وتحقق من الصلاحيات.");
  }
  async function load() {
    const current = ++generation.current;
    setBusy(true);
    setError("");
    try {
      const r = await getSupabaseBrowserClient().rpc("get_box_configuration_approval_context_v1", { p_plan_box_rule_id: ruleId });
      if (r.error) throw Error(r.error.message);
      const c = boxApprovalContextSchema.parse(r.data);
      if (c.source.rule_id !== ruleId) throw Error("STALE_BOX_RULE");
      if (current === generation.current) setContext(c);
    } catch (e) {
      if (current === generation.current) {
        setContext(null);
        setError(fail(e instanceof Error ? e.message : String(e)));
      }
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }
  async function approve(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!context || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const f = new FormData(e.currentTarget),
        args = boxApprovalCommand(ruleId, context, String(f.get("reason") ?? ""), f.get("reviewed") === "yes"),
        fingerprint = JSON.stringify(args);
      if (key.current?.fingerprint !== fingerprint) key.current = { fingerprint, value: crypto.randomUUID() };
      const r = await getSupabaseBrowserClient().rpc("approve_box_configuration_v1", { ...args, p_idempotency_key: key.current.value, p_correlation_id: crypto.randomUUID() });
      if (r.error) throw Error(r.error.message);
      const result = approvalResult.parse(r.data);
      if (result.plan_box_rule_id !== ruleId || result.source_hash !== context.source_hash) throw Error("STALE_BOX_CONFIGURATION_APPROVAL");
      setNotice(tr("Approuvée. Aucun paiement ni crédit n’a été créé.", "تم الاعتماد. لم يُنشأ أي دفع أو رصيد."));
      key.current = null;
      await load();
    } catch (e) {
      setError(fail(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  }
  const c = context?.source,
    approved = context ? currentBoxApproval(context) : false;
  const day = (value: string | null) => (value ? formatCivilDay(value.slice(0, 10), locale) : tr("sans fin", "دون نهاية"));
  return (
    <div className="client-stack" aria-busy={busy}>
      <button type="button" className="client-text-link" disabled={busy} onClick={() => void load()}>
        {context ? tr("Actualiser", "تحديث") : tr("Relire et approuver", "المراجعة والاعتماد")}
      </button>
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {c && context ? (
        <>
          <dl className="ws-lines">
            <div><dt>{tr("Crédits par période payée", "الأرصدة لكل فترة مدفوعة")}</dt><dd>{c.credit_budget}</dd></div>
            <div><dt>{tr("Utilisation", "الاستعمال")}</dt><dd>{c.rule.budget_rule === "EXACT" ? tr("Exactement ce nombre", "هذا العدد بالضبط") : tr("Jusqu’à ce nombre", "في حدود هذا العدد")}</dd></div>
            <div><dt>{tr("Crédits gardés", "مدة الاحتفاظ")}</dt><dd>{c.rollover_months} {tr("mois", "أشهر")}</dd></div>
            <div><dt>{tr("Vendue", "معروضة")}</dt><dd>{day(c.rule_effective_from)} – {day(c.rule_effective_to)}</dd></div>
          </dl>
          {c.slots.map((slot) => (
            <section key={slot.slot_code}>
              <h4>{localizeStatus(slot.slot_code, locale)} · {slot.slot_kind === "MANDATORY" ? tr("obligatoire", "إلزامي") : tr("au choix", "اختياري")}</h4>
              <p>{tr("Services à choisir", "الخدمات المطلوب اختيارها")} : {slot.minimum_selections === slot.maximum_selections ? slot.minimum_selections : `${slot.minimum_selections} – ${slot.maximum_selections}`}</p>
              <ul>{slot.benefits.map((benefit) => <li key={benefit.id}>{locale === "ar" ? benefit.name_ar : benefit.name_fr} · <bdi>{benefit.credit_cost}</bdi> {tr("crédits", "رصيد")}</li>)}</ul>
            </section>
          ))}
          {approved ? (
            <p role="status">{tr("Approuvée", "معتمد")} {humanizeIsoDatesInText(context.approved_at ?? "", locale)}</p>
          ) : context.approval_id ? (
            <p role="status">{tr("Le contenu a changé depuis l’accord : liez la Box à nouveau.", "تغير المحتوى منذ الاعتماد: اربطوا الصندوق من جديد.")}</p>
          ) : null}
          {context.can_approve && !approved ? (
            <form className="ws-form" onSubmit={(event) => void approve(event)}>
              <WorkspaceField id={`box-reason-${ruleId}`} label={tr("Motif", "السبب")} hint={tr("10 caractères au moins.", "10 أحرف على الأقل.")} wide><textarea id={`box-reason-${ruleId}`} name="reason" required minLength={10} maxLength={2000} rows={3} aria-describedby={`box-reason-${ruleId}-hint`} /></WorkspaceField>
              <label className="ws-check"><input type="checkbox" name="reviewed" value="yes" required /><span>{tr("J’ai vérifié les crédits, les dates et les services.", "تحققت من الأرصدة والتواريخ والخدمات.")}</span></label>
              <div className="ws-form__foot"><button type="submit" disabled={busy} className="admin-primary-cta">{tr("Approuver", "اعتماد")}</button></div>
            </form>
          ) : !context.approval_id && !approved ? (
            <p>{tr("Une autre personne de la finance doit approuver.", "يجب أن يعتمده شخص مالي آخر.")}</p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
