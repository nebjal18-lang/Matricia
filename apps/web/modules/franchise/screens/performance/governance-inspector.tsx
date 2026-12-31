"use client";
import { ShortReference } from "@/modules/shared/ui/short-reference";
import { useActionState,useId } from "react";
import { FileSearch,Gavel,SearchX } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { evidenceLines } from "@/modules/franchise/data/governance-signals/evidence-view";
import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { sourceKinds } from "@/modules/franchise/data/governance-signals/inspection";
import { inspectGovernanceSources,type GovernanceInspectionState } from "./governance-signal-actions";
import { GovernanceReviewForm } from "./governance-review-form";
const labels = {
  fr: { MISSION: "Historique des affectations", MATCHING_RUN: "Recherches de professionnels", PANEL_PROPOSAL: "Interventions gouvernées sur le panel", PANEL_INVITATION: "Invitations du panel", PREVIOUS_PANEL_INVITATION: "Invitations, période précédente", QUALIFICATION_DECISION: "Décisions de qualification", CATALOG_REVIEW: "Revues de catalogue", CONFLICT_DISCLOSURE: "Déclarations de conflits d’intérêts", REASSIGNMENT: "Réaffectations" },
  ar: { MISSION: "سجل إسناد المهام", MATCHING_RUN: "عمليات المطابقة", PANEL_PROPOSAL: "تدخلات اللائحة ضمن الحكامة", PANEL_INVITATION: "دعوات اللائحة", PREVIOUS_PANEL_INVITATION: "دعوات الفترة السابقة", QUALIFICATION_DECISION: "قرارات التأهيل", CATALOG_REVIEW: "مراجعات المحتوى", CONFLICT_DISCLOSURE: "تصريحات تضارب المصالح", REASSIGNMENT: "إعادة الإسناد" },
};
export function GovernanceInspector({ locale, requestId }: { locale: Locale; requestId: string }) {
  const ar = locale === "ar", id = useId();
  const [state, action, pending] = useActionState(inspectGovernanceSources, { status: "idle" } as GovernanceInspectionState);
  const data = state.status === "success" ? state.inspection : null;
  return <><section className="client-card client-stack" aria-labelledby={`${id}-read`}>
      <WorkspaceHeading id={`${id}-read`} Icon={FileSearch} title={ar ? "الاطلاع على الوقائع" : "Consulter les faits"} detail={ar ? "كل قراءة تحتاج إلى سبب وتبقى مسجلة." : "Chaque lecture demande une raison et reste enregistrée."} />
      <form action={action} className="ws-form"><input type="hidden" name="requestId" value={requestId}/><WorkspaceField id={`${id}-kind`} label={ar ? "نوع الوقائع" : "Type de faits"}><select id={`${id}-kind`} name="sourceKind">{sourceKinds.map(kind => <option key={kind} value={kind}>{labels[locale][kind]}</option>)}</select></WorkspaceField><WorkspaceField id={`${id}-purpose`} label={ar ? "لماذا تطلعون على هذه الوقائع؟" : "Pourquoi consultez-vous ces faits ?"} hint={ar ? "10 أحرف على الأقل." : "10 caractères au moins."} wide><textarea id={`${id}-purpose`} name="purpose" required minLength={10} maxLength={1000} aria-describedby={`${id}-purpose-hint`} rows={3} /></WorkspaceField><button className="admin-primary-cta" disabled={pending}>{ar ? "فتح الوقائع" : "Ouvrir les faits"}</button></form>
    {state.status === "error" ? <div role="alert" className="client-access-note" data-tone="coral"><p>{state.reason === "MFA_REQUIRED" ? ar ? "أكّدوا العامل الثاني." : "Confirmez votre second facteur." : state.reason === "FORBIDDEN" ? ar ? "هذه الأدلة تتطلب صلاحية إدارة مخوّلة." : "Ces preuves exigent une habilitation administrative." : state.reason === "VALIDATION" ? ar ? "حددوا نوع الوقائع والغرض من الاطلاع." : "Précisez le type de faits et l’objectif de consultation." : ar ? "الأدلة غير متاحة. أعيدوا المحاولة؛ لا يعني ذلك غياب الوقائع." : "Preuves indisponibles. Réessayez ; cela ne signifie pas qu’aucun fait n’existe."}</p>{state.reason === "MFA_REQUIRED" ? <Link className="client-text-link" href={`/${locale}/securite/compte`}>{ar ? "العامل الثاني" : "Second facteur"}</Link> : null}</div> : null}
    </section>{data ? <section className="client-card client-stack" aria-labelledby={`${id}-facts`}>
        <WorkspaceHeading id={`${id}-facts`} Icon={Gavel} tone="peach" title={ar ? "ملف للمراجعة" : "Dossier à examiner"} detail={data.request.reason} /><p className="client-access-note">{ar ? "هذه الوقائع لا تثبت مخالفة. لا تتغير الحقوق أو الحسابات بهذا الإجراء." : "Ces faits ne prouvent pas une faute. Cette procédure ne modifie ni les droits ni les comptes."}</p>
      {data.sources.length ? <ol className="ws-cards">{data.sources.map(source => <li key={source.sourceId}>
        <dl className="ws-lines">
          {evidenceLines(source.evidence, locale).map((line) => (
            <div key={line.key}><dt>{line.label}</dt><dd dir="auto">{line.kind === "text" ? line.value : line.values.map((value, index) => <span key={value}>{index ? " · " : null}<ShortReference value={value} /></span>)}</dd></div>
          ))}
          <div><dt>{ar ? "بصمة الحفظ" : "Empreinte d’enregistrement"}</dt><dd><ShortReference value={source.evidenceHash} /></dd></div>
        </dl>
      </li>)}</ol> : <WorkspaceEmpty Icon={SearchX} title={ar ? "لا توجد وقائع من هذا النوع" : "Aucun fait de ce type"} detail={ar ? "لم يُسجل أي شيء خلال هذه الفترة. جربوا نوعاً آخر." : "Rien n’a été enregistré pendant cette période. Essayez un autre type."} />}
      {state.status === "success" && data.nextAfter ? <form action={action}><input type="hidden" name="requestId" value={requestId}/><input type="hidden" name="sourceKind" value={state.sourceKind}/><input type="hidden" name="purpose" value={state.purpose}/><input type="hidden" name="after" value={data.nextAfter}/><button className="admin-soft-cta" disabled={pending}>{ar ? "الوقائع التالية" : "Faits suivants"}</button></form> : null}
      {data.canPropose ? <GovernanceReviewForm locale={locale} kind="propose" objectId={requestId}/> : null}
      {data.proposals.length ? <ol className="ws-cards">{data.proposals.map(proposal => <li key={proposal.id}><h3>{proposal.outcome === "OBSERVATION_ONLY" ? ar ? "وقائع موثقة" : "Observation documentée" : ar ? "فحص بشري إضافي مطلوب" : "Examen humain complémentaire requis"}</h3><p dir="auto">{proposal.reason}</p>{proposal.approval ? <p>{proposal.approval.decision === "APPROVE" ? ar ? "استنتاج معتمد مستقلاً" : "Conclusion validée indépendamment" : ar ? "استنتاج مرفوض" : "Conclusion refusée"} : <span dir="auto">{proposal.approval.reason}</span></p> : proposal.canApprove ? <GovernanceReviewForm locale={locale} kind="approve" objectId={proposal.id}/> : <p>{ar ? "في انتظار مراجع مستقل ثانٍ." : "En attente d’un second réviseur indépendant."}</p>}</li>)}</ol> : null}
    </section> : null}
  </>;
}
