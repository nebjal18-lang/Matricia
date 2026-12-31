import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { SignedScopePendingNotice } from "@/modules/shared/ui/signed-scope-pending-notice";
import Link from "@/modules/shared/ui/intent-link";
import { BriefcaseBusiness,Calendar,CheckCircle2,FileSignature,FileText,FolderOpen,ListChecks } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ReactNode } from "react";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import type { ContractMissionDashboard } from "@/modules/shared/lib/contracts-missions/model";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

function formatDue(value: string | null, locale: Locale, fallback: string) {
  if (!value) return fallback;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return fallback;
  return casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", {
    dateStyle: "medium",
  }).format(new Date(parsed));
}

function isTerminalMilestone(status: string) {
  return status === "ACCEPTED" || status === "DONE" || status === "COMPLETED" || status === "CANCELLED";
}

function isAwaitingDeliverable(status: string) {
  return status === "SUBMITTED" || status === "PENDING_ACCEPTANCE" || status === "IN_REVIEW";
}

/** One mission: what waits for the client, where the work stands, then its deliverables. */
export function FollowBoard({ locale, query, mission, children }: { locale: Locale; query: string; mission: ContractMissionDashboard["missions"][number] | null; children?: ReactNode }) {
  const c = spaceCopy(locale),
    ar = locale === "ar";
  if (!mission) {
    return (
      <main className="client-page client-stack">
        <WorkspaceEmpty
          Icon={FolderOpen}
          title={ar ? "لا مهمة جارية" : "Aucune mission en cours"}
          detail={ar ? "تبدأ المهمة بعد اختيار عرض وتوقيع العقد." : "Une mission commence après le choix d’un devis et la signature du contrat."}
        >
          <Link href={`/${locale}/client/demandes${query}`} className="client-cta">
            {ar ? "فتح طلباتي" : "Ouvrir mes demandes"}
          </Link>
        </WorkspaceEmpty>
        {children}
      </main>
    );
  }
  const milestones = mission.milestones;
  const done = milestones.filter((item) => isTerminalMilestone(item.status));
  const openMilestones = milestones.filter((item) => !isTerminalMilestone(item.status));
  const awaiting = mission.deliverables.filter((item) => isAwaitingDeliverable(item.status));
  const next = openMilestones[0];
  const jalonsHref = `/${locale}/client/missions/${mission.id}/jalons${query}`;
  const contractHref = `/${locale}/client/contrats${query}#contrat-${mission.contractId}`;
  const amendmentWaits = mission.signedScopePending === true;
  return (
    <main className="client-page client-stack">
      <SignedScopePendingNotice pending={mission.signedScopePending} locale={locale} audience="client" contractId={mission.contractId} query={query} />
      <WorkspaceFigures
        title={c.misTitle}
        items={[
          { id: "status", label: ar ? "حالة المهمة" : "État de la mission", value: workflowStatusLabel(mission.status, locale), tone: "mint", Icon: BriefcaseBusiness },
          {
            id: "steps",
            label: ar ? "مراحل منجزة" : "Jalons terminés",
            value: (
              <bdi dir="ltr">
                {done.length} / {milestones.length}
              </bdi>
            ),
            tone: "violet",
            Icon: ListChecks,
            href: jalonsHref,
          },
          {
            id: "next",
            label: ar ? "الموعد القادم" : "Prochaine échéance",
            value: next ? formatDue(next.dueAt, locale, c.comingSoon) : ar ? "لا موعد" : "Aucune",
            ...(next ? { note: next.title } : {}),
            tone: "peach",
            Icon: Calendar,
          },
          { id: "review", label: ar ? "تسليمات للفحص" : "Livrables à examiner", value: <bdi>{awaiting.length}</bdi>, tone: awaiting.length ? "coral" : "mint", Icon: FileText, href: jalonsHref },
        ]}
      />
      <section className="client-card" aria-labelledby="mission-now-title">
        <WorkspaceHeading
          id="mission-now-title"
          Icon={awaiting.length ? FileText : amendmentWaits ? FileSignature : CheckCircle2}
          tone={awaiting.length || amendmentWaits ? "coral" : "mint"}
          title={c.treatNow}
          detail={
            awaiting.length
              ? ar ? "سلم المقاول العمل: افحصوه ثم اقبلوه أو اطلبوا تصحيحا." : "Le prestataire a livré : examinez, puis acceptez ou demandez une correction."
              : amendmentWaits
                ? ar ? "تنتظر مواعيد الملحق أن تحضروا التزاماته." : "Les échéances de l’avenant attendent que vous prépariez ses obligations."
                : ar ? "لا شيء ينتظركم. نخبركم عند التسليم القادم." : "Rien ne vous attend. Nous vous prévenons au prochain livrable."
          }
        >
          {amendmentWaits ? (
            <Link href={contractHref} className={awaiting.length ? "client-ghost-link" : "client-cta"}>
              {ar ? "تحضير التزامات الملحق" : "Préparer les obligations de l’avenant"}
            </Link>
          ) : null}
          <Link href={jalonsHref} className={awaiting.length ? "client-cta" : "client-ghost-link"}>
            {awaiting.length ? (ar ? "فحص التسليم" : "Examiner le livrable") : ar ? "عرض المراحل" : "Voir les jalons"}
          </Link>
        </WorkspaceHeading>
        {awaiting.length ? (
          <ul className="client-feed">
            {awaiting.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.label}</strong>
                </span>
                <span className="client-status-chip" data-tone="sky">
                  {c.awaiting}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      <section className="client-card" aria-labelledby="mission-steps-title">
        <WorkspaceHeading id="mission-steps-title" Icon={ListChecks} title={ar ? "مسار المهمة" : "Avancement"} {...(milestones.length ? {} : { detail: c.emptyBoard })} />
        {milestones.length ? (
          <ol className="ws-timeline">
            {milestones.map((item) => {
              const state = isTerminalMilestone(item.status) ? "done" : item.id === next?.id ? "current" : "todo";
              return (
                <li key={item.id} data-state={state}>
                  <strong>{item.title}</strong>
                  <small>{state === "done" ? (ar ? "مكتمل" : "Terminé") : `${state === "current" ? `${c.inProgress} · ` : ""}${formatDue(item.dueAt, locale, c.comingSoon)}`}</small>
                </li>
              );
            })}
          </ol>
        ) : null}
      </section>
      <section className="client-card" aria-labelledby="mission-links-title">
        <WorkspaceHeading
          id="mission-links-title"
          Icon={FolderOpen}
          tone="peach"
          title={ar ? "ملف المهمة" : "Le dossier de la mission"}
          detail={ar ? "العقد والوثائق والرسائل المتعلقة بها." : "Son contrat, ses documents et ses messages."}
        >
          <Link href={`/${locale}/client/contrats${query}#contrat-${mission.contractId}`} className="client-ghost-link">
            {ar ? "العقد" : "Le contrat"}
          </Link>
          <Link href={`/${locale}/client/documents${query}`} className="client-ghost-link">
            {ar ? "الوثائق" : "Les documents"}
          </Link>
          <Link href={`/${locale}/messagerie${query}`} className="client-ghost-link">
            {ar ? "الرسائل" : "Les messages"}
          </Link>
        </WorkspaceHeading>
      </section>
      {children}
    </main>
  );
}
