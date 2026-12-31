"use client";
import { useActionState,useId } from "react";
import { useRouter } from "next/navigation";
import { useOperationKey } from "./use-operation-key";
import { HardHat } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ProviderMissionDashboard } from "@/modules/provider/data/missions/model";
import { assignProviderMission,type DeliveryActionState } from "./actions";
export function MissionAssignmentForm({
  mission,
  options,
  locale,
}: {
  mission: ProviderMissionDashboard["missions"][number];
  options: NonNullable<ProviderMissionDashboard["technicianOptions"]>;
  locale: "fr" | "ar";
}) {
  const ar = locale === "ar",
    id = useId(),
    router = useRouter(),
    [key, renewKey] = useOperationKey();
  const [state, action, pending] = useActionState(
    async (previous: DeliveryActionState, form: FormData) => {
      const result = await assignProviderMission(previous, form);
      if (result.status === "success") {
        renewKey();
        router.refresh();
      }
      return result;
    },
    { status: "idle" } as DeliveryActionState,
  );
  return (
    <section className="client-card" aria-labelledby={`${id}-title`}>
      <WorkspaceHeading
        id={`${id}-title`}
        Icon={HardHat}
        tone="peach"
        title={ar ? "إسناد المهمة للفنيين" : "Techniciens de la mission"}
        detail={ar ? "يرى الفني المهام المسندة إليه فقط." : "Un technicien voit seulement les missions qui lui sont confiées."}
      />
      {options.length ? (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="missionId" value={mission.id} />
          <input type="hidden" name="idempotencyKey" value={key} />
          <label htmlFor={`${id}-user`} className="ws-field">
            <span>{ar ? "الفني" : "Technicien"}</span>
            <select id={`${id}-user`} name="userId" required>
              <option value="">{ar ? "اختيار فني" : "Choisir un technicien"}</option>
              {options.map((option) => (
                <option key={option.userId} value={option.userId}>
                  {option.displayName}
                  {mission.assignments?.some((a) => a.userId === option.userId) ? (ar ? " — مسندة" : " — affecté") : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="ws-field">
            <span>{ar ? "الإجراء" : "Action"}</span>
            <select name="assigned">
              <option value="true">{ar ? "إسناد" : "Affecter"}</option>
              <option value="false">{ar ? "إلغاء الإسناد" : "Révoquer l’affectation"}</option>
            </select>
          </label>
          <label className="ws-field ws-form__wide">
            <span>{ar ? "السبب" : "Motif"}</span>
            <textarea name="reason" rows={2} required minLength={3} maxLength={1000} />
          </label>
          <button type="submit" className="client-cta" disabled={pending || !key}>
            {ar ? "حفظ الإسناد" : "Enregistrer l’affectation"}
          </button>
          {state.status !== "idle" ? (
            <p role={state.status === "error" ? "alert" : "status"}>
              {state.status === "success"
                ? ar
                  ? "تم حفظ الإسناد."
                  : "Affectation enregistrée."
                : ar
                  ? "تعذر حفظ الإسناد. تحقق من صلاحياتك وأعد المحاولة."
                  : "Impossible d’enregistrer l’affectation. Vérifiez vos droits et réessayez."}
            </p>
          ) : null}
        </form>
      ) : (
        <p className="client-access-note">
          {ar ? "لا يوجد فني نشط في المؤسسة. أضف عضواً مخولاً في قسم الفريق أولاً." : "Aucun technicien actif dans cette organisation. Ajoutez d’abord un membre habilité depuis l’équipe."}
        </p>
      )}
    </section>
  );
}
