"use client";

import { AutoCodeField } from "@/modules/franchise/ui/auto-code-field";
import { QualificationQuestionnaireReview } from "@/modules/shared/lib/provider-qualification-review/review";
import { qualificationDecisionStates } from "@/modules/shared/lib/provider-qualification-review/model";
import { networkStateLabel } from "@/modules/franchise/data/network/filters";
import { useActionState,useId,useState } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import {
decideFranchiseProviderQualification,
instructFranchiseDispute,
inviteFranchiseMandateMember,
proposeFranchiseVolumePurchase,
upsertFranchiseAnomalyDefinition,
upsertFranchiseRecommendationDefinition,
upsertFranchiseRiskDefinition,
type FranchiseCommandState,
} from "./commands";

const idle: FranchiseCommandState = { status: "idle" };
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function Feedback({ state, locale, success }: { state: FranchiseCommandState; locale: Locale; success: string }) {
  const c = franchiseCopy(locale);
  const value =
    state.status === "success"
      ? success
      : state.status === "error"
        ? state.reason === "VALIDATION"
          ? c.commandInvalid
          : state.reason === "MFA_REQUIRED"
            ? locale === "ar"
              ? "أكّدوا العامل الثاني لتنفيذ هذا الإجراء."
              : "Confirmez votre second facteur pour effectuer cette action."
            : state.reason === "FORBIDDEN"
              ? c.commandForbidden
              : state.reason === "CONFLICT"
                ? c.commandConflict
                : state.reason === "UNAUTHENTICATED"
                  ? locale === "ar"
                    ? "أعيدوا الاتصال قبل متابعة الإجراء."
                    : "Reconnectez-vous avant de reprendre cette action."
                  : c.commandFailed
        : "";
  return (
    <div role={state.status === "error" ? "alert" : "status"} aria-live="polite" className={state.status === "error" ? "min-h-5 text-sm text-destructive" : "min-h-5 text-sm text-primary"}>
      <p>{value}</p>
      {state.status === "error" && state.reason === "MFA_REQUIRED" ? (
        <Link className="inline-flex min-h-11 items-center underline" href={`/${locale}/securite/compte`}>
          {locale === "ar" ? "إعداد العامل الثاني أو تأكيده" : "Configurer ou vérifier mon second facteur"}
        </Link>
      ) : null}
      {state.status === "error" && state.reason === "UNAUTHENTICATED" ? (
        <Link className="inline-flex min-h-11 items-center underline" href={`/${locale}/connexion`}>
          {locale === "ar" ? "إعادة الاتصال" : "Me reconnecter"}
        </Link>
      ) : null}
    </div>
  );
}

type CommandKeys = { idempotencyKey: string; correlationId: string };

function useCommand(command: (state: FranchiseCommandState, data: FormData) => Promise<FranchiseCommandState>) {
  const [keys, setKeys] = useState<CommandKeys>(() => ({ idempotencyKey: crypto.randomUUID(), correlationId: crypto.randomUUID() }));
  const [state, action, pending] = useActionState(async (previous: FranchiseCommandState, data: FormData) => {
    const result = await command(previous, data);
    if (result.status === "success") setKeys({ idempotencyKey: crypto.randomUUID(), correlationId: crypto.randomUUID() });
    return result;
  }, idle);
  return { state, action, pending, keys };
}

function HiddenScope({
  locale,
  libraryId,
  organizationId,
  extra,
  keys,
}: {
  locale: Locale;
  libraryId?: string;
  organizationId?: string | null | undefined;
  extra?: Record<string, string>;
  keys: CommandKeys;
}) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      {libraryId ? <input type="hidden" name="libraryId" value={libraryId} /> : null}
      {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
      <input type="hidden" name="idempotencyKey" value={keys.idempotencyKey} />
      <input type="hidden" name="correlationId" value={keys.correlationId} />
      {extra ? Object.entries(extra).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />) : null}
    </>
  );
}

const OPTION_LABELS: Record<string, [string, string]> = {
  INFO: ["Information", "معلومة"],
  MINOR: ["Mineure", "بسيطة"],
  IMPORTANT: ["Importante", "مهمة"],
  CRITICAL: ["Critique", "حرجة"],
  LOW: ["Faible", "ضعيف"],
  MEDIUM: ["Moyen", "متوسط"],
  HIGH: ["Élevé", "مرتفع"],
  ESSENTIAL: ["Essentiel", "أساسي"],
  STANDARD: ["Standard", "قياسي"],
  ADVANCED: ["Avancé", "متقدم"],
};

function optionLabel(code: string, locale: Locale): string {
  return OPTION_LABELS[code]?.[locale === "ar" ? 1 : 0] ?? code;
}

export function FranchiseAnomalyDefinitionForm({ locale, libraryId, organizationId }: { locale: Locale; libraryId: string; organizationId?: string | null | undefined }) {
  const c = franchiseCopy(locale);
  const prefix = useId();
  const { state, action, pending, keys } = useCommand(upsertFranchiseAnomalyDefinition);
  if (!uuidPattern.test(libraryId)) return null;
  return (
    <form action={action} className="ws-form" data-pairs="true">
      <HiddenScope locale={locale} libraryId={libraryId} organizationId={organizationId} keys={keys} />

      <label className="ws-field">
        <span>{c.titleFr}</span>
        <input id={`${prefix}-fr`} name="titleFr" required minLength={2} maxLength={240} />
      </label>
      <label className="ws-field">
        <span>{c.titleAr}</span>
        <input id={`${prefix}-ar`} name="titleAr" required minLength={2} maxLength={240} />
      </label>
      <label className="ws-field">
        <span>{c.descriptionFr}</span>
        <textarea id={`${prefix}-dfr`} name="descriptionFr" required minLength={3} maxLength={4000} />
      </label>
      <label className="ws-field">
        <span>{c.descriptionAr}</span>
        <textarea id={`${prefix}-dar`} name="descriptionAr" required minLength={3} maxLength={4000} />
      </label>
      <label className="ws-field">
        <span>{c.severity}</span>
        <select id={`${prefix}-sev`} name="severity">
          <option value="INFO">{optionLabel("INFO", locale)}</option>
          <option value="MINOR">{optionLabel("MINOR", locale)}</option>
          <option value="IMPORTANT">{optionLabel("IMPORTANT", locale)}</option>
          <option value="CRITICAL">{optionLabel("CRITICAL", locale)}</option>
        </select>
      </label>
      <label className="ws-field">
        <span>{c.blocking}</span>
        <select id={`${prefix}-block`} name="blocking">
          <option value="no">{c.approvalNo}</option>
          <option value="yes">{c.approvalYes}</option>
        </select>
      </label>
      <label className="ws-field">
        <span>{c.evidenceRequired}</span>
        <select id={`${prefix}-ev`} name="evidenceRequired">
          <option value="no">{c.approvalNo}</option>
          <option value="yes">{c.approvalYes}</option>
        </select>
      </label>
      <label className="ws-field">
        <span>{c.detectedByRule}</span>
        <input id={`${prefix}-rule`} name="detectedByRuleKey" pattern="[A-Z][A-Z0-9_.-]{1,119}" dir="ltr" />
      </label>
      <AutoCodeField
        locale={locale}
        name="definitionKey"
        nameField="titleFr"
        label={c.definitionKey}
        hint={locale === "ar" ? "اكتبوا رمز نموذج موجود لتحديثه." : "Écrivez le code d’un modèle existant pour le mettre à jour."}
      />
      <label className="ws-field">
        <span>{c.changeReason}</span>
        <input id={`${prefix}-reason`} name="changeReason" required minLength={3} maxLength={500} />
      </label>
      <label className="ws-check">
        <input type="checkbox" name="confirmed" value="yes" required />
        <span>{c.confirmCommand}</span>
      </label>
      <button type="submit" disabled={pending} className="client-cta">
        {pending ? c.pending : c.createDefinition}
      </button>
      <Feedback state={state} locale={locale} success={c.definitionCreated} />
    </form>
  );
}

export function FranchiseRiskDefinitionForm({ locale, libraryId, organizationId }: { locale: Locale; libraryId: string; organizationId?: string | null | undefined }) {
  const c = franchiseCopy(locale);
  const prefix = useId();
  const { state, action, pending, keys } = useCommand(upsertFranchiseRiskDefinition);
  if (!uuidPattern.test(libraryId)) return null;
  return (
    <form action={action} className="ws-form" data-pairs="true">
      <HiddenScope locale={locale} libraryId={libraryId} organizationId={organizationId} keys={keys} />
      <label className="ws-field">
        <span>{c.impact}</span>
        <select id={`${prefix}-imp`} name="impact">
          <option value="LOW">{optionLabel("LOW", locale)}</option>
          <option value="MEDIUM">{optionLabel("MEDIUM", locale)}</option>
          <option value="HIGH">{optionLabel("HIGH", locale)}</option>
        </select>
      </label>
      <label className="ws-field">
        <span>{c.probability}</span>
        <select id={`${prefix}-pro`} name="probability">
          <option value="LOW">{optionLabel("LOW", locale)}</option>
          <option value="MEDIUM">{optionLabel("MEDIUM", locale)}</option>
          <option value="HIGH">{optionLabel("HIGH", locale)}</option>
        </select>
      </label>
      <label className="ws-field">
        <span>{c.titleFr}</span>
        <input id={`${prefix}-fr`} name="titleFr" required minLength={2} maxLength={240} />
      </label>
      <label className="ws-field">
        <span>{c.titleAr}</span>
        <input id={`${prefix}-ar`} name="titleAr" required minLength={2} maxLength={240} />
      </label>
      <label className="ws-field">
        <span>{c.descriptionFr}</span>
        <textarea id={`${prefix}-dfr`} name="descriptionFr" required minLength={3} maxLength={4000} />
      </label>
      <label className="ws-field">
        <span>{c.descriptionAr}</span>
        <textarea id={`${prefix}-dar`} name="descriptionAr" required minLength={3} maxLength={4000} />
      </label>
      <AutoCodeField
        locale={locale}
        name="definitionKey"
        nameField="titleFr"
        label={c.definitionKey}
        hint={locale === "ar" ? "اكتبوا رمز نموذج موجود لتحديثه." : "Écrivez le code d’un modèle existant pour le mettre à jour."}
      />
      <label className="ws-field">
        <span>{c.changeReason}</span>
        <input id={`${prefix}-reason`} name="changeReason" required minLength={3} maxLength={500} />
      </label>
      <label className="ws-check">
        <input type="checkbox" name="confirmed" value="yes" required />
        <span>{c.confirmCommand}</span>
      </label>
      <button type="submit" disabled={pending} className="client-cta">
        {pending ? c.pending : c.createRisk}
      </button>
      <Feedback state={state} locale={locale} success={c.riskCreated} />
    </form>
  );
}

export function FranchiseRecommendationDefinitionForm({
  locale,
  libraryId,
  organizationId,
  services,
  anomalies,
}: {
  locale: Locale;
  libraryId: string;
  organizationId?: string | null | undefined;
  services: Array<{ id: string; title: string }>;
  anomalies?: Array<{ id: string; title: string }>;
}) {
  const c = franchiseCopy(locale);
  const prefix = useId();
  const { state, action, pending, keys } = useCommand(upsertFranchiseRecommendationDefinition);
  const serviceRows = services.filter((item) => uuidPattern.test(item.id));
  const anomalyRows = (anomalies ?? []).filter((item) => uuidPattern.test(item.id));
  if (!uuidPattern.test(libraryId) || serviceRows.length === 0) return <p className="client-access-note">{c.emptyServicesForReco}</p>;
  return (
    <form action={action} className="ws-form" data-pairs="true">
      <HiddenScope locale={locale} libraryId={libraryId} organizationId={organizationId} keys={keys} />
      <label className="ws-field">
        <span>{c.linkedService}</span>
        <select id={`${prefix}-svc`} name="serviceId" required>
          {serviceRows.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      <label className="ws-field">
        <span>{c.linkedAnomaly}</span>
        <select id={`${prefix}-anom`} name="anomalyDefinitionId">
          <option value="">{c.noneOption}</option>
          {anomalyRows.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      <label className="ws-field">
        <span>{c.solutionLevel}</span>
        <select id={`${prefix}-lvl`} name="solutionLevel">
          <option value="ESSENTIAL">{optionLabel("ESSENTIAL", locale)}</option>
          <option value="STANDARD">{optionLabel("STANDARD", locale)}</option>
          <option value="ADVANCED">{optionLabel("ADVANCED", locale)}</option>
        </select>
      </label>
      <label className="ws-field">
        <span>{c.priority}</span>
        <input id={`${prefix}-prio`} name="priority" type="number" min={1} max={100} defaultValue={10} required />
      </label>
      <label className="ws-field">
        <span>{c.titleFr}</span>
        <input id={`${prefix}-fr`} name="titleFr" required minLength={2} maxLength={240} />
      </label>
      <label className="ws-field">
        <span>{c.titleAr}</span>
        <input id={`${prefix}-ar`} name="titleAr" required minLength={2} maxLength={240} />
      </label>
      <label className="ws-field">
        <span>{c.clientText}</span>
        <textarea id={`${prefix}-cfr`} name="clientTextFr" required minLength={3} maxLength={4000} />
      </label>
      <label className="ws-field">
        <span>{c.clientTextAr}</span>
        <textarea id={`${prefix}-car`} name="clientTextAr" required minLength={3} maxLength={4000} />
      </label>
      <label className="ws-field">
        <span>{c.technicalText}</span>
        <textarea id={`${prefix}-tfr`} name="technicalTextFr" required minLength={3} maxLength={4000} />
      </label>
      <label className="ws-field">
        <span>{c.technicalTextAr}</span>
        <textarea id={`${prefix}-tar`} name="technicalTextAr" required minLength={3} maxLength={4000} />
      </label>
      <AutoCodeField
        locale={locale}
        name="definitionKey"
        nameField="titleFr"
        label={c.definitionKey}
        hint={locale === "ar" ? "اكتبوا رمز نموذج موجود لتحديثه." : "Écrivez le code d’un modèle existant pour le mettre à jour."}
      />
      <label className="ws-field">
        <span>{c.changeReason}</span>
        <input id={`${prefix}-reason`} name="changeReason" required minLength={3} maxLength={500} />
      </label>
      <label className="ws-check">
        <input type="checkbox" name="confirmed" value="yes" required />
        <span>{c.confirmCommand}</span>
      </label>
      <button type="submit" disabled={pending} className="client-cta">
        {pending ? c.pending : c.createRecommendation}
      </button>
      <Feedback state={state} locale={locale} success={c.recommendationCreated} />
    </form>
  );
}

export function FranchiseIncidentInstructForm({
  locale,
  organizationId,
  incidents,
}: {
  locale: Locale;
  organizationId?: string | null | undefined;
  incidents: Array<{ id: string; title: string; status?: string }>;
}) {
  const c = franchiseCopy(locale);
  const prefix = useId();
  const { state, action, pending, keys } = useCommand(instructFranchiseDispute);
  const open = incidents.filter((item) => uuidPattern.test(item.id) && !["DECIDED", "CLOSED"].includes(item.status ?? ""));
  if (open.length === 0) return <p className="client-access-note">{c.openingClientOnly}</p>;
  return (
    <form action={action} className="ws-form" data-pairs="true">
      <p className="client-access-note">{c.openingClientOnly}</p>
      <HiddenScope locale={locale} organizationId={organizationId} keys={keys} />
      <label className="ws-field">
        <span>{c.incidents}</span>
        <select id={`${prefix}-case`} name="disputeCaseId" required>
          {open.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      <label className="ws-field">
        <span>{c.incidentStatement}</span>
        <textarea id={`${prefix}-st`} name="statement" required minLength={10} maxLength={4000} />
      </label>
      <label className="ws-check">
        <input type="checkbox" name="confirmed" value="yes" required />
        <span>{c.confirmCommand}</span>
      </label>
      <button type="submit" disabled={pending} className="client-cta">
        {pending ? c.pending : c.instructIncident}
      </button>
      <Feedback state={state} locale={locale} success={c.incidentInstructed} />
    </form>
  );
}

export function FranchiseQualificationDecisionForm({
  locale,
  organizationId,
  qualifications,
}: {
  locale: Locale;
  organizationId?: string | null | undefined;
  qualifications: Array<{ id: string; title: string; status: string; rowVersion?: number }>;
}) {
  const c = franchiseCopy(locale);
  const prefix = useId();
  const { state, action, pending, keys } = useCommand(decideFranchiseProviderQualification);
  const rows = qualifications.filter((item) => uuidPattern.test(item.id) && item.rowVersion);
  const [selectedId, setSelectedId] = useState(rows[0]?.id ?? "");
  const [reviewed, setReviewed] = useState<{ rowVersion: number; engineScorePercent: string } | null>(null);
  const [score, setScore] = useState("");
  const [decision, setDecision] = useState("INFORMATION_REQUIRED");
  if (rows.length === 0) return null;
  const selected = rows.find((item) => item.id === selectedId) ?? rows[0];
  const states = qualificationDecisionStates(selected?.status ?? "PENDING");
  const chosen = states.includes(decision) ? decision : (states[0] ?? "");
  const needsEvidence = chosen === "APPROVED" || chosen === "CONDITIONAL";
  return (
    <form action={action} className="ws-form" data-pairs="true">
      <HiddenScope locale={locale} organizationId={organizationId} extra={{ expectedRowVersion: String(reviewed?.rowVersion ?? selected?.rowVersion ?? 1) }} keys={keys} />
      <label className="ws-field">
        <span>{c.stepQual}</span>
        <select
          id={`${prefix}-q`}
          name="qualificationId"
          required

          value={selected?.id}
          onChange={(event) => {
            setSelectedId(event.target.value);
            setReviewed(null);
            setScore("");
            setDecision("INFORMATION_REQUIRED");
          }}
        >
          {rows.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title} · {networkStateLabel(item.status, locale)}
            </option>
          ))}
        </select>
      </label>
      <label className="ws-field">
        <span>{c.state}</span>
        <select id={`${prefix}-st`} name="status" required value={chosen} onChange={(event) => setDecision(event.target.value)}>
          {states.map((value) => (
            <option key={value} value={value}>
              {networkStateLabel(value, locale)}
            </option>
          ))}
        </select>
      </label>
      <QualificationQuestionnaireReview
        key={`${selected?.id}:${keys.idempotencyKey}`}
        qualificationId={selected?.id ?? ""}
        locale={locale}
        required={needsEvidence}
        onReviewed={(selection) => {
          setReviewed(selection);
          setScore(selection?.engineScorePercent ?? "");
        }}
      />
      {needsEvidence ? (
        <label className="ws-field">
          <span>{locale === "ar" ? "التقييم البشري (%)" : "Score de revue humaine (%)"}</span>
          <input
            id={`${prefix}-score`}
            name="scorePercent"
            type="text"
            inputMode="decimal"
            required
            pattern="(?:[0-9]{1,2}(?:[.,][0-9]{1,2})?|100(?:[.,]0{1,2})?)"
            value={score}
            onChange={(event) => setScore(event.target.value)}
          />
        </label>
      ) : null}
      <label className="ws-field">
        <span>{c.rationale}</span>
        <textarea id={`${prefix}-rat`} name="rationale" required minLength={3} maxLength={2000} />
      </label>
      <label className="ws-field">
        <span>{c.blockingCondition}</span>
        <input id={`${prefix}-block`} name="blockingCondition" maxLength={500} />
      </label>
      <label className="ws-check">
        <input type="checkbox" name="confirmed" value="yes" required />
        <span>{c.confirmCommand}</span>
      </label>
      <button type="submit" disabled={pending || !chosen || (needsEvidence && !reviewed)} className="client-ghost-link">
        {pending ? c.pending : c.decideQualification}
      </button>
      <Feedback state={state} locale={locale} success={c.qualificationDecided} />
    </form>
  );
}

export function FranchiseMandateInviteForm({ locale, organizationId }: { locale: Locale; organizationId: string }) {
  const c = franchiseCopy(locale);
  const prefix = useId();
  const { state, action, pending, keys } = useCommand(inviteFranchiseMandateMember);
  if (!uuidPattern.test(organizationId)) return null;
  return (
    <form action={action} className="ws-form" data-pairs="true">
      <HiddenScope locale={locale} organizationId={organizationId} keys={keys} />
      <label className="ws-field">
        <span>{c.memberEmail}</span>
        <input id={`${prefix}-email`} name="invitedEmail" type="email" required maxLength={320} />
      </label>
      <label className="ws-field">
        <span>{c.memberRole}</span>
        <select id={`${prefix}-role`} name="roleCode" required>
          <option value="FRANCHISE_EXPERT">{locale === "ar" ? "خبير الامتياز" : "Expert franchisé"}</option>
          <option value="FRANCHISE_PROVIDER_MANAGER">{locale === "ar" ? "مسؤول شبكة مقدمي الخدمة" : "Responsable réseau sous-traitants"}</option>
          <option value="FRANCHISE_ACCOUNTING">{locale === "ar" ? "محاسبة الامتياز" : "Comptabilité franchisé"}</option>
          <option value="FRANCHISE_MANAGER">{locale === "ar" ? "مسؤول الامتياز" : "Responsable franchisé"}</option>
          <option value="FRANCHISE_VIEWER">{locale === "ar" ? "مشاهد الامتياز" : "Observateur franchisé"}</option>
        </select>
      </label>
      <label className="ws-field">
        <span>{c.expiryDays}</span>
        <select id={`${prefix}-exp`} name="expiryDays">
          <option value="7">7</option>
          <option value="1">1</option>
          <option value="14">14</option>
          <option value="30">30</option>
        </select>
      </label>
      <label className="ws-check">
        <input type="checkbox" name="confirmed" value="yes" required />
        <span>{c.confirmCommand}</span>
      </label>
      <button type="submit" disabled={pending} className="client-cta">
        {pending ? c.pending : c.inviteMember}
      </button>
      <Feedback state={state} locale={locale} success={c.memberInvited} />
    </form>
  );
}

export function FranchiseVolumeProposeForm({
  locale,
  libraryId,
  franchiseId,
  organizationId,
  skus,
}: {
  locale: Locale;
  libraryId: string;
  franchiseId: string;
  organizationId?: string | null | undefined;
  skus: Array<{ id: string; title: string }>;
}) {
  const c = franchiseCopy(locale);
  const prefix = useId();
  const { state, action, pending, keys } = useCommand(proposeFranchiseVolumePurchase);
  const rows = skus.filter((item) => uuidPattern.test(item.id));
  if (!uuidPattern.test(libraryId) || !uuidPattern.test(franchiseId) || rows.length === 0) return <p className="client-access-note">{c.proposeVolume}</p>;
  return (
    <form action={action} className="ws-form" data-pairs="true">
      <HiddenScope locale={locale} libraryId={libraryId} organizationId={organizationId} keys={keys} extra={{ franchiseId }} />
      <label className="ws-field">
        <span>{c.sku}</span>
        <select id={`${prefix}-sku`} name="skuId" required>
          {rows.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      <label className="ws-field">
        <span>{c.forecastUnits}</span>
        <input id={`${prefix}-fc`} name="forecastUnits" type="number" min="0.000001" step="0.000001" required />
      </label>
      <label className="ws-field">
        <span>{c.minUnits}</span>
        <input id={`${prefix}-min`} name="minimumCommitmentUnits" type="number" min="0" step="0.000001" required />
      </label>
      <label className="ws-field">
        <span>{c.maxUnits}</span>
        <input id={`${prefix}-max`} name="maximumUnits" type="number" min="0.000001" step="0.000001" required />
      </label>
      <label className="ws-field">
        <span>{c.paymentModel}</span>
        <select id={`${prefix}-pay`} name="paymentModel">
          <option value="PAY_PER_USE">{locale === "ar" ? "الدفع حسب الاستهلاك" : "Paiement à la consommation"}</option>
          <option value="PREPAID">{locale === "ar" ? "الدفع المسبق" : "Prépaiement"}</option>
          <option value="HYBRID">{locale === "ar" ? "دفع مختلط" : "Paiement mixte"}</option>
        </select>
      </label>
      <label className="ws-field">
        <span>{c.periodStart}</span>
        <input id={`${prefix}-from`} name="periodStart" type="date" required />
      </label>
      <label className="ws-field">
        <span>{c.periodEnd}</span>
        <input id={`${prefix}-to`} name="periodEnd" type="date" required />
      </label>
      <label className="ws-field">
        <span>{c.volumeRationale}</span>
        <textarea id={`${prefix}-why`} name="rationale" required minLength={10} maxLength={4000} />
      </label>
      <label className="ws-check">
        <input type="checkbox" name="confirmed" value="yes" required />
        <span>{c.confirmCommand}</span>
      </label>
      <button type="submit" disabled={pending} className="client-cta">
        {pending ? c.pending : c.proposeVolumeAction}
      </button>
      <Feedback state={state} locale={locale} success={c.volumeProposed} />
    </form>
  );
}
