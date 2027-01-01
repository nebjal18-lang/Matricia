"use client";
import Link from "@/modules/shared/ui/intent-link";
import { useActionState,type ReactNode } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import type { Opportunity } from "@/modules/shared/lib/diagnostics-opportunities/model";
import { opportunityAction } from "./actions";
import { idle } from "./state";
import type { Messages } from "./messages";
export function OpportunityActions({ locale, runId, o, m, keys, organizationId }: { organizationId?: string; locale: "fr" | "ar"; runId: string; o: Opportunity; m: Messages; keys: string[] }) {
  const [a, act, pending] = useActionState(opportunityAction, idle);
  const readyForRfq = Boolean(o.serviceId) && Boolean(o.solutionLevel) && o.missingFields.length === 0;
  const actions =
    o.status === "DETECTED"
      ? ["ACCEPT", "DEFER", ...(readyForRfq ? ["REQUEST_RFQ"] : []), "CLOSE"]
      : o.status === "CLIENT_ACCEPTED"
        ? [...(readyForRfq ? ["REQUEST_RFQ"] : []), "CLOSE"]
        : o.status === "RFQ_READY"
          ? ["CLOSE"]
          : [];
  return (
    <div className="ws-actions">
      {!readyForRfq && ["DETECTED", "CLIENT_ACCEPTED"].includes(o.status) ? <p className="client-access-note">{m.completeRequired}</p> : null}
      {o.status === "RFQ_READY" ? (
        <Link
          href={`/${locale}/client/demandes/nouvelle?${new URLSearchParams({ opportunityId: o.id, ...(organizationId ? { organizationId } : {}) })}`}
          className="client-cta"
        >
          {m.continueRfq}
        </Link>
      ) : null}
      {actions.map((x, i) => (
        <ActionForm key={x} act={act} fold={x === "DEFER" ? m.defer : null}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="runId" value={runId} />
          <input type="hidden" name="opportunityId" value={o.id} />
          <input type="hidden" name="rowVersion" value={o.rowVersion} />
          <input type="hidden" name="idempotencyKey" value={keys[({ ACCEPT: 0, DEFER: 1, REQUEST_RFQ: 2, CLOSE: 3 } as Record<string, number>)[x] ?? i]} />
          <input type="hidden" name="action" value={x} />
          {x === "DEFER" ? (
            <label className="ws-field">
              {m.deferUntil}
              <Input name="deferredUntil" type="date" required />
            </label>
          ) : (
            <input type="hidden" name="deferredUntil" value="" />
          )}
          <Button variant={i === 0 && x !== "CLOSE" ? "default" : "outline"} disabled={pending}>
            {x === "ACCEPT" ? m.accept : x === "DEFER" ? m.defer : x === "REQUEST_RFQ" ? m.requestRfq : m.close}
          </Button>
        </ActionForm>
      ))}
      {a.status === "error" ? (
        <p role="alert" className="client-access-note">
          {a.reason === "VALIDATION" ? m.validation : m.error}
        </p>
      ) : null}
      {a.status === "success" ? (
        <p role="status" className="client-access-note">
          {m.success}
        </p>
      ) : null}
    </div>
  );
}

/** Postponing asks for a date: it stays folded so that the three direct actions read on one line. */
function ActionForm({ act, fold, children }: { act: (form: FormData) => void; fold: string | null; children: ReactNode }) {
  const form = <form action={act} className="client-stack">{children}</form>;
  return fold ? <details className="ws-more"><summary>{fold}</summary>{form}</details> : form;
}
