"use client";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { ChooseDecisionOption } from "@/modules/shared/ui/choose-decision-option";
import { useActionState,useState } from "react";
import { actorRoleLabel } from "@/modules/admin/data/spaces/actor-presentation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { resolveCapabilityReview } from "./actions";
export function CapabilityResolutionForm({ locale, reviewId, roles }: { locale: Locale; reviewId: string; roles: string[] }) {
  const [state, action, pending] = useActionState(resolveCapabilityReview, { status: "idle" } as { status: "idle" | "success" | "error" });
  const ar = locale === "ar";
  const [resolution, setResolution] = useState("");
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="reviewId" value={reviewId} />
      <WorkspaceField id={`capability-${reviewId}-decision`} label={ar ? "قراركم" : "Votre décision"}>
        <select id={`capability-${reviewId}-decision`} name="resolution" required value={resolution} onChange={(event) => setResolution(event.target.value)}>
          <ChooseDecisionOption locale={locale} />
          <option value="CANONICAL_ROLE_APPLIED">{ar ? "تم منح الدور" : "Le rôle a été donné"}</option>
          <option value="REJECTED">{ar ? "رفض الطلب" : "Refuser la demande"}</option>
        </select>
      </WorkspaceField>
      {resolution === "CANONICAL_ROLE_APPLIED" ? (
        <WorkspaceField id={`capability-${reviewId}-role`} label={ar ? "الدور الممنوح" : "Rôle donné"}>
          <select id={`capability-${reviewId}-role`} name="canonicalRole" required defaultValue="">
            <option value="" disabled>
              {ar ? "اختاروا" : "Choisir"}
            </option>
            {roles.map((role) => (
              <option key={role} value={role}>
                {actorRoleLabel(role, locale)}
              </option>
            ))}
          </select>
        </WorkspaceField>
      ) : (
        <input type="hidden" name="canonicalRole" value="" />
      )}
      <WorkspaceField wide id={`capability-${reviewId}-reason`} label={ar ? "السبب" : "Motif"}>
        <textarea id={`capability-${reviewId}-reason`} name="reason" required minLength={3} maxLength={500} rows={2} />
      </WorkspaceField>
      <div className="ws-form__foot">
        <button type="submit" className="admin-primary-cta" disabled={pending}>
          {ar ? "تسجيل القرار" : "Enregistrer la décision"}
        </button>
        {state.status === "idle" ? null : (
          <p role={state.status === "error" ? "alert" : "status"}>
            {state.status === "error" ? (ar ? "لم يُسجل القرار. تحققوا من أن الدور ممنوح فعلاً ثم حاولوا مجدداً." : "La décision n’a pas été enregistrée. Vérifiez que le rôle est bien donné, puis réessayez.") : ar ? "تم تسجيل القرار." : "Décision enregistrée."}
          </p>
        )}
      </div>
    </form>
  );
}
