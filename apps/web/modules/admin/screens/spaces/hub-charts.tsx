import { AlertTriangle,CheckCircle2,CircleSlash,Folder,Link2,Timer,type LucideIcon } from "lucide-react";
import type { HubKpi } from "@/modules/admin/data/spaces/hub-metrics";
import { WorkspaceFigures,type WorkspaceTone } from "@/modules/shared/ui/workspace-figures";

const LOOK: Record<HubKpi["tone"], { tone: WorkspaceTone; Icon: LucideIcon }> = {
  violet: { tone: "violet", Icon: Folder },
  peach: { tone: "coral", Icon: AlertTriangle },
  mint: { tone: "mint", Icon: CheckCircle2 },
  amber: { tone: "peach", Icon: Timer },
  sky: { tone: "violet", Icon: Link2 },
  plum: { tone: "peach", Icon: CircleSlash },
};

export function HubKpiStrip({ kpis, label }: { kpis: HubKpi[]; label?: string }) {
  return <WorkspaceFigures title={label ?? "KPI"} items={kpis.map((kpi) => ({ id: kpi.id, label: kpi.label, value: <bdi dir="ltr">{kpi.value}</bdi>, ...LOOK[kpi.tone] }))} />;
}
