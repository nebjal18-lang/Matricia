"use client";
import { BadgeCheck, Gavel } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { ChooseDecisionOption } from "@/modules/shared/ui/choose-decision-option";
import { errorReasonLabel } from "@/modules/shared/lib/format/readable";

import { useActionState,useState } from "react";
import type { DecisionContext } from "@/modules/shared/lib/dispute-economics/model";
import { EconomicRulePanel,DecisionRestriction } from "@/modules/shared/lib/dispute-economics/panel";
import Link from "@/modules/shared/ui/intent-link";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { QualificationQuestionnaireReview } from "@/modules/admin/screens/providers/qualification-questionnaire-review";
import {
submitFranchiseGovernance,
submitProviderCompany,
submitProviderDocument,
submitProviderQualification,
type AdminProviderActionState,
type FranchiseActionState,
} from "./space-actions";
import { decideAdminDispute,type DomainActionState } from "./domain-actions";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { StableIdempotencyField } from "@/modules/shared/ui/stable-idempotency-field";

const idleProvider: AdminProviderActionState = { status: "idle" };
const idleFranchise: FranchiseActionState = { status: "idle" };
const idleDomain: DomainActionState = { status: "idle" };

function Feedback({ state, locale }: { state: { status: string; reason?: string }; locale: Locale }) {
  if (state.status === "success") return <p className="admin-banner" data-tone="ok" role="status">{locale === "ar" ? "تم تسجيل الإجراء." : "Action enregistrée."}</p>;
  if (state.status !== "error") return null;
  return <p className="admin-banner" data-tone="danger" role="alert">{state.reason?errorReasonLabel(state.reason,locale):(locale === "ar" ? "تعذر التنفيذ." : "Exécution refusée.")}</p>;
}

/** One choice per line: its name, then what it changes. */
function Choices({ name, legend, options, value, onChange }: { name: string; legend: string; options: ReadonlyArray<{ value: string; label: string; hint: string }>; value?: string | undefined; onChange?: (value: string) => void }) {
  return (
    <fieldset className="ws-form__wide">
      <legend>{legend}</legend>
      <div className="ws-check-grid">
        {options.map((option) => (
          <label key={option.value} className="ws-check">
            <input type="radio" name={name} value={option.value} required {...(onChange ? { checked: value === option.value, onChange: () => onChange(option.value) } : {})} />
            <span>
              <strong>{option.label}</strong>
              <small>{option.hint}</small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function QualificationDecisionForm({ locale, query, qualificationId, rowVersion = "1" }: { locale: Locale; query: string; qualificationId: string; rowVersion?: string }) {
  const [state, action, pending] = useActionState(submitProviderQualification, idleProvider);
  const [status, setStatus] = useState("");
  const [score, setScore] = useState("");
  const [ready, setReady] = useState(false);
  const [expectedRowVersion, setExpectedRowVersion] = useState(rowVersion);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const needsEvidence = status === "APPROVED" || status === "CONDITIONAL";
  return (
    <section className="client-card client-stack" aria-labelledby="qualification-decision">
      <WorkspaceHeading id="qualification-decision" Icon={BadgeCheck} tone="mint" title={t("Votre décision", "قراركم")} detail={t("Pour qualifier, relisez d’abord les réponses du sous-traitant.", "قبل التأهيل، راجعوا أولاً أجوبة المقاول.")} />
      <form action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="qualificationId" value={qualificationId} />
        <input type="hidden" name="expectedRowVersion" value={expectedRowVersion} />
        <StableIdempotencyField />
        <Choices
          name="status"
          legend={t("Que décidez-vous ?", "ما قراركم؟")}
          value={status}
          onChange={setStatus}
          options={[
            { value: "APPROVED", label: t("Qualifier", "تأهيل"), hint: t("Il reçoit des consultations pour ce service.", "يتلقى استشارات لهذه الخدمة.") },
            { value: "CONDITIONAL", label: t("Qualifier sous conditions", "تأهيل بشروط"), hint: t("Il doit encore remplir les conditions écrites plus bas.", "عليه استيفاء الشروط المكتوبة أدناه.") },
            { value: "INFORMATION_REQUIRED", label: t("Demander un complément", "طلب تكميل"), hint: t("Il manque une information ou une pièce.", "تنقص معلومة أو وثيقة.") },
            { value: "REJECTED", label: t("Refuser", "رفض"), hint: t("Il ne reçoit rien pour ce service.", "لا يتلقى شيئاً لهذه الخدمة.") },
          ]}
        />
        {needsEvidence ? (
          <div className="ws-form__wide">
            <QualificationQuestionnaireReview
              qualificationId={qualificationId}
              locale={locale}
              required
              onReviewed={(selection) => {
                setReady(Boolean(selection));
                setScore(selection?.engineScorePercent ?? "");
                if (selection) setExpectedRowVersion(String(selection.rowVersion));
              }}
            />
          </div>
        ) : null}
        {needsEvidence ? (
          <WorkspaceField id="qual-score" label={t("Score en %", "النتيجة بالنسبة المئوية")}>
            <input id="qual-score" name="scorePercent" inputMode="decimal" value={score} onChange={(event) => setScore(event.target.value)} required />
          </WorkspaceField>
        ) : null}
        {needsEvidence ? (
          <WorkspaceField id="qual-expires" label={t("Valable jusqu’au (facultatif)", "صالح إلى غاية (اختياري)")}>
            <input id="qual-expires" name="expiresAt" type="datetime-local" />
          </WorkspaceField>
        ) : null}
        {status === "CONDITIONAL" ? (
          <WorkspaceField id="qual-block" label={t("Conditions à remplir", "الشروط المطلوبة")} hint={t("Une condition par ligne.", "شرط واحد في كل سطر.")} wide>
            <textarea id="qual-block" name="blockingConditions" rows={3} required aria-describedby="qual-block-hint" />
          </WorkspaceField>
        ) : null}
        <WorkspaceField id="qual-reason" label={t("Pourquoi", "السبب")} wide>
          <textarea id="qual-reason" name="rationale" rows={3} required minLength={3} maxLength={2000} />
        </WorkspaceField>
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta" disabled={pending || !status || (needsEvidence && !ready)}>{pending ? t("Enregistrement…", "جارٍ التسجيل…") : t("Enregistrer la décision", "تسجيل القرار")}</button>
          <Link href={`/${locale}/administration/qualification${query}`} className="client-ghost-link">{t("Annuler", "إلغاء")}</Link>
          {needsEvidence && !ready ? <small>{t("Confirmez d’abord la lecture du questionnaire.", "أكدوا أولاً قراءة الاستبيان.")}</small> : null}
        </div>
        <Feedback state={state} locale={locale} />
      </form>
    </section>
  );
}

export function CompanyDecisionForm({ locale, organizationId, rowVersion, partnerStatus }: { locale: Locale; organizationId: string; rowVersion: string; partnerStatus: string }) {
  const [state, action, pending] = useActionState(submitProviderCompany, idleProvider);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return (
    <section className="client-card client-stack" aria-labelledby="company-decision">
      <WorkspaceHeading id="company-decision" Icon={BadgeCheck} tone="mint" title={t("Votre décision", "قراركم")} detail={t("Vérifiez son identité et ses pièces avant de décider.", "راجعوا هويته ووثائقه قبل القرار.")}>
        <Link href={`/${locale}/administration/providers/${organizationId}/identite`} className="admin-soft-cta">{t("Voir son identité et ses pièces", "عرض هويته ووثائقه")}</Link>
      </WorkspaceHeading>
      <form action={action} className="ws-form">
        <input type="hidden" name="organizationId" value={organizationId} />
        <input type="hidden" name="expectedRowVersion" value={rowVersion} />
        <input type="hidden" name="ruleVersion" value="PROVIDER-COMPANY-V1" />
        <input type="hidden" name="locale" value={locale} />
        <StableIdempotencyField />
        <Choices
          name="companyStatus"
          legend={t("L’entreprise", "المؤسسة")}
          options={[
            { value: "VERIFIED", label: t("Vérifiée", "موثقة"), hint: t("Son identité et ses pièces sont conformes.", "هويتها ووثائقها مطابقة.") },
            { value: "UNDER_REVIEW", label: t("Encore en contrôle", "قيد المراجعة"), hint: t("Il reste un point à vérifier.", "بقيت نقطة للتحقق.") },
            { value: "REJECTED", label: t("Refusée", "مرفوضة"), hint: t("Elle ne peut pas travailler sur la plateforme.", "لا يمكنها العمل على المنصة.") },
            { value: "SUSPENDED", label: t("Suspendue", "موقوفة"), hint: t("Elle ne reçoit plus de travail pour le moment.", "لا تتلقى عملاً في الوقت الحالي.") },
          ]}
        />
        <WorkspaceField id="partner-status" label={t("Contrat de partenaire", "عقد الشريك")}>
          <select id="partner-status" name="partnerContractStatus" defaultValue={partnerStatus} required>
            <option value="NOT_SIGNED">{t("Non signé", "غير موقع")}</option>
            <option value="PENDING">{t("En attente de signature", "في انتظار التوقيع")}</option>
            <option value="SIGNED">{t("Signé", "موقع")}</option>
            <option value="EXPIRED">{t("Expiré", "منتهي الصلاحية")}</option>
            <option value="TERMINATED">{t("Résilié", "مفسوخ")}</option>
          </select>
        </WorkspaceField>
        <WorkspaceField id="company-reason" label={t("Pourquoi", "السبب")} wide>
          <textarea id="company-reason" name="reason" rows={3} required minLength={3} />
        </WorkspaceField>
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? t("Enregistrement…", "جارٍ التسجيل…") : t("Enregistrer la décision", "تسجيل القرار")}</button>
        </div>
        <Feedback state={state} locale={locale} />
      </form>
    </section>
  );
}

function DisputeDecisionFeedback({ state, locale }: { state: DomainActionState; locale: Locale }) {
  if (state.status === "idle") return null;
  const ar = locale === "ar";
  const reasons: Record<string, [string, string]> = {
    FORBIDDEN: ["Décision refusée : un décideur indépendant des deux sociétés est requis.", "رُفض القرار: يلزم مراجع مستقل عن الشركتين."],
    MFA_REQUIRED: ["Le second facteur est requis. Configurez-le dans Sécurité du compte.", "يلزم العامل الثاني. يمكن إعداده في أمان الحساب."],
    UNAUTHENTICATED: ["Reconnectez-vous pour poursuivre.", "سجل الدخول مجدداً للمتابعة."],
    VALIDATION: ["Choisissez au moins une preuve et complétez le motif.", "اختر دليلاً واحداً على الأقل وأكمل التبرير."],
    POLICY_UNAVAILABLE: ["La politique du dossier est indisponible. Aucun enregistrement confirmé ; rechargez la page.", "سياسة الملف غير متاحة. لم يتم تأكيد التسجيل؛ أعد تحميل الصفحة."],
    STALE_STATE: ["Le dossier a changé. Rechargez la page avant une nouvelle décision.", "تغير الملف. أعد تحميل الصفحة قبل إصدار قرار جديد."],
  };
  return <p role={state.status === "success" ? "status" : "alert"} className="admin-banner" data-tone={state.status === "success" ? "ok" : "danger"}>{state.status === "success" ? (ar ? "تم تأكيد تسجيل القرار." : "Enregistrement de la décision confirmé.") : (reasons[state.reason]?.[ar ? 1 : 0] ?? (ar ? "تعذر تأكيد التسجيل. أعد المحاولة بنفس الطلب." : "L’enregistrement n’a pas pu être confirmé. Réessayez avec la même demande."))}</p>;
}

export function DisputeDecisionForm({
  locale,
  query,
  caseId,
  context,
  commandKey,
}: {
  locale: Locale;
  query: string;
  caseId: string;
  context: DecisionContext;
  commandKey: string;
}) {
  const [state, action, pending] = useActionState(decideAdminDispute, idleDomain);
  const ar = locale === "ar";
  if (context.status === "error" || !context.canDecide) return <DecisionRestriction context={context} locale={locale} />;
  const outcomes: ReadonlyArray<{ value: string; label: string; free?: boolean }> = [
    { value: "MUTUAL_AGREEMENT", label: ar ? "اتفق الطرفان" : "Les deux parties sont d’accord" },
    { value: "COMPLIANT", label: ar ? "العمل مطابق" : "Le travail est conforme" },
    { value: "MINOR_CORRECTION", label: ar ? "يلزم تصحيح طفيف" : "Une petite correction suffit" },
    { value: "OUT_OF_SCOPE", label: ar ? "الطلب خارج نطاق العقد" : "La demande sort du contrat" },
    { value: "CLIENT_ABUSE", label: ar ? "إساءة من العميل" : "Le client abuse" },
    { value: "NON_COMPLIANT_CONFIRMED", label: ar ? "العمل غير مطابق" : "Le travail n’est pas conforme", free: true },
  ];
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="caseId" value={caseId} />
      <input type="hidden" name="idempotencyKey" value={commandKey} />
      <div className="ws-form__wide"><EconomicRulePanel context={context.economics} locale={locale} /></div>
      {!context.policy ? <p role="status" className="client-access-note ws-form__wide">{ar ? "تعذر تحميل قواعد الملف. لا يمكن اختيار سوى «العمل غير مطابق»." : "Les règles du dossier sont indisponibles. Seul « Le travail n’est pas conforme » peut être choisi."}</p> : null}
      <WorkspaceField id="dispute-outcome" label={ar ? "القرار" : "Décision"} wide>
        <select id="dispute-outcome" name="outcome" required defaultValue="">
          <ChooseDecisionOption locale={locale} />
          {outcomes.map((item) => <option key={item.value} value={item.value} disabled={!item.free && !context.policy}>{item.label}</option>)}
        </select>
      </WorkspaceField>
      <fieldset className="ws-form__wide">
        <legend>{ar ? "الأدلة التي استندتم إليها" : "Preuves sur lesquelles vous vous appuyez"}</legend>
        {context.evidence.length === 0 ? <p role="status">{ar ? "لا يوجد دليل في الملف. اطلبوا من الطرفين إضافة دليل أولاً." : "Aucune preuve au dossier. Demandez d’abord aux parties d’en ajouter une."}</p> : (
          <div className="ws-check-grid">
            {context.evidence.map((item) => <label key={item.id} className="ws-check"><input type="checkbox" name="evidenceIds" value={item.id} /><span>{item.statement ?? (ar ? "دليل في الملف" : "Pièce du dossier")}</span></label>)}
          </div>
        )}
      </fieldset>
      <WorkspaceField id="dispute-reason" label={ar ? "السبب" : "Pourquoi"} hint={ar ? "10 أحرف على الأقل. يقرأه الطرفان." : "10 caractères minimum. Les deux parties le lisent."} wide>
        <textarea id="dispute-reason" name="reason" rows={4} required minLength={10} maxLength={2000} aria-describedby="dispute-reason-hint" />
      </WorkspaceField>
      <div className="ws-form__foot">
        <button type="submit" className="admin-primary-cta" disabled={pending || context.evidence.length === 0}>{pending ? "…" : ar ? "تسجيل القرار" : "Enregistrer la décision"}</button>
        <Link href={`/${locale}/administration/litiges${query}`} className="client-ghost-link">{ar ? "إلغاء" : "Annuler"}</Link>
      </div>
      <DisputeDecisionFeedback state={state} locale={locale} />
    </form>
  );
}

export function DocumentDecisionForm({ locale, documentVersionId }: { locale: Locale; documentVersionId: string }) {
  const [state, action, pending] = useActionState(submitProviderDocument, idleProvider);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return (
    <section className="client-card client-stack" aria-labelledby="document-decision">
      <WorkspaceHeading id="document-decision" Icon={BadgeCheck} tone="mint" title={t("Votre décision", "قراركم")} detail={t("Ouvrez le fichier avant de décider.", "افتحوا الملف قبل القرار.")}>
        <a href={`/api/provider/documents/${documentVersionId}`} className="admin-soft-cta">{t("Ouvrir le fichier", "فتح الملف")}</a>
      </WorkspaceHeading>
      <form action={action} className="ws-form">
        <input type="hidden" name="documentVersionId" value={documentVersionId} />
        <input type="hidden" name="ruleVersion" value="PROVIDER-DOCUMENT-V1" />
        <input type="hidden" name="locale" value={locale} />
        <StableIdempotencyField />
        <Choices
          name="status"
          legend={t("Le document", "الوثيقة")}
          options={[
            { value: "VERIFIED", label: t("Conforme", "مطابقة"), hint: t("Lisible, à jour et au bon nom.", "مقروءة وسارية وبالاسم الصحيح.") },
            { value: "REJECTED", label: t("À refuser", "للرفض"), hint: t("Le sous-traitant doit en envoyer une autre.", "على المقاول إرسال وثيقة أخرى.") },
          ]}
        />
        <WorkspaceField id="doc-reason" label={t("Pourquoi", "السبب")} wide>
          <textarea id="doc-reason" name="rationale" rows={3} required minLength={3} />
        </WorkspaceField>
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? t("Enregistrement…", "جارٍ التسجيل…") : t("Enregistrer la décision", "تسجيل القرار")}</button>
        </div>
        <Feedback state={state} locale={locale} />
      </form>
    </section>
  );
}

export function GovernanceDecisionForm({ locale, query, approvalRequestId, rowVersion }: { locale: Locale; query: string; approvalRequestId: string; rowVersion: string }) {
  const [state, action, pending] = useActionState(submitFranchiseGovernance, idleFranchise);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return (
    <section className="client-card client-stack" aria-labelledby="governance-decision">
      <WorkspaceHeading id="governance-decision" Icon={Gavel} title={t("Votre décision", "قراركم")} detail={t("Vous ne pouvez pas décider de votre propre demande.", "لا يمكنكم البت في طلبكم.")} />
      <form action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="approvalRequestId" value={approvalRequestId} />
        <input type="hidden" name="rowVersion" value={rowVersion} />
        <StableIdempotencyField />
        <Choices
          name="decision"
          legend={t("Que décidez-vous ?", "ما قراركم؟")}
          options={[
            { value: "APPROVE", label: t("Approuver", "موافقة"), hint: t("Le changement s’applique.", "يُطبق التغيير.") },
            { value: "REJECT", label: t("Refuser", "رفض"), hint: t("Rien ne change.", "لا يتغير شيء.") },
          ]}
        />
        <WorkspaceField id="gov-reason" label={t("Pourquoi", "السبب")} wide>
          <textarea id="gov-reason" name="reason" rows={3} required minLength={3} maxLength={1000} />
        </WorkspaceField>
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? t("Enregistrement…", "جارٍ التسجيل…") : t("Enregistrer la décision", "تسجيل القرار")}</button>
          <Link href={`/${locale}/administration/gouvernance${query}`} className="client-ghost-link">{t("Annuler", "إلغاء")}</Link>
        </div>
        <Feedback state={state} locale={locale} />
      </form>
    </section>
  );
}
