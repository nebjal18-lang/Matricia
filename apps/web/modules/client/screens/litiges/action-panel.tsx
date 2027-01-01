"use client";
import { useActionState,useState } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Textarea } from "@/modules/shared/ui/textarea";
import { canActOnDispute,formatMinorAmount,type DisputeDetail } from "@/modules/shared/lib/disputes/model";
import { activateAction,appealAction,approveAction,decideAction,proposeAction,respondAction,type ActionState } from "./actions";
import { idle } from "./state";
import { EconomicRulePanel } from "@/modules/shared/lib/dispute-economics/panel";
import type { DecisionContext } from "@/modules/shared/lib/dispute-economics/model";
import { EvidenceFields } from "./evidence-fields";
import type { DisputeMessages } from "./messages";

function systemLabel(value: string, locale: "fr" | "ar") {
  const labels: Record<string, [string, string]> = {
    VERIFIED: ["Qualification validée", "تأهيل معتمد"],
    CONDITIONAL: ["Qualification sous conditions", "تأهيل مشروط"],
    INFORMATION_REQUIRED: ["Compléments demandés", "معلومات إضافية مطلوبة"],
    AVAILABLE: ["Disponible", "متاح"],
    LIMITED: ["Capacité limitée", "قدرة محدودة"],
    UNAVAILABLE: ["Indisponible", "غير متاح"],
    SUSPENDED: ["Suspendu", "موقوف"],
    REJECTED: ["Refusé", "مرفوض"],
    PENDING: ["En cours d’examen", "قيد المراجعة"],
  };
  return labels[value]?.[locale === "ar" ? 1 : 0] ?? (locale === "ar" ? "حالة تحتاج إلى التحقق" : "Statut à vérifier");
}

function Hidden({ locale, id, keyValue }: { locale: string; id: string; keyValue: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="caseId" value={id} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
    </>
  );
}
function Feedback({ s, m }: { s: ActionState; m: DisputeMessages }) {
  return s.status === "idle" ? null : (
    <p role={s.status === "error" ? "alert" : "status"} className={s.status === "error" ? "text-sm text-destructive" : "text-sm text-primary"}>
      {s.status === "success" ? m.success : s.reason === "VALIDATION" ? m.validation : m.error}
    </p>
  );
}
function Box({ children }: { children: React.ReactNode }) {
  return <div className="space-y-3 rounded-xl border bg-card p-4">{children}</div>;
}

export function ActionPanel({ locale, d, m, keys, decisionContext }: { locale: "fr" | "ar"; d: DisputeDetail; m: DisputeMessages; keys: Record<string, string>; decisionContext?: DecisionContext }) {
  const [response, respond, p1] = useActionState(respondAction, idle),
    [appeal, appealDo, p2] = useActionState(appealAction, idle),
    [decision, decide, p3] = useActionState(decideAction, idle),
    [proposal, propose, p4] = useActionState(proposeAction, idle),
    [approval, approve, p5] = useActionState(approveAction, idle),
    [activation, activate, p6] = useActionState(activateAction, idle);
  const [outcome, setOutcome] = useState<keyof typeof m.outcomes>(decisionContext?.status === "ready" && !decisionContext.policy ? "NON_COMPLIANT_CONFIRMED" : "COMPLIANT"),
    canDecide = d.capabilities.decide && decisionContext?.status === "ready" && decisionContext.canDecide,
    hasActions = canDecide || canActOnDispute(d);
  return (
    <div className="client-stack">
      {!hasActions ? <p className="client-access-note">{m.noAction}</p> : null}
      {d.capabilities.respond ? (
        <Box>
          <form action={respond} className="ws-form">
            <Hidden locale={locale} id={d.id} keyValue={keys.respond} />
            <label className="ws-field">
              {m.responseType}
              <select name="responseType">
                {Object.entries(m.responseTypes).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ws-field ws-form__wide">
              {m.reason}
              <Textarea name="reason" minLength={10} required />
            </label>
            <EvidenceFields m={m} locale={locale} context={d.evidenceOptions} unavailable={d.evidenceOptionsUnavailable} />
            <Button disabled={p1} className="justify-self-start">
              {m.respond}
            </Button>
            <Feedback s={response} m={m} />
          </form>
        </Box>
      ) : null}
      {d.capabilities.appeal ? (
        <Box>
          <form action={appealDo} className="ws-form">
            <Hidden locale={locale} id={d.id} keyValue={keys.appeal} />
            <label className="ws-field ws-form__wide">
              {m.reason}
              <Textarea name="reason" minLength={10} required />
            </label>
            <EvidenceFields m={m} locale={locale} context={d.evidenceOptions} unavailable={d.evidenceOptionsUnavailable} />
            <Button disabled={p2} className="justify-self-start">
              {m.appeal}
            </Button>
            <Feedback s={appeal} m={m} />
          </form>
        </Box>
      ) : null}
      {canDecide && decisionContext?.status === "ready" ? (
        <Box>
          <form action={decide} className="ws-form">
            <Hidden locale={locale} id={d.id} keyValue={keys.decide} />
            <label className="ws-field">
              {m.outcome}
              <select name="outcome" value={outcome} onChange={(event) => setOutcome(event.target.value as keyof typeof m.outcomes)}>
                {Object.entries(m.outcomes).map(([value, label]) => (
                  <option key={value} value={value} disabled={value !== "NON_COMPLIANT_CONFIRMED" && !decisionContext.policy}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ws-field ws-form__wide">
              {m.reason}
              <Textarea name="reason" minLength={10} required />
            </label>
            <fieldset className="space-y-2 rounded-lg border p-3">
              <legend className="px-1 font-medium">{m.evidenceIds}</legend>
              {d.evidence.length === 0 ? (
                <p className="text-sm text-destructive">{m.selectEvidence}</p>
              ) : (
                d.evidence.map((item) => (
                  <label key={item.id} className="flex min-h-11 items-start gap-3 rounded-md border p-3">
                    <input type="checkbox" name="evidenceIds" value={item.id} className="mt-1 size-4" />
                    <span className="min-w-0">
                      <strong>{item.type}</strong>
                      <span className="block break-words text-sm text-muted-foreground">{item.statement ?? item.url}</span>
                    </span>
                  </label>
                ))
              )}
            </fieldset>
            <EconomicRulePanel context={decisionContext.economics} locale={locale} />
            <Button disabled={p3 || d.evidence.length === 0} className="justify-self-start">
              {m.decide}
            </Button>
            <Feedback s={decision} m={m} />
          </form>
        </Box>
      ) : null}
      {d.capabilities.propose && d.reassignment ? (
        <Box>
          <form action={propose} className="ws-form">
            <Hidden locale={locale} id={d.id} keyValue={keys.propose} />
            <input type="hidden" name="reassignmentId" value={d.reassignment.id} />
            <input type="hidden" name="rowVersion" value={d.reassignment.rowVersion} />
            <p>
              {m.originalCost}: <strong dir="ltr">{formatMinorAmount(d.reassignment.originalCostMinor, d.reassignment.currency, locale)}</strong>
            </p>
            <label className="ws-field">
              {m.provider}
              <select name="providerId" required>
                {d.candidates.map((candidate) => (
                  <option key={candidate.organizationId} value={candidate.organizationId}>
                    {candidate.displayName} — {systemLabel(candidate.qualificationStatus, locale)} / {systemLabel(candidate.capacityStatus, locale)}
                  </option>
                ))}
              </select>
            </label>
            <label className="ws-field">
              {m.pricing}
              <select name="pricing">
                <option value="FRAMEWORK_RATE">{locale === "ar" ? "تعريفة اتفاقية الإطار" : "Tarif du contrat-cadre"}</option>
                <option value="NEW_QUOTE">{locale === "ar" ? "عرض سعر جديد" : "Nouveau devis"}</option>
              </select>
            </label>
            <label className="ws-field">
              {m.quoteVersion}
              <Input name="quoteVersion" dir="ltr" />
            </label>
            <label className="ws-field">
              {m.proposedCost}
              <Input name="cost" inputMode="decimal" dir="ltr" required />
            </label>
            <Button disabled={p4 || d.candidates.length === 0} className="justify-self-start">
              {m.propose}
            </Button>
            <Feedback s={proposal} m={m} />
          </form>
        </Box>
      ) : null}
      {d.capabilities.approve && d.reassignment ? (
        <Box>
          <form action={approve} className="ws-form">
            <Hidden locale={locale} id={d.id} keyValue={keys.approve} />
            <input type="hidden" name="reassignmentId" value={d.reassignment.id} />
            <input type="hidden" name="rowVersion" value={d.reassignment.rowVersion} />
            <p>
              {m.proposedCost}: <strong dir="ltr">{formatMinorAmount(d.reassignment.proposedCostMinor ?? "0", d.reassignment.currency, locale)}</strong>
            </p>
            <p>
              {m.costDelta}: <strong dir="ltr">{formatMinorAmount(d.reassignment.costDeltaMinor ?? "0", d.reassignment.currency, locale)}</strong>
            </p>
            <Button disabled={p5} className="justify-self-start">
              {m.approve}
            </Button>
            <Feedback s={approval} m={m} />
          </form>
        </Box>
      ) : null}
      {d.capabilities.activate && d.reassignment ? (
        <Box>
          <form action={activate} className="ws-form">
            <Hidden locale={locale} id={d.id} keyValue={keys.activate} />
            <input type="hidden" name="reassignmentId" value={d.reassignment.id} />
            <input type="hidden" name="rowVersion" value={d.reassignment.rowVersion} />
            <label className="ws-field">
              {m.replacementContract}
              <Input name="replacementContract" dir="ltr" required />
            </label>
            <label className="ws-field">
              {m.replacementMission}
              <Input name="replacementMission" dir="ltr" required />
            </label>
            <Button disabled={p6} className="justify-self-start">
              {m.activate}
            </Button>
            <Feedback s={activation} m={m} />
          </form>
        </Box>
      ) : null}
    </div>
  );
}
