"use client";
import { Flag,ListChecks,PackageCheck } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";

import { useMissionAction } from "./use-mission-action";
import { Badge } from "@/modules/shared/ui/badge";
import { Button } from "@/modules/shared/ui/button";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderMissionDashboard } from "@/modules/provider/data/missions/model";
import { MissionAssignmentForm } from "./mission-assignment-form";
import { ObligationRetirementNotice,RetiredOperationalNotice } from "@/modules/shared/ui/obligation-retirement-notice";
import { ScopeReconciliationNotice } from "@/modules/shared/ui/scope-reconciliation-notice";
import { DeliveryForm } from "./delivery-form";
import { completeProviderChecklistItem,submitProviderMilestone } from "./actions";
import { missionProofTypeLabel,type ProviderMissionMessages } from "./messages";
/** Work of the mission: milestones, checklist, deliverables. The mission page shows title, status and amount above. */
export function MissionsPanel({ dashboard, locale, messages: m }: { dashboard: ProviderMissionDashboard; locale: Locale; messages: ProviderMissionMessages }) {
  if (dashboard.missions.length === 0)
    return (
      <p role="status" className="client-card">
        {m.empty}
      </p>
    );
  return (
    <section aria-labelledby="missions-heading" className="space-y-5">
      <h2 id="missions-heading" className="sr-only">
        {m.missions}
      </h2>
      {dashboard.missions.map((mission) => (
        <article key={mission.id} className="client-stack">
          <ScopeReconciliationNotice required={mission.scopeReconciliationRequired ?? false} locale={locale} />
          <div className="ws-pair">
            <section id="jalons" className="client-card" aria-labelledby={`milestones-${mission.id}`}>
              <WorkspaceHeading id={`milestones-${mission.id}`} Icon={Flag} tone="violet" title={m.milestones} detail={locale === "ar" ? "المراحل المتفق عليها في العقد." : "Les étapes prévues au contrat."} />
              {mission.milestones.length === 0 ? <p role="status">{locale === "ar" ? "لم تُفتح أي مرحلة بعد." : "Aucun jalon n’est encore ouvert."}</p> : null}
              <ol className="ws-cards" data-wide="true">
                {mission.milestones.map((item) => (
                  <li key={item.id}>
                    <div className="ws-cards__head">
                      <h3>{item.title}</h3>
                      <span className="client-status-chip" data-tone={item.status === "ACCEPTED" ? "mint" : item.status === "REJECTED" ? "coral" : "sky"}>{workflowStatusLabel(item.status, locale)}</span>
                    </div>
                    <RetiredOperationalNotice retired={item.retired ?? false} locale={locale} />
                    {item.dueAt ? (
                      <p>
                        {m.due} : {" "}
                        <time dateTime={item.dueAt}>
                          {item.dueAtLabel ?? formatDateTimeCasablanca(item.dueAt, locale)}
                        </time>
                      </p>
                    ) : null}
                    {item.decisions?.length ? (
                      <details className="ws-more">
                        <summary>{locale === "ar" ? "قرارات العميل وأسبابها" : "Décisions et motifs du Client"}</summary>
                        <ol className="ws-lines ws-lines--list">
                          {item.decisions.map((decision, index) => (
                            <li key={index}>
                              <strong>{workflowStatusLabel(decision.decision, locale)}</strong>
                              <p className="whitespace-pre-wrap">{decision.reason}</p>
                            </li>
                          ))}
                        </ol>
                      </details>
                    ) : null}
                    {item.corrections?.length ? (
                      <details className="ws-more">
                        <summary>{locale === "ar" ? "تاريخ التصحيحات" : "Historique des corrections"}</summary>
                        <ol>
                          {item.corrections.map((correction, index) => (
                            <li key={index} className="whitespace-pre-wrap p-2">
                              {correction.reason}
                            </li>
                          ))}
                        </ol>
                      </details>
                    ) : null}
                    {!item.retired &&
                    !mission.scopeReconciliationRequired &&
                    !["COMPLETED", "CANCELLED"].includes(mission.status) &&
                    (mission.canOperate ?? dashboard.canOperate) &&
                    ["PENDING", "IN_PROGRESS", "REJECTED"].includes(item.status) ? (
                      <MilestoneSubmitForm item={item} locale={locale} messages={m} />
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
            {mission.checklistItems.length === 0 ? null : (
              <section className="client-card" aria-labelledby={`checklist-${mission.id}`}>
                <WorkspaceHeading id={`checklist-${mission.id}`} Icon={ListChecks} tone="peach" title={m.checklist} detail={locale === "ar" ? "تُؤشر أثناء العمل." : "À cocher au fil du travail."} />
                <ol className="ws-cards" data-wide="true">
                  {mission.checklistItems.map((item) => (
                    <li key={item.id}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-medium">{item.label}</p>
                          {item.instructions ? <p className="mt-1 text-sm text-muted-foreground">{item.instructions}</p> : null}
                        </div>
                        <Badge variant={item.status === "COMPLETED" ? "default" : "secondary"}>{workflowStatusLabel(item.status, locale)}</Badge>
                      </div>
                      <RetiredOperationalNotice retired={item.retired ?? false} locale={locale} />
                      <p className="mt-2 text-xs text-muted-foreground">{item.proofRequired ? m.proofRequired : m.proofOptional}</p>
                      {item.templateHash ? (
                        <details className="ws-more">
                          <summary>{locale === "ar" ? "مرجع التحقق من النموذج" : "Référence de contrôle du modèle"}</summary>
                          <p>
                            {m.template} {item.templateVersion ?? "—"} · <span dir="ltr">{item.templateHash.slice(0, 12)}</span>
                          </p>
                        </details>
                      ) : null}
                      {!item.retired &&
                      !mission.scopeReconciliationRequired &&
                      !["COMPLETED", "CANCELLED"].includes(mission.status) &&
                      (mission.canOperate ?? dashboard.canOperate) &&
                      item.status === "PENDING" ? (
                        <ChecklistForm item={item} locale={locale} messages={m} />
                      ) : null}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
          <section className="client-card" aria-labelledby={`deliverables-${mission.id}`}>
            <WorkspaceHeading id={`deliverables-${mission.id}`} Icon={PackageCheck} tone="mint" title={m.deliverables} detail={locale === "ar" ? "أودعوا كل منجز مع أدلته." : "Déposez chaque livrable avec ses preuves."} />
            {mission.deliverables.length === 0 ? (
              <p className="mt-3 text-muted-foreground">{m.noDeliverables}</p>
            ) : (
              <div className="ws-cards">
                {mission.deliverables.map((item) => (
                  <article key={item.id} id={`deliverable-${item.id}`} >
                    <div className="ws-cards__head">
                      <h3>{item.label}</h3>
                      <span className="client-status-chip" data-tone={item.status === "ACCEPTED" ? "mint" : item.status === "REJECTED" ? "coral" : "sky"}>{workflowStatusLabel(item.status, locale)}</span>
                    </div>
                    <ObligationRetirementNotice {...(item.retirement ? { retirement: item.retirement } : {})} locale={locale} />
                    {(item.scopeGeneration ?? 1) > 1 ? (
                      <p className="mt-2 text-sm">
                        {locale === "ar" ? "التزام بديل باستلام مستقل عن التسليم السابق." : "Obligation de remplacement avec une réception indépendante de l’ancienne livraison."}
                      </p>
                    ) : null}
                    <p className="mt-2 text-sm text-muted-foreground">
                      {m.version} {item.currentVersion} · {item.proofRequired ? m.proofs : ""}
                    </p>
                    {item.versions.length ? (
                      <details className="ws-more">
                        <summary>{m.history}</summary>
                        <ol className="space-y-2">
                          {item.versions.map((version) => (
                            <li key={version.id}>
                              <p>
                                {m.version} {version.version} · {version.proofCount} {m.proofs} · <span dir="ltr">{workflowStatusLabel(version.proofScanStatus, locale)}</span>
                              </p>
                              <p className="mt-1 line-clamp-2 text-muted-foreground">{version.description}</p>
                              {version.criteria?.length ? (
                                <ul className="mt-2 space-y-2">
                                  {version.criteria.map((criterion) => (
                                    <li key={criterion.key}>
                                      <strong>{criterion.label ?? criterion.key}</strong> · {workflowStatusLabel(criterion.status, locale)}
                                      {criterion.comment ? <p className="whitespace-pre-wrap">{criterion.comment}</p> : null}
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                              {version.links?.length ? (
                                <ul className="mt-2">
                                  {version.links.map((link) => (
                                    <li key={link}>
                                      <a href={link} target="_blank" rel="noopener noreferrer" className="break-all underline">
                                        {link}
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                              {version.proofs?.length ? (
                                <ul className="mt-2">
                                  {version.proofs.map((proof) => (
                                    <li key={proof.id}>
                                      {proof.scanStatus === "CLEAN" ? (
                                        <a href={`/api/provider/delivery-proofs/${proof.id}`} className="break-all underline">
                                          {proof.label}
                                        </a>
                                      ) : (
                                        <span>
                                          {proof.label} · {workflowStatusLabel(proof.scanStatus, locale)}
                                        </span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                            </li>
                          ))}
                        </ol>
                      </details>
                    ) : null}
                    {!item.retirement && !mission.scopeReconciliationRequired && !["COMPLETED", "CANCELLED"].includes(mission.status) && (mission.canOperate ?? dashboard.canOperate) ? (
                      <DeliveryForm deliverableId={item.id} locale={locale} messages={m} />
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
          {dashboard.canManageAssignments ? (
            <div className="client-card">
              <MissionAssignmentForm mission={mission} options={dashboard.technicianOptions ?? []} locale={locale} />
            </div>
          ) : null}
        </article>
      ))}
    </section>
  );
}
function MilestoneSubmitForm({ item, locale, messages: m }: { item: ProviderMissionDashboard["missions"][number]["milestones"][number]; locale: Locale; messages: ProviderMissionMessages }) {
  const { key, state, action, pending } = useMissionAction(submitProviderMilestone);
  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="milestoneId" value={item.id} />
      <input type="hidden" name="expectedRowVersion" value={item.rowVersion} />
      <input type="hidden" name="idempotencyKey" value={key} />
      {item.status === "REJECTED" ? (
        <label className="mb-3 grid gap-1 text-sm">
          {locale === "ar" ? "التصحيحات المنجزة بعد الرفض" : "Corrections apportées après le rejet"}
          <textarea name="correctionReason" required minLength={3} maxLength={2000} rows={3} />
        </label>
      ) : null}
      <Button disabled={pending || !key} variant="outline" className="min-h-11 w-full">
        {pending ? m.pending : m.submitMilestone}
      </Button>
      {state.status !== "idle" ? (
        <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? "mt-2 text-sm text-destructive" : "mt-2 text-sm text-primary"}>
          {state.status === "success" ? m.success : state.reason === "FORBIDDEN" ? m.forbidden : state.reason === "CONFLICT" ? m.conflict : state.reason === "VALIDATION" ? m.validation : m.failed}
        </p>
      ) : null}
    </form>
  );
}
function ChecklistForm({ item, locale, messages: m }: { item: ProviderMissionDashboard["missions"][number]["checklistItems"][number]; locale: Locale; messages: ProviderMissionMessages }) {
  const { key, state, action, pending } = useMissionAction(completeProviderChecklistItem),
    blocked = item.proofRequired && item.proofOptions.length === 0;
  return (
    <form action={action} className="mt-3 grid gap-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="itemId" value={item.id} />
      <input type="hidden" name="expectedStatus" value="PENDING" />
      <input type="hidden" name="idempotencyKey" value={key} />
      {item.proofRequired || item.proofOptions.length ? (
        <label className="grid gap-1 text-sm">
          {m.chooseProof}
          <select name="proofId" required={item.proofRequired}>
            <option value="">{m.noCleanProof}</option>
            {item.proofOptions.map((proof) => (
              <option key={proof.id} value={proof.id}>
                {missionProofTypeLabel(locale, proof.type)}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <input type="hidden" name="proofId" value="" />
      )}
      <Button disabled={pending || blocked || !key} variant="outline" className="min-h-11 w-full sm:w-fit">
        {pending ? m.pending : m.completeItem}
      </Button>
      {state.status !== "idle" ? (
        <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className={state.status === "error" ? "text-sm text-destructive" : "text-sm text-primary"}>
          {state.status === "success" ? m.success : state.reason === "FORBIDDEN" ? m.forbidden : state.reason === "CONFLICT" ? m.conflict : state.reason === "VALIDATION" ? m.validation : m.failed}
        </p>
      ) : null}
    </form>
  );
}
