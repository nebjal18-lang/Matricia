import Link from "@/modules/shared/ui/intent-link";
import { ListChecks } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ComplianceStep,ComplianceStepId } from "./checklist";
import type { ClientOnboardingMessages } from "./messages";

const TONE: Record<ComplianceStep["state"], string> = { done: "mint", current: "violet", todo: "sky", attention: "coral" };

/** Ordered compliance steps with their state and, for the step to do now, a single link to its form. */
export function ComplianceChecklist({
  organizationId,
  steps,
  hrefs,
  messages,
  locale,
}: {
  organizationId: string;
  steps: readonly ComplianceStep[];
  hrefs: Partial<Record<ComplianceStepId, string>>;
  messages: ClientOnboardingMessages;
  locale: Locale;
}) {
  const number = new Intl.NumberFormat(locale === "fr" ? "fr-MA" : "ar-MA");
  return (
    <section aria-labelledby={`checklist-${organizationId}`} className="client-card">
      <WorkspaceHeading id={`checklist-${organizationId}`} Icon={ListChecks} title={messages.checklistTitle} detail={messages.checklistLead} />
      <ol className="client-feed">
        {steps.map((step, index) => {
          const copy = messages.checklistSteps[step.id];
          const href = hrefs[step.id];
          const actionable = (step.state === "current" || step.state === "attention") && href;
          return (
            <li key={step.id} aria-current={step.state === "current" ? "step" : undefined} >
              <span>
                <strong>
                <span aria-hidden="true">{number.format(index + 1)}. </span>
                {copy.title}</strong>
              </span>
              <span className="client-status-chip" data-tone={TONE[step.state]}>{messages.checklistStates[step.state]}</span>
              {actionable ? <Link href={href} className="client-cta">{copy.action}</Link> : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
