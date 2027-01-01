import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { readRelatedPages } from "@/modules/shared/lib/data/read-pages";
import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import type { TestAccounts } from "@/modules/shared/lib/test-accounts";
import type { AdminHistoryPage } from "@/modules/admin/screens/history/model";
import type { ConversationPage } from "@/modules/admin/screens/conversations/model";
import { loadAdminGovernanceDashboard } from "@/modules/admin/data/governance-disputes/repository";
import { loadAdminProviders } from "@/modules/admin/data/providers/repository";
import type { AdminProviderDashboard,AdminProvider,AdminProviderService,AdminProviderDocument } from "@/modules/admin/data/providers/model";
import type { AdminGovernanceDashboard } from "@/modules/admin/data/governance-disputes/model";
import { loadAdminSupervisionDashboard,type AdminSupervisionDashboard } from "@/modules/admin/data/supervision/repository";
import { SPACE_LINKED_SECTION,SPACE_LIST_SECTIONS } from "@/modules/admin/data/supervision/sections";
import type { AdminSpaceId } from "./admin-nav";
import { canApplyAdminDemo,buildDemoSpaceRows } from "./demo-overlay";
import { buildDemoBoxActorSpaceRows } from "./demo-box-actors";
import { ADMIN_DEMO_REAL_VALUE,ADMIN_DEMO_REVEAL_VALUE,isAdminDemoHidden,isAdminDemoRevealed,withAdminDemoSetting,type AdminDemoSetting } from "./demo-visibility";
import { buildDemoSpecialSpaceRows } from "./demo-special-spaces";
import { franchiseListTitle,franchiseTerritoryLabel } from "./franchise-presentation";
import { buildFranchisesRowsFromGovernance,presentAuthorizedFranchisesRows } from "./franchises-presentation";
import {
isOperationalFixtureName,
presentDateOnly,
presentOrgName,
} from "./present-space-row";
import type { ParcoursChainLink } from "./parcours-ariadne";
import {
mapAvenantsRows,
mapContratsRows,
mapDemandesRows,
mapDevisRows,
mapDiagnosticsRows,
mapDocumentsRows,
mapJalonsRows,
mapLitigesExceptionRows,
mapLitigesGovernanceRows,
mapMatchingRows,
mapMessagerieRows,
mapMissionsRows,
} from "./parcours-space-rows";
import { spaceHref,statusTone,type SpaceTone } from "./screen-catalog";
import { actorOrganizationLabel } from "./actor-presentation";
import { normalizeSpecialQueueRow } from "./special-queue-normalize";
import { nameRowServices } from "./service-names";
import { buildTerritoiresRowsFromGovernance,presentAuthorizedTerritoiresRows } from "./territoires-presentation";
import { localizeStatus } from "./view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type SpaceRow = {
  id: string;
  href: string;
  title: string;
  cells: string[];
  status: string;
  tone: SpaceTone;
  organizationId?: string;
  treat?: boolean;
  fixture?: boolean;
  demoFilm?: boolean;
  chain?: ParcoursChainLink[];
  extras?: Record<string, string>;
  history?: Array<{ id: string; action: string; occurredAt: string; actorType: string; actorLabel?:string|null;reason?:string }>;
  conversation?:ConversationPage|null;
  historyPage?:AdminHistoryPage|null;
};

export type SpaceSnapshot = {
  reason: "OK" | "UNAUTHENTICATED" | "FORBIDDEN" | "MFA_REQUIRED" | "UNAVAILABLE" | "INVALID_RESPONSE" | null;
  detailsReason?: "UNAUTHENTICATED" | "FORBIDDEN" | "MFA_REQUIRED" | "UNAVAILABLE" | "INVALID_RESPONSE";
  rows: SpaceRow[];
  treat: SpaceRow[];
  supervision: AdminSupervisionDashboard | null;
  providers: AdminProviderDashboard | null;
  governance: AdminGovernanceDashboard | null;
  testAccounts?: TestAccounts;
};

const specialSnapshotSpaces=new Set(["providers","qualification","capacite","franchises","territoires","gouvernance","litiges"]);
const specialRowsSchema=z.object({rows:z.array(z.object({id:z.string().uuid(),title:z.string(),status:z.string(),organizationId:z.string().uuid(),cells:z.array(z.string()),extras:z.record(z.string(),z.string())})).max(20000),snapshotAt:z.string(),complete:z.literal(true)});

/** La liste affichée vient-elle du catalogue de démonstration ? */
export function showsAdminDemoRows(space: AdminSpaceId, query: string): boolean {
  if (!canApplyAdminDemo()) return false;
  return specialSnapshotSpaces.has(space) ? isAdminDemoRevealed(query) : !isAdminDemoHidden(query);
}

/** Réglage à poser dans l'adresse pour passer de la démonstration aux données réelles, et retour. */
export function oppositeAdminDemoSetting(space: AdminSpaceId, query: string): AdminDemoSetting {
  const special = specialSnapshotSpaces.has(space);
  if (showsAdminDemoRows(space, query)) return special ? null : ADMIN_DEMO_REAL_VALUE;
  return special ? ADMIN_DEMO_REVEAL_VALUE : null;
}

/**
 * Un lien peut mener à un dossier réel depuis un écran de démonstration, et
 * inversement. Le dossier est cherché dans la liste courante, puis dans l'autre.
 */
export async function loadAdminSpaceRecord(locale: Locale, space: AdminSpaceId, query: string, itemId: string) {
  const snapshot = await loadAdminSpaceSnapshot(locale, space, query);
  const row = findSpaceRow(snapshot, itemId);
  if (row || !canApplyAdminDemo() || (snapshot.reason && snapshot.reason !== "OK")) return { snapshot, row, query };
  const otherQuery = withAdminDemoSetting(query, oppositeAdminDemoSetting(space, query));
  const other = await loadAdminSpaceSnapshot(locale, space, otherQuery);
  const otherRow = findSpaceRow(other, itemId);
  return otherRow ? { snapshot: other, row: otherRow, query: otherQuery } : { snapshot, row: null, query };
}
function unavailableSnapshot(reason: SpaceSnapshot["reason"]): SpaceSnapshot {
  return { reason, rows: [], treat: [], supervision: null, providers: null, governance: null };
}
function readReason(reason: string): NonNullable<SpaceSnapshot["detailsReason"]> {
  return ["UNAUTHENTICATED", "FORBIDDEN", "MFA_REQUIRED", "INVALID_RESPONSE"].includes(reason)
    ? reason as NonNullable<SpaceSnapshot["detailsReason"]> : "UNAVAILABLE";
}
/** `list` reads only what the queue shows; `complete` also reads what a dossier or a preparation quotes. */
export type SpaceView = "list" | "complete";

export async function loadAdminSpaceSnapshot(locale: Locale, space: AdminSpaceId, query: string, consistent = false, view: SpaceView = "complete"): Promise<SpaceSnapshot> {
  try {
    if (!specialSnapshotSpaces.has(space)) return await loadBaseAdminSpaceSnapshot(locale, space, query, consistent, view);
    // These actor/governance queues have their own authorized projection. A
    // failure in an unrelated supervision reader must not replace their rows.
    const client = await getSupabaseServerClient();
    const response = await client.rpc("get_admin_special_space_snapshot_v1", { p_space: space, p_locale: locale });
    if (response.error) {
      if (["PT401", "PGRST301", "PGRST302", "PGRST303"].includes(response.error.code)) return unavailableSnapshot("UNAUTHENTICATED");
      if (response.error.code === "42501") {
        return unavailableSnapshot(/MFA|AAL2/i.test(response.error.message ?? "") ? "MFA_REQUIRED" : "FORBIDDEN");
      }
      return unavailableSnapshot("UNAVAILABLE");
    }
    const parsed = specialRowsSchema.safeParse(response.data);
    if (!parsed.success) return unavailableSnapshot("INVALID_RESPONSE");
    const snapshot = unavailableSnapshot(null);
    snapshot.testAccounts = await loadTestAccounts();
    snapshot.rows = parsed.data.rows.map(row => ({ ...row, href: spaceHref(locale, space, query, row.id), tone: statusTone(row.status), treat: /PENDING|SUBMITTED|UNDER_REVIEW|IN_REVIEW|EXPIRED|REJECTED|SUSPENDED/.test(row.status) }));
    snapshot.treat = snapshot.rows.filter(row => row.treat);
    try {
      if (["providers", "qualification", "capacite"].includes(space)) {
        // A company's controls are read when that company is chosen under the queue. No other view shows them.
        const selected = new URLSearchParams(query.replace(/^\?/u, "")).get("organizationId") ?? undefined;
        const details = view === "list" && selected ? await loadAdminProviders(selected) : null;
        if (details?.status === "success") snapshot.providers = details.dashboard;
        else if (details) snapshot.detailsReason = readReason(details.reason);
      } else {
        const details = await loadAdminGovernanceDashboard(locale, space === "litiges");
        if (details.status === "success") snapshot.governance = details.value;
        else snapshot.detailsReason = readReason(details.reason);
      }
    } catch { snapshot.detailsReason = "UNAVAILABLE"; }
    if (space === "territoires") {
      snapshot.rows = presentAuthorizedTerritoiresRows(locale, query, snapshot.rows, snapshot.governance);
      snapshot.treat = snapshot.rows.filter((row) => row.treat);
    } else if (space === "franchises") {
      snapshot.rows = presentAuthorizedFranchisesRows(locale, query, snapshot.rows, snapshot.governance);
      snapshot.treat = snapshot.rows.filter((row) => row.treat);
    } else if (space === "capacite" || space === "providers" || space === "qualification" || space === "gouvernance" || space === "litiges") {
      if (space === "gouvernance") snapshot.rows = await dateGovernanceRequests(client, locale, snapshot.rows);
      snapshot.rows = snapshot.rows.map((row) => normalizeSpecialQueueRow(locale, space, query, row));
      if (space === "providers" || space === "qualification") snapshot.rows = await nameRowServices(client, locale, snapshot.rows, 1);
      if (space === "litiges") snapshot.rows = await nameDisputeMissions(locale, snapshot.rows, snapshot.governance, snapshot.testAccounts);
      snapshot.treat = snapshot.rows.filter((row) => row.treat ?? /PENDING|SUBMITTED|UNDER_REVIEW|IN_REVIEW|EXPIRED|REJECTED|SUSPENDED/.test(row.status));
    }
    const demoActorRows = isAdminDemoRevealed(query) ? buildDemoBoxActorSpaceRows(locale, space, query) : null;
    if (demoActorRows) {
      snapshot.rows = demoActorRows;
      snapshot.treat = snapshot.rows.filter((row) => row.treat);
      snapshot.reason = null;
    } else {
      const demoSpecialRows = isAdminDemoRevealed(query) ? buildDemoSpecialSpaceRows(locale, space, query) : null;
      if (demoSpecialRows) {
        snapshot.rows = demoSpecialRows;
        snapshot.treat = snapshot.rows.filter((row) => row.treat);
        snapshot.reason = null;
      }
    }
    return finalizeOperationalRows(locale, snapshot);
  } catch { return unavailableSnapshot("UNAVAILABLE"); }
}

/** The dispute read only carries the mission identifier; the supervision read knows who works for whom. */
/** The queue sends the technical version of each request; the reader needs the day it was made. */
async function dateGovernanceRequests(client: Awaited<ReturnType<typeof getSupabaseServerClient>>, locale: Locale, rows: SpaceRow[]): Promise<SpaceRow[]> {
  if (!rows.length) return rows;
  const read = await readRelatedPages(rows.map((row) => row.id), (ids, from, to) => client.from("franchise_approval_requests").select("id,requested_at").in("id", ids).order("id").range(from, to));
  const dates = new Map((read.data ?? []).map((item) => [String(item.id), String(item.requested_at)] as const));
  return rows.map((row) => {
    const date = dates.get(row.id);
    return { ...row, cells: row.cells.map((cell, index) => (index === 4 ? (date ? presentDateOnly(date, locale) : "—") : cell)) };
  });
}

async function nameDisputeMissions(locale: Locale, rows: SpaceRow[], governance: SpaceSnapshot["governance"], testAccounts: SpaceSnapshot["testAccounts"]): Promise<SpaceRow[]> {
  const supervision = await loadAdminSupervisionDashboard({ withDemo: false, sections: ["missions"] });
  const missions = new Map(supervision.status === "success" ? supervision.value.missions.map((item) => [item.id, item] as const) : []);
  const missionOf = new Map((governance?.disputes ?? []).map((item) => [item.id, item.missionId] as const));
  return rows.map((row) => {
    // The queue carries the mission of every dispute; the detailed files only cover the latest ones.
    const missionId = row.extras?.missionId ?? missionOf.get(row.id);
    const mission = missionId ? missions.get(missionId) : undefined;
    if (!mission) return { ...row, cells: row.cells.map((cell, index) => (index === 1 ? "—" : cell)) };
    const pair = `${actorOrganizationLabel(mission.client_name, locale)} → ${actorOrganizationLabel(mission.provider_name, locale)}`;
    return { ...row, fixture: row.fixture || isOperationalFixtureName(testAccounts, mission.client_name, mission.provider_name), cells: row.cells.map((cell, index) => (index === 1 ? pair : cell)), extras: { ...row.extras, missionId: mission.id } };
  });
}

function sliceId(id: string) {
  return id.slice(0, 8);
}

async function loadBaseAdminSpaceSnapshot(locale: Locale, space: AdminSpaceId, query: string, consistent: boolean, view: SpaceView): Promise<SpaceSnapshot> {
  const [testAccounts, supervision, providers, governance] = await Promise.all([
    loadTestAccounts(),
    loadAdminSupervisionDashboard({ consistent, withDemo: !isAdminDemoHidden(query), sections: view === "list" ? SPACE_LIST_SECTIONS[space] : undefined, linked: SPACE_LINKED_SECTION[space] }),
    ["providers", "qualification", "capacite"].includes(space) ? loadAdminProviders() : Promise.resolve(null),
    ["franchises", "territoires", "gouvernance", "litiges"].includes(space) ? loadAdminGovernanceDashboard(locale) : Promise.resolve(null),
  ]);

  const snapshot: SpaceSnapshot = {
    testAccounts,
    reason: null,
    rows: [],
    treat: [],
    supervision: supervision.status === "success" ? supervision.value : null,
    providers: providers && providers.status === "success" ? providers.dashboard : null,
    governance: governance && governance.status === "success" ? governance.value : null,
  };

  if (supervision.status === "error") snapshot.reason = readReason(supervision.reason);
  if (supervision.status === "error" && (supervision.reason === "UNAVAILABLE" || supervision.reason === "INVALID_RESPONSE")) snapshot.reason = supervision.reason;
  if (providers && providers.status === "error") { snapshot.reason = readReason(providers.reason); }
  if (governance && governance.status === "error") snapshot.reason = governance.reason === "MFA_REQUIRED" ? "MFA_REQUIRED" : governance.reason === "FORBIDDEN" ? "FORBIDDEN" : governance.reason === "INVALID_RESPONSE" ? "INVALID_RESPONSE" : "UNAVAILABLE";

  const dash = snapshot.supervision;
  const providerDash = snapshot.providers;
  const gov = snapshot.governance;

  if (space === "providers" && providerDash) {
    snapshot.rows = providerDash.providers.map((item) => providerRow(locale, query, item, providerDash));
    snapshot.treat = snapshot.rows.filter((row) => /UNDER_REVIEW|REJECTED|SUSPENDED|PENDING/.test(row.status));
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "qualification" && providerDash) {
    snapshot.rows = providerDash.services.map((item) => qualificationRow(locale, query, item, providerDash));
    snapshot.treat = snapshot.rows.filter((row) => !/APPROVED/.test(row.status));
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "capacite" && providerDash) {
    snapshot.rows = providerDash.documents.map((item) => capacityRow(locale, query, item, providerDash.testAccounts));
    snapshot.treat = snapshot.rows.filter((row) => /SUBMITTED|UNDER_REVIEW|EXPIRED|REJECTED/.test(row.status));
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "franchises" && gov?.franchise) {
    snapshot.rows = buildFranchisesRowsFromGovernance(locale, query, gov);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "territoires" && gov?.franchise) {
    snapshot.rows = buildTerritoiresRowsFromGovernance(locale, query, gov);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "gouvernance" && gov?.franchise) {
    snapshot.rows = gov.franchise.approvals.map((item) => {
      const franchise = gov.franchise?.franchises.find((entry) => entry.id === item.franchiseId);
      const name = franchise ? franchiseListTitle(franchise, locale) : sliceId(item.franchiseId);
      const territory = franchise ? franchiseTerritoryLabel(franchise, locale) : "—";
      const requestLabel = localizeTechnicalCode(item.requestType, locale);
      return {
        id: item.id,
        href: spaceHref(locale, "gouvernance", query, item.id, "decision"),
        title: requestLabel,
        cells: [sliceId(item.id), name, requestLabel, territory, presentDateOnly(item.requestedAt, locale), "—", localizeStatus(item.status, locale), item.decision ? localizeTechnicalCode(item.decision.decision, locale) : "—"],
        status: item.status,
        tone: statusTone(item.status),
        organizationId: franchise?.organizationId,
        treat: !item.decision,
        extras: { rowVersion: String(item.rowVersion), reason: item.reason },
      };
    });
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  const demoFilm = dash?.demoCatalogue === true;
  if (space === "matching" && dash) {
    snapshot.rows = mapMatchingRows(locale, query, dash, demoFilm);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "contrats" && dash) {
    snapshot.rows = mapContratsRows(locale, query, dash, demoFilm);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "avenants" && dash) {
    snapshot.rows = mapAvenantsRows(locale, query, dash, demoFilm);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "documents" && dash?.documents?.length) {
    snapshot.rows = mapDocumentsRows(locale, query, dash, demoFilm);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "messagerie" && dash) {
    const vue = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query).get("vue") ?? "";
    const resolvedMode = !vue
      ? "all"
      : /UNREAD|PENDING|QUEUED|SENT|DELIVERED|FAILED|DEAD|NOTIFICATION/i.test(vue)
        ? "notifications"
        : /OPEN|LOCKED|FLAGGED/i.test(vue)
          ? "messages"
          : "all";
    snapshot.rows = mapMessagerieRows(locale, query, dash, demoFilm, resolvedMode);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "diagnostics" && dash) {
    snapshot.rows = mapDiagnosticsRows(locale, query, dash, demoFilm);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "demandes" && dash) {
    snapshot.rows = mapDemandesRows(locale, query, dash, demoFilm);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "devis" && dash) {
    snapshot.rows = mapDevisRows(locale, query, dash, demoFilm);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "jalons" && dash) {
    snapshot.rows = mapJalonsRows(locale, query, dash, demoFilm);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "missions" && dash) {
    snapshot.rows = mapMissionsRows(locale, query, dash, demoFilm);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "documents" && providerDash) {
    snapshot.rows = providerDash.documents.map((item) => documentRow(locale, query, item, providerDash.testAccounts));
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "messagerie") {
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "litiges" && dash?.demoCatalogue && dash.exceptions?.length) {
    snapshot.rows = mapLitigesExceptionRows(locale, query, dash, true);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }
  if (space === "litiges" && gov) {
    snapshot.rows = mapLitigesGovernanceRows(locale, query, gov.disputes, demoFilm, dash);
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return overlayDemo(locale, space, query, snapshot);
  }

  return overlayDemo(locale, space, query, snapshot);
}

function finalizeOperationalRows(locale: Locale, snapshot: SpaceSnapshot): SpaceSnapshot {
  snapshot.rows = snapshot.rows.map((row) => {
    const cleanedTitle = presentOrgName(row.title, locale);
    const cleanedCells = row.cells.map((cell) => {
      if (isOperationalFixtureName(snapshot.testAccounts, cell) || /e2e|uuid|[0-9a-f]{8}-[0-9a-f]{4}/iu.test(cell)) {
        return presentOrgName(cell, locale);
      }
      return cell;
    });
    const fixture = row.fixture || isOperationalFixtureName(snapshot.testAccounts, row.title, ...row.cells);
    return {
      ...row,
      title: cleanedTitle === (locale === "ar" ? "بدون مؤسسة" : "Sans organisation") && row.title.trim() ? row.title : (isOperationalFixtureName(snapshot.testAccounts, row.title) ? cleanedTitle : row.title),
      cells: cleanedCells,
      fixture,
      treat: fixture ? false : row.treat,
    };
  });
  snapshot.treat = snapshot.rows.filter((row) => row.treat && !row.fixture);
  return snapshot;
}

function overlayDemo(locale: Locale, space: AdminSpaceId, query: string, snapshot: SpaceSnapshot) {
  if (snapshot.reason && snapshot.reason !== "OK") {
    return snapshot;
  }
  if (!canApplyAdminDemo() || !isAdminDemoRevealed(query)) {
    return finalizeOperationalRows(locale, snapshot);
  }
  const demoActorRows = buildDemoBoxActorSpaceRows(locale, space, query);
  if (demoActorRows) {
    snapshot.rows = demoActorRows;
    snapshot.treat = snapshot.rows.filter((row) => row.treat);
    return finalizeOperationalRows(locale, snapshot);
  }
  // Parcours déjà peuplé par le film supervision : ne pas écraser avec des lignes génériques.
  if (snapshot.rows.length > 0) {
    return finalizeOperationalRows(locale, snapshot);
  }
  snapshot.rows = buildDemoSpaceRows(locale, space, query);
  snapshot.treat = snapshot.rows.filter((row) => row.treat);
  return finalizeOperationalRows(locale, snapshot);
}

/** Nom lisible d un service, jamais son code technique : sans nom, un libellé neutre. */
function serviceNameOrNeutral(row: { serviceName?: { fr: string; ar: string } | null }, locale: Locale): string {
  return row.serviceName?.[locale] || (locale === "ar" ? "خدمة بدون اسم" : "Service sans nom");
}

function providerRow(locale: Locale, query: string, item: AdminProvider, dashboard: AdminProviderDashboard): SpaceRow {
  const services = dashboard.services.filter((row) => row.providerOrganizationId === item.organizationId);
  const docs = dashboard.documents.filter((row) => row.providerOrganizationId === item.organizationId);
  const quals = services.filter((row) => row.qualificationStatus && row.qualificationStatus !== "NONE");
  const approved = quals.filter((row) => row.qualificationStatus === "APPROVED" || row.eligible).length;
  const serviceLabel = [...new Set(services.map((row) => serviceNameOrNeutral(row, locale)))].slice(0, 3).join(", ") || "—";
  const qualificationLabel = quals.length
    ? `${approved}/${quals.length}`
    : (locale === "ar" ? "بلا تأهيل" : "Sans qualification");
  const capacityLabel = docs.length
    ? `${docs.filter((row) => /VERIFIED|APPROVED|VALID/i.test(row.status)).length}/${docs.length}`
    : (locale === "ar" ? "بلا وثائق" : "Sans documents");
  const name = presentOrgName(item.organizationName, locale);
  const fixture = isOperationalFixtureName(dashboard.testAccounts, item.organizationName);
  return {
    id: item.organizationId,
    href: `/${locale}/administration/providers/${item.organizationId}${query}`,
    title: name,
    cells: [name, serviceLabel, qualificationLabel, capacityLabel, String(docs.length), localizeStatus(item.partnerContractStatus, locale)],
    status: item.overallStatus,
    tone: statusTone(item.companyStatus),
    organizationId: item.organizationId,
    fixture,
    extras: { rowVersion: String(item.rowVersion), partner: item.partnerContractStatus },
    treat: !fixture && item.companyStatus !== "VERIFIED",
  };
}

function localizeTechnicalCode(code: string, locale: Locale) {
  const known: Record<string, [string, string]> = {
    CAPACITY_NOT_DECLARED: ["Capacité non déclarée", "القدرة غير مصرّح بها"],
    DOCUMENT_MISSING: ["Document manquant", "وثيقة ناقصة"],
    DOCUMENT_EXPIRED: ["Document expiré", "وثيقة منتهية"],
    IDENTITY_UNVERIFIED: ["Identité non vérifiée", "الهوية غير متحققة"],
    SERVICE_NOT_REQUESTED: ["Service non demandé", "الخدمة غير مطلوبة"],
    INITIAL_ACTIVATION: ["Activation initiale", "تفعيل أولي"],
    MANDATE_REVISION: ["Révision du mandat", "مراجعة التفويض"],
    TERRITORY_REVISION: ["Révision du territoire", "مراجعة الإقليم"],
    MANDATE_CREATE: ["Création de mandat", "إنشاء تفويض"],
    MANDATE_RENEW: ["Renouvellement de mandat", "تجديد تفويض"],
    MANDATE_SUSPEND: ["Suspension de mandat", "تعليق تفويض"],
    APPROVE: ["Approuver", "اعتماد"],
    REJECT: ["Refuser", "رفض"],
  };
  const hit = known[code];
  if (hit) return locale === "ar" ? hit[1] : hit[0];
  return code.replaceAll("_", " ").toLowerCase().replace(/^\w/u, (char) => char.toUpperCase());
}

function qualificationRow(locale: Locale, query: string, item: AdminProviderService, dashboard: AdminProviderDashboard): SpaceRow {
  const docs = dashboard.documents.filter((row) => row.providerOrganizationId === item.providerOrganizationId);
  const name = presentOrgName(item.providerName, locale);
  const fixture = isOperationalFixtureName(dashboard.testAccounts, item.providerName);
  return {
    id: item.qualificationId ?? item.id,
    href: spaceHref(locale, "qualification", query, item.qualificationId ?? item.id, "decision"),
    title: name,
    cells: [
      name,
      serviceNameOrNeutral(item, locale),
      String(docs.length),
      item.eligible ? (locale === "ar" ? "مؤهل" : "Éligible") : (locale === "ar" ? "غير مؤهل" : "Non éligible"),
      localizeStatus(item.qualificationStatus, locale),
      item.eligibilityReasons[0] ? localizeTechnicalCode(item.eligibilityReasons[0], locale) : "—",
    ],
    status: item.qualificationStatus,
    tone: statusTone(item.qualificationStatus),
    organizationId: item.providerOrganizationId,
    fixture,
    extras: { serviceId: item.id, rowVersion: String(item.qualificationRowVersion ?? 1) },
    treat: !fixture && item.qualificationStatus !== "APPROVED",
  };
}

function capacityRow(locale: Locale, query: string, item: AdminProviderDocument, testAccounts: TestAccounts | undefined): SpaceRow {
  const name = presentOrgName(item.providerName, locale);
  const kind = localizeTechnicalCode(item.kind, locale);
  const fixture = isOperationalFixtureName(testAccounts, item.providerName);
  return {
    id: item.id,
    href: spaceHref(locale, "capacite", query, item.id),
    title: `${name} · ${providerDocumentLabel(item.code, locale)}`,
    cells: [
      name,
      providerDocumentLabel(item.code, locale),
      localizeStatus(item.status, locale),
      kind,
      `v${item.version}`,
      `${kind} · ${providerDocumentLabel(item.code, locale)}`,
      presentDateOnly(item.expiresOn, locale),
    ],
    status: item.status,
    tone: statusTone(item.status),
    organizationId: item.providerOrganizationId,
    fixture,
    extras: { kind: item.kind, version: String(item.version), rowVersion: "1" },
    treat: !fixture && /SUBMITTED|UNDER_REVIEW|EXPIRED/.test(item.status),
  };
}

function documentRow(locale: Locale, query: string, item: AdminProviderDocument, testAccounts: TestAccounts | undefined): SpaceRow {
  const name = presentOrgName(item.providerName, locale);
  const kind = localizeTechnicalCode(item.kind, locale);
  const fixture = isOperationalFixtureName(testAccounts, item.providerName);
  return {
    id: item.id,
    href: spaceHref(locale, "documents", query, item.id),
    title: `${kind} · ${providerDocumentLabel(item.code, locale)}`,
    cells: [providerDocumentLabel(item.code, locale), name, kind, "—", "—", `v${item.version}`, "—", "—", presentDateOnly(item.expiresOn, locale), localizeStatus(item.status, locale)],
    status: item.status,
    tone: statusTone(item.status),
    organizationId: item.providerOrganizationId,
    fixture,
    extras: { kind: item.kind, version: String(item.version) },
    treat: !fixture && /SUBMITTED|UNDER_REVIEW|EXPIRED/.test(item.status),
  };
}

export function findSpaceRow(snapshot: SpaceSnapshot, itemId: string) {
  return snapshot.rows.find((row) => row.id === itemId) ?? snapshot.treat.find((row) => row.id === itemId) ?? null;
}
