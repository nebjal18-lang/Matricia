"use client";

import { useActionState } from "react";
import { FileClock } from "lucide-react";
import { AmendmentScope } from "@/modules/shared/ui/amendment-scope";
import { MissionAmendmentExecution } from "@/modules/shared/ui/mission-amendment-execution";
import { SignatureReadinessNotice } from "@/modules/shared/ui/signature-readiness-notice";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import type { AmendmentDashboard } from "@/modules/shared/lib/contracts-missions/amendments";
import { formatExactMoney } from "@/modules/shared/lib/contracts-missions/model";
import { submitAmendment,type AmendmentActionState } from "./amendment-actions";
import { SourceDocumentLinks } from "./source-document-links";

type Item = AmendmentDashboard["items"][number];
const idle: AmendmentActionState = { status: "idle" };
const copy = {
  fr: { title: "Avenants", lead: "Les changements proposés à vos contrats signés.", item: "Avenant", empty: "Aucun avenant.", price: "Écart de prix", deadline: "Écart de délai", days: (count: number) => (count === 0 ? "Inchangé" : `${count > 0 ? "+" : ""}${count} jour${Math.abs(count) > 1 ? "s" : ""}`), submit: "Envoyer à la signature", pending: "Traitement…", success: "Version transmise au circuit de signature ; la preuve vérifiée reste attendue.", prerequisites: "Les prérequis de signature doivent être complétés avant l’envoi.", error: "Vérifiez votre double authentification, vos droits et la version de l’avenant.", signed: "Signatures", currency: "Devise à vérifier" },
  ar: { title: "ملاحق العقود", lead: "التغييرات المقترحة على عقودكم الموقعة.", item: "ملحق", empty: "لا توجد ملاحق.", price: "فرق السعر", deadline: "فرق الأجل", days: (count: number) => (count === 0 ? "بدون تغيير" : `${count > 0 ? "+" : ""}${count} يوما`), submit: "إرسال للتوقيع", pending: "جارٍ التنفيذ…", success: "تم إرسال النسخة إلى مسار التوقيع؛ وما يزال الإثبات المتحقق منه مطلوباً.", prerequisites: "يجب استكمال متطلبات التوقيع قبل الإرسال.", error: "تحققوا من المصادقة الثنائية والصلاحيات ونسخة الملحق.", signed: "التوقيعات", currency: "عملة تتطلب التحقق" },
} as const;

function SubmitForm({ item, locale, keyValue }: { item: Item; locale: "fr" | "ar"; keyValue: string }) {
  const m = copy[locale];
  const [state, action, pending] = useActionState(submitAmendment, idle);
  return (
    <form action={action} className="client-stack">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="amendmentId" value={item.id} />
      <input type="hidden" name="expectedHash" value={item.contentHash} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
      <div className="ws-actions"><button disabled={pending} className="client-cta">{pending ? m.pending : m.submit}</button></div>
      <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">{state.status === "success" ? m.success : state.status === "error" ? (state.reason === "SIGNATURE_PREREQUISITES" ? m.prerequisites : m.error) : ""}</p>
    </form>
  );
}

export function AmendmentPanel({ d, locale, keys }: { d: AmendmentDashboard; locale: "fr" | "ar"; keys: Record<string, string> }) {
  const m = copy[locale];
  return (
    <section className="client-card" aria-labelledby="amendments-title">
      <WorkspaceHeading id="amendments-title" Icon={FileClock} tone="peach" title={m.title} detail={m.lead} />
      {d.items.length === 0 ? <WorkspaceEmpty Icon={FileClock} title={m.empty} /> : (
        <div className="ws-cards">
          {d.items.map((item) => (
            <article key={item.id} id={`amendment-${item.id}`}>
              <div className="ws-cards__head">
                <h3>{m.item} {item.number}</h3>
                <span className="client-status-chip" data-tone={item.status === "ACTIVE" ? "mint" : "sky"}>{workflowStatusLabel(item.status, locale)}</span>
              </div>
              <dl className="ws-lines">
                <div><dt>{m.price}</dt><dd>{item.currency ? <bdi>{formatExactMoney(item.priceDeltaMinor, item.currency, locale)}</bdi> : m.currency}</dd></div>
                <div><dt>{m.deadline}</dt><dd>{m.days(item.deadlineDeltaDays)}</dd></div>
                <div><dt>{m.signed}</dt><dd dir="ltr">{item.signatures.length}/2</dd></div>
              </dl>
              {item.signatureReadiness?.ready && item.signatureReadiness.status === "READY_TO_SUBMIT" && item.status === "DRAFT" ? <SubmitForm item={item} locale={locale} keyValue={keys["submit:" + item.id]!} /> : null}
              <AmendmentScope {...(item.reason === undefined ? {} : { reason: item.reason })} {...(item.scopeDelta === undefined ? {} : { scope: item.scopeDelta })} {...(item.deliverablesDelta === undefined ? {} : { deliverables: item.deliverablesDelta })} locale={locale} />
              {item.status === "ACTIVE" ? <MissionAmendmentExecution value={item.execution} locale={locale} returnPath={`/${locale}/client/contrats?organizationId=${d.organizationId}#amendment-${item.id}`} /> : null}
              <SignatureReadinessNotice locale={locale} {...(item.signatureReadiness === undefined ? {} : { readiness: item.signatureReadiness })} />
              <SourceDocumentLinks kind="amendment" id={item.id} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
