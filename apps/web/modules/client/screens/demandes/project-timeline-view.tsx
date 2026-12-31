import { Route } from "lucide-react";
import Link from "@/modules/shared/ui/intent-link";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { projectTimeline, type RequestStatus } from "./project-timeline";

/** The project file header: six-stage timeline and the one thing to do next. */
export function ProjectTimelineCard({ status, locale, hrefs }: {
  status: RequestStatus;
  locale: Locale;
  hrefs: { complete: string; compare: string | null; contracts: string; missions: string; help: string };
}) {
  const timeline = projectTimeline(status, locale);
  const fr = locale === "fr";
  const target = timeline.next.target;
  const href = target === "compare" ? hrefs.compare : target ? hrefs[target] : null;
  return (
    <section className="client-card client-project-timeline" aria-labelledby="project-timeline-title">
      <WorkspaceHeading id="project-timeline-title" Icon={Route} title={fr ? "Où en est mon projet" : "أين وصل مشروعي"} />
      <ol className="client-project-stages">
        {timeline.stages.map((stage, index) => (
          <li key={stage.id} data-state={stage.state} aria-current={stage.state === "current" ? "step" : undefined}>
            <span className="client-project-stage-index" aria-hidden="true">{new Intl.NumberFormat(fr ? "fr-MA" : "ar-MA").format(index + 1)}</span>
            <span>{stage.title}</span>
            <span className="sr-only">{stage.state === "done" ? (fr ? " (fait)" : " (تم)") : stage.state === "current" ? (fr ? " (en cours)" : " (جارٍ)") : ""}</span>
          </li>
        ))}
      </ol>
      <p className="client-project-next" role="status">
        <strong>{fr ? "Prochaine étape : " : "الخطوة التالية: "}</strong>{timeline.next.text}
      </p>
      <div className="client-offer-actions">
        {href && timeline.next.label ? <Link href={href} className="client-cta inline-flex">{timeline.next.label}</Link> : null}
        <Link href={hrefs.help} className="client-text-link min-h-11">{fr ? "Signaler un problème" : "الإبلاغ عن مشكلة"}</Link>
      </div>
    </section>
  );
}
