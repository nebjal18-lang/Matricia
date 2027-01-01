import { ClipboardCheck } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Detailed controls are opened for one record at a time: loading every record's controls behind a folded panel
 * made the whole list slow for nothing.
 */
export function RecordControlsPicker({
  locale,
  action,
  query,
  param,
  selected = "",
  options,
  title,
  detail,
  label,
  choose,
  submit,
}: {
  locale: Locale;
  action: string;
  query: string;
  param: string;
  /** The record already open, shown as the current choice. */
  selected?: string | undefined;
  options: readonly { id: string; name: string }[];
  title: string;
  detail: string;
  label: string;
  choose: string;
  submit: string;
}) {
  if (options.length === 0) return null;
  const kept = [...new URLSearchParams(query.replace(/^\?/u, ""))].filter(([key]) => key !== param);
  const sorted = [...options].sort((a, b) => a.name.localeCompare(b.name, locale));
  return (
    <section className="client-card client-stack" aria-labelledby={`${param}-controls-title`}>
      <WorkspaceHeading id={`${param}-controls-title`} Icon={ClipboardCheck} title={title} detail={detail} />
      <form method="get" action={action} className="admin-filters">
        {kept.map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={value} />
        ))}
        <label>
          {label}
          <select name={param} required defaultValue={sorted.some((item) => item.id === selected) ? selected : ""}>
            <option value="" disabled>
              {choose}
            </option>
            {sorted.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="admin-primary-cta">
          {submit}
        </button>
      </form>
    </section>
  );
}
