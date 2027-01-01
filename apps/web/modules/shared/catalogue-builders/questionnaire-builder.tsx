"use client";
import { ClipboardList } from "lucide-react";
import { useWizard,WizardActions,WizardProgress,WizardStep } from "@/modules/shared/ui/wizard";

import { useActionState,useId } from "react";
import { Button } from "@/modules/shared/ui/button";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { Input } from "@/modules/shared/ui/input";
import { Label } from "@/modules/shared/ui/label";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { createQuestionnaireAction,type QuestionnaireActionState } from "@/modules/admin/screens/catalogue/actions";
import type { BuilderMessages } from "./messages";
import { usePersistentCommandIdentity } from "./use-command-identity";

const initialState: QuestionnaireActionState = { status: "idle" };
const audiences = ["CLIENT", "PROVIDER", "FRANCHISE", "INTERNAL"] as const;

export function QuestionnaireBuilder({
  locale,
  library,
  messages,
  commandIdentity,
}: {
  locale: Locale;
  library: { id: string; code: string; currentReleaseId: string | null };
  messages: BuilderMessages;
  commandIdentity: { idempotencyKey: string; correlationId: string };
}) {
  const [state, action, pending] = useActionState(createQuestionnaireAction, initialState);
  const prefix = useId();
  const [idempotencyRef, correlationRef, prepare] = usePersistentCommandIdentity("CREATE_QUESTIONNAIRE", state.status === "success", commandIdentity);
  const wizard = useWizard(3),
    wizardLabels = {
      stepsLabel: locale === "ar" ? "خطوات الاستمارة" : "Étapes du formulaire",
      stepOf: locale === "ar" ? "الخطوة {current} من {total}" : "Étape {current} sur {total}",
      previous: locale === "ar" ? "السابق" : "Précédent",
      next: locale === "ar" ? "التالي" : "Suivant",
    },
    wizardTitles = locale === "ar" ? ["الاستمارة", "القسم الأول", "التحقق"] : ["Questionnaire", "Première section", "Validation"];
  const error = state.status === "error" ? messages.errors[state.reason === "VALIDATION" ? "validation" : (state.reason.toLowerCase() as "unauthenticated" | "forbidden" | "unavailable")] : null;
  return (
    <section className="client-card" aria-labelledby={`${prefix}-title`}>
      <WorkspaceHeading id={`${prefix}-title`} Icon={ClipboardList} title={messages.formTitle} detail={messages.formDescription} />
          <form action={action} onSubmitCapture={prepare} aria-describedby={`${prefix}-status`} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="libraryId" value={library.id} />
            <input type="hidden" name="catalogReleaseId" value={library.currentReleaseId ?? ""} />
            <input ref={idempotencyRef} type="hidden" name="idempotencyKey" defaultValue={commandIdentity.idempotencyKey} />
            <input ref={correlationRef} type="hidden" name="correlationId" defaultValue={commandIdentity.correlationId} />
            <div className="client-access-note ws-form__wide">
              <span className="font-medium">{locale === "ar" ? "الإصدار النشط للدليل" : "Publication catalogue active"}</span>
              <span className="ms-2 text-muted-foreground">{library.currentReleaseId ? messages.entityStatuses.PUBLISHED : messages.unavailable}</span>
            </div>
            <div className="ws-form__wide">
              <WizardProgress labels={wizardLabels} titles={wizardTitles} step={wizard.step} onSelect={wizard.goTo} />
            </div>
            <WizardStep index={0} step={wizard.step} title={wizardTitles[0]} className="ws-form ws-form__wide">
              <Field id={`${prefix}-code`} label={messages.formCode}>
                <Input id={`${prefix}-code`} name="code" required pattern="[A-Z][A-Z0-9_-]{1,79}" dir="ltr" className="min-h-11 font-mono" />
              </Field>
              <Field id={`${prefix}-title-fr`} label={messages.titleFr}>
                <Input id={`${prefix}-title-fr`} name="titleFr" required maxLength={240} dir="ltr" className="min-h-11" />
              </Field>
              <Field id={`${prefix}-title-ar`} label={messages.titleAr}>
                <Input id={`${prefix}-title-ar`} name="titleAr" required maxLength={240} dir="rtl" lang="ar" className="min-h-11" />
              </Field>
              <Field id={`${prefix}-description-fr`} label={messages.descriptionFr}>
                <Textarea id={`${prefix}-description-fr`} name="descriptionFr" required maxLength={4000} dir="ltr" />
              </Field>
              <Field id={`${prefix}-description-ar`} label={messages.descriptionAr}>
                <Textarea id={`${prefix}-description-ar`} name="descriptionAr" required maxLength={4000} dir="rtl" lang="ar" />
              </Field>
              <Field id={`${prefix}-audience`} label={messages.audience}>
                <select id={`${prefix}-audience`} name="audience">
                  {audiences.map((value) => (
                    <option key={value} value={value}>
                      {messages.audiences[value]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id={`${prefix}-sensitive`} label={messages.formSensitive}>
                <select id={`${prefix}-sensitive`} name="sensitive">
                  <option value="no">{messages.approvalNo}</option>
                  <option value="yes">{messages.approvalYes}</option>
                </select>
              </Field>
              <Field id={`${prefix}-engine`} label={messages.engineVersion}>
                <Input id={`${prefix}-engine`} name="engineVersion" required defaultValue="1.0.0" dir="ltr" className="min-h-11 font-mono" />
              </Field>
              <Field id={`${prefix}-policy`} label={messages.policyVersion}>
                <Input id={`${prefix}-policy`} name="policyVersion" required defaultValue="P06-1" dir="ltr" className="min-h-11 font-mono" />
              </Field>
            </WizardStep>
            <WizardStep index={1} step={wizard.step} title={wizardTitles[1]} className="ws-form ws-form__wide">
              <Field id={`${prefix}-section-key`} label={messages.sectionKey}>
                <Input id={`${prefix}-section-key`} name="sectionKey" required pattern="[A-Z][A-Z0-9_-]{1,79}" dir="ltr" className="min-h-11 font-mono" />
              </Field>
              <Field id={`${prefix}-section-fr`} label={messages.sectionLabelFr}>
                <Input id={`${prefix}-section-fr`} name="sectionLabelFr" required maxLength={240} dir="ltr" className="min-h-11" />
              </Field>
              <Field id={`${prefix}-section-ar`} label={messages.sectionLabelAr}>
                <Input id={`${prefix}-section-ar`} name="sectionLabelAr" required maxLength={240} dir="rtl" lang="ar" className="min-h-11" />
              </Field>
              <Field id={`${prefix}-help-fr`} label={messages.sectionHelpFr}>
                <Textarea id={`${prefix}-help-fr`} name="sectionHelpFr" maxLength={2000} dir="ltr" />
              </Field>
              <Field id={`${prefix}-help-ar`} label={messages.sectionHelpAr}>
                <Textarea id={`${prefix}-help-ar`} name="sectionHelpAr" maxLength={2000} dir="rtl" lang="ar" />
              </Field>
            </WizardStep>
            <WizardStep index={2} step={wizard.step} title={wizardTitles[2]} className="ws-form ws-form__wide">
              <Field id={`${prefix}-reason`} label={messages.changeReason}>
                <Input id={`${prefix}-reason`} name="changeReason" required minLength={3} maxLength={500} className="min-h-11" />
              </Field>
              <label className="ws-check ws-form__wide">
                <input className="mt-0.5 size-5" type="checkbox" name="confirmed" value="yes" required />
                <span>{messages.confirmForm}</span>
              </label>
            </WizardStep>
            <div className="ws-form__wide client-stack">
              <WizardActions labels={wizardLabels} step={wizard.step} total={3} onGo={wizard.goTo}>
                <Button type="submit" disabled={pending || !library.currentReleaseId} className="min-h-11 w-full sm:w-auto">
                  {pending ? messages.creatingForm : messages.createForm}
                </Button>
              </WizardActions>
              <div id={`${prefix}-status`} role={error ? "alert" : "status"} aria-live="polite" className={error ? "min-h-6 text-sm text-destructive" : "min-h-6 text-sm text-primary"}>
                {error ?? (state.status === "success" ? <>{messages.formCreated}</> : null)}
              </div>
            </div>
          </form>
    </section>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="ws-field">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
