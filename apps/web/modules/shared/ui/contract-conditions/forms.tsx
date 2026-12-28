"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/modules/shared/ui/button";
import { useOperationKey } from "@/modules/shared/lib/operation-key";
import { decideConditions, proposeConditions, recordObligationStep } from "@/modules/shared/lib/contract-conditions/actions";
import type { ConditionsMessages } from "@/modules/shared/lib/contract-conditions/messages";
import { DOCUMENT_PRIORITIES, evidenceSource, MAX_ANNEXES, MAX_OBLIGATIONS, RENEWAL_MODES, SIDES, type ConditionsDraft, type ObligationEventType, type Side } from "@/modules/shared/lib/contract-conditions/model";
import type { ConditionsActionState } from "@/modules/shared/lib/contract-conditions/state";
import { FileFingerprintField } from "./fingerprint";

export type FormTarget = { side: Side; organizationId: string; contractId: string };

const control = "min-h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-base focus-visible:ring-[3px] focus-visible:ring-ring/50";
const area = `${control} min-h-24`;
const idle: ConditionsActionState = { status: "idle" };

/**
 * Envoi par onSubmit : React ne réinitialise pas la saisie après une erreur. La clé d'idempotence
 * reste la même tant que la commande n'a pas réussi.
 */
function useCommand(command: (previous: ConditionsActionState, form: FormData) => Promise<ConditionsActionState>, organizationId: string, done: "propose" | "decide" | "step") {
  const router = useRouter(), pathname = usePathname(), [key, renewKey] = useOperationKey();
  const [state, dispatch, pending] = useActionState(async (previous: ConditionsActionState, form: FormData) => {
    const result = await command(previous, form);
    if (result.status === "success") {
      renewKey();
      router.replace(`${pathname}?organizationId=${encodeURIComponent(organizationId)}&done=${done}`);
    }
    return result;
  }, idle);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => dispatch(form));
  };
  return { key, state, pending, submit };
}

function Hidden({ values }: { values: Record<string, string> }) {
  return <>{Object.entries(values).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}</>;
}

function Failure({ state, messages }: { state: ConditionsActionState; messages: ConditionsMessages }) {
  return state.status === "error" ? <p role="alert" className="rounded-lg border border-destructive p-3 font-medium">{messages[`error${state.reason}`]}</p> : null;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 content-start gap-1"><span className="font-medium">{label}</span>{children}</label>;
}

function DaysInput({ label, value, onChange, min = 0, max }: { label: string; value: string; onChange: (value: string) => void; min?: number; max: number }) {
  return <Field label={label}><input type="number" inputMode="numeric" required min={min} max={max} step={1} value={value} onChange={(event) => onChange(event.target.value)} className={control} /></Field>;
}

type AnnexInput = { id: string; titleFr: string; titleAr: string; documentHash: string };
type ObligationInput = { id: string; obligor: Side; label: string; dueDate: string; criteria: string; reviewDays: string; noticeDays: string };

const newObligation = (id: string, obligor: Side): ObligationInput => ({ id, obligor, label: "", dueDate: "", criteria: "", reviewDays: "10", noticeDays: "8" });

export function ProposalForm({ target, versionId, messages: m }: { target: FormTarget; versionId: string; messages: ConditionsMessages }) {
  const { key, state, pending, submit } = useCommand(proposeConditions, target.organizationId, "propose");
  const [terms, setTerms] = useState({
    effectiveDate: "", expiryDate: "", renewalMode: "NONE" as ConditionsDraft["renewalMode"], renewalNoticeDays: "30",
    suspensionNoticeDays: "15", suspensionConditions: "", terminationNoticeDays: "30", terminationConditions: "",
    documentPriority: "CONTRACT_FIRST" as ConditionsDraft["documentPriority"], legalHold: false,
  });
  const [annexes, setAnnexes] = useState<AnnexInput[]>([]);
  const [obligations, setObligations] = useState<ObligationInput[]>(() => [newObligation("first", "PROVIDER")]);
  const set = <K extends keyof typeof terms>(name: K, value: (typeof terms)[K]) => setTerms((previous) => ({ ...previous, [name]: value }));
  const setAnnex = (id: string, patch: Partial<AnnexInput>) => setAnnexes((previous) => previous.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const setObligation = (id: string, patch: Partial<ObligationInput>) => setObligations((previous) => previous.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const draft = {
    ...terms,
    renewalNoticeDays: Number(terms.renewalMode === "NONE" ? 0 : terms.renewalNoticeDays),
    suspensionNoticeDays: Number(terms.suspensionNoticeDays),
    terminationNoticeDays: Number(terms.terminationNoticeDays),
    annexes: annexes.map(({ titleFr, titleAr, documentHash }) => ({ titleFr, titleAr, documentHash })),
    obligations: obligations.map(({ obligor, label, dueDate, criteria, reviewDays, noticeDays }) => ({ obligor, label, dueDate, criteria, reviewDays: Number(reviewDays), noticeDays: Number(noticeDays) })),
  };

  return (
    <form method="post" onSubmit={submit} className="grid gap-6" aria-labelledby="propose-title">
      <div>
        <h2 id="propose-title" className="text-lg font-semibold">{m.proposeTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{m.proposeLead}</p>
      </div>
      <Hidden values={{ ...target, versionId, idempotencyKey: key, draft: JSON.stringify(draft) }} />

      <fieldset className="grid gap-4">
        <legend className="mb-2 font-semibold">{m.terms}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={m.effectiveDate}><input type="date" required value={terms.effectiveDate} onChange={(event) => set("effectiveDate", event.target.value)} className={control} /></Field>
          <Field label={`${m.expiryDate} — ${m.noExpiry.toLowerCase()} ${m.ifEmpty}`}><input type="date" min={terms.effectiveDate || undefined} value={terms.expiryDate} onChange={(event) => set("expiryDate", event.target.value)} className={control} /></Field>
          <Field label={m.renewal}>
            <select value={terms.renewalMode} onChange={(event) => set("renewalMode", event.target.value as ConditionsDraft["renewalMode"])} className={control}>
              {RENEWAL_MODES.map((mode) => <option key={mode} value={mode}>{m[`renewal${mode}`]}</option>)}
            </select>
          </Field>
          {terms.renewalMode !== "NONE" ? <DaysInput label={m.renewalDays} value={terms.renewalNoticeDays} onChange={(value) => set("renewalNoticeDays", value)} max={730} /> : null}
          <DaysInput label={m.suspensionDays} value={terms.suspensionNoticeDays} onChange={(value) => set("suspensionNoticeDays", value)} max={730} />
          <DaysInput label={m.terminationDays} value={terms.terminationNoticeDays} onChange={(value) => set("terminationNoticeDays", value)} max={730} />
        </div>
        <Field label={m.suspensionConditions}><textarea required minLength={3} maxLength={2000} value={terms.suspensionConditions} onChange={(event) => set("suspensionConditions", event.target.value)} className={area} dir="auto" /></Field>
        <Field label={m.terminationConditions}><textarea required minLength={3} maxLength={2000} value={terms.terminationConditions} onChange={(event) => set("terminationConditions", event.target.value)} className={area} dir="auto" /></Field>
        <Field label={m.priority}>
          <select value={terms.documentPriority} onChange={(event) => set("documentPriority", event.target.value as ConditionsDraft["documentPriority"])} className={control}>
            {DOCUMENT_PRIORITIES.map((priority) => <option key={priority} value={priority}>{m[`priority${priority}`]}</option>)}
          </select>
        </Field>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 shrink-0" checked={terms.legalHold} onChange={(event) => set("legalHold", event.target.checked)} /><span>{m.legalHoldField}</span></label>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 font-semibold">{m.obligations}</legend>
        {obligations.map((obligation, index) => (
          <fieldset key={obligation.id} className="grid min-w-0 gap-4 rounded-xl border p-4">
            <legend className="px-1 font-medium">{m.obligation} {index + 1}</legend>
            <Field label={m.label}><input required minLength={3} maxLength={200} value={obligation.label} onChange={(event) => setObligation(obligation.id, { label: event.target.value })} className={control} dir="auto" /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={m.obligor}>
                <select value={obligation.obligor} onChange={(event) => setObligation(obligation.id, { obligor: event.target.value as Side })} className={control}>
                  {SIDES.map((side) => <option key={side} value={side}>{side === "CLIENT" ? m.client : m.provider}</option>)}
                </select>
              </Field>
              <Field label={m.dueDate}><input type="date" required min={terms.effectiveDate || undefined} value={obligation.dueDate} onChange={(event) => setObligation(obligation.id, { dueDate: event.target.value })} className={control} /></Field>
              <DaysInput label={m.reviewDays} value={obligation.reviewDays} onChange={(value) => setObligation(obligation.id, { reviewDays: value })} min={1} max={365} />
              <DaysInput label={m.obligationNotice} value={obligation.noticeDays} onChange={(value) => setObligation(obligation.id, { noticeDays: value })} max={365} />
            </div>
            <Field label={m.criteria}><textarea required minLength={3} maxLength={2000} value={obligation.criteria} onChange={(event) => setObligation(obligation.id, { criteria: event.target.value })} className={area} dir="auto" /></Field>
            <Button type="button" variant="outline" className="min-h-11 justify-self-start" onClick={() => setObligations((previous) => previous.filter((item) => item.id !== obligation.id))}>{m.removeObligation} {index + 1}</Button>
          </fieldset>
        ))}
        {obligations.length < MAX_OBLIGATIONS ? <Button type="button" variant="outline" className="min-h-11 justify-self-start" onClick={() => setObligations((previous) => [...previous, newObligation(crypto.randomUUID(), "PROVIDER")])}>{m.addObligation}</Button> : null}
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 font-semibold">{m.annexes}</legend>
        {annexes.map((annex, index) => (
          <fieldset key={annex.id} className="grid min-w-0 gap-4 rounded-xl border p-4">
            <legend className="px-1 font-medium">{m.annex} {index + 1}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={m.annexTitleFr}><input required minLength={3} maxLength={200} value={annex.titleFr} onChange={(event) => setAnnex(annex.id, { titleFr: event.target.value })} className={control} lang="fr" dir="ltr" /></Field>
              <Field label={m.annexTitleAr}><input required minLength={2} maxLength={200} value={annex.titleAr} onChange={(event) => setAnnex(annex.id, { titleAr: event.target.value })} className={control} lang="ar" dir="rtl" /></Field>
            </div>
            <FileFingerprintField label={m.annexFile} value={annex.documentHash} onChange={(documentHash) => setAnnex(annex.id, { documentHash })} messages={m} />
            <Button type="button" variant="outline" className="min-h-11 justify-self-start" onClick={() => setAnnexes((previous) => previous.filter((item) => item.id !== annex.id))}>{m.removeAnnex} {index + 1}</Button>
          </fieldset>
        ))}
        {annexes.length < MAX_ANNEXES ? <Button type="button" variant="outline" className="min-h-11 justify-self-start" onClick={() => setAnnexes((previous) => [...previous, { id: crypto.randomUUID(), titleFr: "", titleAr: "", documentHash: "" }])}>{m.addAnnex}</Button> : null}
      </fieldset>

      <Failure state={state} messages={m} />
      <Button type="submit" disabled={pending || !key} className="min-h-11 w-full sm:w-auto sm:justify-self-start">{pending ? m.sending : m.send}</Button>
    </form>
  );
}

/** L'auteur peut retirer ; l'autre partie accepte ou refuse exactement le contenu affiché. */
export function DecisionForm({ target, proposalId, contentHash, mode, canAccept, messages: m }: { target: FormTarget; proposalId: string; contentHash: string; mode: "withdraw" | "answer"; canAccept: boolean; messages: ConditionsMessages }) {
  const { key, state, pending, submit } = useCommand(decideConditions, target.organizationId, "decide");
  const [decision, setDecision] = useState<"" | "ACCEPT" | "REJECT">("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const answers = canAccept ? (["ACCEPT", "REJECT"] as const) : (["REJECT"] as const);
  return (
    <form method="post" onSubmit={submit} className="grid gap-4 rounded-xl border p-4">
      <Hidden values={{ proposalId, contentHash, idempotencyKey: key, ...(mode === "withdraw" ? { decision: "WITHDRAW" } : {}) }} />
      {mode === "answer" ? (
        <fieldset className="grid gap-1">
          <legend className="font-semibold">{m.answer}</legend>
          {answers.map((answer) => (
            <label key={answer} className="flex min-h-11 items-center gap-3">
              <input type="radio" name="decision" value={answer} required className="size-5 shrink-0" checked={decision === answer} onChange={() => setDecision(answer)} />
              <span>{answer === "ACCEPT" ? m.accept : m.reject}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <Field label={m.reason}><textarea name="reason" required minLength={3} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} className={area} dir="auto" /></Field>
      {decision === "ACCEPT" ? (
        <label className="flex items-start gap-3"><input type="checkbox" name="confirmed" value="yes" required className="mt-1 size-5 shrink-0" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>{m.confirm}</span></label>
      ) : null}
      <Failure state={state} messages={m} />
      <Button type="submit" variant={mode === "withdraw" ? "outline" : "default"} disabled={pending || !key} className="min-h-11 w-full sm:w-auto sm:justify-self-start">{pending ? m.saving : mode === "withdraw" ? m.withdraw : m.respond}</Button>
    </form>
  );
}

export function StepForm({ target, obligationId, events, latestEvidence, messages: m }: { target: FormTarget; obligationId: string; events: ObligationEventType[]; latestEvidence: string | null; messages: ConditionsMessages }) {
  const { key, state, pending, submit } = useCommand(recordObligationStep, target.organizationId, "step");
  const [eventType, setEventType] = useState<ObligationEventType | "">("");
  const [reason, setReason] = useState("");
  const [fileHash, setFileHash] = useState("");
  // La page se recharge après chaque étape : un choix devenu impossible est oublié.
  const selected = eventType && events.includes(eventType) ? eventType : "";
  const source = selected ? evidenceSource(selected) : "NONE";
  return (
    <form method="post" onSubmit={submit} className="grid gap-4 border-t pt-4">
      <Hidden values={{ ...target, obligationId, idempotencyKey: key, evidenceHash: source === "FILE" ? fileHash : source === "LATEST" ? latestEvidence ?? "" : "" }} />
      <Field label={m.nextStep}>
        <select name="eventType" required value={selected} onChange={(event) => { setEventType(event.target.value as ObligationEventType | ""); setFileHash(""); }} className={control}>
          <option value="">{m.chooseStep}</option>
          {events.map((type) => <option key={type} value={type}>{m[`event${type}`]}</option>)}
        </select>
      </Field>
      {source === "FILE" ? <FileFingerprintField key={selected} label={m.evidenceFile} value={fileHash} onChange={setFileHash} messages={m} /> : null}
      {source === "LATEST" ? <p className="text-sm">{m.examinedEvidence}</p> : null}
      <Field label={m.reason}><textarea name="reason" required minLength={3} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} className={area} dir="auto" /></Field>
      <Failure state={state} messages={m} />
      <Button type="submit" disabled={pending || !key} className="min-h-11 w-full sm:w-auto sm:justify-self-start">{pending ? m.saving : m.record}</Button>
    </form>
  );
}
