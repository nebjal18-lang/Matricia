"use client";
import Link from "@/modules/shared/ui/intent-link";
import { useActionState, useId, useState, type FormEvent, type ReactNode } from "react";
import { Archive, Building2, ClipboardCheck, ListChecks, MapPin, RotateCcw, Settings2, TriangleAlert } from "lucide-react";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { errorReasonLabel } from "@/modules/shared/lib/format/readable";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure, WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { requestOrganizationMutation, type AdminActionState } from "./org-actions";
import { ProductionReference } from "./production-reference";

const ORGANIZATION_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED", "ARCHIVED"] as const;
const idle: AdminActionState = { status: "idle" };

const copy = {
  fr: {
    sent: "Demande envoyée. Elle attend maintenant une validation.",
    followUp: "Suivre les validations",
    pending: "Envoi…",
    next: "Ce qui se passe ensuite",
    createIdentity: "Identité de l’entreprise",
    createIdentityLead: "Tous les champs sont obligatoires.",
    iceHelp: "15 chiffres, sans espaces, comme sur le justificatif officiel. Ce n’est ni le RC ni l’IF.",
    reasonHelp: "10 caractères minimum. La personne qui valide lit ce texte.",
    createSteps: [
      "Votre demande est enregistrée. L’entreprise n’existe pas encore.",
      "Une autre personne de l’administration la valide. Vous ne pouvez pas valider votre propre demande.",
      "L’entreprise est créée avec l’état « En attente ». Son ICE reste à vérifier.",
    ],
    names: "Nom et présentation",
    contact: "Contact administratif",
    contactLead: "Pour joindre l’entreprise. L’adresse légale se modifie dans « Identité juridique ».",
    status: "État et motif",
    statusLead: "Changer l’état demande deux validations.",
    changes: "Vos changements",
    noChange: "Aucun changement pour l’instant.",
    editSteps: [
      "Une autre personne de l’administration valide. Il en faut deux pour changer l’état.",
      "Les contrats signés, les factures et l’historique ne changent pas.",
    ],
    lastChange: "Dernière modification",
    unknownDate: "Date inconnue",
    archiveEffects: "Ce que l’archivage change",
    disableEffects: "Ce que la désactivation change",
    archiveList: [
      ["L’accès est coupé", "Aucune personne de l’entreprise ne peut plus ouvrir son espace."],
      ["Rien n’est supprimé", "Les documents, contrats, factures et l’historique sont conservés."],
      ["Personne n’est prévenu automatiquement", "Prévenez l’entreprise vous-même avant d’envoyer la demande."],
      ["Les missions en cours restent à traiter", "Vérifiez-les avant : cette action ne les termine pas."],
    ],
    motive: "Votre demande",
    disableConfirm: "Je comprends : l’accès de l’entreprise sera coupé.",
    archiveSteps: ["Deux autres personnes de l’administration valident.", "L’état devient « Archivée » et l’accès est coupé.", "L’action est inscrite dans le journal, avec votre nom et le motif."],
    disableSteps: ["Deux autres personnes de l’administration valident.", "L’état devient « Suspendue » et l’accès est coupé.", "L’action est inscrite dans le journal, avec votre nom et le motif."],
    undo: "Revenir en arrière",
    undoLead: "Ouvrez « Modifier », remettez l’état « Active », puis faites valider. Un client doit avoir un dossier vérifié.",
    undoLink: "Ouvrir « Modifier »",
    difference: "Désactiver ou archiver ?",
    differenceDetail: "Les deux coupent l’accès et se défont.",
    differenceList: [
      ["Désactiver", "Pour une pause : un contrôle, un litige, un impayé."],
      ["Archiver", "Pour une entreprise qui n’utilise plus Matricia."],
      ["Supprimer", "Impossible ici : les pièces doivent être conservées."],
    ],
    journal: "Voir le journal",
  },
  ar: {
    sent: "أُرسل الطلب. ينتظر الآن المصادقة.",
    followUp: "متابعة المصادقات",
    pending: "جار الإرسال…",
    next: "ما الذي يحدث بعد ذلك",
    createIdentity: "هوية المؤسسة",
    createIdentityLead: "جميع الحقول إلزامية.",
    iceHelp: "15 رقماً دون مسافات، كما في الوثيقة الرسمية. ليس رقم السجل التجاري (RC) ولا المعرّف الضريبي (IF).",
    reasonHelp: "10 أحرف على الأقل. يقرأ هذا النص من يصادق على الطلب.",
    createSteps: [
      "يُسجَّل طلبكم. لا توجد المؤسسة بعد.",
      "يصادق عليه شخص آخر من الإدارة. لا يمكنكم المصادقة على طلبكم.",
      "تُنشأ المؤسسة بحالة « قيد الانتظار ». ويبقى رقم ICE قيد التحقق.",
    ],
    names: "الاسم والتقديم",
    contact: "جهة الاتصال الإدارية",
    contactLead: "للاتصال بالمؤسسة. يُعدَّل العنوان القانوني في « الهوية القانونية ».",
    status: "الحالة والسبب",
    statusLead: "تغيير الحالة يتطلب مصادقتين.",
    changes: "تعديلاتكم",
    noChange: "لا تعديل حتى الآن.",
    editSteps: [
      "يصادق شخص آخر من الإدارة. ويلزم شخصان لتغيير الحالة.",
      "لا تتغير العقود الموقعة ولا الفواتير ولا السجل.",
    ],
    lastChange: "آخر تعديل",
    unknownDate: "تاريخ غير معروف",
    archiveEffects: "ما الذي تغيّره الأرشفة",
    disableEffects: "ما الذي يغيّره التعطيل",
    archiveList: [
      ["يُقطع الوصول", "لا يستطيع أي شخص من المؤسسة فتح فضائه."],
      ["لا يُحذف شيء", "تُحفظ الوثائق والعقود والفواتير والسجل."],
      ["لا يُبلَّغ أحد تلقائياً", "أبلغوا المؤسسة بأنفسكم قبل إرسال الطلب."],
      ["تبقى المهام الجارية للمعالجة", "راجعوها قبل ذلك: هذا الإجراء لا ينهيها."],
    ],
    motive: "طلبكم",
    disableConfirm: "أفهم أن وصول المؤسسة سيُقطع.",
    archiveSteps: ["يصادق شخصان آخران من الإدارة.", "تصبح الحالة « مؤرشفة » ويُقطع الوصول.", "يُسجَّل الإجراء في الدفتر مع اسمكم والسبب."],
    disableSteps: ["يصادق شخصان آخران من الإدارة.", "تصبح الحالة « معلّقة » ويُقطع الوصول.", "يُسجَّل الإجراء في الدفتر مع اسمكم والسبب."],
    undo: "التراجع",
    undoLead: "افتحوا « تعديل »، وأعيدوا الحالة « نشطة »، ثم اطلبوا المصادقة. يجب أن يكون ملف العميل متحققاً منه.",
    undoLink: "فتح « تعديل »",
    difference: "تعطيل أم أرشفة؟",
    differenceDetail: "كلاهما يقطع الوصول ويمكن التراجع عنه.",
    differenceList: [
      ["تعطيل", "لتوقف مؤقت: مراقبة أو نزاع أو عدم أداء."],
      ["أرشفة", "لمؤسسة لم تعد تستخدم ماتريسيا."],
      ["حذف", "غير ممكن هنا: يجب حفظ الوثائق."],
    ],
    journal: "عرض الدفتر",
  },
} as const;

function Feedback({ state, locale, query }: { state: AdminActionState; locale: Locale; query: string }) {
  if (state.status === "success")
    return (
      <p role="status" className="ws-form__status">
        {copy[locale].sent} <Link className="client-text-link" href={`/${locale}/administration/operations${query}`}>{copy[locale].followUp}</Link>
      </p>
    );
  if (state.status !== "error") return null;
  return <p role="alert" className="ws-form__status">{state.reason === "CONFLICT" ? adminCopy(locale).conflictLead : errorReasonLabel(state.reason, locale)}</p>;
}

function NextSteps({ locale, steps, children }: { locale: Locale; steps: readonly string[]; children?: ReactNode }) {
  const id = useId();
  return (
    <section className="client-card" aria-labelledby={id}>
      <WorkspaceHeading id={id} Icon={ListChecks} tone="mint" title={copy[locale].next} />
      <ol className="ws-steps">{steps.map((step) => <li key={step}>{step}</li>)}</ol>
      {children}
    </section>
  );
}

export function CreateOrganizationForm({ locale, query, resourceId, idempotencyKey }: { locale: Locale; query: string; resourceId?: string; idempotencyKey?: string }) {
  const c = adminCopy(locale), t = copy[locale];
  const formKey = useId();
  const [state, action, pending] = useActionState(requestOrganizationMutation, idle);
  return (
    <form action={action} className="admin-form-layout">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey ?? `admin-org-${formKey}`} />
      <input type="hidden" name="locale" value={locale} />
      <ProductionReference locale={locale} />
      <input type="hidden" name="intent" value="CREATE_ORGANIZATION" />
      <input type="hidden" name="resourceId" value={resourceId ?? ""} />
      <div className="client-stack">
        <section className="client-card" aria-labelledby="create-identity">
          <WorkspaceHeading id="create-identity" Icon={Building2} title={t.createIdentity} detail={t.createIdentityLead} />
          <div className="ws-form">
            <WorkspaceField id="create-name" label={c.name}>
              <input id="create-name" name="displayName" required minLength={2} />
            </WorkspaceField>
            <WorkspaceField id="create-legal" label={c.legal}>
              <input id="create-legal" name="legalName" required minLength={2} />
            </WorkspaceField>
            <WorkspaceField id="create-ice" label="ICE" hint={t.iceHelp}>
              <input id="create-ice" name="ice" required minLength={15} maxLength={15} pattern="[0-9]{15}" inputMode="numeric" aria-describedby="create-ice-hint" dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id="create-kind" label={c.ownerKind}>
              <select id="create-kind" name="kind" required defaultValue="CLIENT">
                <option value="CLIENT">{c.kindClient}</option>
                <option value="PROVIDER">{c.kindProvider}</option>
                <option value="FRANCHISE">{c.kindFranchise}</option>
              </select>
            </WorkspaceField>
            <WorkspaceField id="create-reason" label={c.reason} hint={t.reasonHelp} wide>
              <textarea id="create-reason" name="reason" required minLength={10} aria-describedby="create-reason-hint" />
            </WorkspaceField>
            <div className="ws-form__foot">
              <button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? t.pending : c.createSubmit}</button>
              <Link href={`/${locale}/administration/entreprises${query}`} className="client-ghost-link">{c.cancel}</Link>
            </div>
            <Feedback state={state} locale={locale} query={query} />
          </div>
        </section>
      </div>
      <aside className="client-stack">
        <NextSteps locale={locale} steps={t.createSteps} />
      </aside>
    </form>
  );
}

export function EditOrganizationForm({
  locale,
  query,
  organizationId,
  displayName,
  legalName,
  status,
  updatedAt,
  details = {},
  rowVersion,
  idempotencyKey,
}: {
  locale: Locale;
  query: string;
  organizationId: string;
  displayName: string;
  legalName: string;
  status: string;
  updatedAt: string | null;
  details?: Record<string, unknown>;
  rowVersion?: number;
  idempotencyKey?: string;
}) {
  const c = adminCopy(locale), t = copy[locale];
  const formKey = useId();
  const [state, action, pending] = useActionState(requestOrganizationMutation, idle);
  const [changed, setChanged] = useState<readonly string[]>([]);
  const conflict = state.status === "error" && state.reason === "CONFLICT";
  const saved = (key: string) => String(details[key] ?? "");
  const labels: Record<string, string> = { displayName: c.name, acronym: c.acronym, description: c.description, address: c.address, city: c.city, postalCode: c.zip, phone: c.phone, email: c.email, website: c.web, status: c.state };
  const initial: Record<string, string> = { displayName, acronym: saved("acronym"), description: saved("description") || legalName, address: saved("address"), city: saved("city"), postalCode: saved("postalCode"), phone: saved("phone"), email: saved("email"), website: saved("website"), status };
  /** The list beside the form says what was really changed, as it is typed. */
  const compare = (event: FormEvent<HTMLFormElement>) => {
    const form = new FormData(event.currentTarget);
    setChanged(Object.keys(labels).filter((key) => String(form.get(key) ?? "").trim() !== initial[key]!.trim()));
  };
  return (
    <form action={action} className="admin-form-layout" onChange={compare}>
      <input type="hidden" name="idempotencyKey" value={idempotencyKey ?? `admin-org-${formKey}`} />
      <input type="hidden" name="locale" value={locale} />
      <ProductionReference locale={locale} />
      <input type="hidden" name="intent" value="CHANGE_CONFIGURATION" />
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="resourceId" value={organizationId} />
      <input type="hidden" name="expectedRowVersion" value={rowVersion ?? ""} />
      {(["legalForm", "adminLevel", "parent"] as const).map((key) => <input key={key} type="hidden" name={key} value={saved(key)} />)}
      <div className="client-stack">
        {conflict ? (
          <section role="alert" className="client-card" aria-labelledby="edit-conflict">
            <WorkspaceHeading id="edit-conflict" Icon={TriangleAlert} tone="coral" title={c.conflictTitle} detail={c.conflictLead}>
              <a href={`/${locale}/administration/entreprises/${organizationId}/modifier${query}`} className="admin-soft-cta">{c.reload}</a>
            </WorkspaceHeading>
          </section>
        ) : null}
        <section className="client-card" aria-labelledby="edit-names">
          <WorkspaceHeading id="edit-names" Icon={Building2} title={t.names} />
          <div className="ws-form">
            <WorkspaceField id="edit-name" label={c.name}>
              <input id="edit-name" name="displayName" required defaultValue={displayName} />
            </WorkspaceField>
            <WorkspaceField id="edit-acronym" label={c.acronym}>
              <input id="edit-acronym" name="acronym" defaultValue={initial.acronym} />
            </WorkspaceField>
            <WorkspaceField id="edit-desc" label={c.description} wide>
              <input id="edit-desc" name="description" defaultValue={initial.description} />
            </WorkspaceField>
          </div>
        </section>
        <section className="client-card" aria-labelledby="edit-contact">
          <WorkspaceHeading id="edit-contact" Icon={MapPin} tone="peach" title={t.contact} detail={t.contactLead} />
          <div className="ws-form">
            <WorkspaceField id="edit-address" label={`${c.address} *`} wide>
              <input id="edit-address" name="address" defaultValue={initial.address} required />
            </WorkspaceField>
            <WorkspaceField id="edit-city" label={c.city}>
              <input id="edit-city" name="city" defaultValue={initial.city} />
            </WorkspaceField>
            <WorkspaceField id="edit-zip" label={c.zip}>
              <input id="edit-zip" name="postalCode" defaultValue={initial.postalCode} dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id="edit-email" label={`${c.email} *`}>
              <input id="edit-email" name="email" defaultValue={initial.email} type="email" required dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id="edit-phone" label={c.phone}>
              <input id="edit-phone" name="phone" type="tel" defaultValue={initial.phone} dir="ltr" />
            </WorkspaceField>
            <WorkspaceField id="edit-web" label={c.web} wide>
              <input id="edit-web" name="website" defaultValue={initial.website} dir="ltr" />
            </WorkspaceField>
          </div>
        </section>
        <section className="client-card" aria-labelledby="edit-state">
          <WorkspaceHeading id="edit-state" Icon={Settings2} tone="mint" title={t.status} detail={t.statusLead} />
          <div className="ws-form">
            <WorkspaceField id="edit-status" label={c.state}>
              <select id="edit-status" name="status" required defaultValue={status}>
                {ORGANIZATION_STATUSES.map((value) => <option key={value} value={value}>{localizeStatus(value, locale)}</option>)}
              </select>
            </WorkspaceField>
            <WorkspaceField id="edit-reason" label={`${c.reason} *`} hint={t.reasonHelp} wide>
              <textarea id="edit-reason" name="reason" required minLength={10} aria-describedby="edit-reason-hint" />
            </WorkspaceField>
            <div className="ws-form__foot">
              <button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? t.pending : c.submit}</button>
              <Link href={`/${locale}/administration/entreprises/${organizationId}${query}`} className="client-ghost-link">{c.cancel}</Link>
            </div>
            <Feedback state={state} locale={locale} query={query} />
          </div>
        </section>
      </div>
      <aside className="client-stack">
        <section className="client-card" aria-labelledby="edit-changes" aria-live="polite">
          <WorkspaceHeading id="edit-changes" Icon={ClipboardCheck} title={t.changes} />
          {changed.length ? <ul className="ws-lines--list">{changed.map((key) => <li key={key}>{labels[key]}</li>)}</ul> : <p>{t.noChange}</p>}
        </section>
        <NextSteps locale={locale} steps={t.editSteps}>
          <p className="client-access-note">{t.lastChange} : {updatedAt ? formatDateTimeCasablanca(updatedAt, locale) : t.unknownDate}</p>
        </NextSteps>
      </aside>
    </form>
  );
}

export function ArchiveOrganizationForm({
  locale,
  query,
  organizationId,
  displayName,
  status,
  mode,
  idempotencyKey,
}: {
  locale: Locale;
  query: string;
  organizationId: string;
  displayName: string;
  status: string;
  mode: "archive" | "disable";
  idempotencyKey?: string;
}) {
  const c = adminCopy(locale), t = copy[locale];
  const formKey = useId();
  const [state, action, pending] = useActionState(requestOrganizationMutation, idle);
  const archive = mode === "archive";
  return (
    <form action={action} className="admin-archive-layout">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey ?? `admin-org-${formKey}`} />
      <input type="hidden" name="locale" value={locale} />
      <ProductionReference locale={locale} />
      <input type="hidden" name="intent" value={archive ? "RESTRICT_ENTITY" : "SUSPEND_ENTITY"} />
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="resourceId" value={organizationId} />
      <div className="client-stack">
        <section className="client-card" aria-labelledby="archive-effects">
          <WorkspaceHeading id="archive-effects" Icon={TriangleAlert} tone="coral" title={archive ? t.archiveEffects : t.disableEffects} detail={displayName}>
            <span className="client-status-chip" data-tone={status === "ACTIVE" ? "mint" : "sky"}>{localizeStatus(status, locale)}</span>
          </WorkspaceHeading>
          <ul className="ws-lines--list">
            {t.archiveList.map(([title, detail]) => <li key={title}><span><strong>{title}</strong><small>{detail}</small></span></li>)}
          </ul>
        </section>
        <section className="client-card" aria-labelledby="archive-request">
          <WorkspaceHeading id="archive-request" Icon={Archive} title={t.motive} />
          <div className="ws-form">
            <WorkspaceField id="archive-reason" label={`${archive ? c.archiveReason : c.reason} *`} hint={t.reasonHelp} wide>
              <textarea id="archive-reason" name="reason" required minLength={10} aria-describedby="archive-reason-hint" />
            </WorkspaceField>
            <WorkspaceField id="archive-note" label={c.note} wide>
              <textarea id="archive-note" name="note" maxLength={500} />
            </WorkspaceField>
            <label className="ws-check ws-form__wide">
              <input type="checkbox" name="confirmImpact" required />
              <span>{archive ? c.confirm : t.disableConfirm}</span>
            </label>
            <div className="ws-form__foot">
              <button type="submit" className="admin-danger-cta" disabled={pending}>{pending ? t.pending : archive ? c.confirmArchive : c.confirmDisable}</button>
              <Link href={`/${locale}/administration/entreprises/${organizationId}${query}`} className="client-ghost-link">{c.cancel}</Link>
            </div>
            <Feedback state={state} locale={locale} query={query} />
          </div>
        </section>
      </div>
      <aside className="client-stack">
        <NextSteps locale={locale} steps={archive ? t.archiveSteps : t.disableSteps}>
          <Link href={`/${locale}/administration/audit${query}`} className="client-text-link">{t.journal}</Link>
        </NextSteps>
        <section className="client-card" aria-labelledby="archive-undo">
          <WorkspaceHeading id="archive-undo" Icon={RotateCcw} tone="peach" title={t.undo} detail={t.undoLead} />
          <Link href={`/${locale}/administration/entreprises/${organizationId}/modifier${query}`} className="client-ghost-link">{t.undoLink}</Link>
        </section>
        <WorkspaceDisclosure Icon={ListChecks} title={t.difference} detail={t.differenceDetail}>
          <ul className="ws-lines--list">
            {t.differenceList.map(([title, detail]) => <li key={title}><span><strong>{title}</strong><small>{detail}</small></span></li>)}
          </ul>
        </WorkspaceDisclosure>
      </aside>
    </form>
  );
}
