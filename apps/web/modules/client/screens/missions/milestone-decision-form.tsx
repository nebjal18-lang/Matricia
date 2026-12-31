"use client";

import { useActionState } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Textarea } from "@/modules/shared/ui/textarea";
import { StableIdempotencyField } from "@/modules/shared/ui/stable-idempotency-field";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ContractMissionDashboard } from "@/modules/shared/lib/contracts-missions/model";
import { decideMilestone,type MissionActionState } from "./actions";
import type { MissionMessages } from "./messages";

const idle: MissionActionState = { status: "idle" };

export function MilestoneDecisionForm({ milestone, locale, messages }: { milestone: ContractMissionDashboard["missions"][number]["milestones"][number]; locale: Locale; messages: MissionMessages }) {
  const [state, action, pending] = useActionState(decideMilestone, idle);
  if (milestone.status !== "SUBMITTED") return null;
  return (
    <form action={action} className="client-stack">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="milestoneId" value={milestone.id} />
      <input type="hidden" name="expectedRowVersion" value={milestone.rowVersion} />
      <StableIdempotencyField rotateToken={state.status === "success" ? state.status : undefined} />
      <div className="ws-field"><label htmlFor={`${milestone.id}-reason`}>{locale === "ar" ? "سبب القرار" : "Motif de la décision"}</label><Textarea id={`${milestone.id}-reason`} name="reason" required minLength={3} maxLength={1000} /></div>
      <div className="ws-actions">
        <Button name="decision" value="ACCEPTED" disabled={pending}>
          {locale === "ar" ? "قبول المرحلة" : "Accepter le jalon"}
        </Button>
        <Button name="decision" value="REJECTED" disabled={pending} variant="outline">
          {locale === "ar" ? "رفض المرحلة" : "Refuser le jalon"}
        </Button>
      </div>
      {state.status !== "idle" ? (
        <p role={state.status === "error" ? "alert" : "status"} className="client-access-note">
          {state.status === "success"
            ? messages.success
            : state.reason === "FORBIDDEN"
              ? messages.forbidden
              : state.reason === "CONFLICT"
                ? messages.conflict
                : state.reason === "VALIDATION"
                  ? messages.validation
                  : state.reason === "MILESTONE_NOT_READY"
                    ? messages.milestoneNotReady
                    : messages.failed}
        </p>
      ) : null}
    </form>
  );
}
