"use client";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import { NoOperationalMissionNotice } from "@/modules/shared/ui/no-operational-mission-notice";
import { ObligationRetirementNotice,RetiredOperationalNotice } from "@/modules/shared/ui/obligation-retirement-notice";
import { ScopeReconciliationNotice } from "@/modules/shared/ui/scope-reconciliation-notice";
import Link from "@/modules/shared/ui/intent-link";
import { useRouter } from "next/navigation";
import { FileSignature,FolderKanban } from "lucide-react";
import { useOperationKey } from "@/modules/shared/lib/operation-key";
import { SubmitContractForm } from "./contract-actions";
import { SignatureReadinessNotice } from "@/modules/shared/ui/signature-readiness-notice";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { useActionState,useSyncExternalStore,useState } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { MoneyInput } from "@/modules/shared/ui/money-input";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { Label } from "@/modules/shared/ui/label";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatExactMoney,type ContractMissionDashboard } from "@/modules/shared/lib/contracts-missions/model";
import { acceptDelivery,createAmendment,createMission,type MissionActionState } from "./actions";
import { MissionContractSnapshotView } from "./contract-snapshot";
import type { MissionMessages } from "./messages";
const idle: MissionActionState = { status: "idle" },
  input = "min-h-11";
function subscribeHydration() {
  return () => {};
}
function clientSnapshot() {
  return true;
}
function serverSnapshot() {
  return false;
}
function useClientToken() {
  const [value] = useState(() => crypto.randomUUID());
  const hydrated = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot);
  return hydrated ? value : "";
}
function Feedback({ s, m }: { s: MissionActionState; m: MissionMessages }) {
  const x =
    s.status === "success"
      ? m.success
      : s.status === "error"
        ? s.reason === "VALIDATION"
          ? m.validation
          : s.reason === "FORBIDDEN"
            ? m.forbidden
            : s.reason === "CONFLICT"
              ? m.conflict
              : s.reason === "SIGNATURE_PREREQUISITES"
                ? m.signaturePrerequisites
                : s.reason === "CHECKLIST_REQUIRED"
                  ? m.checklistRequired
                  : s.reason === "CATALOG_SOURCE"
                    ? m.catalogSource
                    : s.reason === "PROOF_REQUIRED"
                      ? m.proofRequired
                      : m.failed
        : "";
  return (
    <p role={s.status === "error" ? "alert" : "status"} aria-live="polite" className={s.status === "error" ? "min-h-5 text-sm text-destructive" : "min-h-5 text-sm text-primary"}>
      {x}
    </p>
  );
}
function H({ locale, keyValue }: { locale: Locale; keyValue: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
    </>
  );
}
export function MissionPanel({ d, locale, m }: { d: ContractMissionDashboard; locale: Locale; m: MissionMessages }) {
  const fr = locale === "fr";
  return (
    <div className="client-stack">
      <section className="client-card" aria-labelledby="contracts-title">
        <WorkspaceHeading id="contracts-title" Icon={FileSignature} title={m.contracts} detail={fr ? "Préparer la mission ou demander un changement." : "إعداد المهمة أو طلب تغيير."} />
        {d.contracts.length === 0 ? <WorkspaceEmpty Icon={FileSignature} title={m.empty} /> : null}
        <ul className="ws-cards">
          {d.contracts.map((c) => (
            <li key={c.id}>
              <div className="ws-cards__head">
                <h3>{c.title || (fr ? "Contrat — objet à préciser" : "عقد — موضوع يحتاج إلى توضيح")}</h3>
                <span className="client-status-chip" data-tone={["ACTIVE", "AMENDED", "COMPLETED"].includes(c.status) ? "mint" : "sky"}>
                  {workflowStatusLabel(c.status, locale)}
                </span>
              </div>
              <dl className="ws-lines">
                <div>
                  <dt>{fr ? "Montant" : "المبلغ"}</dt>
                  <dd dir="ltr">{formatExactMoney(c.priceMinor, c.currency, locale)}</dd>
                </div>
                <div>
                  <dt>{m.provider}</dt>
                  <dd dir="auto">{c.providerOrganizationName || (fr ? "Identité à vérifier" : "هوية تتطلب التحقق")}</dd>
                </div>
                <div>
                  <dt>{m.signatures}</dt>
                  <dd dir="ltr">{c.signatureCount}/2</dd>
                </div>
                <div>
                  <dt>{m.version}</dt>
                  <dd>{c.currentVersion}</dd>
                </div>
              </dl>
              {c.status === "DRAFT" ? <SubmitContractForm contract={c} locale={locale} messages={m} /> : null}
              {c.status !== "DRAFT" ? <SignatureReadinessNotice locale={locale} readiness={c.signatureReadiness} /> : null}
              {["ACTIVE", "AMENDED"].includes(c.status) && !d.missions.some((x) => x.contractId === c.id) ? <MissionForm c={c} locale={locale} m={m} /> : null}
              {["ACTIVE", "AMENDED"].includes(c.status) ? <AmendForm c={c} locale={locale} m={m} /> : null}
              <Link className="client-text-link" href={`/${locale}/client/contrats?organizationId=${d.organizationId}#contrat-${c.id}`}>
                {fr ? "Lire le contrat" : "قراءة العقد"}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="client-card" aria-labelledby="missions-title">
        <WorkspaceHeading id="missions-title" Icon={FolderKanban} tone="mint" title={m.missions} detail={fr ? "Étapes et livrables convenus." : "المراحل والتسليمات المتفق عليها."} />
        <div className="client-stack">
          {d.missions.map((ms) => (
            <article key={ms.id} className="ws-panel">
              <div className="ws-cards__head">
                <h3>{ms.title || (locale === "fr" ? "Mission — objet à préciser" : "مهمة — موضوع يحتاج إلى توضيح")}</h3>
                <span className="client-status-chip" data-tone={ms.status === "COMPLETED" ? "mint" : "sky"}>
                  {workflowStatusLabel(ms.status, locale)}
                </span>
              </div>
              <ScopeReconciliationNotice required={ms.scopeReconciliationRequired} locale={locale} />
              <MissionContractSnapshotView snapshot={ms.contractSnapshot} missionId={ms.id} locale={locale} messages={m} />
              <div className="ws-pair">
                <div>
                  <h4 className="font-semibold">{m.milestones}</h4>
                  <ul className="client-stack">
                    {ms.milestones.map((x) => (
                      <li key={x.id} className="ws-panel">
                        <span className="font-medium">{x.title}</span>
                        <span className="ms-2 text-sm text-muted-foreground">
                          {workflowStatusLabel(x.status, locale)}
                          {x.dueAt ? ` · ${formatDateCasablanca(x.dueAt, locale)}` : ""}
                        </span>
                        <RetiredOperationalNotice retired={x.retired} locale={locale} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold">{m.deliverables}</h4>
                  <ul className="client-stack">
                    {ms.deliverables.map((x) => (
                      <li key={x.id} id={`deliverable-${x.id}`} className="ws-panel">
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="font-medium">{x.label}</span>
                          <span className="text-sm text-muted-foreground">
                            {workflowStatusLabel(x.status, locale)} · v{x.currentVersion}
                          </span>
                        </div>
                        <ObligationRetirementNotice retirement={x.retirement} locale={locale} />
                        {(x.scopeGeneration ?? 1) > 1 ? (
                          <p className="my-2 text-sm">
                            {locale === "ar" ? "التزام بديل باستلام مستقل عن التسليم السابق." : "Obligation de remplacement avec une réception indépendante de l’ancienne livraison."}
                          </p>
                        ) : null}
                        {x.retirement && x.criteria.length ? (
                          <ul className="my-2 space-y-1">
                            {x.criteria.map((criterion) => (
                              <li key={criterion.key}>
                                {criterion.label ?? criterion.key} · {workflowStatusLabel(criterion.status, locale)}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {!x.retirement && !ms.scopeReconciliationRequired && x.status === "SUBMITTED" ? <DeliverableReceipt deliverable={x} locale={locale} m={m} /> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
          {d.missions.length === 0 ? <WorkspaceEmpty Icon={FolderKanban} title={m.empty} /> : null}
        </div>
      </section>
    </div>
  );
}
function MissionForm({ c, locale, m }: { c: ContractMissionDashboard["contracts"][number]; locale: Locale; m: MissionMessages }) {
  if (c.missionPreparation && "no_mission_required" in c.missionPreparation) return <NoOperationalMissionNotice locale={locale} />;
  return <PreparedMissionForm c={c} locale={locale} m={m} />;
}
function PreparedMissionForm({ c, locale, m }: { c: ContractMissionDashboard["contracts"][number]; locale: Locale; m: MissionMessages }) {
  const key = useClientToken();
  const [s, a, p] = useActionState(createMission, idle);
  const plan = c.missionPreparation;
  if (!plan || "no_mission_required" in plan)
    return (
      <p role="status" className="client-access-note">
        {locale === "ar"
          ? "تعذر تحضير المهمة من العقد وقائمة التحقق المنشورة. أعد تحميل الصفحة أو اطلب مراجعة الملف."
          : "La préparation depuis le contrat et sa checklist publiée est indisponible. Rechargez la page ou demandez une revue du dossier."}
      </p>
    );
  return (
    <details className="ws-more">
      <summary>{m.createMission}</summary>
      <form action={a} className="ws-form">
        <H locale={locale} keyValue={key} />
        <input type="hidden" name="contractId" value={c.id} />
        <input type="hidden" name="contractVersionId" value={c.versionId} />
        <input type="hidden" name="templateHash" value={plan.template_hash} />
        <p className="ws-form__wide">
          {locale === "ar"
            ? "التسليمات من العقد. حدد الموعد والمسؤول ومعايير القبول لكل تسليم من قائمة التحقق المنشورة."
            : "Les livrables proviennent du contrat. Définissez pour chacun son échéance, son responsable et les critères de réception de la checklist publiée."}
        </p>
        {plan.deliverables.map((deliverable) => (
          <fieldset key={deliverable.key} className="ws-panel ws-form__wide">
            <legend>{locale === "ar" ? deliverable.label_ar : deliverable.label_fr}</legend>
            {deliverable.source_description ? <p dir="auto">{deliverable.source_description}</p> : null}
            <input type="hidden" name="deliverableKey" value={deliverable.key} />
            <div className="ws-form">
              <WorkspaceField id={`${c.id}-${deliverable.key}-due`} label={m.due}>
                <Input id={`${c.id}-${deliverable.key}-due`} name={`dueAt:${deliverable.key}`} type="date" className={input} />
              </WorkspaceField>
              <WorkspaceField id={`${c.id}-${deliverable.key}-owner`} label={locale === "ar" ? "المسؤول" : "Responsable"}>
                <select id={`${c.id}-${deliverable.key}-owner`} name={`owner:${deliverable.key}`} defaultValue={plan.provider_organization_id}>
                  <option value={plan.provider_organization_id}>{m.provider}</option>
                  <option value={plan.client_organization_id}>{locale === "ar" ? "مؤسستكم" : "Votre organisation"}</option>
                </select>
              </WorkspaceField>
            </div>
            <p className="text-sm font-medium">{locale === "ar" ? "معايير القبول" : "Critères de réception"}</p>
            {deliverable.required_criteria?.length
              ? deliverable.required_criteria.map((criterion) => (
                  <div key={criterion.key} className="ws-panel">
                    <input type="hidden" name={`criterion:${deliverable.key}`} value={criterion.key} />
                    <span>{locale === "ar" ? criterion.label_ar : criterion.label_fr}</span>
                    <p className="text-xs text-muted-foreground">
                      {locale === "ar" ? "معيار مثبت في النسخة الموقعة، لا يمكن استبداله باختيار تشغيلي." : "Critère figé dans la version signée, sans substitution par un choix opérationnel."}
                    </p>
                  </div>
                ))
              : plan.criteria.map((criterion) => (
                  <label key={criterion.key} className="ws-check">
                    <input type="checkbox" name={`criterion:${deliverable.key}`} value={criterion.key} />
                    <span>
                      {locale === "ar" ? criterion.label_ar : criterion.label_fr}
                      {criterion.proof_required ? <span className="block text-xs text-muted-foreground">{locale === "ar" ? "دليل مطلوب" : "Preuve requise"}</span> : null}
                    </span>
                  </label>
                ))}
          </fieldset>
        ))}
        <div className="ws-form__foot">
          <Button disabled={p || !key} className="min-h-11">
            {p ? m.pending : m.createMission}
          </Button>
          <Feedback s={s} m={m} />
        </div>
      </form>
    </details>
  );
}
function AmendForm({ c, locale, m }: { c: ContractMissionDashboard["contracts"][number]; locale: Locale; m: MissionMessages }) {
  const key = useClientToken();
  const [s, a, p] = useActionState(createAmendment, idle);
  const [fields, setFields] = useState({ reason: "", scopeDelta: "", deadlineDeltaDays: "0" });
  const change = (name: keyof typeof fields, value: string) => setFields((previous) => ({ ...previous, [name]: value }));
  return (
    <details className="ws-more">
      <summary>{m.amend}</summary>
      <form action={a} className="ws-form">
        <H locale={locale} keyValue={key} />
        <input type="hidden" name="contractId" value={c.id} />
        <input type="hidden" name="expectedContractVersionId" value={c.versionId} />
        <input type="hidden" name="expectedContractHash" value={c.contentHash} />
        <WorkspaceField id={`${c.id}-reason`} label={m.reason} wide>
          <textarea id={`${c.id}-reason`} name="reason" value={fields.reason} onChange={(event) => change("reason", event.target.value)} required minLength={3} maxLength={2000} />
        </WorkspaceField>
        <WorkspaceField id={`${c.id}-scope`} label={m.scope} wide>
          <textarea
            id={`${c.id}-scope`}
            name="scopeDelta"
            value={fields.scopeDelta}
            onChange={(event) => change("scopeDelta", event.target.value)}
            required
            minLength={2}
            maxLength={4000}
            dir="auto"
          />
        </WorkspaceField>
        <WorkspaceField
          id={`${c.id}-price`}
          label={locale === "ar" ? "فرق السعر" : "Différence de prix"}
          hint={locale === "ar" ? "اكتبوا -500 لتخفيض السعر، و0 إن لم يتغير." : "Écrivez -500 pour baisser le prix, 0 s’il ne change pas."}
        >
          <MoneyInput id={`${c.id}-price`} name="priceDeltaMinor" defaultMinor="0" currency={c.currency} locale={locale} signed describedBy={`${c.id}-price-hint`} />
        </WorkspaceField>
        <WorkspaceField id={`${c.id}-deadline`} label={m.deadlineDelta}>
          <Input
            id={`${c.id}-deadline`}
            name="deadlineDeltaDays"
            type="number"
            step={1}
            value={fields.deadlineDeltaDays}
            onChange={(event) => change("deadlineDeltaDays", event.target.value)}
            required
            className={input}
            dir="ltr"
          />
        </WorkspaceField>
        <div className="ws-form__foot">
          <Button disabled={p || !key} className="min-h-11">
            {p ? m.pending : m.amend}
          </Button>
          <Feedback s={s} m={m} />
        </div>
      </form>
    </details>
  );
}
function AcceptForm({ deliverable, locale, m }: { deliverable: ContractMissionDashboard["missions"][number]["deliverables"][number]; locale: Locale; m: MissionMessages }) {
  const router = useRouter(),
    [key, renewKey] = useOperationKey();
  const [s, a, p] = useActionState(async (previous: MissionActionState, form: FormData) => {
    const result = await acceptDelivery(previous, form);
    if (result.status === "success") {
      renewKey();
      router.refresh();
    }
    return result;
  }, idle);
  if (deliverable.proofScanStatus === "PENDING" || deliverable.proofScanStatus === "INFECTED" || deliverable.proofScanStatus === "ERROR")
    return (
      <p role="status" className="mt-4 rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
        {deliverable.proofScanStatus === "PENDING"
          ? locale === "ar"
            ? "يصبح القرار متاحاً بعد اكتمال فحص كل الأدلة بنتيجة سليمة."
            : "La décision sera disponible lorsque toutes les preuves auront terminé leur analyse de sécurité."
          : locale === "ar"
            ? "تعذر قبول الدليل بعد التحليل الأمني. يبقى الاستلام مغلقاً."
            : "Une preuve n’a pas passé l’analyse de sécurité. La réception reste fermée."}{" "}
        <strong dir="ltr">{workflowStatusLabel(deliverable.proofScanStatus, locale)}</strong>
      </p>
    );
  return (
    <form action={a} className="mt-4 space-y-3">
      {deliverable.proofScanStatus === "NONE" ? (
        <p role="status">
          {locale === "ar"
            ? "لا يوجد إثبات مرفق بهذه النسخة. يمكنكم مع ذلك تسجيل الاستلام حسب المعايير."
            : "Aucune preuve n’est jointe à cette version. Vous pouvez tout de même enregistrer la réception selon les critères."}
        </p>
      ) : null}
      <H locale={locale} keyValue={key} />
      <input type="hidden" name="deliverableId" value={deliverable.id} />
      <input type="hidden" name="expectedDeliveryVersion" value={deliverable.currentVersion} />
      {deliverable.criteria.map((x, i) => (
        <fieldset key={x.key} className="rounded-md border p-3">
          <legend className="px-1 text-sm font-medium">{x.label ?? x.key}</legend>
          <input type="hidden" name="criterionKey" value={x.key} />
          <Label htmlFor={`${deliverable.id}-status-${i}`}>{m.status}</Label>
          <select id={`${deliverable.id}-status-${i}`} name="criterionStatus" required className="min-h-11 w-full rounded-md border bg-background px-3">
            <option value="COMPLIANT">{m.compliant}</option>
            <option value="NONCOMPLIANT">{m.noncompliant}</option>
            <option value="NA">{m.na}</option>
          </select>
          <Label htmlFor={`${deliverable.id}-${i}`}>
            {m.comment} ({locale === "ar" ? "سبب الرفض: 3 أحرف على الأقل" : "motif de refus : 3 caractères minimum"})
          </Label>
          <Input id={`${deliverable.id}-${i}`} name="criterionComment" maxLength={1000} />
        </fieldset>
      ))}
      <Button disabled={p} className="min-h-11 w-full">
        {p ? m.pending : m.accept}
      </Button>
      <Feedback s={s} m={m} />
    </form>
  );
}
export function DeliverableReceipt({ deliverable, locale, m }: { deliverable: ContractMissionDashboard["missions"][number]["deliverables"][number]; locale: Locale; m: MissionMessages }) {
  if (deliverable.retirement || deliverable.status !== "SUBMITTED") return null;
  if (deliverable.criteria.length === 0)
    return (
      <p role="status" className="client-access-note">
        {locale === "ar" ? "لا يمكن تسجيل الاستلام: لا يوجد معيار قبول على هذا التسليم." : "La réception ne peut pas être enregistrée : ce livrable n’a aucun critère d’acceptation."}
      </p>
    );
  return <AcceptForm deliverable={deliverable} locale={locale} m={m} />;
}
