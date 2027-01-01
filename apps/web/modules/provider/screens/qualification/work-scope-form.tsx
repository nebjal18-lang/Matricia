"use client";
import { useActionState,useEffect,useState } from "react";
import { useRouter } from "next/navigation";
import { declareProviderWorkScope,type ProviderActionState } from "./actions";
import { Ruler } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { ProviderDashboard } from "@/modules/provider/data/qualification/model";
export function WorkScopeForm({ dashboard, locale, idempotencyKey }: { dashboard: ProviderDashboard; locale: "fr" | "ar"; idempotencyKey: string }) {
  const [state, action, pending] = useActionState(declareProviderWorkScope, { status: "idle" } as ProviderActionState),
    router = useRouter(),
    [key, setKey] = useState(idempotencyKey),
    ar = locale === "ar",
    scope = dashboard.workScope;
  useEffect(() => {
    if (state.status !== "success") return;
    const timer = setTimeout(() => {
      setKey(crypto.randomUUID());
      router.refresh();
    }, 0);
    return () => clearTimeout(timer);
  }, [state.status, router]);
  return (
    <section className="ws-panel" aria-labelledby="provider-scope-title">
      <WorkspaceHeading
        id="provider-scope-title"
        Icon={Ruler}
        tone="coral"
        title={ar ? "نطاق المهام المصرّح به" : "Périmètre des missions déclaré"}
        detail={ar ? "تساعد هذه المعلومات الفريق في مراجعة التأهيل. لا تمنح التصريحات موافقة تلقائية." : "Ces informations aident l’équipe à examiner la qualification. Une déclaration ne donne aucune approbation automatique."}
      />
      <fieldset className="contents" disabled={dashboard.canManage === false}>
        <form action={action} className="ws-form">
          <input type="hidden" name="organizationId" value={dashboard.organizationId} />
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="expectedVersion" value={scope?.version ?? 0} />
          <input type="hidden" name="idempotencyKey" value={key} />
          <WorkspaceField id="provider-scope-radius" label={ar ? "نطاق التدخل المعتاد بالكيلومتر (اختياري)" : "Rayon habituel d’intervention en km (facultatif)"} wide>
            <Input id="provider-scope-radius" type="number" name="radiusKm" min={0} step={1} defaultValue={scope?.radiusKm ?? ""} dir="ltr" />
          </WorkspaceField>
          <WorkspaceField id="provider-scope-size" label={ar ? "حجم المهام التي يمكنكم تنفيذها" : "Taille des missions que vous pouvez prendre en charge"} wide>
            <Textarea id="provider-scope-size" name="missionSizeSummary" required minLength={3} maxLength={1000} rows={3} defaultValue={scope?.missionSizeSummary ?? ""} />
          </WorkspaceField>
          <WorkspaceField id="provider-scope-reason" label={ar ? "سبب التصريح" : "Motif de cette déclaration"} wide>
            <Textarea id="provider-scope-reason" name="reason" required minLength={3} maxLength={500} rows={2} />
          </WorkspaceField>
          <div className="ws-form__foot">
            <Button disabled={pending} className="min-h-11">
              {ar ? "حفظ التصريح" : "Enregistrer la déclaration"}
            </Button>
            <p role={state.status === "error" ? "alert" : "status"} className="ws-form__status">
              {state.status === "success"
                ? ar
                  ? "تم الحفظ."
                  : "C’est enregistré."
                : state.status === "error"
                  ? ar
                    ? "تأكدوا من المدخلات وصلاحياتكم، أو حدّثوا الصفحة."
                    : "Vérifiez la saisie et vos droits, ou actualisez la page."
                  : ""}
            </p>
          </div>
        </form>
      </fieldset>
    </section>
  );
}
