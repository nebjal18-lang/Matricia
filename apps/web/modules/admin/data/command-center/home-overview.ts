import type { AdminWorkItem } from "./model";
import { summarizeAdminWork, type AdminWorkSummary } from "./view-model";

/** The reader loads this many open cases at most: a full page means there are more. */
export const ADMIN_WORK_PAGE_SIZE = 100;
const CARDS_SHOWN = 4;

export type AdminHomeWork = {
  summary: AdminWorkSummary;
  /** The most urgent cases, one of each kind before a second case of the same kind. */
  priorities: AdminWorkItem[];
  first: AdminWorkItem | null;
  truncated: boolean;
};

export function adminHomeWork(items: AdminWorkItem[], loaded: number, now: string): AdminHomeWork {
  const summary = summarizeAdminWork(items, now);
  const seen = new Set<string>();
  const [leading, others] = summary.ordered.reduce<[AdminWorkItem[], AdminWorkItem[]]>((groups, item) => {
    groups[seen.has(item.sourceKind) ? 1 : 0].push(item);
    seen.add(item.sourceKind);
    return groups;
  }, [[], []]);
  return {
    summary,
    priorities: [...leading, ...others].slice(0, CARDS_SHOWN),
    first: summary.ordered[0] ?? null,
    truncated: loaded >= ADMIN_WORK_PAGE_SIZE,
  };
}

/** A count read from a full page is a minimum, and is shown as one. */
export const countLabel = (value: number, truncated: boolean) => (truncated && value > 0 ? `${value}+` : String(value));
