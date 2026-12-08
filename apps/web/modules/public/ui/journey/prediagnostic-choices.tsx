"use client";

import { Building2, Factory, Monitor, MoreHorizontal, ShoppingCart } from "lucide-react";
import styles from "./diagnostic-premium.module.css";

export type ChoiceValue = string | string[];
export type Choice = { id: string; label: string; description?: string };

/** Answer choices of the prediagnostic: a radio group (arrow keys move the choice) or a multiple-choice group. */
export function Choices({ label, choices, value, multi, icons = false, onChange }: { label: string; choices: readonly Choice[]; value: ChoiceValue | undefined; multi: boolean; icons?: boolean; onChange: (value: ChoiceValue) => void }) {
  const selected = Array.isArray(value) ? value : value ? [value] : [];
  const sectorIcons = [Factory, ShoppingCart, Monitor, Building2, MoreHorizontal];
  return (
    <div className={styles.choices} role={multi ? "group" : "radiogroup"} aria-label={label}>
      {choices.map((choice, index) => {
        const checked = selected.includes(choice.id);
        const Icon = icons ? sectorIcons[index] ?? MoreHorizontal : null;
        return (
          <button
            key={choice.id}
            type="button"
            role={multi ? undefined : "radio"}
            aria-pressed={multi ? checked : undefined}
            aria-checked={multi ? undefined : checked}
            tabIndex={multi || checked || !selected.length && index === 0 ? 0 : -1}
            className={checked ? `${styles.choice} ${styles.choiceSelected}` : styles.choice}
            data-choice={choice.id}
            onKeyDown={(event) => {
              if (multi || !["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const direction = event.key === "Home" ? -index : event.key === "End" ? choices.length - 1 - index : ["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1;
              const nextIndex = (index + direction + choices.length) % choices.length;
              onChange(choices[nextIndex]!.id);
              event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("[role=radio]")[nextIndex]?.focus();
            }}
            onClick={() => multi ? onChange(checked ? selected.filter((item) => item !== choice.id) : [...selected, choice.id]) : onChange(choice.id)}
          >
            {Icon ? (
              <span className={styles.choiceLabel}>
                <Icon className={styles.choiceIcon} aria-hidden="true" size={18} strokeWidth={1.8} />
                <span>{choice.label}</span>
              </span>
            ) : choice.description ? (
              <span className={styles.choiceLabel} style={{ flexDirection: "column", alignItems: "flex-start" }}>
                <span>{choice.label}</span>
                <small className={styles.questionHelp} style={{ margin: 0 }}>{choice.description}</small>
              </span>
            ) : (
              <span>{choice.label}</span>
            )}
            <span className={styles.choiceRadio} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
