import { Flag } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ContractMissionDashboard } from "@/modules/shared/lib/contracts-missions/model";
import type { MissionMessages } from "./messages";
import { MilestoneDecisionForm } from "./milestone-decision-form";

export function MilestoneDecisions({ dashboard, locale, messages }: {
  dashboard: ContractMissionDashboard;
  locale: Locale;
  messages: MissionMessages;
}) {
  const submitted = dashboard.missions.filter(mission=>!mission.scopeReconciliationRequired).flatMap((mission) => mission.milestones.filter((milestone) => !milestone.retired&&milestone.status === "SUBMITTED"));
  if (submitted.length === 0) return null;
  return <section aria-labelledby="milestone-decisions-title" className="client-card">
    <WorkspaceHeading id="milestone-decisions-title" Icon={Flag} tone="coral" title={locale === "ar" ? "مراحل تنتظر قراركم" : "Jalons en attente de décision"} detail={locale === "ar" ? "اقبلوا المرحلة أو ارفضوها مع سبب." : "Acceptez l’étape, ou refusez-la avec un motif."} />
    <div className="ws-cards" data-wide="true">
      {submitted.map((milestone) => <article key={milestone.id}><h3>{milestone.title}</h3><MilestoneDecisionForm milestone={milestone} locale={locale} messages={messages}/></article>)}
    </div>
  </section>;
}
