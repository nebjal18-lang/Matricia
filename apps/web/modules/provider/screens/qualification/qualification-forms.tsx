"use client";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import { readableDate } from "@/modules/shared/lib/format/readable";
import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import { useActionState,useEffect,useId,useMemo,useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Building2,FileUp,Gauge,Wrench } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderDashboard } from "@/modules/provider/data/qualification/model";
import { declareProviderCapacity,recordProviderDocument,requestProviderService,submitProviderProfile,type ProviderActionState } from "./actions";
import { GlobalAvailabilityNotice } from "@/modules/provider/screens/home/global-availability-notice";
import { getEligibilityReason,getProviderStatusLabel,getProviderQualificationStatusLabel,type ProviderMessages } from "./messages";
import { activitySummaryFromProviderStorage,clearProviderIntent,readStructuredProviderIntent,type RecoveredProviderIntent } from "./provider-intent";
const idle: ProviderActionState = { status: "idle" };
function Feedback({ state, messages }: { state: ProviderActionState; messages: ProviderMessages }) {
  const value =
    state.status === "success"
      ? messages.success
      : state.status === "error"
        ? state.reason === "VALIDATION"
          ? messages.validation
          : state.reason === "FORBIDDEN"
            ? messages.forbidden
            : state.reason === "CONFLICT"
              ? messages.conflict
              : messages.failed
        : "";
  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      aria-live="polite"
      className="ws-form__status"
    >
      {value}
    </p>
  );
}
function Hidden({ dashboard, locale, keyValue }: { dashboard: ProviderDashboard; locale: Locale; keyValue: string }) {
  return (
    <>
      <input type="hidden" name="organizationId" value={dashboard.organizationId} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
    </>
  );
}
export function QualificationForms({
  dashboard,
  locale,
  messages,
  keys: initialKeys,
}: {
  dashboard: ProviderDashboard;
  locale: Locale;
  messages: ProviderMessages;
  keys: { profile: string; service: string; capacity: string; document: string };
}) {
  const router = useRouter();
  const prefix = useId();
  const [stateProfile, profileAction, profilePending] = useActionState(submitProviderProfile, idle);
  const [stateService, serviceAction, servicePending] = useActionState(requestProviderService, idle);
  const [stateCapacity, capacityAction, capacityPending] = useActionState(declareProviderCapacity, idle);
  const [stateDocument, documentAction, documentPending] = useActionState(recordProviderDocument, idle);
  const [keys, setKeys] = useState(initialKeys);
  const [activitySummary, setActivitySummary] = useState(dashboard.profile?.activitySummary ?? "");
  const [intent, setIntent] = useState<RecoveredProviderIntent | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [capacityStatus, setCapacityStatus] = useState<"AVAILABLE" | "LIMITED" | "FULL" | "PAUSED">("AVAILABLE");
  const [availableUnits, setAvailableUnits] = useState("0");
  const [documentKind, setDocumentKind] = useState<string>("LEGAL");
  const [documentCode, setDocumentCode] = useState<string | null>(null);
  const serviceCodes = useMemo(() => new Set(dashboard.services.map((service) => service.code)), [dashboard]);
  const groupedServices = useMemo(() => {
    const groups = new Map<string, { label: string; services: typeof dashboard.catalogServices }>();
    for (const service of dashboard.catalogServices) {
      const library = service.libraryLabel[locale],
        category = service.categoryLabel[locale],
        key = `${library}\u0000${category}`,
        current = groups.get(key);
      if (current) current.services.push(service);
      else groups.set(key, { label: `${library} — ${category}`, services: [service] });
    }
    return [...groups.values()];
  }, [dashboard, locale]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const structured = readStructuredProviderIntent(localStorage);
      setIntent(structured);
      const value = activitySummaryFromProviderStorage(localStorage, locale);
      if (!activitySummary && value.trim()) setActivitySummary(value);
      if (structured) {
        const first = structured.serviceCodes.find((code) => !serviceCodes.has(code));
        const match = dashboard.catalogServices.find((service) => service.code === first);
        if (match) setSelectedServiceId(match.id);
        if (structured.serviceCodes.length > 0 && structured.serviceCodes.every((code) => serviceCodes.has(code))) clearProviderIntent(localStorage, locale);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activitySummary, dashboard.catalogServices, locale, serviceCodes]);
  useEffect(() => {
    if (!profilePending && stateProfile.status === "success") {
      const timer = window.setTimeout(() => {
        setKeys((current) => ({ ...current, profile: crypto.randomUUID() }));
        router.refresh();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [profilePending, router, stateProfile.status]);
  useEffect(() => {
    if (!servicePending && stateService.status === "success") {
      const timer = window.setTimeout(() => {
        setKeys((current) => ({ ...current, service: crypto.randomUUID() }));
        const remaining = intent?.serviceCodes.find(
          (code) => !serviceCodes.has(code) && dashboard.catalogServices.some((service) => service.code === code && service.id !== selectedServiceId),
        );
        const next = remaining ? dashboard.catalogServices.find((service) => service.code === remaining) : undefined;
        if (next) setSelectedServiceId(next.id);
        router.refresh();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [dashboard.catalogServices, intent?.serviceCodes, router, selectedServiceId, serviceCodes, servicePending, stateService.status]);
  useEffect(() => {
    if (!capacityPending && stateCapacity.status === "success") {
      const timer = window.setTimeout(() => {
        setKeys((current) => ({ ...current, capacity: crypto.randomUUID() }));
        router.refresh();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [capacityPending, router, stateCapacity.status]);
  useEffect(() => {
    if (!documentPending && stateDocument.status === "success") {
      const timer = window.setTimeout(() => {
        setKeys((current) => ({ ...current, document: crypto.randomUUID() }));
        router.refresh();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [documentPending, router, stateDocument.status]);

  const ar = locale === "ar";
  const readOnly = dashboard.canManage === false;
  const field = (name: string) => `${prefix}-${name}`;
  /** The same short name replaces the document already sent; a new kind starts with a ready-made one. */
  const suggestedCode = (kind: string) => dashboard.documents.find((document) => document.kind === kind)?.code ?? DEFAULT_DOCUMENT_CODE[kind] ?? kind;
  const allEligible = dashboard.services.length > 0 && !dashboard.globalAvailabilityBlock && dashboard.services.every((service) => service.eligibility.eligible);

  return (
    <div className="client-stack">
      {readOnly ? (
        <p role="status" className="client-access-note">
          {ar ? "هذا الملف للقراءة فقط حسب صلاحياتكم." : "Ce dossier est en lecture seule selon vos droits."}
        </p>
      ) : null}
      <section aria-labelledby={field("profile-title")} className="ws-panel">
        <WorkspaceHeading id={field("profile-title")} Icon={Building2} title={messages.profile} detail={ar ? "ما تقوم به مؤسستكم، ومع أي فريق." : "Ce que fait votre entreprise, et avec quelle équipe."} />
        <fieldset className="contents" disabled={readOnly}>
          <form action={profileAction} className="ws-form" noValidate>
            <Hidden dashboard={dashboard} locale={locale} keyValue={keys.profile} />
            <input type="hidden" name="expectedRowVersion" value={dashboard.profile?.rowVersion ?? 0} />
            <WorkspaceField id={field("activity")} label={messages.activity} wide>
              <Textarea id={field("activity")} name="activitySummary" required minLength={10} maxLength={2000} rows={5} value={activitySummary} onChange={(event) => setActivitySummary(event.target.value)} />
            </WorkspaceField>
            <WorkspaceField id={field("team")} label={messages.team}>
              <Input id={field("team")} name="teamSize" type="number" min={1} step={1} required defaultValue={dashboard.profile?.teamSize ?? ""} dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id={field("experience")} label={messages.experience}>
              <Input id={field("experience")} name="yearsExperience" type="number" min={0} max={200} step={1} required defaultValue={dashboard.profile?.yearsExperience ?? ""} dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id={field("email")} label={messages.email} wide>
              <Input id={field("email")} name="accountingContactEmail" type="email" maxLength={320} defaultValue={dashboard.profile?.accountingContactEmail ?? ""} dir="ltr" />
            </WorkspaceField>
            <label className="ws-check ws-form__wide">
              <input name="secondarySubcontractingAllowed" value="yes" type="checkbox" defaultChecked={dashboard.profile?.secondarySubcontractingAllowed} />
              <span>{messages.secondary}</span>
            </label>
            <Foot state={stateProfile} messages={messages} busy={profilePending} label={messages.submitProfile} />
          </form>
        </fieldset>
      </section>

      <section aria-labelledby={field("service-title")} className="ws-panel">
        <WorkspaceHeading id={field("service-title")} Icon={Wrench} tone={allEligible ? "mint" : "peach"} title={messages.services} detail={ar ? "كل خدمة تُراجع على حدة." : "Chaque service est vérifié séparément."} />
        {intent && (intent.serviceCodes.length > 0 || intent.otherService) ? (
          <div className="client-access-note" role="status">
            <strong>{messages.recoveredIntent}</strong>
            <p>{messages.recoveredIntentHelp}</p>
            {intent.serviceCodes.length > 0 ? <p>{intent.serviceCodes.map((code) => dashboard.catalogServices.find((item) => item.code === code)?.label[locale] ?? code).join(ar ? "، " : ", ")}</p> : null}
            {intent.otherService ? (
              <p>
                {messages.otherService} : {intent.otherService}
              </p>
            ) : null}
          </div>
        ) : null}
        {dashboard.globalAvailabilityBlock ? (
          <GlobalAvailabilityNotice locale={locale} block={dashboard.globalAvailabilityBlock} href={`/${locale}/tableau-de-bord?organizationId=${dashboard.organizationId}`} />
        ) : null}
        {dashboard.services.length === 0 ? <p className="client-access-note">{messages.emptyServices}</p> : null}
        <ul className="ws-cards" data-wide>
          {dashboard.services.map((service) => {
            const open = service.eligibility.eligible && !dashboard.globalAvailabilityBlock;
            return (
              <li key={service.id}>
                <div className="ws-cards__head">
                  <strong>{service.label[locale]}</strong>
                  <span className="client-status-chip" data-tone={open ? "mint" : "peach"}>
                    {open ? messages.eligible : messages.notEligible}
                  </span>
                </div>
                <small>
                  {service.libraryLabel[locale]} · {service.categoryLabel[locale]}
                </small>
                <p>
                  {messages.qualification}: {getProviderQualificationStatusLabel(locale, service.qualificationStatus, service.requestStatus)} · {messages.capacityStatus}: {getProviderStatusLabel(locale, service.capacityStatus)}
                </p>
                {service.qualificationRationale ? <p className="whitespace-pre-wrap">{service.qualificationRationale}</p> : null}
                {service.blockingConditions?.some(conditionText) ? (
                  <ul className="ws-checks">
                    {service.blockingConditions.filter(conditionText).map((condition, index) => (
                      <li key={index}>{conditionText(condition)}</li>
                    ))}
                  </ul>
                ) : null}
                {service.qualificationExpiresAt ? (
                  <p>
                    {ar ? "صالح حتى" : "Valable jusqu’au"} <time dateTime={service.qualificationExpiresAt}>{formatDateCasablanca(service.qualificationExpiresAt, locale)}</time>
                  </p>
                ) : null}
                {service.eligibility.reasons.length > 0 ? (
                  <>
                    <p>{messages.eligibilityReasons}</p>
                    <ul className="ws-checks">
                      {service.eligibility.reasons.map((reason) => (
                        <li key={reason}>{getEligibilityReason(locale, reason)}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p>{messages.noEligibilityReason}</p>
                )}
              </li>
            );
          })}
        </ul>
        <fieldset className="contents" disabled={readOnly}>
          <form action={serviceAction} className="ws-form">
            <Hidden dashboard={dashboard} locale={locale} keyValue={keys.service} />
            <WorkspaceField id={field("service")} label={ar ? "إضافة خدمة" : "Ajouter un service"} wide>
              <select id={field("service")} name="serviceId" required value={selectedServiceId} onChange={(event) => setSelectedServiceId(event.target.value)}>
                <option value="">{ar ? "اختاروا خدمة" : "Choisir un service"}</option>
                {groupedServices.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.services.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.label[locale]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </WorkspaceField>
            <Foot state={stateService} messages={messages} busy={servicePending} disabled={!selectedServiceId} label={messages.requestService} />
          </form>
        </fieldset>
      </section>

      <section id="capacite" aria-labelledby={field("capacity-title")} className="ws-panel">
        <WorkspaceHeading id={field("capacity-title")} Icon={Gauge} tone="mint" title={messages.capacity} detail={ar ? "كم طلبا يمكنكم قبوله الآن، ومتى تبدأون." : "Combien de demandes vous pouvez prendre, et sous quel délai."} />
        <fieldset className="contents" disabled={readOnly}>
          <form action={capacityAction} className="ws-form">
            <Hidden dashboard={dashboard} locale={locale} keyValue={keys.capacity} />
            <WorkspaceField id={field("capacity-service")} label={messages.service} wide>
              <select id={field("capacity-service")} name="serviceId">
                <option value="">{messages.globalCapacity}</option>
                {dashboard.services.map((service) => (
                  <option key={service.id} value={service.serviceId}>
                    {service.label[locale]}
                  </option>
                ))}
              </select>
            </WorkspaceField>
            <WorkspaceField id={field("capacity-status")} label={messages.capacityStatus}>
              <select
                id={field("capacity-status")}
                name="capacityStatus"
                value={capacityStatus}
                onChange={(event) => {
                  const status = event.target.value as typeof capacityStatus;
                  setCapacityStatus(status);
                  if (status === "PAUSED") setAvailableUnits("");
                  else if (status === "FULL") setAvailableUnits("0");
                }}
              >
                {["AVAILABLE", "LIMITED", "FULL", "PAUSED"].map((status) => (
                  <option key={status} value={status}>
                    {getProviderStatusLabel(locale, status)}
                  </option>
                ))}
              </select>
            </WorkspaceField>
            <WorkspaceField id={field("units")} label={messages.available}>
              <Input id={field("units")} name="availableUnits" type="number" min={0} step={1} value={availableUnits} onChange={(event) => setAvailableUnits(event.target.value)} required={capacityStatus !== "PAUSED"} disabled={capacityStatus === "PAUSED"} dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id={field("lead")} label={messages.leadTime}>
              <Input id={field("lead")} name="leadTimeDays" type="number" min={0} max={3650} step={1} defaultValue={0} required dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id={field("capacity-reason")} label={messages.reason} wide>
              <Textarea id={field("capacity-reason")} name="reason" minLength={3} maxLength={500} rows={2} required />
            </WorkspaceField>
            <Foot state={stateCapacity} messages={messages} busy={capacityPending} label={messages.saveCapacity} />
          </form>
        </fieldset>
      </section>

      <section id="documents" aria-labelledby={field("documents-title")} className="ws-panel">
        <WorkspaceHeading id={field("documents-title")} Icon={FileUp} tone="coral" title={messages.documents} detail={ar ? "تبقى خاصة: يراها فريق ماتريسيا للتحقق فقط." : "Ils restent privés : seule l’équipe Matricia les ouvre pour vérifier."} />
        {dashboard.documents.length === 0 ? <p className="client-access-note">{messages.emptyDocuments}</p> : null}
        <ul className="ws-lines ws-lines--list">
          {dashboard.documents.map((document) => (
            <li key={document.id}>
              <span>
                {providerDocumentLabel(document.code, locale)}
                <small>
                  {getProviderStatusLabel(locale, document.status)} · {ar ? "نسخة" : "version"} {document.version}
                  {document.expiresOn ? ` · ${ar ? "ينتهي في" : "expire le"} ${readableDate(document.expiresOn, locale)}` : ""}
                </small>
                {document.rejectionReason ? <small>{document.rejectionReason}</small> : null}
              </span>
              {document.scanStatus === "CLEAN" ? (
                <a href={`/api/provider/documents/${document.id}`} className="client-ghost-link">
                  {ar ? "تنزيل الوثيقة" : "Télécharger"}
                </a>
              ) : (
                <span className="client-status-chip" data-tone="peach">
                  {document.scanStatus === "PENDING" ? (ar ? "الفحص جارٍ" : "Contrôle du fichier en cours") : ar ? "ملف محظور" : "Fichier bloqué"}
                </span>
              )}
            </li>
          ))}
        </ul>
        <fieldset className="contents" disabled={readOnly}>
          <form action={documentAction} className="ws-form" noValidate>
            <Hidden dashboard={dashboard} locale={locale} keyValue={keys.document} />
            <WorkspaceField id={field("file")} label={messages.documentFile} hint={messages.documentFileHelp} wide>
              <Input id={field("file")} name="documentFile" type="file" accept="application/pdf,image/jpeg,image/png" required aria-describedby={`${field("file")}-hint`} />
            </WorkspaceField>
            <WorkspaceField id={field("kind")} label={messages.documentKind}>
              <select
                id={field("kind")}
                name="documentKind"
                value={documentKind}
                onChange={(event) => {
                  setDocumentKind(event.target.value);
                  setDocumentCode(suggestedCode(event.target.value));
                }}
              >
                {DOCUMENT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {getProviderStatusLabel(locale, kind)}
                  </option>
                ))}
              </select>
            </WorkspaceField>
            <WorkspaceField id={field("code")} label={messages.documentCode} hint={ar ? "احتفظوا بالاسم نفسه لتعويض وثيقة أرسلت من قبل." : "Gardez ce nom pour remplacer un document déjà envoyé."}>
              <Input id={field("code")} name="code" required pattern="[A-Za-z][A-Za-z0-9_.\-]{1,79}" value={documentCode ?? suggestedCode(documentKind)} onChange={(event) => setDocumentCode(event.target.value)} aria-describedby={`${field("code")}-hint`} dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id={field("issuer")} label={messages.issuer}>
              <Input id={field("issuer")} name="issuerName" maxLength={200} />
            </WorkspaceField>
            <WorkspaceField id={field("reference")} label={messages.reference}>
              <Input id={field("reference")} name="referenceNumber" maxLength={200} dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id={field("issued")} label={messages.issuedOn}>
              <Input id={field("issued")} name="issuedOn" type="date" />
            </WorkspaceField>
            <WorkspaceField id={field("expires")} label={messages.expiresOn}>
              <Input id={field("expires")} name="expiresOn" type="date" />
            </WorkspaceField>
            {dashboard.services.length > 0 ? (
              <fieldset className="ws-form__wide">
                <legend>{messages.linkServices}</legend>
                <div className="ws-check-grid">
                  {dashboard.services.map((service) => (
                    <label key={service.id} className="ws-check">
                      <input type="checkbox" name="providerServiceIds" value={service.id} />
                      <span>{service.label[locale]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}
            <WorkspaceField id={field("change")} label={messages.changeReason} wide>
              <Textarea id={field("change")} name="changeReason" required minLength={3} maxLength={500} rows={2} />
            </WorkspaceField>
            <Foot state={stateDocument} messages={messages} busy={documentPending} label={messages.recordDocument} />
          </form>
        </fieldset>
      </section>
    </div>
  );
}

const DOCUMENT_KINDS = ["LEGAL", "FISCAL", "INSURANCE", "CERTIFICATION", "LICENSE", "ACCREDITATION", "REFERENCE", "PORTFOLIO", "PARTNER_CONTRACT"] as const;
const DEFAULT_DOCUMENT_CODE: Record<string, string> = { LEGAL: "REGISTRE_COMMERCE", FISCAL: "ATTESTATION_FISCALE", INSURANCE: "ASSURANCE_RC_PRO" };

/** A condition written by the reviewer is stored as `{ condition: "…" }`; older rows hold the text itself. */
function conditionText(condition: unknown): string {
  if (typeof condition === "string") return condition;
  if (condition && typeof condition === "object" && "condition" in condition && typeof condition.condition === "string") return condition.condition;
  return "";
}

function Foot({ state, messages, busy, disabled, label }: { state: ProviderActionState; messages: ProviderMessages; busy: boolean; disabled?: boolean; label: string }) {
  return (
    <div className="ws-form__foot">
      <Button disabled={busy || disabled} className="min-h-11">
        {busy ? messages.pending : label}
      </Button>
      <Feedback state={state} messages={messages} />
    </div>
  );
}
