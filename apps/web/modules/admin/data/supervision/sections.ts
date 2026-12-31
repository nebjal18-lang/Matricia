import type { AdminSpaceId } from "@/modules/admin/data/spaces/admin-nav";
import type { AdminSupervisionDashboard } from "./types";

/** The parts of the supervision read. `list_admin_supervision_sections_v1` refuses any other name. */
export const SUPERVISION_SECTIONS = [
  "organizations", "requests", "quotes", "missions", "diagnostics", "matching", "contracts", "amendments",
  "documents", "messages", "exceptions", "templates", "work_enrichment", "notifications", "milestones",
] as const;
export type SupervisionSection = (typeof SUPERVISION_SECTIONS)[number];

/** What each queue shows: its rows, the names those rows quote, and its figures. Dossier views read everything. */
export const SPACE_LIST_SECTIONS: Partial<Record<AdminSpaceId, readonly SupervisionSection[]>> = {
  diagnostics: ["diagnostics"],
  demandes: ["requests"],
  matching: ["matching", "requests"],
  devis: ["quotes", "requests"],
  contrats: ["contracts"],
  avenants: ["amendments", "contracts"],
  missions: ["missions", "milestones", "contracts"],
  jalons: ["milestones", "missions"],
  documents: ["documents"],
  messagerie: ["messages", "notifications"],
};

/** The section a queue lists: its rows carry their linked dossiers. */
export const SPACE_LINKED_SECTION: Partial<Record<AdminSpaceId, SupervisionSection>> = {
  demandes: "requests", matching: "matching", devis: "quotes", contrats: "contracts", avenants: "amendments", missions: "missions", jalons: "milestones", messagerie: "messages",
};

/**
 * A page must never take « not read » for « none ». Outside production, reading a section that was not asked for
 * stops the page and names it; in production it is reported and stays empty.
 */
export function guardUnreadSections(value: AdminSupervisionDashboard, read: readonly SupervisionSection[]): AdminSupervisionDashboard {
  const guarded = { ...value };
  for (const section of SUPERVISION_SECTIONS) {
    if (read.includes(section)) continue;
    const empty = value[section];
    Object.defineProperty(guarded, section, {
      enumerable: false,
      get() {
        const message = `Supervision section read without being asked for: ${section}`;
        if (process.env.NODE_ENV !== "production") throw new Error(message);
        console.error(message);
        return empty;
      },
    });
  }
  return guarded;
}
