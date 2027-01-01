"use client";

import { useState,type ReactNode } from "react";
import { Button } from "@/modules/shared/ui/button";

export type WizardLabels = {
  stepsLabel: string;
  /** Template with `{current}` and `{total}`. */
  stepOf: string;
  previous: string;
  next: string;
};

/**
 * Step state for a long form. Every step stays mounted (only hidden), so one submit sends all fields.
 * `jump` opens a given step when a new error arrives (identified by `key`), until the person navigates again.
 */
export function useWizard(total: number, jump?: { key: string | null; step: number | null }) {
  const [picked, setPicked] = useState<{ key: string | null; step: number }>({ key: null, step: 0 });
  const key = jump?.key ?? null;
  const raw = picked.key === key ? picked.step : jump?.step ?? picked.step;
  const step = Math.max(0, Math.min(total - 1, raw));
  const goTo = (next: number) => setPicked({ key, step: Math.max(0, Math.min(total - 1, next)) });
  return { step, goTo, isFirst: step === 0, isLast: step === total - 1 };
}

/** Progress bar: one button per step, the current one marked with `aria-current="step"`. */
export function WizardProgress({ labels, titles, step, onSelect }: { labels: WizardLabels; titles: readonly string[]; step: number; onSelect: (index: number) => void }) {
  return (
    <nav aria-label={labels.stepsLabel}>
      <p className="text-sm font-medium" aria-live="polite">
        {labels.stepOf.replace("{current}", String(step + 1)).replace("{total}", String(titles.length))} · {titles[step]}
      </p>
      <ol className="mt-2 flex gap-1.5" role="list">
        {titles.map((title, index) => (
          <li key={title} className="flex-1">
            <button
              type="button"
              onClick={() => onSelect(index)}
              aria-current={index === step ? "step" : undefined}
              className={`min-h-11 w-full border-t-8 pt-1.5 text-start text-sm ${index === step ? "border-primary font-semibold" : index < step ? "border-primary/50" : "border-muted text-muted-foreground"}`}
            >
              <span className="max-sm:sr-only">{title}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** A step body. Hidden steps stay in the DOM so their fields are still submitted. */
export function WizardStep({ index, step, title, children, className }: { index: number; step: number; title?: string; children: ReactNode; className?: string }) {
  return (
    <section hidden={index !== step} aria-label={title} className={className ?? "grid min-w-0 gap-4"}>
      {children}
    </section>
  );
}

/** Previous / Next, then `children` (the submit button) on the last step only. */
export function WizardActions({ labels, step, total, onGo, before, children }: { labels: WizardLabels; step: number; total: number; onGo: (index: number) => void; before?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-3">
      {before}
      {step > 0 ? <Button type="button" variant="outline" className="min-h-11" onClick={() => onGo(step - 1)}>{labels.previous}</Button> : null}
      {step < total - 1 ? <Button type="button" className="min-h-11" onClick={() => onGo(step + 1)}>{labels.next}</Button> : null}
      {step === total - 1 ? children : null}
    </div>
  );
}
