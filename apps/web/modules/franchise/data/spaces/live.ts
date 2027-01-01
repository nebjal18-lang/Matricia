import { stageLabel } from "@/modules/franchise/data/home/dashboard-model";
import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import { isTestAccount,type TestAccounts } from "@/modules/shared/lib/test-accounts";
import { franchiseQualityMeta } from "@/modules/franchise/data/spaces/severity-label";
import { franchiseMandateCapabilities } from "@/modules/franchise/data/spaces/mandate-capabilities";
import { networkStateLabel } from "@/modules/franchise/data/network/filters";
import { franchiseInvitationLabel } from "@/modules/franchise/data/network/invitation-label";
import type { FranchiseCrmDashboard } from "@/modules/franchise/data/crm/model";
import type { FranchiseDigestDashboard } from "@/modules/franchise/data/digest/model";
import { isTrackedFollowupStage,type FollowupDashboard } from "@/modules/franchise/data/followups/model";
import { franchiseeAllocation,franchiseeBeneficiaryCode,formatMinor,type FranchiseDashboard } from "@/modules/franchise/data/governance/model";
import type { FranchiseOperationsSnapshot } from "@/modules/franchise/data/operations/repository";
import type { FranchiseCorrectivePlan } from "@/modules/franchise/data/quality/repository";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { franchiseStageLabel } from "@/modules/franchise/data/spaces/labels";
import {
demoFranchiseSpaces,
type FinanceRow,
type FranchiseSpaceBoardData,
type MessageRow,
type PersonRow,
type QualityRow,
type RequestRow,
type SupervisionRow,
} from "@/modules/franchise/data/spaces/demo";
import { isDirectoryFixture,organizationDisplayLabel,personDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { franchiseAlertTypeLabel,franchiseCorrectivePlanTitle,franchiseMandateRoleLabel,franchiseProspectSourceLabel,franchiseRequestCodeLabel } from "@/modules/franchise/data/labels/codes";
import { formatDateCasablanca,humanizeIsoDatesInText,formatCivilDay } from "@/modules/shared/lib/format/display";

function evidenceLabels(refs: unknown[]): string[] {
  return refs.flatMap((ref) => {
    if (typeof ref === "string" && ref.trim()) return [ref];
    if (ref && typeof ref === "object" && "reference" in ref && typeof (ref as { reference: unknown }).reference === "string") {
      const value = (ref as { reference: string }).reference.trim();
      return value ? [value] : [];
    }
    return [];
  });
}

function folderActivities(item: FranchiseCrmDashboard["prospects"][number]) {
  return item.activities.map((activity) => ({
    id: activity.id,
    type: activity.type,
    occurredAt: activity.occurredAt,
    summary: activity.summary,
    evidence: evidenceLabels(activity.evidenceRefs),
  }));
}

function folderEvents(item: FranchiseCrmDashboard["prospects"][number]) {
  return item.pipelineEvents.map((event) => ({
    id: event.id,
    from: event.from,
    to: event.to,
    reasonCode: event.reasonCode,
    occurredAt: event.occurredAt,
    evidence: evidenceLabels(event.evidenceRefs),
  }));
}

function providerTone(stage: string): "mint" | "peach" | "violet" | "sky" {
  if (stage === "VERIFIED" || stage === "CONTRACT_SIGNED") return "mint";
  if (stage === "PROFILE_STARTED" || stage === "REGISTERED") return "violet";
  if (stage === "SENT" || stage === "OPENED") return "peach";
  return "sky";
}

const QUALITY_NEXT_ACTIONS: Record<string, [string, string]> = {
  OPEN: ["Traiter le signalement", "معالجة التنبيه"],
  ACKNOWLEDGED: ["Suivre la résolution", "متابعة الحل"],
  RESOLVED: ["Aucune action requise", "لا يلزم أي إجراء"],
};

function qualityNextAction(status: string, locale: Locale): string {
  const pair = QUALITY_NEXT_ACTIONS[status];
  if (pair) return locale === "ar" ? pair[1] : pair[0];
  return networkStateLabel(status, locale);
}

export function emptyFranchiseSpaces(locale: Locale, query: string): FranchiseSpaceBoardData {
  const demo = demoFranchiseSpaces(locale, query);
  return {
    ...demo,
    // Keep pipeline shells for live metric mapping; clear invented narrative CTAs/rights.
    treat: [],
    pipeline: demo.pipeline.map((step) => ({ ...step, detail: "—", status: "—" })),
    attention: [],
    homeRequests: [],
    homePros: [],
    homeGov: [],
    canDo: [],
    needsValidation: [],
    rights: [],
    periHistory: [],
    perimeter: {
      territory: "—",
      domains: "—",
      mandate: "—",
      status: "—",
    },
    providerDossiers: [],
    canWrite: false,
    people: [] as PersonRow[],
    requests: [] as RequestRow[],
    documents: [],
    renewals: [],
    messages: [] as MessageRow[],
    notifications: [],
    quality: [] as QualityRow[],
    performance: [],
    followups: [],
    decisions: [],
    mandates: [],
    govHistory: [],
    finance: [] as FinanceRow[],
    journal: [],
    corrective: [],
    quotes: [] as SupervisionRow[],
    missions: [] as SupervisionRow[],
    users: [] as SupervisionRow[],
    volume: [] as SupervisionRow[],
    anomalies: [] as SupervisionRow[],
    recommendations: [] as SupervisionRow[],
    opportunities: [] as SupervisionRow[],
    qualifications: [] as SupervisionRow[],
    definitions: [] as SupervisionRow[],
    risks: [] as SupervisionRow[],
    incidents: [] as SupervisionRow[],
  };
}

export function buildFranchiseSpaceBoard(input: {
  locale: Locale;
  query: string;
  unavailableSections?: string[];
  libraryName?: string | null | undefined;
  crm?: FranchiseCrmDashboard | null;
  followups?: FollowupDashboard | null;
  governance?: FranchiseDashboard | null;
  plans?: FranchiseCorrectivePlan[] | null;
  digest?: FranchiseDigestDashboard | null;
  operations?: FranchiseOperationsSnapshot | null;
  testAccounts?: TestAccounts | undefined;
  volumeServices?: Array<{ id: string; title: string; status: string; href: string }> | undefined;
  catalogRules?: Array<{ id: string; title: string; status: string; href: string; actions?: Array<{ type: string; target?: string }> }> | undefined;
}): FranchiseSpaceBoardData {
  const empty = emptyFranchiseSpaces(input.locale, input.query);
  const c = franchiseCopy(input.locale);
  const q = input.query;
  const locale = input.locale;
  const serviceNames = Object.fromEntries(Object.entries(input.operations?.serviceNames ?? {}).map(([code, name]) => [code, locale === "ar" ? name.ar : name.fr]));
  const serviceName = (code: string) => serviceNames[code] ?? code;
  const requestTitles = new Map((input.operations?.requests ?? []).map((item) => [item.id, serviceName(item.title)]));
  const withItem = (path: string, id: string) => {
    const params = new URLSearchParams(q.startsWith("?") ? q.slice(1) : q);
    params.set("itemId", id);
    return `${path}?${params.toString()}`;
  };
  const franchise = input.crm?.franchises[0] ?? input.governance?.franchises[0] ?? null;
  const territory = input.crm?.franchises[0]?.territory
    ? locale === "ar"
      ? input.crm.franchises[0].territory.nameAr
      : input.crm.franchises[0].territory.nameFr
    : (input.governance?.franchises[0]?.territoryVersions[0]?.name ?? empty.perimeter.territory);
  const providers = (input.crm?.prospects ?? []).filter((item) => item.type === "PROVIDER");
  const clients = (input.crm?.prospects ?? []).filter((item) => item.type === "CLIENT");
  const alerts = (input.crm?.alerts ?? []).filter((item) => item.status === "OPEN");
  const objectives = input.crm?.objectives ?? [];
  const followupRows = (input.followups?.prospects ?? []).filter((item) => item.nextFollowupAt && isTrackedFollowupStage(item.stage));
  const jobs = input.followups?.jobs ?? [];
  const approvals = input.governance?.approvals ?? [];
  const mandates = (input.governance?.franchises ?? []).flatMap((item) =>
    item.mandateVersions.map((mandate) => ({
      id: mandate.id,
      title: `${c.liveMandate} v${mandate.version}`,
      type: (locale === "ar" ? item.libraryNameAr : item.libraryNameFr) ?? c.liveMandate,
      status: mandate.status,
    })),
  );
  const providerByOrganization = new Map((input.operations?.providerDossiers ?? []).map((dossier) => [dossier.organizationId, dossier]));
  const people: PersonRow[] = providers
    .filter(
      (item) =>
        !isDirectoryFixture({
          email: item.contactEmail,
          displayName: item.displayName,
          organizationName: item.organizationName,
        }) && !isTestAccount(input.testAccounts, { id: item.linkedOrganizationId, names: [item.organizationName] }),
    )
    .map((item) => {
      const dossier = providerByOrganization.get(item.linkedOrganizationId ?? "");
      return {
        id: item.id,
        name:
          organizationDisplayLabel(item.organizationName, locale) !== (locale === "ar" ? "بدون مؤسسة" : "Sans organisation")
            ? organizationDisplayLabel(item.organizationName, locale)
            : personDisplayLabel({ displayName: item.displayName, email: item.contactEmail }, locale),
        linkedOrganizationId: item.linkedOrganizationId,
        createdAt: item.createdAt,
        dossier,
        services: dossier?.qualifications.map((q) => serviceName(q.serviceCode)).join(", ") ?? (locale === "ar" ? "خدمات غير موثقة" : "Services non renseignés"),
        status: [dossier ? networkStateLabel(dossier.status, locale) : franchiseStageLabel(item.stage, locale), franchiseInvitationLabel(item.invitation, locale)].filter(Boolean).join(" · "),
        next: item.nextFollowupAt ? formatDateCasablanca(item.nextFollowupAt, locale) : franchiseStageLabel(item.stage, locale),
        tone: providerTone(item.stage),
        stage: item.stage,
        email: item.contactEmail ?? undefined,
        source: item.sourceCode,
        rowVersion: item.rowVersion,
        nextFollowupAt: item.nextFollowupAt,
        activities: folderActivities(item),
        pipelineEvents: folderEvents(item),
      };
    });
  for (const dossier of input.operations?.providerDossiers ?? []) {
    if (isTestAccount(input.testAccounts, { id: dossier.organizationId })) continue;
    if (people.some((row) => row.linkedOrganizationId === dossier.organizationId)) continue;
    people.push({
      id: dossier.organizationId,
      linkedOrganizationId: dossier.organizationId,
      createdAt: dossier.createdAt,
      dossier,
      name: organizationDisplayLabel(dossier.name, locale),
      services: dossier.qualifications.map((q) => serviceName(q.serviceCode)).join(", "),
      status: networkStateLabel(dossier.status, locale),
      next: locale === "ar" ? "ملف مقدم الخدمة" : "Dossier prestataire",
      tone: dossier.status === "ACTIVE" ? "mint" : "sky",
      stage: dossier.status,
      source: "PROVIDER_PROFILE",
      activities: [],
      pipelineEvents: [],
    });
  }
  const operationalMatching = (input.operations?.matching ?? []).map((item) => ({
    id: item.id,
    name: item.eligible
      ? locale === "ar"
        ? `مرشح مؤهل · ملاءمة ${Math.round(item.scoreBps / 100)} %`
        : `Candidat éligible · adéquation ${Math.round(item.scoreBps / 100)} %`
      : locale === "ar"
        ? "مرشح غير مؤهل"
        : "Candidat non éligible",
    status: item.eligible ? (locale === "ar" ? "مؤهل" : "Éligible") : locale === "ar" ? "مستبعد" : "Exclu",
    href: `/${locale}/franchise/demandes/${item.requestId}/matching${q}`,
    tone: item.eligible ? ("mint" as const) : ("peach" as const),
    requestId: item.requestId,
  }));
  const crmRequests = clients
    .filter(
      (item) =>
        !isDirectoryFixture({
          email: item.contactEmail,
          displayName: item.displayName,
          organizationName: item.organizationName,
        }) && !isTestAccount(input.testAccounts, { id: item.linkedOrganizationId, names: [item.organizationName] }),
    )
    .map((item) => ({
      id: item.id,
      title:
        organizationDisplayLabel(item.organizationName, locale) !== (locale === "ar" ? "بدون مؤسسة" : "Sans organisation")
          ? organizationDisplayLabel(item.organizationName, locale)
          : personDisplayLabel({ displayName: item.displayName, email: item.contactEmail }, locale),
      stage: franchiseStageLabel(item.stage, locale),
      owner: personDisplayLabel({ displayName: item.displayName, email: item.contactEmail }, locale),
      flag: [item.nextFollowupAt ? formatDateCasablanca(item.nextFollowupAt, locale) : franchiseProspectSourceLabel(item.sourceCode, locale), franchiseInvitationLabel(item.invitation, locale)]
        .filter(Boolean)
        .join(" · "),
      tone: providerTone(item.stage),
      stageCode: item.stage,
      email: item.contactEmail ?? undefined,
      source: item.sourceCode,
      rowVersion: item.rowVersion,
      nextFollowupAt: item.nextFollowupAt,
      activities: folderActivities(item),
      pipelineEvents: folderEvents(item),
      matching: [], // A CRM prospect is not a service request or a matching run.
    }));
  const operationalRequests = (input.operations?.requests ?? []).map((item) => ({
    id: item.id,
    title: requestTitles.get(item.id) ?? item.title,
    stage: networkStateLabel(item.status, locale),
    owner: c.reqTitle,
    flag: item.urgency ? franchiseRequestCodeLabel(item.urgency, locale) : "—",
    tone: "sky" as const,
    stageCode: item.status,
    matching: operationalMatching.filter((row) => row.requestId === item.id).map((row) => ({ id: row.id, name: row.name, status: row.status, href: row.href, tone: row.tone })),
  }));
  const requests = [...operationalRequests, ...crmRequests];
  const realDossiers = (input.operations?.providerDossiers ?? []).filter((dossier) => !isTestAccount(input.testAccounts, { id: dossier.organizationId }));
  const documents = [
    // CRM references remain in the folder timeline; only native documents enter the private vault.
    ...realDossiers.flatMap((provider) =>
      provider.documents.map((item) => ({
        id: item.id,
        title: providerDocumentLabel(item.code, locale),
        owner: provider.name,
        status: item.expiresOn && item.expiresOn < new Date().toISOString().slice(0, 10) ? "EXPIRED" : item.status,
        href: `/${locale}/franchise/documents/${item.id}${q}`,
        kind: "evidence" as const,
        due: item.expiresOn ?? undefined,
      })),
    ),
  ];
  const renewals: FranchiseSpaceBoardData["renewals"] = realDossiers
    .flatMap((provider) => [
      ...provider.documents
        .filter((d) => d.expiresOn)
        .map((d) => ({
          id: d.id,
          title: providerDocumentLabel(d.code, locale),
          owner: provider.name,
          status: d.expiresOn! < new Date().toISOString().slice(0, 10) ? "EXPIRED" : d.status,
          href: `/${locale}/franchise/documents/${d.id}${q}`,
          kind: "renewal" as const,
          due: d.expiresOn!,
        })),
      ...(provider.partnerContract?.expiresAt
        ? [
            {
              id: provider.partnerContract.id,
              title: locale === "ar" ? "عقد الشراكة · نسخة " + provider.partnerContract.version : "Contrat partenaire · v" + provider.partnerContract.version,
              owner: provider.name,
              status: provider.partnerContract.status,
              href: `/${locale}/franchise/fournisseurs/contrats/${provider.partnerContract.id}${q}`,
              kind: "renewal" as const,
              due: provider.partnerContract.expiresAt,
            },
          ]
        : []),
    ])
    .sort((a, b) => a.due.localeCompare(b.due));
  const messages = [
    ...(input.operations?.threads ?? []).map((item) => ({
      id: item.id,
      title: item.subject,
      meta: item.status,
      href: `/${locale}/franchise/messages${q}${q ? "&" : "?"}fil=${item.id}`,
      tone: "sky" as const,
    })),
  ];
  const notifications = [
    ...alerts.map((item) => ({
      id: item.id,
      title: locale === "ar" ? item.explanationAr : item.explanationFr,
      meta: franchiseQualityMeta({ severity: item.severity }, locale),
      href: `/${locale}/franchise/qualite${q}`,
    })),
    ...followupRows
      .filter((item) => !isDirectoryFixture({ displayName: item.displayName }))
      .map((item) => ({
        id: item.id,
        title: personDisplayLabel({ displayName: item.displayName }, locale),
        meta: item.nextFollowupAt ? formatDateCasablanca(item.nextFollowupAt, locale) : "",
        href: `/${locale}/franchise/relances${q}`,
      })),
    ...(input.digest?.jobs ?? []).map((job) => ({
      id: job.id,
      title: locale === "ar" ? "ملخص تشغيلي" : "Digest opérationnel",
      meta: job.status,
      href: `/${locale}/franchise/digest${q}`,
    })),
  ];
  const journal = [...providers, ...clients]
    .filter(
      (item) =>
        !isDirectoryFixture({
          email: item.contactEmail,
          displayName: item.displayName,
          organizationName: item.organizationName,
        }),
    )
    .flatMap((item) =>
      item.pipelineEvents.map((event) => ({
        id: event.id,
        date: formatDateCasablanca(event.occurredAt, locale),
        event: event.from ? `${stageLabel(event.from, locale)} → ${stageLabel(event.to, locale)}` : stageLabel(event.to, locale),
        doc:
          organizationDisplayLabel(item.organizationName, locale) !== (locale === "ar" ? "بدون مؤسسة" : "Sans organisation")
            ? organizationDisplayLabel(item.organizationName, locale)
            : personDisplayLabel({ displayName: item.displayName, email: item.contactEmail }, locale),
      })),
    );
  const quality: QualityRow[] = [
    ...alerts.map((item) => ({
      id: item.id,
      title: humanizeIsoDatesInText(locale === "ar" ? item.explanationAr : item.explanationFr, locale),
      type: franchiseAlertTypeLabel(item.type, locale),
      severity: item.severity,
      status: item.status,
      evidence: evidenceLabels(item.evidenceRefs),
      next: qualityNextAction(item.status, locale),
      tone: item.severity === "CRITICAL" ? ("peach" as const) : item.severity === "WARNING" ? ("violet" as const) : ("sky" as const),
      href: withItem(`/${locale}/franchise/qualite`, item.id),
    })),
    ...(input.operations?.anomalies ?? []).map((item) => ({
      id: item.id,
      title: locale === "ar" ? item.titleAr : item.titleFr,
      type: c.anomalies,
      severity: item.severity,
      status: item.status,
      next: qualityNextAction(item.status, locale),
      tone: item.severity === "CRITICAL" || item.severity === "HIGH" ? ("peach" as const) : ("violet" as const),
      href: withItem(`/${locale}/franchise/qualite/anomalies`, item.id),
    })),
  ];
  const performance = objectives.map((item) => ({
    id: item.id,
    title: locale === "ar" ? item.titleAr : item.titleFr,
    status: item.status,
    next: humanizeIsoDatesInText(item.dueOn, locale),
  }));
  const followups = (
    followupRows.length
      ? followupRows
      : jobs.map((job) => {
          const prospect = input.followups?.prospects.find((item) => item.id === job.prospectId);
          return {
            id: job.id,
            displayName: personDisplayLabel(prospect ? { displayName: prospect.displayName } : {}, locale),
            nextFollowupAt: job.nextAttemptAt,
          };
        })
  )
    .filter(
      (item) =>
        !isDirectoryFixture({
          displayName: "displayName" in item ? item.displayName : "",
        }),
    )
    .map((item, index) => {
      const prospect = input.followups?.prospects.find((row) => row.id === item.id);
      const href =
        prospect?.type === "PROVIDER"
          ? `/${locale}/franchise/fournisseurs/${prospect.id}${q}`
          : prospect?.type === "CLIENT"
            ? `/${locale}/franchise/demandes/${prospect.id}${q}`
            : `/${locale}/franchise/fournisseurs${q}`;
      const dueAt = item.nextFollowupAt ?? null;
      const dueMs = dueAt ? Date.parse(dueAt) : Number.NaN;
      const now = Date.now();
      const startOfToday = new Date();
      startOfToday.setUTCHours(0, 0, 0, 0);
      const endOfToday = new Date(startOfToday);
      endOfToday.setUTCDate(endOfToday.getUTCDate() + 1);
      let tone: FranchiseSpaceBoardData["followups"][number]["tone"] = "sky";
      if (Number.isFinite(dueMs)) {
        if (dueMs < startOfToday.getTime()) tone = "peach";
        else if (dueMs < endOfToday.getTime()) tone = "violet";
        else tone = "sky";
      }
      void now;
      return {
        id: "id" in item && typeof item.id === "string" ? item.id : String(index),
        title: "displayName" in item ? personDisplayLabel({ displayName: item.displayName }, locale) : "",
        due: dueAt ?? "",
        action: c.contact,
        tone,
        href,
      };
    });
  const presentApprovalType = (code: string) => {
    const known: Record<string, [string, string]> = {
      INITIAL_ACTIVATION: ["Activation initiale", "التفعيل الأولي"],
      MANDATE_REVISION: ["Révision du mandat", "مراجعة التفويض"],
      TERRITORY_REVISION: ["Révision du territoire", "مراجعة الإقليم"],
      MANDATE_CHANGE: ["Changement de mandat", "تغيير التفويض"],
      TERRITORY_CHANGE: ["Changement de territoire", "تغيير الإقليم"],
      FINANCE_RELEASE: ["Libération financière", "تحرير مالي"],
      PROVIDER_EXCEPTION: ["Exception prestataire", "استثناء مقدم خدمة"],
      DOCUMENT_EXCEPTION: ["Exception documentaire", "استثناء وثائقي"],
      QUALITY_OVERRIDE: ["Dérogation qualité", "تجاوز جودة"],
      BOOK_BINDING: ["Rattachement du livre", "ربط الدفتر"],
    };
    const hit = known[code];
    if (hit) return locale === "ar" ? hit[1] : hit[0];
    return code
      .replaceAll("_", " ")
      .toLowerCase()
      .replace(/^\w/u, (char) => char.toUpperCase());
  };
  const decisions = approvals.map((item) => ({
    id: item.id,
    title: presentApprovalType(item.requestType),
    type: item.decidedAt
      ? locale === "ar"
        ? `تقرر في ${formatDateCasablanca(item.decidedAt, locale)}`
        : `Décidé le ${formatDateCasablanca(item.decidedAt, locale)}`
      : locale === "ar"
        ? "بانتظار القرار"
        : "En attente de décision",
    status: item.status,
  }));
  const govHistory = approvals
    .filter((item) => item.decidedAt)
    .map((item) => ({
      id: item.id,
      title: presentApprovalType(item.requestType),
      actor: networkStateLabel(item.decision?.decision ?? item.status, locale),
    }));
  const governanceBinding = input.governance && "bookBindingReviewRequired" in input.governance ? input.governance.bookBindingReviewRequired : null;
  const financeBindingStatus: FranchiseSpaceBoardData["financeBindingStatus"] =
    governanceBinding !== true && governanceBinding !== false
      ? "UNAVAILABLE"
      : governanceBinding === true
        ? "REVIEW_REQUIRED"
        : (input.governance?.books ?? []).some((book) => !("bindingReviewRequired" in book) || book.bindingReviewRequired !== false)
          ? "UNAVAILABLE"
          : "READY";
  const finance: FinanceRow[] = [
    ...(input.governance?.books ?? [])
      .filter((book) => "bindingReviewRequired" in book && book.bindingReviewRequired === false)
      .flatMap((book) => {
        const beneficiary = franchiseeBeneficiaryCode(book.type);
        const executionMode = book.entryFee && "executionMode" in book.entryFee ? book.entryFee.executionMode : null;
        const executionEnvironment = book.entryFee && "executionEnvironment" in book.entryFee ? book.entryFee.executionEnvironment : null;
        const environmentLabel =
          executionEnvironment === "DEVELOPMENT"
            ? locale === "ar"
              ? "التطوير"
              : "développement"
            : executionEnvironment === "STAGING"
              ? locale === "ar"
                ? "الاختبار المرحلي"
                : "staging"
              : executionEnvironment === "PRODUCTION"
                ? locale === "ar"
                  ? "الإنتاج"
                  : "production"
                : null;
        const executionNotice =
          executionMode === "NON_CONTRACTUAL_DEMO" && environmentLabel
            ? locale === "ar"
              ? `محاكاة غير تعاقدية · ${environmentLabel}`
              : `Simulation non contractuelle · ${environmentLabel}`
            : executionMode === "CONTRACTUAL" && environmentLabel
              ? locale === "ar"
                ? `تنفيذ تعاقدي · ${environmentLabel}`
                : `Exécution contractuelle · ${environmentLabel}`
              : locale === "ar"
                ? "الأساس التعاقدي غير معتمد · يلزم تحقق الإدارة"
                : "Base contractuelle non certifiée · validation administrative requise";
        const fee = book.entryFee
          ? [
              {
                id: `${book.id}-entry`,
                title: c.entryFee,
                object: networkStateLabel(book.entryFee.mode, locale),
                status: book.entryFee.mode,
                auth: formatMinor(book.entryFee.principalMinor, book.currency, locale),
                tone: "sky" as const,
                amount: formatMinor(book.entryFee.principalMinor, book.currency, locale),
                kind: "entryFee" as const,
                executionNotice,
              },
            ]
          : [];
        const feeLedger = (book.entryFeeLedger ?? []).map((entry) => ({
          id: `${book.id}-fee-${entry.id}`,
          title: c.entryFee,
          object: networkStateLabel(entry.entryType, locale),
          status: entry.entryType,
          auth: formatMinor(entry.amountMinor, book.currency, locale),
          tone: entry.entryType === "PAYMENT" ? ("mint" as const) : ("sky" as const),
          amount: formatMinor(entry.amountMinor, book.currency, locale),
          kind: "entryFee" as const,
          executionNotice,
        }));
        const closures = book.closures.flatMap((closure) => {
          const share = franchiseeAllocation(book.type, closure.allocations);
          if (!share) return [];
          return [
            {
              id: closure.id,
              href: `/${locale}/franchise/finance/releves/${closure.id}${q}`,
              title:
                locale === "ar"
                  ? `كشف ${formatCivilDay(closure.periodStart, locale)} — ${formatCivilDay(closure.periodEnd, locale)}`
                  : `Relevé du ${formatCivilDay(closure.periodStart, locale)} au ${formatCivilDay(closure.periodEnd, locale)}`,
              object: c.yourShare,
              status: c.periodClosed,
              auth: formatMinor(share.amountMinor, book.currency, locale),
              tone: "mint" as const,
              amount: formatMinor(share.amountMinor, book.currency, locale),
              kind: "statement" as const,
            },
          ];
        });
        const payouts = book.ledgerEntries
          .filter((entry) => entry.beneficiaryCode === beneficiary && entry.entryType === "PAYOUT")
          .map((entry) => ({
            id: `${book.id}-payout-${entry.id}`,
            title: c.payments,
            object: c.yourShare,
            status: entry.entryType,
            auth: formatMinor(entry.amountMinor, book.currency, locale),
            tone: "mint" as const,
            amount: formatMinor(entry.amountMinor, book.currency, locale),
            kind: "payout" as const,
          }));
        return [...fee, ...feeLedger, ...closures, ...payouts];
      }),
  ];
  const corrective = (input.plans ?? []).map((item) => ({
    id: item.id,
    title: franchiseCorrectivePlanTitle(item.version, locale),
    status: item.status,
    due: item.dueOn,
  }));
  const quotes: SupervisionRow[] = (input.operations?.quotes ?? []).map((item) => ({
    id: item.id,
    title: requestTitles.get(item.requestId) ?? (locale === "ar" ? "عرض سعر" : "Devis"),
    status: item.status,
    meta: item.totalMinor && item.currency ? formatMinor(item.totalMinor, item.currency, locale) : "—",
    href: `/${locale}/franchise/demandes/${item.requestId}${q}`,
  }));
  const missions: SupervisionRow[] = (input.operations?.missions ?? []).map((item) => ({
    id: item.id,
    title: `${locale === "ar" ? "مهمة" : "Mission"} ${item.id.slice(0, 8).toUpperCase()}`,
    status: item.status,
    meta: item.startedAt ? formatDateCasablanca(item.startedAt, locale) : locale === "ar" ? "لم تبدأ" : "Non démarrée",
    href: `/${locale}/franchise/demandes/missions${q}`,
  }));
  const users: SupervisionRow[] = [
    ...(input.operations?.members ?? []).map((item) => ({
      id: item.id,
      title: item.roles[0] ? franchiseMandateRoleLabel(item.roles[0], locale) : networkStateLabel(item.status, locale),
      status: item.status,
      meta:
        item.roles.length > 1
          ? item.roles
              .slice(1)
              .map((role) => franchiseMandateRoleLabel(role, locale))
              .join(" · ")
          : "",
      href: `/${locale}/franchise/perimetre/utilisateurs${q}`,
    })),
    ...(input.governance?.invitations ?? []).map((item) => ({
      id: item.id,
      title: item.email,
      status: item.status,
      meta: locale === "ar" ? `تنتهي في ${formatDateCasablanca(item.expiresAt, locale)}` : `Expire le ${formatDateCasablanca(item.expiresAt, locale)}`,
      href: `/${locale}/franchise/perimetre/utilisateurs${q}`,
    })),
  ];
  const volume: SupervisionRow[] = [
    ...(input.volumeServices ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      status: item.status,
      href: item.href,
    })),
    ...(input.operations?.skus ?? []).map((item) => ({
      id: item.id,
      title: item.code,
      status: item.status,
      href: `/${locale}/franchise/finance/volume${q}`,
    })),
    ...(input.operations?.volumeProposals ?? []).map((item) => ({
      id: item.id,
      title: item.paymentModel,
      status: item.status,
      meta: item.paymentModel,
      href: `/${locale}/franchise/finance/volume${q}`,
    })),
  ];
  const anomalies: SupervisionRow[] = (input.operations?.anomalies ?? []).map((item) => ({
    id: item.id,
    title: locale === "ar" ? item.titleAr : item.titleFr,
    status: item.status,
    meta: franchiseQualityMeta({ severity: item.severity, blocking: item.blocking }, locale),
    href: `/${locale}/franchise/qualite/anomalies${q}`,
    tone: item.severity === "CRITICAL" || item.severity === "HIGH" ? ("peach" as const) : ("violet" as const),
  }));
  const recommendations: SupervisionRow[] = [
    ...(input.operations?.recommendations ?? []).map((item) => ({
      id: item.id,
      title: locale === "ar" ? item.titleAr : item.titleFr,
      status: item.solutionLevel,
      meta: item.serviceCode ? serviceName(item.serviceCode) : "",
      href: `/${locale}/franchise/qualite/recommandations${q}`,
    })),
    ...(input.operations?.recommendationDefinitions ?? []).map((item) => ({
      id: item.id,
      title: locale === "ar" ? item.titleAr : item.titleFr,
      status: item.solutionLevel,
      meta: item.solutionLevel,
      href: `/${locale}/franchise/qualite/recommandations${q}`,
    })),
  ];
  const opportunities: SupervisionRow[] = (input.operations?.opportunities ?? []).map((item) => ({
    id: item.id,
    title: networkStateLabel(item.status, locale),
    status: item.solutionLevel,
    meta: item.serviceCode ? serviceName(item.serviceCode) : "",
    href: `/${locale}/franchise/qualite/opportunites${q}`,
  }));
  const definitions: SupervisionRow[] = [
    ...(input.operations?.anomalyDefinitions ?? []).map((item) => ({
      id: item.id,
      title: locale === "ar" ? item.titleAr : item.titleFr,
      status: item.status,
      meta: franchiseQualityMeta({ severity: item.severity }, locale),
      href: `/${locale}/franchise/qualite/definitions${q}`,
    })),
    ...(input.catalogRules ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      status: item.status,
      meta: (item.actions ?? []).map((action) => action.type).join(" · ") || item.status,
      href: item.href,
    })),
  ];
  const riskModels: SupervisionRow[] = [
    ...(input.operations?.riskDefinitions ?? []).map((item) => ({
      id: item.id,
      title: locale === "ar" ? item.titleAr : item.titleFr,
      status: item.status,
      meta: item.criticality,
      href: `/${locale}/franchise/qualite/risques${q}`,
      tone: item.criticality === "CRITICAL" || item.criticality === "HIGH" ? ("peach" as const) : ("violet" as const),
    })),
    ...(input.catalogRules ?? []).flatMap((rule) =>
      (rule.actions ?? [])
        .filter((action) => action.type === "CREATE_RISK")
        .map((action, index) => ({
          id: `${rule.id}-risk-${index}`,
          title: action.target ?? rule.title,
          status: rule.status,
          meta: rule.title,
          href: rule.href,
          tone: "peach" as const,
        })),
    ),
  ];
  const risks: SupervisionRow[] = [
    ...riskModels,
    ...(input.operations?.anomalies ?? [])
      .filter((item) => item.severity === "HIGH" || item.severity === "CRITICAL")
      .map((item) => ({
        id: item.id,
        title: locale === "ar" ? item.titleAr : item.titleFr,
        status: item.status,
        meta: franchiseQualityMeta({ severity: item.severity }, locale),
        href: `/${locale}/franchise/qualite/risques${q}`,
        tone: "peach" as const,
      })),
  ];
  const incidents: SupervisionRow[] = (input.operations?.disputes ?? []).map((item) => ({
    id: item.id,
    title: item.obligationKey,
    status: item.status,
    meta: item.urgency,
    href: `/${locale}/franchise/qualite/incidents${q}`,
    tone: item.urgency === "URGENT" ? ("peach" as const) : ("violet" as const),
  }));
  const qualifications: SupervisionRow[] = [
    ...(input.operations?.qualifications ?? []).map((item) => ({
      id: item.id,
      title: item.serviceCode ? serviceName(item.serviceCode) : item.serviceId,
      status: item.status,
      rowVersion: item.rowVersion,
      href: `/${locale}/franchise/fournisseurs${q}`,
    })),
    ...(input.operations?.capacities ?? []).map((item) => ({
      id: item.id,
      title: item.serviceId ?? item.status,
      status: item.status,
      meta: item.availableUnits == null ? item.status : String(item.availableUnits),
      href: `/${locale}/franchise/fournisseurs${q}`,
    })),
  ];
  const treat = [
    requests[0] ? { id: "t-req", title: c.homeRequests, detail: requests[0].title, href: `/${locale}/franchise/demandes${q}`, tone: "sky" as const } : null,
    people[0] ? { id: "t-pro", title: c.homePros, detail: people[0].name, href: `/${locale}/franchise/fournisseurs${q}`, tone: "peach" as const } : null,
    quality[0] ? { id: "t-qual", title: c.toExamine, detail: quality[0].title, href: `/${locale}/franchise/qualite${q}`, tone: "mint" as const } : null,
    followups[0] ? { id: "t-fol", title: c.due, detail: followups[0].title, href: `/${locale}/franchise/relances${q}`, tone: "violet" as const } : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));
  const mandateStatus = input.governance?.franchises[0]?.status ?? (franchise ? "ACTIVE" : empty.perimeter.status);
  const mandateRights = franchiseMandateCapabilities({
    locale,
    status: mandateStatus,
    mandateCode: franchise && "operatorCode" in franchise ? String(franchise.operatorCode) : null,
    canWrite: Boolean(input.crm?.canWrite),
  });
  const live: FranchiseSpaceBoardData = {
    ...empty,
    providerDossiers: input.operations?.providerDossiers ?? [],
    metrics: input.operations?.metrics
      ? { ...input.operations.metrics, byProvider: input.operations.metrics.byProvider.filter((row) => !isTestAccount(input.testAccounts, { id: row.organizationId })) }
      : null,
    unavailableSections: input.unavailableSections ?? [],
    treat,
    pipeline: empty.pipeline.map((step, index) => {
      const metrics = input.operations?.metrics;
      const net = metrics?.network;
      const values = [net?.providers, metrics?.requestCount, metrics?.missionCount, metrics?.qualitySnapshot ? `${metrics.qualitySnapshot.scoreBasisPoints / 100}%` : null, metrics?.completedMissions];
      const labels =
        locale === "ar"
          ? ["مزودون مرتبطون بالخدمات", "طلبات · كامل التاريخ", "مهام · كامل التاريخ", "آخر تقييم مؤرخ", "مهام مكتملة"]
          : ["Prestataires liés aux services", "Demandes · historique complet", "Missions · historique complet", "Dernière évaluation datée", "Missions terminées"];
      return { ...step, title: labels[index] ?? step.title, detail: values[index] == null ? "—" : String(values[index]), status: metrics ? formatDateCasablanca(metrics.asOf, locale) : "—" };
    }),
    attention: [
      ...quality.slice(0, 2).map((item) => ({ id: item.id, title: item.title, href: withItem(`/${locale}/franchise/qualite`, item.id) })),
      ...followups.slice(0, 2).map((item) => ({ id: item.id, title: item.title, href: withItem(`/${locale}/franchise/relances`, item.id) })),
    ],
    perimeter: {
      territory,
      domains:
        input.libraryName ??
        (input.locale === "ar" ? input.governance?.franchises[0]?.libraryNameAr : input.governance?.franchises[0]?.libraryNameFr) ??
        input.governance?.franchises[0]?.libraryCode ??
        empty.perimeter.domains,
      mandate: mandateRights.mandateLabel,
      status: mandateStatus,
    },
    canDo: mandateRights.canDo,
    needsValidation: mandateRights.needsValidation,
    franchiseId: franchise?.id ?? null,
    permissions: input.operations?.permissions ?? empty.permissions,
    canWrite: Boolean(input.crm?.canWrite),
    people,
    requests,
    documents,
    renewals,
    messages,
    notifications,
    journal,
    quality,
    performance,
    followups,
    decisions,
    mandates,
    govHistory,
    financeBindingStatus,
    finance,
    corrective,
    quotes,
    missions,
    users,
    volume,
    anomalies,
    recommendations,
    opportunities,
    qualifications,
    definitions,
    risks,
    incidents,
    serviceNames,
  };
  return live;
}
