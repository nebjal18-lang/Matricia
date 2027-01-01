"use client";

import { useActionState,useEffect,useState,type FormEvent,type ReactNode } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { useRouter } from "next/navigation";
import { Building2,ClipboardCheck,CreditCard,FileSignature,ListChecks,Mail,RefreshCw,Rocket,ShieldCheck,Tags,Users } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { sectionFields,type ConfigurationActionState } from "@/modules/shared/lib/platform-configuration/model";
import { managePlatformConfiguration } from "./actions";
import { actionMessage,configurationCopy,environmentLabel,sectionCopy } from "./copy";
import {
activeRevision,
clearSecretFields,
configurationProgress,
displayTimestamp,
editableRevision,
mayReview,
probeFresh,
visibleFieldValue,
type ConfigurationDashboardView,
type ConfigurationRevision,
type ConfigurationSection,
type ConfigurationSectionData,
} from "./view-model";

/** Fictitious example identity offered until a real COMPANY revision exists; mirrors the public legal sample. */
const companySample: Record<string, string> = {
  legalName: "Matricia Exemple SARL (identité fictive)",
  displayName: "Matricia",
  ice: "",
  rc: "Casablanca 000000",
  ifNumber: "00000000",
  address: "1 boulevard de l’Exemple (adresse fictive)",
  city: "Casablanca",
  country: "MA",
  currency: "MAD",
  supportEmail: "contact@matricia.invalid",
  supportPhone: "",
  websiteUrl: "",
  defaultLocale: "fr",
  timezone: "Africa/Casablanca",
  legalForm: "SARL au capital de 100 000 MAD (exemple)",
  publicationDirector: "Direction générale de Matricia Exemple",
  hostName: "Hébergeur Exemple (fictif)",
  hostAddress: "10 rue de l’Hébergement, Casablanca (adresse fictive)",
  privacyEmail: "donnees-personnelles@matricia.invalid",
  retentionFr: "Durée de la relation contractuelle puis 5 ans (valeur d’exemple)",
  retentionAr: "مدة العلاقة التعاقدية ثم 5 سنوات (قيمة على سبيل المثال)",
  termsApprovalReference: "EXEMPLE-2026-10-31",
};
const defaults: Record<string, string> = {
  country: "MA",
  currency: "MAD",
  defaultLocale: "fr",
  timezone: "Africa/Casablanca",
  PAYPAL_ENV: "sandbox",
  YOUSIGN_ENVIRONMENT: "sandbox",
};
const sectionIcons = { COMPANY: Building2, RESEND: Mail, PAYPAL: CreditCard, YOUSIGN: FileSignature, SCANNER: ShieldCheck };

function useConfigurationCommand(locale: Locale, initialIntent: string, formId: string) {
  const [state, action, pending] = useActionState(managePlatformConfiguration, { status: "idle" } as ConfigurationActionState);
  const [intent, setIntent] = useState(initialIntent);
  const router = useRouter();
  useEffect(() => {
    if (!pending && state.status !== "idle") {
      const form = document.getElementById(formId);
      clearSecretFields(form instanceof HTMLFormElement ? form : null);
      document.getElementById(`${formId}-notice`)?.focus();
      if (state.status === "success") router.refresh();
    }
  }, [state, pending, router, formId]);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (submitter instanceof HTMLButtonElement && submitter.value) setIntent(submitter.value);
  }
  const notice = (
    <p id={`${formId}-notice`} tabIndex={-1} role={state.status === "error" ? "alert" : "status"} aria-live="polite" className="ws-form__status">
      {actionMessage(state.status, state.reason, intent, locale)}
    </p>
  );
  return { state, action, pending, formId, onSubmit, notice };
}

function Hidden({ locale, section, keyValue, revision }: { locale: Locale; section: ConfigurationSection; keyValue: string; revision?: ConfigurationRevision }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="section" value={section} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
      {revision ? (
        <>
          <input type="hidden" name="revisionId" value={revision.id} />
          <input type="hidden" name="contentHash" value={revision.content_hash} />
          {revision.status === "ACTIVE" ? <input type="hidden" name="expectedActiveId" value={revision.id} /> : null}
        </>
      ) : null}
    </>
  );
}
function SectionStatus({ value, locale }: { value: ConfigurationRevision["status"] | null; locale: Locale }) {
  const c = configurationCopy(locale),
    text = value === "ACTIVE" ? c.active : value === "DRAFT" ? c.draft : value === "REJECTED" ? c.rejected : value === "RETIRED" ? c.retired : c.missing;
  return (
    <span className="client-status-chip" data-tone={value === "ACTIVE" ? "mint" : value === "DRAFT" ? "violet" : value === "REJECTED" ? "coral" : "peach"}>
      {text}
    </span>
  );
}
function Field({
  section,
  field,
  settings,
  saved,
  locale,
  disabled,
  onChange,
}: {
  section: ConfigurationSection;
  field: (typeof sectionFields)[ConfigurationSection][number];
  settings: Record<string, string>;
  saved: boolean;
  locale: Locale;
  disabled: boolean;
  onChange: (key: string, value: string) => void;
}) {
  const c = configurationCopy(locale),
    id = `configuration-${section}-${field.key}`,
    label = locale === "fr" ? field.labelFr : field.labelAr;
  const required = field.required && !(field.secret && saved),
    name = `${field.secret ? "secret" : "settings"}:${field.key}`;
  const common = { id, name, required, disabled, "aria-describedby": field.secret ? `${id}-hint` : undefined };
  const selected = visibleFieldValue(settings, field, defaults);
  let input: ReactNode;
  if (field.key === "defaultLocale")
    input = (
      <select {...common} value={selected} onChange={(event) => onChange(field.key, event.currentTarget.value)}>
        <option value="fr">Français</option>
        <option value="ar">العربية</option>
      </select>
    );
  else if (field.key === "PAYPAL_ENV" || field.key === "YOUSIGN_ENVIRONMENT")
    input = (
      <select {...common} value={selected} onChange={(event) => onChange(field.key, event.currentTarget.value)}>
        <option value="sandbox">{locale === "fr" ? "Test · sandbox" : "اختبار · sandbox"}</option>
        <option value="live">{locale === "fr" ? "Production · réel" : "الإنتاج · فعلي"}</option>
      </select>
    );
  else if (field.secret)
    input = (
      <input
        {...common}
        type="password"
        data-configuration-secret="true"
        autoComplete="new-password"
        spellCheck={false}
        dir="ltr"
        maxLength={field.key.includes("CERTIFICATE") ? 48000 : 4000}
      />
    );
  else
    input = (
      <input
        {...common}
        type={field.type === "email" || field.type === "url" || field.type === "tel" ? field.type : "text"}
        value={selected}
        onChange={(event) => onChange(field.key, event.currentTarget.value)}
        maxLength={field.key === "EMAIL_RECIPIENT_ALLOWLIST" ? 4000 : field.key === "address" ? 1000 : 500}
        dir={field.type === "email" || field.type === "url" || field.key.includes("URL") || field.key.includes("ID") ? "ltr" : undefined}
      />
    );
  return (
    <div className="ws-field">
      <label htmlFor={id}>{required ? `${label} *` : label}</label>
      {input}
      {field.secret ? <small id={`${id}-hint`}>{saved ? `${c.secretSaved} · ${c.secretReplace}` : c.secretMissing}</small> : null}
    </div>
  );
}
function SectionEditor({ locale, section, keyValue, canWrite, open }: { locale: Locale; section: ConfigurationSectionData; keyValue: string; canWrite: boolean; open: boolean }) {
  const c = configurationCopy(locale),
    copy = sectionCopy(section.section, locale),
    Icon = sectionIcons[section.section],
    source = editableRevision(section),
    active = activeRevision(section);
  const command = useConfigurationCommand(locale, "save", `form-save-${section.section}`);
  const [settings, setSettings] = useState<Record<string, string>>(source?.settings ?? (section.section === "COMPANY" ? companySample : {}));
  return (
    <WorkspaceDisclosure id={`configuration-${section.section.toLowerCase()}`} Icon={Icon} tone={active ? "mint" : "peach"} title={copy.title} detail={copy.lead} open={open}>
      <p className="client-access-note">
        <SectionStatus value={source?.status ?? null} locale={locale} />{" "}
        {active ? `${c.current} · ${displayTimestamp(active.approved_at ?? active.created_at, locale)}` : section.section === "COMPANY" ? c.companySample : null}
      </p>
      <p className="client-access-note">{section.section === "COMPANY" ? c.companyHint : c.secretsHint}</p>
      {command.notice}
      {command.state.status === "error" && section.section !== "COMPANY" ? <p className="client-access-note">{c.secretCleared}</p> : null}
      <form id={command.formId} action={command.action} onSubmit={command.onSubmit} aria-busy={command.pending} className="client-stack">
        <Hidden locale={locale} section={section.section} keyValue={keyValue} />
        <input type="hidden" name="intent" value="save" />
        <input type="hidden" name="expectedActiveId" value={section.active_revision_id ?? ""} />
        {source ? (
          <>
            <input type="hidden" name="sourceRevisionId" value={source.id} />
            <input type="hidden" name="sourceHash" value={source.content_hash} />
          </>
        ) : null}
        <fieldset className="ws-form" disabled={command.pending || !canWrite}>
          <legend className="sr-only">{copy.title}</legend>

          {sectionFields[section.section].map((field) => (
            <Field
              key={field.key}
              section={section.section}
              field={field}
              settings={settings}
              saved={source?.secret_keys.includes(field.key) ?? false}
              locale={locale}
              disabled={!canWrite}
              onChange={(key, value) => setSettings((previous) => ({ ...previous, [key]: value }))}
            />
          ))}
        </fieldset>
        {canWrite ? (
          <div className="ws-form__foot">
            <button type="submit" className="admin-primary-cta" disabled={command.pending}>
              {command.pending ? c.saving : c.save}
            </button>
            <p className="client-access-note">{c.saveHint}</p>
          </div>
        ) : (
          <p className="client-access-note">{c.readOnly}</p>
        )}
      </form>
    </WorkspaceDisclosure>
  );
}
function RevisionReview({
  locale,
  revision,
  data,
  keyValue,
  now,
}: {
  locale: Locale;
  revision: ConfigurationRevision;
  data: ConfigurationDashboardView;
  keyValue: string;
  now: number;
}) {
  const c = configurationCopy(locale),
    s = sectionCopy(revision.section, locale),
    command = useConfigurationCommand(locale, "test", `form-review-${revision.id}`),
    reviewer = mayReview(revision, data),
    fresh = probeFresh(revision, now),
    provider = revision.section !== "COMPANY";
  const [decisionReason, setDecisionReason] = useState("");
  const superseded = revision.status === "DRAFT" && !data.sections.some((section) => section.section === revision.section && section.latest_revision_id === revision.id);
  const probeLabel = !revision.probe ? c.notTested : revision.probe.status === "FAIL" ? c.testFailed : fresh ? c.tested : c.staleTest;
  return (
    <article>
      <div className="ws-cards__head">
        <h3>
          {s.title} · {displayTimestamp(revision.created_at, locale)}
        </h3>
        <SectionStatus value={revision.status} locale={locale} />
      </div>
      {provider ? (
        <>
          <p>
            <strong>{probeLabel}</strong>
          </p>
          {revision.probe ? (
            <dl className="ws-lines">
              <div>
                <dt>{c.checkedAt}</dt>
                <dd>
                  <bdi>{displayTimestamp(revision.probe.checked_at, locale)}</bdi>
                </dd>
              </div>
              <div>
                <dt>{c.validUntil}</dt>
                <dd>
                  <bdi>{displayTimestamp(revision.probe.valid_until, locale)}</bdi>
                </dd>
              </div>
            </dl>
          ) : null}
          <p className="client-access-note">{c.testHint}</p>
        </>
      ) : null}
      <details className="ws-more">
        <summary>{locale === "fr" ? "Voir ce qui a été saisi" : "عرض ما تم إدخاله"}</summary>
        <dl className="ws-lines">
          {sectionFields[revision.section].map((field) => (
            <div key={field.key}>
              <dt>{locale === "fr" ? field.labelFr : field.labelAr}</dt>
              <dd>{field.secret ? (revision.secret_keys.includes(field.key) ? c.secretSaved : c.secretMissing) : revision.settings[field.key] || "—"}</dd>
            </div>
          ))}
        </dl>
      </details>
      {command.notice}
      {superseded ? <p className="client-access-note">{c.superseded}</p> : null}
      {data.can_write && !superseded && (revision.status === "DRAFT" || revision.status === "ACTIVE") ? (
        <form id={command.formId} action={command.action} onSubmit={command.onSubmit} aria-busy={command.pending} className="client-stack">
          <Hidden locale={locale} section={revision.section} keyValue={keyValue} revision={revision} />
          {provider ? (
            <button name="intent" value="test" className="admin-soft-cta" disabled={command.pending} formNoValidate>
              {c.test}
            </button>
          ) : null}
          {revision.status === "DRAFT" ? (
            reviewer ? (
              <>
                <div className="ws-field">
                  <label htmlFor={`decision-${revision.id}`}>{c.decisionReason}</label>
                  <textarea
                    id={`decision-${revision.id}`}
                    name="reason"
                    value={decisionReason}
                    onChange={(event) => setDecisionReason(event.currentTarget.value)}
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={2}
                    disabled={command.pending}
                  />
                </div>
                <label className="ws-check">
                  <input type="checkbox" name="reviewConfirmed" required disabled={command.pending} />
                  <span>{c.confirmReview}</span>
                </label>
                <div className="ws-form__foot">
                  <button name="intent" value="approve" disabled={command.pending || (provider && !fresh)} className="admin-primary-cta">
                    {c.approve}
                  </button>
                  <button name="intent" value="reject" disabled={command.pending} className="admin-soft-cta">
                    {c.reject}
                  </button>
                </div>
                {provider && !fresh ? <p className="client-access-note">{c.probeRequired}</p> : null}
              </>
            ) : (
              <p className="client-access-note">{c.ownRevision}</p>
            )
          ) : (
            <>
              <div className="ws-field">
                <label htmlFor={`disable-${revision.id}`}>{c.decisionReason}</label>
                <textarea
                  id={`disable-${revision.id}`}
                  name="reason"
                  value={decisionReason}
                  onChange={(event) => setDecisionReason(event.currentTarget.value)}
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={2}
                  disabled={command.pending}
                />
              </div>
              <button name="intent" value="disable" className="admin-soft-cta" disabled={command.pending}>
                {c.disable}
              </button>
            </>
          )}
        </form>
      ) : null}
    </article>
  );
}
function ModuleLinks({ locale, links }: { locale: Locale; links: [string, string, string][] }) {
  return (
    <ul className="ws-lines ws-lines--list">
      {links.map(([path, fr, ar]) => (
        <li key={path}>
          <span>{locale === "fr" ? fr : ar}</span>
          <Link href={`/${locale}/${path}`} className="client-text-link" aria-label={`${locale === "fr" ? "Ouvrir" : "فتح"} — ${locale === "fr" ? fr : ar}`}>
            {locale === "fr" ? "Ouvrir" : "فتح"}
          </Link>
        </li>
      ))}
    </ul>
  );
}
export function ConfigurationPanel({ locale, data, keys, observedAt }: { locale: Locale; data: ConfigurationDashboardView; keys: Record<string, string>; observedAt: string }) {
  const c = configurationCopy(locale),
    progress = configurationProgress(data),
    router = useRouter(),
    now = Date.parse(observedAt);
  const revisions = data.sections.flatMap((section) => section.revisions);
  const next = data.sections.find((section) => !activeRevision(section))?.section;
  return (
    <div className="client-stack" dir={locale === "ar" ? "rtl" : "ltr"}>
      <section className="client-card client-stack" aria-labelledby="configuration-progress">
        <WorkspaceHeading
          id="configuration-progress"
          Icon={ListChecks}
          title={`${c.progress} : ${progress.active} / ${progress.total}`}
          detail={`${c.environment} : ${environmentLabel(data.environment, locale)}. ${c.progressHint}`}
        >
          <a href="#configuration-step-review" className="admin-soft-cta">
            {c.reviewTitle}
          </a>
        </WorkspaceHeading>
        <progress max={progress.total} value={progress.active} aria-label={c.progress} className="ws-meter" />
      </section>
      {data.sections.map((section) => (
        <SectionEditor
          key={`${section.section}:${section.latest_revision_id}:${section.active_revision_id}`}
          locale={locale}
          section={section}
          keyValue={keys[`save:${section.section}`]!}
          canWrite={data.can_write}
          open={section.section === next}
        />
      ))}
      <WorkspaceDisclosure Icon={Tags} title={c.business} detail={c.businessHint}>
        <ModuleLinks
          locale={locale}
          links={[
            ["administration/finance", "Abonnements, tarifs et promotions", "الخطط والأسعار والعروض"],
            ["administration/fiscalite-maroc", "TVA et règles fiscales", "الضريبة والقواعد الجبائية"],
            ["administration/politiques-contrats", "Contrats et commissions", "العقود والعمولات"],
            ["administration/catalogue", "Services proposés", "الخدمات المقترحة"],
            ["administration/notifications/modeles", "Textes des notifications", "نصوص الإشعارات"],
            ["administration/signatures", "Signatures", "التوقيعات"],
          ]}
        />
      </WorkspaceDisclosure>
      <WorkspaceDisclosure Icon={Users} title={c.team} detail={c.teamHint}>
        <ModuleLinks
          locale={locale}
          links={[
            ["administration/utilisateurs", "Utilisateurs", "المستخدمون"],
            ["administration/utilisateurs/inviter", "Inviter une personne", "دعوة شخص"],
            ["securite/compte", "Activer la double authentification", "تفعيل المصادقة الثنائية"],
            ["securite/sessions", "Appareils connectés", "الأجهزة المتصلة"],
          ]}
        />
      </WorkspaceDisclosure>
      <section id="configuration-step-review" className="client-card client-stack scroll-mt-24" aria-labelledby="configuration-review-title">
        <WorkspaceHeading id="configuration-review-title" Icon={ClipboardCheck} tone="mint" title={c.reviewTitle} detail={revisions.length ? c.noDelivery : c.noVersion}>
          <button type="button" onClick={() => router.refresh()} className="admin-soft-cta">
            <RefreshCw className="size-4" aria-hidden="true" />
            {c.refresh}
          </button>
        </WorkspaceHeading>
        {revisions.length ? (
          <div className="ws-cards" data-wide="true">
            {revisions.map((revision) => (
              <RevisionReview
                key={`${revision.id}:${revision.status}:${revision.probe?.checked_at ?? "none"}`}
                locale={locale}
                revision={revision}
                data={data}
                keyValue={keys[`revision:${revision.id}`]!}
                now={now}
              />
            ))}
          </div>
        ) : null}
      </section>
      <WorkspaceDisclosure Icon={Rocket} tone="coral" title={c.awaitingChecks} detail={c.launchHint}>
        <ModuleLinks
          locale={locale}
          links={[
            ["administration/preparation", "Préparer l’ouverture", "التحضير للافتتاح"],
            ["administration/confidentialite", "Données personnelles", "البيانات الشخصية"],
            ["administration/operations", "État des services", "حالة الخدمات"],
          ]}
        />
      </WorkspaceDisclosure>
    </div>
  );
}
