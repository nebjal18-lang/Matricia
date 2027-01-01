"use client";

import { useActionState,useState } from "react";
import { FileCheck2 } from "lucide-react";
import type { z } from "zod";
import { cellText } from "@/modules/admin/data/spaces/view-model";
import type { AdminActionState } from "@/modules/admin/screens/command-center/actions";
import { ProductionReference } from "@/modules/admin/screens/spaces/production-reference";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { requestBoundedRetention } from "./retention-actions";
import type { RetentionConsole,retentionOptionSchema } from "./retention-model";

export function RetentionExecutionPanel({ locale, data, keys }: { locale: Locale; data: RetentionConsole; keys: [string, string] }) {
  const [state, action, pending] = useActionState(requestBoundedRetention, { status: "idle" } as AdminActionState), [policyId, setPolicy] = useState("");
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr), selected = data.policies.find((item) => item.id === policyId);
  /** The database names a person « name · role · STATUS »: the status is read as a word. */
  const options = (rows: z.infer<typeof retentionOptionSchema>[]) => <><option value="" disabled>{rows.length ? t("Choisir", "اختاروا") : t("Aucun choix possible", "لا يوجد خيار")}</option>{rows.map((row) => <option key={`${row.id}:${row.organizationId}`} value={row.id}>{row.label.split(" · ").map((part) => cellText(part, locale)).join(" · ")}</option>)}</>;
  const choice = (name: string, label: string, rows: z.infer<typeof retentionOptionSchema>[]) => <WorkspaceField id={`retention-${name}`} label={label}><select id={`retention-${name}`} name={name} required defaultValue="">{options(rows)}</select></WorkspaceField>;
  const footer = (id: string, ready: boolean) => <>
    <WorkspaceField wide id={id} label={t("Motif", "السبب")}><textarea id={id} name="reason" required minLength={10} maxLength={2000} rows={2} /></WorkspaceField>
    <ProductionReference locale={locale} />
    <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={pending || !ready}>{pending ? t("Envoi…", "جارٍ الإرسال…") : t("Demander les deux approbations", "طلب الموافقتين")}</button></div>
  </>;
  const canExecute = data.actions.length > 0 && data.approvals.length > 0 && data.dsrs.length > 0 && data.subjects.length > 0;
  return (
    <WorkspaceDisclosure id="suppression" Icon={FileCheck2} title={t("Exécuter une suppression approuvée", "تنفيذ حذف معتمد")} detail={t("Deux personnes approuvent. Les factures, contrats et signatures sont toujours gardés.", "يوافق شخصان. تُحفظ دائماً الفواتير والعقود والتوقيعات.")}>
      {state.status === "idle" ? null : <p role={state.status === "error" ? "alert" : "status"} className="client-access-note">{state.status === "success" ? t("Approbations demandées. Rien n’est encore supprimé.", "تم طلب الموافقتين. لم يُحذف شيء بعد.") : t("La demande n’a pas été enregistrée. Vérifiez vos choix, puis réessayez.", "لم يُسجل الطلب. تحققوا من الاختيارات ثم حاولوا مجدداً.")}</p>}
      <h3 className="font-semibold">{t("1. Faire approuver une règle de conservation", "1. اعتماد قاعدة حفظ")}</h3>
      {data.policies.length ? (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} /><input type="hidden" name="intent" value="policy" /><input type="hidden" name="idempotencyKey" value={keys[0]} /><input type="hidden" name="policyHash" value={selected?.policyHash ?? ""} />
          <WorkspaceField id="retention-policy" label={t("Règle", "القاعدة")}><select id="retention-policy" name="policyId" value={policyId} onChange={(event) => setPolicy(event.target.value)} required>{options(data.policies)}</select></WorkspaceField>
          <WorkspaceField id="retention-legal" label={t("Avis juridique (référence)", "الرأي القانوني (المرجع)")}><input id="retention-legal" name="legalApprovalReference" type="text" required minLength={8} maxLength={500} /></WorkspaceField>
          {footer("retention-policy-reason", true)}
        </form>
      ) : <p>{t("Aucune règle active à approuver.", "لا توجد قاعدة مفعلة للاعتماد.")}</p>}
      <h3 className="font-semibold">{t("2. Lancer la suppression pour une personne", "2. إطلاق الحذف لشخص")}</h3>
      {canExecute ? (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} /><input type="hidden" name="intent" value="execute" /><input type="hidden" name="idempotencyKey" value={keys[1]} />
          {choice("actionId", t("Suppression demandée", "الحذف المطلوب"), data.actions)}{choice("policyApprovalId", t("Règle approuvée", "القاعدة المعتمدة"), data.approvals)}{choice("dsrId", t("Demande de la personne", "طلب الشخص"), data.dsrs)}{choice("subjectUserId", t("Personne", "الشخص"), data.subjects)}
          {footer("retention-execute-reason", true)}
        </form>
      ) : (
        <><p>{t("Il manque encore :", "ما زال ينقص:")}</p><ul className="ws-steps">
          {data.actions.length ? null : <li>{t("une suppression demandée", "طلب حذف")}</li>}{data.approvals.length ? null : <li>{t("une règle de conservation approuvée", "قاعدة حفظ معتمدة")}</li>}{data.dsrs.length ? null : <li>{t("une demande d’effacement en cours d’examen", "طلب حذف قيد الدراسة")}</li>}{data.subjects.length ? null : <li>{t("un compte inactif concerné", "حساب غير نشط معني")}</li>}
        </ul></>
      )}
      <h3 className="font-semibold">{t("Suppressions faites", "عمليات الحذف المنجزة")}</h3>
      {data.jobs.length ? <ul className="ws-cards">{data.jobs.map((job) => <li key={job.id}><div className="ws-cards__head"><h3>{cellText(job.scope, locale)}</h3><span className="client-status-chip" data-tone="mint">{cellText(job.status, locale)}</span></div><dl className="ws-lines"><div><dt>{t("Lignes supprimées", "أسطر محذوفة")}</dt><dd>{job.affectedRows}</dd></div><div><dt>{t("Le", "في")}</dt><dd><time dateTime={job.completedAt}>{formatDateTimeCasablanca(job.completedAt, locale)}</time></dd></div></dl></li>)}</ul> : <p>{t("Aucune pour l’instant.", "لا توجد حالياً.")}</p>}
    </WorkspaceDisclosure>
  );
}
