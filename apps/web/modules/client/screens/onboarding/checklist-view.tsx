import Link from "next/link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ComplianceStep, ComplianceStepId } from "./checklist";
import type { ClientOnboardingMessages } from "./messages";

const TONE: Record<ComplianceStep["state"], string> = { done: "ok", current: "violet", todo: "neutral", attention: "warn" };

/** Ordered compliance steps with their state and, for the step to do now, a single link to its form. */
export function ComplianceChecklist({ organizationId, steps, hrefs, messages, locale }: {
  organizationId: string;
  steps: readonly ComplianceStep[];
  hrefs: Partial<Record<ComplianceStepId, string>>;
  messages: ClientOnboardingMessages;
  locale: Locale;
}) {
  const number = new Intl.NumberFormat(locale === "fr" ? "fr-MA" : "ar-MA");
  return (
    <section aria-labelledby={`checklist-${organizationId}`} className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
      <div>
        <h2 id={`checklist-${organizationId}`} className="text-lg font-semibold">{messages.checklistTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{messages.checklistLead}</p>
      </div>
      <ol className="grid gap-2">
        {steps.map((step, index) => {
          const copy = messages.checklistSteps[step.id];
          const href = hrefs[step.id];
          const actionable = (step.state === "current" || step.state === "attention") && href;
          return (
            <li key={step.id} aria-current={step.state === "current" ? "step" : undefined} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 text-sm">
              <span className="min-w-0 font-medium"><span aria-hidden="true">{number.format(index + 1)}. </span>{copy.title}</span>
              <span className="flex flex-wrap items-center gap-2">
                <span className="admin-status" data-tone={TONE[step.state]}>{messages.checklistStates[step.state]}</span>
                {actionable ? <Link href={href} className="inline-flex min-h-11 items-center rounded-md px-3 font-semibold text-primary underline-offset-4 hover:underline">{copy.action}</Link> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
