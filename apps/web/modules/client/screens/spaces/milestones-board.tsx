import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { BriefcaseBusiness,CheckCircle2,FileSignature,FileText,ListChecks,Stamp } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ReactNode } from "react";
import { canApplyClientSpaceDemo,demoClientSpaces } from "@/modules/client/data/spaces/demo";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { MilestoneDecisionForm } from "@/modules/client/screens/missions/milestone-decision-form";
import { DeliverableReceipt } from "@/modules/client/screens/missions/mission-panel";
import type { MissionMessages } from "@/modules/client/screens/missions/messages";
import type { ContractMissionDashboard } from "@/modules/shared/lib/contracts-missions/model";
import { AssistanceCue } from "@/modules/client/screens/diagnostics/assistance-cue";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";

function toneFor(state: "done" | "current" | "todo") {
  if (state === "done") return "mint" as const;
  if (state === "current") return "violet" as const;
  return "peach" as const;
}

function milestoneState(status: string): "done" | "current" | "todo" {
  if (status === "ACCEPTED" || status === "DONE" || status === "COMPLETED") return "done";
  if (status === "SUBMITTED" || status === "IN_REVIEW" || status === "IN_PROGRESS") return "current";
  return "todo";
}

function statusLabel(state: "done" | "current" | "todo", status: string, locale: Locale, c: ReturnType<typeof spaceCopy>) {
  if (state === "done") return locale === "ar" ? "مصادق" : "Validé";
  if (state === "current") {
    if (status === "SUBMITTED" || status === "IN_REVIEW") return locale === "ar" ? "قيد المراجعة" : "En revue";
    return c.inProgress;
  }
  return c.comingSoon;
}

function missionMastLabel(status: string | undefined, completedAt: string | null | undefined, locale: Locale, c: ReturnType<typeof spaceCopy>) {
  if (status === "COMPLETED" || completedAt) return locale === "ar" ? "مكتملة" : "Terminée";
  if (status === "CANCELLED") return locale === "ar" ? "ملغاة" : "Annulée";
  if (status === "SUSPENDED" || status === "ON_HOLD") return locale === "ar" ? "موقوفة" : "En pause";
  return c.inProgress;
}

function withJalonQuery(query: string, jalonId: string) {
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  params.set("jalonId", jalonId);
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

export function JalonsBoard({
  locale,
  query,
  mission,
  messages,
  assistanceHref,
  selectedJalonId,
  children,
}: {
  locale: Locale;
  query: string;
  mission: ContractMissionDashboard["missions"][number] | null;
  messages: MissionMessages;
  assistanceHref?: string;
  selectedJalonId?: string | null;
  children?: ReactNode;
}) {
  const c = spaceCopy(locale);
  const demo = demoClientSpaces(locale, query);
  const preferDemo = canApplyClientSpaceDemo() && (!mission || mission.milestones.length === 0);
  const jalons = preferDemo
    ? demo.jalons
    : (mission?.milestones ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        due: item.dueAt ? casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(item.dueAt)) : "—",
        status: item.status,
        state: milestoneState(item.status),
      }));
  const selected = (selectedJalonId ? jalons.find((item) => item.id === selectedJalonId) : null) ?? jalons.find((item) => item.state === "current") ?? jalons[0] ?? null;
  const selectedLive = mission?.milestones.find((item) => item.id === selected?.id) ?? null;
  const scopedDeliverables = preferDemo ? null : (mission?.deliverables ?? []).filter((item) => !selected?.id || item.milestoneId === selected.id || item.milestoneId === null);
  const files = preferDemo
    ? demo.jalonFiles
    : (scopedDeliverables ?? []).map((item) => ({
        id: item.id,
        title: item.label,
        file: item.label,
        kind: "file" as const,
        scan: item.proofScanStatus === "CLEAN" ? ("ok" as const) : item.proofScanStatus === "NONE" ? ("none" as const) : ("wait" as const),
        submitted: item.status === "SUBMITTED" || item.status === "ACCEPTED" || item.status === "REJECTED",
        href: `/${locale}/client/documents${query}`,
      }));
  const contractIsSigned = mission ? mission.contractSnapshot.signatures.length >= 2 : true;
  const submittedCount = preferDemo ? files.filter((file) => file.scan === "ok").length : files.filter((file) => "submitted" in file && file.submitted).length;
  const pendingReceipts = (scopedDeliverables ?? []).filter((item) => item.status === "SUBMITTED" && !item.retirement);
  const progressPct = files.length === 0 ? 0 : Math.round((submittedCount / files.length) * 100);
  const started = mission?.startedAt ? casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(mission.startedAt)) : "—";
  const selectedIndex = selected ? jalons.findIndex((item) => item.id === selected.id) + 1 : 0;
  const mastLabel = missionMastLabel(mission?.status, mission?.completedAt, locale, c);
  const mastTone = mission?.status === "COMPLETED" || mission?.completedAt ? "mint" : mission?.status === "CANCELLED" ? "peach" : "mint";

  const ar = locale === "ar";
  const doneCount = jalons.filter((item) => item.state === "done").length;
  const toDecide = Boolean(selectedLive && selectedLive.status === "SUBMITTED");

  return (
    <main className="client-page client-stack">
      <WorkspaceFigures title={c.jalonsTitle} items={[
        { id: "status", label: ar ? "حالة المهمة" : "État de la mission", value: mastLabel, ...(mission?.startedAt ? { note: ar ? `منذ ${started}` : `depuis le ${started}` } : {}), tone: mastTone, Icon: BriefcaseBusiness },
        { id: "steps", label: ar ? "مراحل مصادق عليها" : "Jalons validés", value: <bdi dir="ltr">{doneCount} / {jalons.length}</bdi>, tone: "violet", Icon: ListChecks },
        { id: "decide", label: ar ? "قرارات منتظرة منكم" : "Décisions attendues", value: <bdi>{jalons.filter((item) => item.status === "SUBMITTED").length}</bdi>, tone: jalons.some((item) => item.status === "SUBMITTED") ? "coral" : "mint", Icon: Stamp },
        { id: "contract", label: ar ? "العقد" : "Contrat", value: contractIsSigned ? c.contractSigned : c.contractUnsigned, tone: contractIsSigned ? "mint" : "peach", Icon: FileSignature, ...(mission ? { href: `/${locale}/client/contrats${query}#contrat-${mission.contractId}` } : {}) },
      ]} />
      <nav className="client-tabs" aria-label={c.jalonsTitle}>
        <HashAwareLink href="#jalons" aria-current="page">{c.tabJalons}</HashAwareLink>
        <Link href={mission ? `/${locale}/client/missions/${mission.id}${query}` : `/${locale}/client/missions${query}`}>{c.tabMission}</Link>
        <Link href={`/${locale}/client/documents${query}`}>{c.docsTab}</Link>
        <Link href={`/${locale}/messagerie${query}`}>{c.messagesTab}</Link>
      </nav>
      <section className="client-dispute-layout" id="jalons">
        <article className="client-card">
          <ol className="client-mediation client-jalon-rail">
            {jalons.map((item, index) => {
              const href = mission ? `/${locale}/client/missions/${mission.id}/jalons${withJalonQuery(query, item.id)}` : `#jalon-${item.id}`;
              const isSelected = selected?.id === item.id;
              const RailLink = href.startsWith("#") ? HashAwareLink : Link;
              return (
                <li key={item.id} data-state={item.state} data-selected={isSelected ? "true" : undefined}>
                  <RailLink href={href} aria-current={isSelected ? "true" : undefined} className="client-jalon-rail-link">
                    <span className="client-jalon-marker" aria-hidden>{item.state === "done" ? <CheckCircle2 className="size-4" /> : <span>{index + 1}</span>}</span>
                    <span>
                      <strong>{item.title}</strong>
                      <small>{statusLabel(item.state, item.status, locale, c)} · {item.due}</small>
                    </span>
                  </RailLink>
                </li>
              );
            })}
          </ol>
        </article>
        <div className="client-stack" id={selected ? `jalon-${selected.id}` : undefined}>
          {selected ? (
            <>
              <section className="client-card" aria-labelledby="milestone-title">
                <WorkspaceHeading id="milestone-title" Icon={ListChecks} title={`${ar ? `المرحلة ${selectedIndex}` : `Jalon ${selectedIndex}`} — ${selected.title}`} detail={`${c.dueOn} : ${selected.due}`}>
                  <span className="client-status-chip" data-tone={toneFor(selected.state)}>{statusLabel(selected.state, selected.status, locale, c)}</span>
                </WorkspaceHeading>
                {files.length ? (
                  <div className="client-jalon-progress">
                    <p>{ar ? `${submittedCount} من ${files.length} تسليمات` : `${submittedCount} sur ${files.length} livrables soumis`}</p>
                    <div className="client-jalon-progress-track" aria-hidden><span style={{ width: `${progressPct}%` }} /></div>
                    <strong><bdi dir="ltr">{progressPct} %</bdi></strong>
                  </div>
                ) : <p>{ar ? "لا تسليم بعد لهذه المرحلة." : "Aucun livrable pour ce jalon."}</p>}
              </section>
              {files.length ? (
                <section className="client-card" aria-labelledby="milestone-files-title">
                  <WorkspaceHeading id="milestone-files-title" Icon={FileText} tone="peach" title={ar ? "1. فحص التسليمات" : "1. Examiner les livrables"} detail={ar ? "افتحوا كل ملف، ثم أكدوا استلامه." : "Ouvrez chaque fichier, puis confirmez sa réception."} />
                  <ul className="client-feed">
                    {files.map((file) => {
                      const receipt = pendingReceipts.find((item) => item.id === file.id);
                      return (
                        <li key={file.id}>
                          <span><strong>{file.title}</strong>{receipt ? <DeliverableReceipt deliverable={receipt} locale={locale} m={messages} /> : null}</span>
                          <span className="client-status-chip" data-tone={file.scan === "ok" ? "mint" : "peach"}>{file.scan === "ok" ? c.scanOk : file.scan === "none" ? c.scanNone : c.scanWait}</span>
                          {file.scan === "none" ? null : <Link href={file.href} className="client-ghost-link">{c.open}</Link>}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}
              <section className="client-card" id="jalon-history" aria-labelledby="milestone-decision-title">
                <WorkspaceHeading id="milestone-decision-title" Icon={Stamp} tone={toDecide ? "coral" : "mint"} title={ar ? "2. اتخاذ القرار بشأن المرحلة" : "2. Décider du jalon"} detail={toDecide ? (ar ? "القبول يصادق على المرحلة. الرفض يعيدها إلى المقاول مع السبب." : "Accepter valide l’étape. Refuser la renvoie au prestataire avec votre motif.") : ar ? "لا يوجد قرار معلّق على هذا المعلم." : "Aucune décision en attente sur ce jalon."}>
                  <Link href={`/${locale}/messagerie${query}`} className="client-ghost-link">{ar ? "مراسلة المقاول" : "Écrire au sous-traitant"}</Link>
                </WorkspaceHeading>
                {toDecide && selectedLive ? <MilestoneDecisionForm milestone={selectedLive} locale={locale} messages={messages} /> : null}
              </section>
            </>
          ) : <WorkspaceEmpty Icon={ListChecks} title={messages.empty} />}
        </div>
      </section>
      {children}
      {assistanceHref ? <AssistanceCue locale={locale} href={assistanceHref} context="milestone" /> : null}
    </main>
  );
}
