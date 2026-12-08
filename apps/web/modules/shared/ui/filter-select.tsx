import type { ReactNode } from "react";

export type FilterOption = { value: string; label: string };
export type FilterOptionGroup = { id: string; label: string; options: readonly FilterOption[] };

export type FilterSelectProps = {
  /** Libellé accessible du filtre, affiché seulement pour les lecteurs d’écran. */
  label: string;
  name: string;
  /** Unique option « vide » : libellé de l’option sans sélection (ex. « Tous les statuts »). */
  placeholder: string;
  defaultValue?: string;
  options?: readonly FilterOption[];
  groups?: readonly FilterOptionGroup[];
  className?: string;
};

/**
 * Filtre `<select>` partagé. Le libellé accessible n’est jamais le texte de
 * l’option vide : cela évite l’affichage du même libellé en double.
 */
export function FilterSelect({ label, name, placeholder, defaultValue = "", options = [], groups = [], className }: FilterSelectProps): ReactNode {
  return (
    <label className={className}>
      <span className="sr-only">{label}</span>
      <select name={name} defaultValue={defaultValue}>
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
        {groups.map((group) => (
          <optgroup key={group.id} label={group.label}>
            {group.options.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
