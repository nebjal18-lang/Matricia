import Link from "@/modules/shared/ui/intent-link";
import { CircleAlert,FolderOpen,ShieldCheck } from "lucide-react";
import { adminV41Modules,type AdminV41Module,type AdminV41Overview } from "@/modules/admin/data/v41/model";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { getAdminV41Messages } from "./messages";

/** The screen where the matters counted for a subject are handled. */
export const moduleHref: Record<AdminV41Module, string> = {
  procurement: "finance",
  supplier_ap: "finance",
  own_payments: "facturation-clients",
  treasury: "finance",
  finops: "finance/rapprochements-couts",
  margins: "finance/offres",
  signature: "signatures",
  privacy: "confidentialite",
  third_parties: "confidentialite/inventaire",
  incidents: "operations",
  operations: "operations",
  contracts_disputes: "litiges",
  catalog_marketing: "catalogue/revues",
};

export function AdminV41OverviewPanel({ overview, selected, locale, m, proofs }: { overview: AdminV41Overview; selected: AdminV41Module; locale: "fr" | "ar"; m: ReturnType<typeof getAdminV41Messages>; proofs?: { approved: number; total: number } | undefined }) {
  const rows = adminV41Modules.map((key) => {
    const row = overview.modules.find((item) => item.key === key);
    if (!row) throw new Error("ADMIN_V41_MODULE_MISSING");
    return row;
  });
  // What must be handled comes first; the subject named by the address keeps its place but is marked.
  const sorted = [...rows].sort((a, b) => Number(b.exceptions > 0) - Number(a.exceptions > 0) || b.exceptions - a.exceptions);
  const blocked = rows.filter((row) => row.exceptions > 0).length;
  return (
    <>
      <WorkspaceFigures
        title={m.title}
        items={[
          { id: "blocked", label: m.toHandle, value: blocked, note: `${m.outOf} ${rows.length}`, tone: blocked ? "coral" : "mint", Icon: CircleAlert },
          { id: "open", label: m.open, value: rows.reduce((sum, row) => sum + row.open, 0), tone: "violet", Icon: FolderOpen },
          ...(proofs ? [{ id: "proofs", label: m.proofs, value: `${proofs.approved} / ${proofs.total}`, tone: "peach" as const, Icon: ShieldCheck }] : []),
        ]}
      />
      <section className="client-card" aria-labelledby="internal-subjects">
        <WorkspaceHeading id="internal-subjects" Icon={FolderOpen} title={m.subjects} detail={m.subjectsLead} />
        <div className="ws-cards">
          {sorted.map((row) => {
            const words = m.modules[row.key];
            return (
              <article key={row.key} className="client-card" aria-current={row.key === selected ? "true" : undefined}>
                <div className="ws-cards__head">
                  <h3>{words.name}</h3>
                  <span className="client-status-chip" data-tone={row.exceptions ? "coral" : "mint"}>{row.exceptions ? m.needsAction : m.fine}</span>
                </div>
                <dl className="ws-lines">
                  <div><dt>{words.open}</dt><dd>{row.open}</dd></div>
                  <div><dt>{words.exceptions}</dt><dd>{row.exceptions}</dd></div>
                </dl>
                <Link className="admin-soft-cta" href={`/${locale}/administration/${moduleHref[row.key]}`} aria-label={`${m.openPage} : ${words.name}`}>{m.openPage}</Link>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
