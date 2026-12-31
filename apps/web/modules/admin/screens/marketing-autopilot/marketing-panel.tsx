"use client";
import { formatMinorAmount } from "@/modules/shared/lib/format/display";
import { useActionState,useId,useState,type FormEvent,type ReactNode } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Label } from "@/modules/shared/ui/label";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { type MarketingDashboard } from "@/modules/shared/lib/marketing-autopilot/model";
import type { MarketingBrandDefaults } from "@/modules/shared/lib/marketing-autopilot/brand-defaults-model";
import { approveCampaign,createCampaign,initializeTemplates,recordConsent,reviewBrandEvidence,saveBrandKit,scheduleCampaign,type MarketingActionState } from "./actions";
import { CalendarManagement } from "./calendar-management";
import type { MarketingMessages } from "./messages";
import {
BadgeCheck,
CalendarClock,
ChartNoAxesColumn,
FileSearch,
Handshake,
LayoutTemplate,
Megaphone,
Palette,
PenLine,
Send,
ShieldCheck,
Users,
} from "lucide-react";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

const idle: MarketingActionState = { status: "idle" };
const control = "min-h-11 w-full rounded-md border bg-background px-3 text-base";
function localized(values: Record<string, string>, code: string, unknown: string) {
  return values[code] ?? unknown;
}
function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
function Hidden({ locale, keyValue }: { locale: Locale; keyValue: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
    </>
  );
}
function Feedback({ state, m }: { state: MarketingActionState; m: MarketingMessages }) {
  const message =
    state.status === "success"
      ? m.success
      : state.status === "error"
        ? state.reason === "VALIDATION"
          ? m.validation
          : state.reason === "FORBIDDEN"
            ? m.forbidden
            : state.reason === "CONFLICT"
              ? m.conflict
              : m.failed
        : "";
  return (
    <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className={`min-h-5 text-sm ${state.status === "error" ? "text-destructive" : "text-primary"}`}>
      {message}
    </p>
  );
}
function Submit({ pending, label, m }: { pending: boolean; label: string; m: MarketingMessages }) {
  return (
    <Button disabled={pending} className="min-h-11 w-full sm:w-auto">
      {pending ? m.pending : label}
    </Button>
  );
}
function Select({ id, label, name, values, defaultValue }: { id: string; label: string; name: string; values: Array<[string, string]>; defaultValue?: string }) {
  if (name === "organizationId" && values.length === 1) return <input type="hidden" name={name} value={values[0]![0]} />;
  return (
    <Field id={id} label={label}>
      <select id={id} name={name} required defaultValue={defaultValue} className={control}>
        {values.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </Field>
  );
}
function Datum({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium">
        <bdi>{value}</bdi>
      </dd>
    </div>
  );
}

export function MarketingPanel({
  dashboard,
  locale,
  m,
  keys,
  workspace = false,
  brandDefaults = null,
  dimensionLabels = {},
}: {
  dashboard: MarketingDashboard;
  locale: Locale;
  m: MarketingMessages;
  keys: Record<string, string>;
  workspace?: boolean;
  brandDefaults?: MarketingBrandDefaults | null;
  dimensionLabels?: Record<string, string>;
}) {
  const ar = locale === "ar";
  const total = (key: "published" | "clicks" | "leads") => dashboard.performance.reduce((sum, row) => sum + BigInt(row[key] ?? "0"), BigInt(0)).toString();
  const toApprove = dashboard.campaigns.filter((value) => value.status === "VALIDATED_BY_RULES").length;
  return (
    <div className="client-stack">
      <WorkspaceFigures
        title={ar ? "أرقام التسويق" : "Chiffres du marketing"}
        items={[
          { id: "campaigns", label: ar ? "الحملات" : "Campagnes", value: dashboard.campaigns.length, tone: "violet", Icon: Megaphone },
          { id: "approve", label: ar ? "بانتظار موافقتكم" : "À approuver", value: toApprove, tone: "coral", Icon: BadgeCheck },
          { id: "published", label: ar ? "منشورات" : "Publications", value: total("published"), tone: "mint", Icon: Send },
          {
            id: "leads",
            label: ar ? "عملاء محتملون" : "Prospects",
            value: total("leads"),
            note: ar ? `${total("clicks")} نقرة` : `${total("clicks")} clics`,
            tone: "peach",
            Icon: Users,
          },
        ]}
      />
      <CampaignList dashboard={dashboard} locale={locale} m={m} />
      <Approvals dashboard={dashboard} locale={locale} m={m} keys={keys} />
      <Schedules dashboard={dashboard} locale={locale} m={m} keys={keys} />
      <ContentReview dashboard={dashboard} m={m} />
      <CampaignForm dashboard={dashboard} locale={locale} m={m} keyValue={keys.campaign} />
      <CalendarManagement dashboard={dashboard} locale={locale} m={m} keys={keys} />
      <BrandAdministration dashboard={dashboard} locale={locale} m={m} keys={keys} workspace={workspace} defaults={brandDefaults} />
      <ConsentForm dashboard={dashboard} locale={locale} m={m} keyValue={keys.consent} />
      {workspace ? null : <FilteredPerformance dashboard={dashboard} locale={locale} m={m} names={dimensionLabels} />}
    </div>
  );
}

export function BrandAdministration({
  dashboard,
  locale,
  m,
  keys,
  workspace,
  defaults,
}: {
  dashboard: MarketingDashboard;
  locale: Locale;
  m: MarketingMessages;
  keys: Record<string, string>;
  workspace: boolean;
  defaults: MarketingBrandDefaults | null;
}) {
  const d =
    defaults ??
    ({
      source: "PROFILE",
      primaryColor: "#121d58",
      tone: "PROFESSIONAL",
      primaryCta: "DIAGNOSTIC",
      trackedUrl: "https://matricia.ma/diagnostic",
      allowedHost: "matricia.ma",
      hashtags: "#Matricia",
      forbiddenTerms: "",
    } satisfies MarketingBrandDefaults);
  const id = useId(),
    [brandState, brandAction, brandPending] = useActionState(saveBrandKit, idle),
    [reviewState, reviewAction, reviewPending] = useActionState(reviewBrandEvidence, idle),
    [templateState, templateAction, templatePending] = useActionState(initializeTemplates, idle),
    ar = locale === "ar";
  return (
    <>
      <WorkspaceDisclosure
        Icon={Palette}
        title={ar ? "هوية العلامة" : "Kit de marque"}
        detail={ar ? "اللون والنبرة والعبارات الممنوعة في منشوراتكم." : "Couleur, ton et mots interdits de vos publications."}
      >
        {defaults ? (
          <p className="client-access-note">
            {defaults.source === "BRAND_KIT"
              ? ar
                ? "القيم مملوءة مسبقاً من آخر إصدار لعلامتكم."
                : workspace
                  ? "Valeurs préremplies depuis votre dernier kit de marque."
                  : "Valeurs préremplies depuis la dernière version de votre kit de marque."
              : ar
                ? "القيم مقترحة من ملف مؤسستكم وخدماتها. راجعوها قبل الحفظ."
                : "Valeurs proposées depuis le profil de votre organisation et ses services. Vérifiez-les avant d’enregistrer."}
          </p>
        ) : null}
        <form action={brandAction} className="grid">
          <Hidden locale={locale} keyValue={keys.brandKit} />
          <Select id={`${id}-brand-org`} label={ar ? "المؤسسة" : "Organisation"} name="organizationId" values={dashboard.organizations.map((value) => [value.id, value.name])} />
          <Field id={`${id}-color`} label={ar ? "اللون الرئيسي" : "Couleur principale"}>
            <Input id={`${id}-color`} name="primaryColor" type="color" defaultValue={d.primaryColor} required />
          </Field>
          <Select
            id={`${id}-tone`}
            label={ar ? "نبرة العلامة" : "Ton de marque"}
            name="tone"
            defaultValue={d.tone}
            values={[
              ["PROFESSIONAL", ar ? "مهني" : "Professionnel"],
              ["PREMIUM", ar ? "متميز" : "Premium"],
              ["DIRECT", ar ? "مباشر" : "Direct"],
              ["WARM", ar ? "ودود" : "Chaleureux"],
            ]}
          />
          <Select
            id={`${id}-cta`}
            label={ar ? "الإجراء الرئيسي" : "Action principale"}
            name="primaryCta"
            defaultValue={d.primaryCta}
            values={[
              ["DIAGNOSTIC", ar ? "تشخيص" : "Diagnostic"],
              ["CONTACT", ar ? "اتصال" : "Contact"],
              ["NEED", ar ? "حاجة دقيقة" : "Besoin précis"],
            ]}
          />
          <Field id={`${id}-url`} label={ar ? "رابط المتابعة HTTPS" : "Lien de suivi HTTPS"}>
            <Input id={`${id}-url`} name="trackedUrl" type="url" defaultValue={d.trackedUrl} dir="ltr" required />
          </Field>
          <Field id={`${id}-host`} label={ar ? "النطاق المسموح" : "Domaine autorisé"}>
            <Input id={`${id}-host`} name="allowedHost" defaultValue={d.allowedHost} dir="ltr" required />
          </Field>
          <Field id={`${id}-hashtags`} label={ar ? "وسوم معتمدة، مفصولة بفواصل" : "Hashtags approuvés, séparés par des virgules"}>
            <Input id={`${id}-hashtags`} name="approvedHashtags" defaultValue={d.hashtags} dir="auto" />
          </Field>
          <Field id={`${id}-forbidden`} label={ar ? "عبارات ممنوعة، واحدة في كل سطر" : "Expressions interdites, une par ligne"}>
            <Textarea id={`${id}-forbidden`} name="forbiddenTerms" defaultValue={d.forbiddenTerms} className="min-h-20" />
          </Field>
          <fieldset className="grid gap-3 rounded-xl border p-3">
            <legend className="px-1 font-medium">{ar ? "ادعاء عام اختياري" : "Affirmation publique facultative"}</legend>
            <Field id={`${id}-claimKey`} label={ar ? "اسم قصير" : "Nom court"}>
              <Input id={`${id}-claimKey`} name="claimKey" />
            </Field>
            <Field id={`${id}-claimTextFr`} label={ar ? "نص الادعاء بالفرنسية" : "Texte en français"}>
              <Textarea id={`${id}-claimTextFr`} name="claimTextFr" className="min-h-20" />
            </Field>
            <Field id={`${id}-claimTextAr`} label={ar ? "نص الادعاء بالعربية" : "Texte en arabe"}>
              <Textarea id={`${id}-claimTextAr`} name="claimTextAr" className="min-h-20" dir="rtl" />
            </Field>
            <Field id={`${id}-claimEvidenceReference`} label={ar ? "مرجع وثيقة إثبات الادعاء" : "Référence de la preuve"}>
              <Input id={`${id}-claimEvidenceReference`} name="claimEvidenceReference" />
            </Field>
          </fieldset>
          <fieldset className="grid gap-3 rounded-xl border p-3">
            <legend className="px-1 font-medium">{ar ? "شهادة اختيارية" : "Certification facultative"}</legend>
            <Field id={`${id}-certificationKey`} label={ar ? "رقم الشهادة" : "Numéro de la certification"}>
              <Input id={`${id}-certificationKey`} name="certificationKey" />
            </Field>
            <Field id={`${id}-certificationName`} label={ar ? "اسم الشهادة" : "Nom de la certification"}>
              <Input id={`${id}-certificationName`} name="certificationName" />
            </Field>
            <Field id={`${id}-certificationEvidenceReference`} label={ar ? "مرجع وثيقة الشهادة" : "Référence de la preuve de certification"}>
              <Input id={`${id}-certificationEvidenceReference`} name="certificationEvidenceReference" />
            </Field>
          </fieldset>
          <Field id={`${id}-reason`} label={ar ? "سبب التغيير" : "Motif de modification"}>
            <Input id={`${id}-reason`} name="changeReason" minLength={3} maxLength={500} required />
          </Field>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="markReady" />
            {ar ? "إرسال إلى Matricia للمراجعة" : "Envoyer à Matricia pour vérification"}
          </label>
          <Submit pending={brandPending} label={ar ? "حفظ" : "Enregistrer"} m={m} />
          <Feedback state={brandState} m={m} />
        </form>
      </WorkspaceDisclosure>
      {workspace ? null : (
        <>
          <WorkspaceDisclosure
            Icon={ShieldCheck}
            tone="mint"
            title={ar ? "التحقق من الأدلة" : "Vérifier une preuve"}
            detail={ar ? "تأكيد أو رفض ادعاء أو شهادة ذكرتها مؤسسة." : "Confirmer ou refuser une affirmation ou une certification citée par une entreprise."}
          >
            <form action={reviewAction} className="grid">
              <Hidden locale={locale} keyValue={keys.brandEvidenceReview} />
              <Select
                id={`${id}-review-version`}
                label={ar ? "نسخة هوية العلامة" : "Version du kit de marque"}
                name="brandKitVersionId"
                values={dashboard.brandVersions.map((v) => [v.id, `${v.tradeName} · v${v.version}`])}
              />
              <Select
                id={`${id}-review-type`}
                label={ar ? "نوع الدليل" : "Type de preuve"}
                name="evidenceType"
                values={[
                  ["CLAIM", ar ? "ادعاء" : "Affirmation commerciale"],
                  ["CERTIFICATION", ar ? "شهادة" : "Certification"],
                ]}
              />
              <Field id={`${id}-review-key`} label={ar ? "مرجع الدليل المقدم" : "Référence de la preuve soumise"}>
                <Input id={`${id}-review-key`} name="evidenceKey" minLength={2} maxLength={120} required />
              </Field>
              <Select
                id={`${id}-review-decision`}
                label={ar ? "قرار" : "Décision"}
                name="decision"
                values={[
                  ["VERIFIED", ar ? "موثق" : "Vérifier"],
                  ["REJECTED", ar ? "مرفوض" : "Rejeter"],
                  ["REVOKED", ar ? "ملغى" : "Révoquer"],
                ]}
              />
              <Field id={`${id}-review-until`} label={ar ? "صالح حتى" : "Valide jusqu’au"}>
                <Input id={`${id}-review-until`} name="validUntil" type="datetime-local" />
              </Field>
              <Field id={`${id}-review-reason`} label={ar ? "سبب القرار" : "Motif de décision"}>
                <Input id={`${id}-review-reason`} name="reason" minLength={3} maxLength={1000} required />
              </Field>
              <Submit pending={reviewPending} label={ar ? "تسجيل القرار" : "Enregistrer la décision"} m={m} />
              <Feedback state={reviewState} m={m} />
            </form>
          </WorkspaceDisclosure>
          <WorkspaceDisclosure
            Icon={LayoutTemplate}
            tone="peach"
            title={ar ? "نماذج الحملات" : "Modèles de campagne"}
            detail={ar ? "إنشاء النماذج الستة الأولى دفعة واحدة." : "Créer d’un coup les six modèles de départ."}
          >
            <form action={templateAction}>
              <Hidden locale={locale} keyValue={keys.templates} />
              <Submit pending={templatePending} label={ar ? "تهيئة القوالب" : "Créer les 6 modèles"} m={m} />
              <Feedback state={templateState} m={m} />
            </form>
          </WorkspaceDisclosure>
        </>
      )}
    </>
  );
}

const networkNames: Record<string, string> = { LINKEDIN: "LinkedIn", FACEBOOK: "Facebook", INSTAGRAM: "Instagram", REEL: "Reel" };
function FilteredPerformance({ dashboard, locale, m, names }: { dashboard: MarketingDashboard; locale: Locale; m: MarketingMessages; names: Record<string, string> }) {
  const all = locale === "ar" ? "الكل" : "Tous",
    labels =
      locale === "ar"
        ? {
            title: "النتائج حسب المؤسسة والشبكة والخدمة",
            organization: "المؤسسة",
            actor: "المستخدم",
            content: "المحتوى",
            provider: "مقدم الخدمة",
            franchise: "الامتياز",
            library: "المكتبة",
            service: "الخدمة",
            network: "الشبكة",
            campaign: "الحملة",
            from: "من",
            to: "إلى",
          }
        : {
            title: "Résultats par entreprise, réseau ou service",
            organization: "Organisation",
            actor: "Acteur",
            content: "Contenu",
            provider: "Prestataire",
            franchise: "Franchise",
            library: "Bibliothèque",
            service: "Service",
            network: "Réseau",
            campaign: "Campagne",
            from: "Du",
            to: "Au",
          };
  const [filters, setFilters] = useState({
    organization: "",
    actor: "",
    content: "",
    provider: "",
    franchise: "",
    library: "",
    service: "",
    network: "",
    campaign: "",
    from: "",
    to: "",
  });
  const values = (key: "actorUserId" | "contentId" | "providerOrganizationId" | "franchiseId" | "libraryId" | "serviceId" | "network") =>
    Array.from(new Set(dashboard.performanceDimensions.map((row) => row[key]).filter((value): value is string => Boolean(value)))).sort();
  const rows = dashboard.performanceDimensions.filter(
    (row) =>
      (!filters.organization || row.organizationId === filters.organization) &&
      (!filters.actor || row.actorUserId === filters.actor) &&
      (!filters.content || row.contentId === filters.content) &&
      (!filters.provider || row.providerOrganizationId === filters.provider) &&
      (!filters.franchise || row.franchiseId === filters.franchise) &&
      (!filters.library || row.libraryId === filters.library) &&
      (!filters.service || row.serviceId === filters.service) &&
      (!filters.network || row.network === filters.network) &&
      (!filters.campaign || row.campaignId === filters.campaign) &&
      (!filters.from || row.metricDate >= filters.from) &&
      (!filters.to || row.metricDate <= filters.to),
  );
  const totals = new Map<string, bigint>();
  for (const row of rows) totals.set(row.metric, (totals.get(row.metric) ?? BigInt(0)) + BigInt(row.quantity));
  const campaignTitle = (campaignId: string) => {
    const campaign = dashboard.campaigns.find((value) => value.id === campaignId);
    return campaign ? (locale === "ar" ? campaign.titleAr : campaign.titleFr) : null;
  };
  const optionLabel = (key: keyof typeof filters, value: string, index: number, label: string) => {
    if (key === "campaign") return campaignTitle(value) ?? `${label} ${index + 1}`;
    if (key === "network") return networkNames[value] ?? value;
    if (key === "content") {
      const content = dashboard.contents.find((item) => item.id === value);
      if (content) return `${campaignTitle(content.campaignId) ?? labels.campaign} · ${networkNames[content.channel] ?? content.channel} · ${content.language}`;
    }
    return names[value] ?? `${label} ${index + 1}`;
  };
  const filter = (key: keyof typeof filters, label: string, options: string[]) => (
    <Field id={`marketing-filter-${key}`} label={label}>
      <select id={`marketing-filter-${key}`} value={filters[key]} onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.value }))} className={control}>
        <option value="">{all}</option>
        {options.map((value, index) => (
          <option key={value} value={value}>
            {optionLabel(key, value, index, label)}
          </option>
        ))}
      </select>
    </Field>
  );
  return (
    <WorkspaceDisclosure
      id="attribution"
      Icon={ChartNoAxesColumn}
      tone="mint"
      title={labels.title}
      detail={locale === "ar" ? "اختاروا ما تريدون مقارنته." : "Choisissez ce que vous voulez comparer."}
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {filter(
          "organization",
          labels.organization,
          dashboard.organizations.map((value) => value.id),
        )}
        {filter("actor", labels.actor, values("actorUserId"))}
        {filter("content", labels.content, values("contentId"))}
        {filter("provider", labels.provider, values("providerOrganizationId"))}
        {filter("franchise", labels.franchise, values("franchiseId"))}
        {filter("library", labels.library, values("libraryId"))}
        {filter("service", labels.service, values("serviceId"))}
        {filter("network", labels.network, values("network"))}
        {filter(
          "campaign",
          labels.campaign,
          dashboard.campaigns.map((value) => value.id),
        )}
        <Field id="marketing-filter-from" label={labels.from}>
          <Input id="marketing-filter-from" type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} />
        </Field>
        <Field id="marketing-filter-to" label={labels.to}>
          <Input id="marketing-filter-to" type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} />
        </Field>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {Array.from(totals.entries())
          .sort()
          .map(([metric, quantity]) => (
            <Datum key={metric} label={localized(m.codes.statuses, metric, metric)} value={quantity.toString()} />
          ))}
      </dl>
      {!rows.length ? <p>{m.empty}</p> : null}
    </WorkspaceDisclosure>
  );
}

export function ConsentForm({ dashboard, locale, m, keyValue }: { dashboard: MarketingDashboard; locale: Locale; m: MarketingMessages; keyValue: string }) {
  const id = useId(),
    [state, action, pending] = useActionState(recordConsent, idle);
  return (
    <WorkspaceDisclosure Icon={Handshake} title={m.consent} detail={m.consentLead}>
      <form action={action} className="grid gap-3 sm:grid-cols-2">
        <Hidden locale={locale} keyValue={keyValue} />
        <Select id={`${id}-org`} label={m.organization} name="organizationId" values={dashboard.organizations.map((value) => [value.id, value.name])} />
        <Select id={`${id}-purpose`} label={m.purpose} name="purpose" values={Object.entries(m.codes.purposes)} />
        <Select
          id={`${id}-decision`}
          label={m.decision}
          name="decision"
          values={[
            ["GRANTED", m.grant],
            ["WITHDRAWN", m.withdraw],
          ]}
        />
        <div className="sm:col-span-2">
          <Field id={`${id}-evidence`} label={m.evidence}>
            <Textarea id={`${id}-evidence`} name="evidenceNote" required minLength={3} maxLength={500} className="min-h-24" />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Submit pending={pending} label={m.submit} m={m} />
          <Feedback state={state} m={m} />
        </div>
      </form>
    </WorkspaceDisclosure>
  );
}

export function CampaignForm({ dashboard, locale, m, keyValue }: { dashboard: MarketingDashboard; locale: Locale; m: MarketingMessages; keyValue: string }) {
  const id = useId(),
    [state, action, pending] = useActionState(createCampaign, idle),
    ready = dashboard.brandVersions.filter((value) => value.status === "READY");
  if (!ready.length)
    return (
      <WorkspaceDisclosure Icon={PenLine} tone="coral" title={m.campaign} detail={m.campaignLead}>
        <p>{m.campaignNeedsBrand}</p>
      </WorkspaceDisclosure>
    );
  return (
    <WorkspaceDisclosure Icon={PenLine} tone="coral" title={m.campaign} detail={m.campaignLead}>
      <form action={action} className="grid gap-3 sm:grid-cols-2">
        <Hidden locale={locale} keyValue={keyValue} />
        <Select id={`${id}-org`} label={m.organization} name="organizationId" values={dashboard.organizations.map((value) => [value.id, value.name])} />
        <Select id={`${id}-brand`} label={m.brand} name="brandKitVersionId" values={ready.map((value) => [value.id, `${value.tradeName} · v${value.version}`])} />
        <Select id={`${id}-mode`} label={m.mode} name="mode" values={Object.entries(m.codes.modes)} />
        <Field id={`${id}-frequency`} label={m.frequency}>
          <Input id={`${id}-frequency`} name="frequencyMaxWeekly" type="number" min={1} max={50} defaultValue={8} required className={control} />
        </Field>
        <Field id={`${id}-fr`} label={m.titleFr}>
          <Input id={`${id}-fr`} name="titleFr" minLength={3} maxLength={200} required className={control} />
        </Field>
        <Field id={`${id}-ar`} label={m.titleAr}>
          <Input id={`${id}-ar`} name="titleAr" minLength={2} maxLength={200} required className={control} dir="rtl" />
        </Field>
        <Field id={`${id}-risk`} label={m.risk}>
          <Input id={`${id}-risk`} name="riskThreshold" type="number" min={0} max={100} defaultValue={20} required className={control} />
        </Field>
        <Select id={`${id}-audience`} label={m.audience} name="audienceSegment" values={Object.entries(m.codes.audiences)} />
        <Select id={`${id}-source`} label={m.source} name="sourceType" values={Object.entries(m.codes.sources)} />
        <div className="sm:col-span-2">
          <Submit pending={pending} label={m.submit} m={m} />
          <Feedback state={state} m={m} />
        </div>
      </form>
    </WorkspaceDisclosure>
  );
}

function ContentReview({ dashboard, m }: { dashboard: MarketingDashboard; m: MarketingMessages }) {
  const id = useId(),
    [draft, setDraft] = useState(dashboard.contents[0]?.versionId ?? ""),
    [selected, setSelected] = useState(dashboard.contents[0]?.versionId ?? ""),
    value = dashboard.contents.find((content) => content.versionId === selected);
  function submit(event: FormEvent) {
    event.preventDefault();
    setSelected(draft);
  }
  return (
    <WorkspaceDisclosure Icon={FileSearch} title={m.content} detail={dashboard.contents.length ? `${dashboard.contents.length} ${m.contentLead}` : m.noContent}>
      {dashboard.contents.length ? (
        <>
          <form onSubmit={submit} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Field id={`${id}-content`} label={m.contentChoice}>
                <select id={`${id}-content`} value={draft} onChange={(event) => setDraft(event.target.value)} className={control}>
                  {dashboard.contents.map((content) => (
                    <option key={content.versionId} value={content.versionId}>
                      {m.codes.channels[content.channel]} · {m.codes.languages[content.language]} · {localized(m.codes.statuses, content.status, m.codes.unknown)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Button className="min-h-11 w-full sm:w-auto">{m.show}</Button>
          </form>
          {value ? (
            <article aria-live="polite" className="mt-4 rounded-xl border p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>
                  {m.codes.channels[value.channel]} · {m.codes.languages[value.language]}
                </strong>
                <span>
                  {m.riskScore}: {value.riskScore}/100 · {localized(m.codes.statuses, value.status, m.codes.unknown)}
                </span>
              </div>
              <h3 className="mt-4 font-semibold">{m.hook}</h3>
              <p className="mt-1 whitespace-pre-wrap">{value.hook}</p>
              <h3 className="mt-4 font-semibold">{m.body}</h3>
              <p className="mt-1 whitespace-pre-wrap">{value.body}</p>
              <p className="mt-4">
                <strong>{m.cta}:</strong> {value.cta}
              </p>
              <p className="mt-2 text-sm text-muted-foreground" dir="ltr">
                {value.hashtags.join(" ")}
              </p>
            </article>
          ) : null}
        </>
      ) : (
        <p>{m.noContent}</p>
      )}
    </WorkspaceDisclosure>
  );
}

function Approvals({ dashboard, locale, m, keys }: { dashboard: MarketingDashboard; locale: Locale; m: MarketingMessages; keys: Record<string, string> }) {
  const campaigns = dashboard.campaigns.filter((value) => value.status === "VALIDATED_BY_RULES");
  if (!campaigns.length) return null;
  return (
    <section className="client-card client-stack" aria-labelledby="marketing-approvals">
      <WorkspaceHeading id="marketing-approvals" Icon={BadgeCheck} tone="coral" title={m.approval} detail={m.approvalLead} />
      <div className="client-stack">
        {campaigns.map((campaign) => (
          <ApprovalForm key={campaign.id} campaign={campaign} locale={locale} m={m} keyValue={keys[`approve:${campaign.id}`]} />
        ))}
      </div>
    </section>
  );
}
function ApprovalForm({ campaign, locale, m, keyValue }: { campaign: MarketingDashboard["campaigns"][number]; locale: Locale; m: MarketingMessages; keyValue: string }) {
  const [state, action, pending] = useActionState(approveCampaign, idle);
  return (
    <form action={action} className="rounded-xl border p-3">
      <Hidden locale={locale} keyValue={keyValue} />
      <input type="hidden" name="campaignId" value={campaign.id} />
      <input type="hidden" name="rowVersion" value={campaign.rowVersion} />
      <p className="font-semibold">{locale === "ar" ? campaign.titleAr : campaign.titleFr}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {m.risk}: {campaign.riskThreshold}
      </p>
      <div className="mt-3">
        <Submit pending={pending} label={m.approve} m={m} />
        <Feedback state={state} m={m} />
      </div>
    </form>
  );
}

function Schedules({ dashboard, locale, m, keys }: { dashboard: MarketingDashboard; locale: Locale; m: MarketingMessages; keys: Record<string, string> }) {
  const campaigns = dashboard.campaigns.filter((value) => value.status === "APPROVED");
  if (!campaigns.length) return null;
  return (
    <section className="client-card client-stack" aria-labelledby="marketing-schedules">
      <WorkspaceHeading id="marketing-schedules" Icon={CalendarClock} tone="peach" title={m.schedule} detail={m.utc} />
      <div className="client-stack">
        {campaigns.map((campaign) => (
          <ScheduleForm key={campaign.id} campaign={campaign} dashboard={dashboard} locale={locale} m={m} keyValue={keys[`schedule:${campaign.id}`]} />
        ))}
      </div>
    </section>
  );
}
function ScheduleForm({
  campaign,
  dashboard,
  locale,
  m,
  keyValue,
}: {
  campaign: MarketingDashboard["campaigns"][number];
  dashboard: MarketingDashboard;
  locale: Locale;
  m: MarketingMessages;
  keyValue: string;
}) {
  const ar = locale === "ar",
    id = useId(),
    [state, action, pending] = useActionState(scheduleCampaign, idle),
    contents = dashboard.contents.filter((value) => value.campaignId === campaign.id && value.status === "APPROVED"),
    connections = dashboard.connections.filter((value) => value.organizationId === campaign.organizationId && value.status === "ACTIVE");
  if (!contents.length || !connections.length) {
    const message =
      !contents.length && !connections.length
        ? ar
          ? "لا محتوى معتمد ولا اتصال اجتماعي نشط لهذه الحملة."
          : "Aucun contenu approuvé ni connexion sociale active pour cette campagne."
        : !contents.length
          ? ar
            ? "لا يوجد محتوى معتمد لهذه الحملة."
            : "Aucun contenu approuvé pour cette campagne."
          : ar
            ? "لا يوجد اتصال اجتماعي نشط لمؤسسة هذه الحملة."
            : "Aucune connexion sociale active pour l’organisation de cette campagne.";
    return (
      <div className="rounded-xl border p-3">
        <p className="font-semibold">{locale === "ar" ? campaign.titleAr : campaign.titleFr}</p>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-3 rounded-xl border p-3">
      <Hidden locale={locale} keyValue={keyValue} />
      <input type="hidden" name="campaignId" value={campaign.id} />
      <input type="hidden" name="rowVersion" value={campaign.rowVersion} />
      <p className="font-semibold">{locale === "ar" ? campaign.titleAr : campaign.titleFr}</p>
      <Select
        id={`${id}-content`}
        label={m.contentChoice}
        name="contentVersionId"
        values={contents.map((content) => [content.versionId, `${m.codes.channels[content.channel]} · ${m.codes.languages[content.language]}`])}
      />
      <Select
        id={`${id}-connection`}
        label={m.connection}
        name="socialConnectionId"
        values={connections.map((connection) => [connection.id, m.codes.providers[connection.provider]])}
      />
      <Field id={`${id}-date`} label={m.scheduledAt}>
        <Input id={`${id}-date`} name="scheduledAt" type="datetime-local" required className={control} />
      </Field>
      <Submit pending={pending} label={m.submit} m={m} />
      <Feedback state={state} m={m} />
    </form>
  );
}

export function CampaignList({ dashboard, locale, m }: { dashboard: MarketingDashboard; locale: Locale; m: MarketingMessages }) {
  return (
    <section className="client-card" aria-labelledby="marketing-campaigns">
      <WorkspaceHeading id="marketing-campaigns" Icon={Megaphone} title={dashboard.campaigns.length ? m.campaigns : m.noCampaign} detail={dashboard.campaigns.length ? m.campaignsLead : m.noCampaignDetail} />
      {dashboard.campaigns.length ? <div className="ws-cards">
        {dashboard.campaigns.map((campaign) => {
          const performance = dashboard.performance.find((value) => value.campaignId === campaign.id);
          return (
            <article key={campaign.id}>
              <div className="ws-cards__head">
                <h3>{locale === "ar" ? campaign.titleAr : campaign.titleFr}</h3>
                <span
                  className="client-status-chip"
                  data-tone={campaign.status === "APPROVED" || campaign.status === "PUBLISHED" ? "mint" : campaign.status === "VALIDATED_BY_RULES" ? "sky" : "peach"}
                >
                  {localized(m.codes.statuses, campaign.status, m.codes.unknown)}
                </span>
              </div>
              {Number(performance?.published ?? 0) === 0 ? (
                <p className="client-access-note">{m.nothingPublished}</p>
              ) : (
                <>
                  <dl className="ws-lines">
                    <Datum label={m.published} value={performance?.published ?? "0"} />
                    <Datum label={m.impressions} value={performance?.impressions ?? "0"} />
                    <Datum label={m.clicks} value={performance?.clicks ?? "0"} />
                    <Datum label={m.leads} value={performance?.leads ?? "0"} />
                    <Datum label={m.contracts} value={performance?.contracts ?? "0"} />
                    <Datum label={m.value} value={formatMinorAmount(performance?.attributedValueMinor ?? "0", "MAD", locale)} />
                    <Datum label={m.cost} value={formatMinorAmount(performance?.marketingCostMinor ?? "0", "MAD", locale)} />
                  </dl>
                  <details className="ws-more">
                    <summary>{m.moreFigures}</summary>
                    <dl className="ws-lines">
                      <Datum label={m.generated} value={performance?.generated ?? "0"} />
                      <Datum label={m.failedPublications} value={performance?.failed ?? "0"} />
                      <Datum label={m.diagnostics} value={performance?.diagnostics ?? "0"} />
                      <Datum label={m.opportunities} value={performance?.opportunities ?? "0"} />
                      <Datum label={m.rfqs} value={performance?.rfqs ?? "0"} />
                      <Datum label={m.feedback} value={performance ? localized(m.codes.feedback, performance.feedback, m.codes.unknown) : m.codes.feedback.KEEP} />
                    </dl>
                  </details>
                </>
              )}
            </article>
          );
        })}
      </div> : null}
    </section>
  );
}
