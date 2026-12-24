import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "next/link";
import { CheckCircle2, FileText, Leaf, Shield, Users } from "lucide-react";
import type { ReactNode } from "react";
import { canApplyClientSpaceDemo, demoClientSpaces } from "@/modules/client/data/spaces/demo";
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
  organizationName,
  mission,
  messages,
  assistanceHref,
  selectedJalonId,
  children,
}: {
  locale: Locale;
  query: string;
  organizationName?: string | null;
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
  const selected =
    (selectedJalonId ? jalons.find((item) => item.id === selectedJalonId) : null)
    ?? jalons.find((item) => item.state === "current")
    ?? jalons[0]
    ?? null;
  const selectedLive = mission?.milestones.find((item) => item.id === selected?.id) ?? null;
  const scopedDeliverables = preferDemo
    ? null
    : (mission?.deliverables ?? []).filter((item) => !selected?.id || item.milestoneId === selected.id || item.milestoneId === null);
  const files = preferDemo
    ? demo.jalonFiles
    : (scopedDeliverables ?? []).map((item) => ({
        id: item.id,
        title: item.label,
        file: item.label,
        kind: "file" as const,
        scan: item.proofScanStatus === "CLEAN" ? "ok" as const : item.proofScanStatus === "NONE" ? "none" as const : "wait" as const,
        submitted: item.status === "SUBMITTED" || item.status === "ACCEPTED" || item.status === "REJECTED",
        href: `/${locale}/client/documents${query}`,
      }));
  const contractIsSigned = mission ? mission.contractSnapshot.signatures.length >= 2 : true;
  const submittedCount = preferDemo ? files.filter((file) => file.scan === "ok").length : files.filter((file) => "submitted" in file && file.submitted).length;
  const pendingReceipts = (scopedDeliverables ?? []).filter((item) => item.status === "SUBMITTED" && !item.retirement);
  const progressPct = files.length === 0 ? 0 : Math.round((submittedCount / files.length) * 100);
  const started = mission?.startedAt
    ? casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(mission.startedAt))
    : "—";
  const ended = mission?.completedAt
    ? casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(mission.completedAt))
    : "—";
  const selectedIndex = selected ? jalons.findIndex((item) => item.id === selected.id) + 1 : 0;
  const mastLabel = missionMastLabel(mission?.status, mission?.completedAt, locale, c);
  const mastTone = mission?.status === "COMPLETED" || mission?.completedAt ? "mint" : mission?.status === "CANCELLED" ? "peach" : "mint";

  return (
    <main className="client-page">
      <article className="client-card client-mission-mast">
        <div className="client-mission-mast-lead">
          <span className="client-feed-icon" data-tone="mint"><Leaf className="size-4" aria-hidden /></span>
          <div>
            <h2>{organizationName ?? (locale === "ar" ? "المهمة الجارية" : "Mission en cours")}</h2>
            <p>{c.misLead}</p>
          </div>
        </div>
        <div className="client-mission-mast-meta">
          <span className="client-status-chip" data-tone={mastTone}>{mastLabel}</span>
          <p dir="ltr">{started} → {ended}</p>
        </div>
        <div>
          <strong>{c.participants}</strong>
          <p className="client-mission-participants"><Users className="size-4" aria-hidden /> {c.yourCompany} · {c.matriciaTeam} · {c.partners}</p>
        </div>
        <div className="client-mission-mast-foot">
          <span className="client-status-chip" data-tone={contractIsSigned ? "mint" : "peach"}>{contractIsSigned ? c.contractSigned : c.contractUnsigned}</span>
          <span className="client-access-note"><Shield className="size-4" aria-hidden />{c.immutableVersion}</span>
          {mission ? <Link href={`/${locale}/client/missions/${mission.id}${query}`} className="client-text-link">{c.seeAmendment}</Link> : null}
        </div>
      </article>
      {assistanceHref ? <AssistanceCue locale={locale} href={assistanceHref} context="milestone" /> : null}
      <nav className="client-tabs" aria-label={c.jalonsTitle}>
        <HashAwareLink href="#jalons" aria-current="page">{c.tabJalons}</HashAwareLink>
        <Link href={mission ? `/${locale}/client/missions/${mission.id}${query}` : `/${locale}/client/missions${query}`}>{c.tabMission}</Link>
        <Link href={`/${locale}/client/documents${query}`}>{c.docsTab}</Link>
        <Link href={`/${locale}/messagerie${query}`}>{c.messagesTab}</Link>
        <HashAwareLink href="#jalon-history">{c.tabHistory}</HashAwareLink>
      </nav>
      <section className="client-dispute-layout" id="jalons">
        <article className="client-card">
          <ol className="client-mediation client-jalon-rail">
            {jalons.map((item, index) => {
              const href = mission
                ? `/${locale}/client/missions/${mission.id}/jalons${withJalonQuery(query, item.id)}`
                : `#jalon-${item.id}`;
              const isSelected = selected?.id === item.id;
              const RailLink = href.startsWith("#") ? HashAwareLink : Link;
              return (
                <li key={item.id} data-state={item.state} data-selected={isSelected ? "true" : undefined}>
                  <RailLink href={href} aria-current={isSelected ? "true" : undefined} className="client-jalon-rail-link">
                    <span className="client-jalon-marker" aria-hidden>
                      {item.state === "done" ? <CheckCircle2 className="size-4" /> : <span>{index + 1}</span>}
                    </span>
                    <span>
                      <strong>{locale === "ar" ? `المرحلة ${index + 1}` : `Jalon ${index + 1}`} — {item.title}</strong>
                      <small>{c.dueOn} : {item.due}</small>
                    </span>
                    <span className="client-status-chip" data-tone={toneFor(item.state)}>{statusLabel(item.state, item.status, locale, c)}</span>
                  </RailLink>
                </li>
              );
            })}
          </ol>
        </article>
        <article className="client-card" id={selected ? `jalon-${selected.id}` : undefined}>
          {selected ? (
            <>
              <header className="client-priority-head">
                <div>
                  <h2>{locale === "ar" ? `المرحلة ${selectedIndex}` : `Jalon ${selectedIndex}`} — {selected.title}</h2>
                  <p>{c.dueOn} : {selected.due}</p>
                </div>
                <span className="client-status-chip" data-tone={toneFor(selected.state)}>{statusLabel(selected.state, selected.status, locale, c)}</span>
              </header>
              <div className="client-jalon-progress" aria-label={locale === "ar" ? "تقدم التسليمات" : "Progression des livrables"}>
                <p>{locale === "ar" ? `${submittedCount} من ${files.length} تسليمات` : `${submittedCount} sur ${files.length} livrables soumis`}</p>
                <div className="client-jalon-progress-track"><span style={{ width: `${progressPct}%` }} /></div>
                <strong dir="ltr">{progressPct} %</strong>
              </div>
              <h3>{c.deliverablesOf}</h3>
              <div className="client-table-wrap" role="region" tabIndex={0} aria-label={locale === "ar" ? "جدول التسليمات" : "Tableau des livrables"}>
                <table className="client-space-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{c.docsTitle}</th>
                      <th>{locale === "ar" ? "ملف / إثبات" : "Fichier / preuve"}</th>
                      <th>{locale === "ar" ? "حالة الفحص" : "Statut de scan"}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {files.map((file, index) => (
                      <tr key={file.id}>
                        <td dir="ltr">{index + 1}</td>
                        <td><span className="client-doc-cell"><FileText className="size-4" aria-hidden />{file.title}</span></td>
                        <td>{file.file}</td>
                        <td><span className="client-status-chip" data-tone={file.scan === "ok" ? "mint" : "peach"}>{file.scan === "ok" ? c.scanOk : file.scan === "none" ? c.scanNone : c.scanWait}</span></td>
                        <td><Link href={file.href} className="client-text-link">{c.open}</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Link href={`/${locale}/client/documents${query}`} className="client-ghost-link client-add-file">{c.addFile}</Link>
              <div className="client-jalon-split">
                <div id="jalon-history" className="client-jalon-comments">
                  <h3>{c.commentsOnJalon}</h3>
                  {selectedLive ? <MilestoneDecisionForm milestone={selectedLive} locale={locale} messages={messages} /> : (
                    <p className="client-access-note">{c.jalonHistory}</p>
                  )}
                </div>
                <div className="client-jalon-history">
                  <h3>{c.jalonHistory}</h3>
                  <ol className="client-mediation">
                    <li data-state={contractIsSigned ? "done" : "current"}><span><strong>{contractIsSigned ? c.contractSigned : c.contractUnsigned}</strong><small>{started}</small></span></li>
                    <li data-state={selected.state === "done" ? "done" : "current"}><span><strong>{selected.title}</strong><small>{selected.due}</small></span></li>
                  </ol>
                </div>
              </div>
              <div className="client-jalon-actions">
                {pendingReceipts.map((deliverable) => (
                  <section key={deliverable.id} aria-labelledby={`receipt-${deliverable.id}`}>
                    <h3 id={`receipt-${deliverable.id}`}>{deliverable.label}</h3>
                    <DeliverableReceipt deliverable={deliverable} locale={locale} m={messages} />
                  </section>
                ))}
                {pendingReceipts.length === 0 && selectedLive && selectedLive.status === "SUBMITTED" ? (
                  <p className="client-access-note">{locale === "ar" ? "سجّلوا قراركم في النموذج أعلاه." : "Enregistrez votre décision dans le formulaire ci-dessus."}</p>
                ) : null}
                {pendingReceipts.length === 0 && !(selectedLive && selectedLive.status === "SUBMITTED") ? (
                  <p className="client-access-note">{locale === "ar" ? "لا يوجد قرار معلّق على هذا المعلم." : "Aucune décision en attente sur ce jalon."}</p>
                ) : null}
                <Link href={`/${locale}/messagerie${query}`} className="client-jalon-btn" data-tone="peach">{c.requestChanges}</Link>
              </div>
            </>
          ) : <p>{messages.empty}</p>}
        </article>
      </section>
      {children}
    </main>
  );
}
