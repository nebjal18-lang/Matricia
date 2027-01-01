"use client";
import { useActionState,useEffect,useState } from "react";
import { useRouter } from "next/navigation";
import { Route } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { Button } from "@/modules/shared/ui/button";
import { Textarea } from "@/modules/shared/ui/textarea";
import { interventionMode,interventionModeLabel,type InterventionMode } from "@/modules/provider/data/qualification/intervention-modes";
import { declareProviderInterventionModes,type ProviderActionState } from "./actions";
const idle: ProviderActionState = { status: "idle" };
export function InterventionForm({
  organizationId,
  current,
  version,
  locale,
  idempotencyKey,
}: {
  organizationId: string;
  current: readonly InterventionMode[];
  version: number;
  locale: "fr" | "ar";
  idempotencyKey: string;
}) {
  const router = useRouter(),
    [state, action, pending] = useActionState(declareProviderInterventionModes, idle),
    [key, setKey] = useState(idempotencyKey);
  useEffect(() => {
    if (state.status !== "success") return;
    const timer = window.setTimeout(() => {
      setKey(crypto.randomUUID());
      router.refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [state.status, router]);
  return (
    <section className="ws-panel" id="intervention" aria-labelledby="provider-intervention-title">
      <WorkspaceHeading
        id="provider-intervention-title"
        Icon={Route}
        title={locale === "ar" ? "كيفيات التدخل" : "Modalités d’intervention"}
        detail={locale === "ar" ? "اختاروا ما تقدمونه فعلا: عندما يفرض الطلب كيفية معينة، نعتمد على هذه القائمة." : "Cochez ce que vous proposez vraiment : quand une demande impose une modalité, nous utilisons cette liste."}
      />
      <form action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="organizationId" value={organizationId} />
        <input type="hidden" name="expectedVersion" value={version} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <fieldset className="ws-form__wide">
          <legend>{locale === "ar" ? "الكيفيات المقدمة" : "Modalités proposées"}</legend>
<div className="ws-check-grid">
          {interventionMode.options.map((mode) => (
            <label className="ws-check" key={mode}>
              <input type="checkbox" name="modes" value={mode} defaultChecked={current.includes(mode)} />
              <span>{interventionModeLabel(mode, locale)}</span>
            </label>
          ))}
</div>
        </fieldset>
        <WorkspaceField id="provider-intervention-reason" label={locale === "ar" ? "سبب التغيير" : "Motif du changement"} wide>
          <Textarea id="provider-intervention-reason" name="reason" required minLength={3} maxLength={500} rows={2} />
        </WorkspaceField>
        <div className="ws-form__foot">
        <Button disabled={pending} className="min-h-11">
          {pending ? (locale === "ar" ? "جارٍ الحفظ…" : "Enregistrement…") : locale === "ar" ? "حفظ الكيفيات" : "Enregistrer les modalités"}
        </Button>
        <p role={state.status === "error" ? "alert" : "status"} className="ws-form__status">
          {state.status === "success"
            ? locale === "ar"
              ? "تم الحفظ."
              : "C’est enregistré."
            : state.status === "error"
              ? locale === "ar"
                ? "تأكدوا من الاختيار، أو حدّثوا الصفحة إذا غيّره شخص آخر."
                : "Vérifiez vos choix, ou actualisez la page si quelqu’un d’autre les a modifiés."
              : ""}
        </p>
        </div>
      </form>
    </section>
  );
}
