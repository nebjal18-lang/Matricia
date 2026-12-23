import { describe, expect, it } from "vitest";
import type { FranchiseCrmDashboard } from "@/modules/franchise/data/crm/model";
import type { FranchiseDashboard } from "@/modules/franchise/data/governance/model";
import type { FranchiseCatalogRow, FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import { buildFranchiseDashboardModel, formatMinorAmount } from "./dashboard-model";

const NOW = "2026-12-05T10:00:00.000Z";
const F = "11111111-1111-4111-8111-111111111111";

function row(kind: FranchiseCatalogRow["kind"], status: string, id = `${kind}-${status}`): FranchiseCatalogRow {
  return { id, kind, title: id, code: id, status, versionLabel: null, href: `/x/${id}`, category: null, subcategory: null, subcategoryId: null, description: null, nameFr: null, nameAr: null };
}

function library(overrides: Partial<FranchiseLibraryWorkspace> = {}): FranchiseLibraryWorkspace {
  return {
    mandate: { franchiseId: F, operatorCode: "OP", type: "STANDARD", libraryId: "lib", libraryCode: "LIB", libraryName: "Juridique", libraryStatus: "ACTIVE", libraryRowVersion: 1, currentReleaseId: null },
    counts: { drafts: 0, inReview: 0, published: 0, returns: 0 },
    categories: [], services: [], questionnaires: [], rules: [], questions: [], releases: [],
    ...overrides,
  };
}

function governance(overrides: { type?: "IT" | "STANDARD"; mandateStatus?: string; entryFee?: boolean; approvals?: number; ledger?: Array<{ entryType: string; amountMinor: string }>; closure?: boolean } = {}): FranchiseDashboard {
  const type = overrides.type ?? "STANDARD";
  return {
    canApprove: false,
    canManageFinance: false,
    franchises: [{
      id: F, libraryCode: "LIB", libraryNameFr: "Juridique", libraryNameAr: "قانوني", organizationId: "org", type, operatorCode: "OP", territoryCode: "T", status: "ACTIVE", rowVersion: 1,
      mandate: { id: "m", version: 1, status: overrides.mandateStatus ?? "ACTIVE", entryFeeMinor: "1000000", entryFeeMode: "UPFRONT", franchiseeShareBps: 5000, neoxaShareBps: 2500, asmaShareBps: 2500, effectiveFrom: "2026-01-01", effectiveUntil: null },
      territoryVersions: [], mandateVersions: [],
    }],
    approvals: Array.from({ length: overrides.approvals ?? 0 }, (_, index) => ({ id: `a${index}`, franchiseId: F, mandateVersionId: "m", requestType: "X", status: "PENDING", reason: "r", requestedAt: NOW, decidedAt: null, rowVersion: 1, decision: null })),
    invitations: [],
    rules: [],
    books: [{
      franchiseId: F, id: "b", libraryId: "lib", organizationId: "org", type, operatorCode: "OP", currency: "MAD", ruleVersionId: "r", status: "OPEN",
      entryFee: overrides.entryFee === false ? null : { mode: "REVENUE_WITHHOLDING", principalMinor: "1000000", depositMinor: "0", startsOn: "2026-01-01", dueOn: "2026-06-30" },
      latestClosure: overrides.closure ? { id: "c1", version: 1, periodStart: "2026-11-01", periodEnd: "2026-11-30", revenueMinor: "500000", costsMinor: "100000", profitMinor: "400000" } : null,
      closures: overrides.closure ? [{ id: "c1", version: 1, periodStart: "2026-11-01", periodEnd: "2026-11-30", supersedesClosureId: null, ruleVersionId: "r", cutoffAt: NOW, revenueMinor: "500000", costsMinor: "100000", profitMinor: "400000", contentHash: "h", closedAt: NOW, allocations: [
        { id: "x1", beneficiaryCode: type === "IT" ? "HATIM_AHMITECH" : "FRANCHISEE", shareBps: 5000, amountMinor: "200000", roundingAdjustmentMinor: 0 },
      ] }] : [],
      allocations: [], balances: [], ledgerEntries: [],
      entryFeeLedger: (overrides.ledger ?? []).map((entry, index) => ({ id: `l${index}`, createdAt: NOW, ...entry })),
    }],
  };
}

function crm(overrides: Partial<FranchiseCrmDashboard> = {}): FranchiseCrmDashboard {
  return { currentUserId: "u", canWrite: true, canRecordPerformance: false, franchises: [], prospects: [], metrics: [], snapshots: [], alerts: [], objectives: [], ...overrides };
}

type Prospect = FranchiseCrmDashboard["prospects"][number];
function prospect(id: string, overrides: Partial<Prospect>): Prospect {
  return { id, franchiseId: F, territoryVersionId: "t", type: "PROVIDER", displayName: id, contactEmail: `${id}@example.test`, organizationName: null, sourceCode: "INVITE", stage: "SENT", nextFollowupAt: null, rowVersion: 1, activities: [], pipelineEvents: [], ...overrides };
}

const build = (input: Partial<Parameters<typeof buildFranchiseDashboardModel>[0]>) =>
  buildFranchiseDashboardModel({ locale: "fr", query: "?franchiseId=f", now: NOW, library: library(), crm: crm(), governance: governance(), plans: [], ...input });

describe("buildFranchiseDashboardModel — activation", () => {
  it("is complete when the mandate is active, the entry fee recorded and no decision pending", () => {
    const model = build({});
    expect(model.activation.complete).toBe(true);
    expect(model.priorities.some((item) => item.key.startsWith("activation-"))).toBe(false);
  });

  it("puts an inactive mandate first, with a guided action", () => {
    const model = build({ governance: governance({ mandateStatus: "DRAFT" }) });
    expect(model.activation.complete).toBe(false);
    expect(model.priorities[0]).toMatchObject({ key: "activation-mandate", tone: "critical" });
    expect(model.priorities[0]!.action.steps.length).toBeGreaterThanOrEqual(3);
  });

  it("asks a standard franchise to choose its entry fee settlement", () => {
    const model = build({ governance: governance({ entryFee: false }) });
    expect(model.activation.steps.find((step) => step.key === "entryFee")).toMatchObject({ done: false });
    expect(model.priorities.map((item) => item.key)).toContain("activation-entryFee");
  });

  it("never asks the IT franchise for an entry fee", () => {
    const model = build({ library: library({ mandate: { ...library().mandate, type: "IT" } }), governance: governance({ type: "IT", entryFee: false }) });
    const step = model.activation.steps.find((item) => item.key === "entryFee")!;
    expect(step.done).toBe(true);
    expect(step.title).toContain("non applicable");
    expect(model.finance?.exempt).toBe(true);
    expect(model.finance?.entryFee).toBeNull();
  });

  it("reports pending central decisions", () => {
    const model = build({ governance: governance({ approvals: 2 }) });
    expect(model.activation.steps.find((step) => step.key === "governance")).toMatchObject({ done: false });
  });

  it("does not claim activation is complete when governance is unavailable", () => {
    const model = build({ governance: null });
    expect(model.activation.complete).toBe(false);
    expect(model.activation.available).toBe(false);
    expect(model.unavailable).toContain("GOVERNANCE");
    expect(model.finance).toBeNull();
  });
});

describe("buildFranchiseDashboardModel — library", () => {
  it("guides an empty library to its first service", () => {
    const model = build({});
    expect(model.priorities.map((item) => item.key)).toContain("start");
    expect(model.library.missing).toHaveLength(3);
    expect(model.library.actions.map((action) => action.href)).toEqual([
      "/fr/franchise/services/nouveau?franchiseId=f",
      "/fr/franchise/questionnaires/nouveau?franchiseId=f",
      "/fr/franchise/regles/nouvelle?franchiseId=f",
    ]);
  });

  it("counts published questionnaires and services without questionnaire, ignoring archived items", () => {
    const model = build({ library: library({
      services: [row("SERVICE", "PUBLISHED", "s1"), row("SERVICE", "DRAFT", "s2"), row("SERVICE", "ARCHIVED", "s3")],
      questionnaires: [row("QUESTIONNAIRE", "PUBLISHED", "q1")],
      rules: [row("RULE", "DRAFT", "r1")],
    }) });
    expect(model.library).toMatchObject({ services: 2, questionnaires: 1, publishedQuestionnaires: 1, rules: 1 });
    expect(model.library.missing).toEqual(["1 service sans questionnaire associé."]);
    expect(model.priorities.map((item) => item.key)).not.toContain("start");
  });

  it("orders Matricia returns before drafts", () => {
    const model = build({ library: library({ services: [row("SERVICE", "PUBLISHED")], questionnaires: [row("QUESTIONNAIRE", "PUBLISHED")], counts: { drafts: 2, inReview: 0, published: 1, returns: 1 } }) });
    const keys = model.priorities.map((item) => item.key);
    expect(keys.indexOf("returns")).toBeLessThan(keys.indexOf("drafts"));
  });
});

describe("buildFranchiseDashboardModel — score, network and recent activity", () => {
  it("shows the latest snapshot with readable axes and overdue objectives", () => {
    const model = build({ crm: crm({
      metrics: [{ id: "m1", code: "ACQ", axis: "ACQUISITION", labelFr: "Acquisition", labelAr: "الاستقطاب", weightBps: 2000, warningBelowBps: 5000, version: 1 }],
      snapshots: [
        { id: "s-old", franchiseId: F, periodStart: "2026-09-01", periodEnd: "2026-09-30", modelVersion: "v1", globalScoreBps: 9000, libraryQualityScoreBps: 9000, axisScores: {}, healthSuggestion: "HEALTHY" },
        { id: "s-new", franchiseId: F, periodStart: "2026-10-01", periodEnd: "2026-10-31", modelVersion: "v1", globalScoreBps: 6250, libraryQualityScoreBps: 7000, axisScores: { ACQUISITION: 4000 }, healthSuggestion: "ATTENTION" },
      ],
      objectives: [{ id: "o1", franchiseId: F, code: "RECRUIT", version: 1, titleFr: "Recruter 5 fournisseurs", titleAr: "استقطاب 5 مزودين", targetValue: "5", currentValue: "2", unitCode: "COUNT", status: "ACTIVE", startsOn: "2026-11-01", dueOn: "2026-11-30", ruleVersion: "v1" }],
    }) });
    expect(model.score).toMatchObject({ globalPercent: "62,50 %", health: "À surveiller", healthTone: "action" });
    expect(model.score?.axes).toEqual([{ label: "Acquisition", percent: "40 %", tone: "critical" }]);
    expect(model.score?.objectives[0]).toMatchObject({ progress: "2 / 5", overdue: true });
  });

  it("raises overdue corrective plans as critical priorities", () => {
    const model = build({ plans: [{ id: "p", franchiseId: F, key: "PLAN", version: 1, status: "ACTIVE", dueOn: "2026-11-01" }] });
    expect(model.priorities[0]).toMatchObject({ key: "plans", tone: "critical" });
  });

  it("counts the network and flags invitations unanswered for more than 7 days", () => {
    const model = build({ crm: crm({ prospects: [
      prospect("old", { createdAt: "2026-11-01T00:00:00.000Z" }),
      prospect("fresh", { createdAt: "2026-12-04T00:00:00.000Z", type: "CLIENT" }),
      prospect("done", { stage: "REGISTERED" }),
    ] }) });
    expect(model.network).toMatchObject({ clients: 1, providers: 2, pendingInvitations: 2, staleInvitations: 1, registered: 1 });
    expect(model.priorities.map((item) => item.key)).toContain("invitations");
  });

  it("lists the 5 most recent events, newest first", () => {
    const events = Array.from({ length: 7 }, (_, index) => ({ id: `e${index}`, from: null, to: "REGISTERED" as const, reasonCode: "X", occurredAt: `2026-11-0${index + 1}T00:00:00.000Z`, evidenceRefs: [] }));
    const model = build({ crm: crm({ prospects: [prospect("p", { pipelineEvents: events })] }) });
    expect(model.recent).toHaveLength(5);
    expect(model.recent[0]).toMatchObject({ id: "e:e6", detail: "Inscription" });
  });

  it("folds the same event on the same file the same day into one counted line", () => {
    const events = ["T08", "T09", "T10"].map((hour, index) => ({ id: `r${index}`, from: null, to: "REGISTERED" as const, reasonCode: "X", occurredAt: `2026-11-22${hour}:00:00.000Z`, evidenceRefs: [] }));
    const model = build({ crm: crm({ prospects: [prospect("p", { pipelineEvents: [...events, { id: "other", from: null, to: "REGISTERED" as const, reasonCode: "X", occurredAt: "2026-11-21T08:00:00.000Z", evidenceRefs: [] }] })] }) });
    expect(model.recent).toHaveLength(2);
    expect(model.recent[0]).toMatchObject({ id: "e:r2", count: 3 });
    expect(model.recent[1]).toMatchObject({ id: "e:other", count: 1 });
  });

  it("reports CRM as unavailable instead of showing zeros", () => {
    const model = build({ crm: null });
    expect(model.unavailable).toContain("CRM");
    expect(model.network).toBeNull();
    expect(model.score).toBeNull();
    expect(model.metrics.find((metric) => metric.key === "network")?.value).toBe("—");
  });

  it("always returns at least one priority", () => {
    const model = build({ library: library({ services: [row("SERVICE", "PUBLISHED")], questionnaires: [row("QUESTIONNAIRE", "PUBLISHED")], rules: [row("RULE", "PUBLISHED")] }) });
    expect(model.priorities).toEqual([expect.objectContaining({ key: "upToDate", tone: "done" })]);
  });
});

describe("buildFranchiseDashboardModel — finance", () => {
  it("shows the franchisee share of the latest closure and the remaining entry fee, in exact minor units", () => {
    const model = build({ governance: governance({ closure: true, ledger: [{ entryType: "DUE", amountMinor: "1000000" }, { entryType: "WITHHOLDING", amountMinor: "250000" }, { entryType: "PAYMENT", amountMinor: "100000" }, { entryType: "REVERSAL", amountMinor: "-50000" }] }) });
    expect(model.finance).toMatchObject({
      distributable: "4 000,00 MAD",
      franchiseeShare: "2 000,00 MAD",
      sharePercent: "50 %",
      period: "1 nov. 2026 – 30 nov. 2026",
      entryFee: { mode: "Retenue sur votre part", remaining: "7 000,00 MAD", dueOn: "2026-06-30" },
    });
  });

  it("formats minor amounts without floating point", () => {
    expect(formatMinorAmount("123456789012345678", "MAD", "fr")).toBe("1 234 567 890 123 456,78 MAD");
    expect(formatMinorAmount("-5", "MAD", "ar")).toBe("-0,05 د.م.");
  });
});

describe("buildFranchiseDashboardModel — assistant drafts", () => {
  it("offers to resume an open assistant draft at its current step", () => {
    const model = build({ drafts: [{ kind: "QUESTIONNAIRE", stepIndex: 1, payload: { titleFr: "Diagnostic", titleAr: "تشخيص", descriptionFr: "Évaluer vos pratiques.", descriptionAr: "تقييم ممارساتكم الحالية." } }] });
    const resume = model.priorities.find((item) => item.key === "draft-QUESTIONNAIRE");
    expect(resume).toMatchObject({ title: "Reprendre : Créer un questionnaire", detail: "Brouillon enregistré, étape 2 sur 4 (« Première partie »)." });
    expect(resume?.action.href).toBe("/fr/franchise/questionnaires/nouveau?franchiseId=f");
  });

  it("ignores drafts of assistants without their own page", () => {
    const model = build({ drafts: [{ kind: "FOLLOWUP", stepIndex: 0, payload: {} }] });
    expect(model.priorities.some((item) => item.key.startsWith("draft-"))).toBe(false);
  });
});

describe("buildFranchiseDashboardModel — Arabic", () => {
  it("translates priorities and guides", () => {
    const model = build({ locale: "ar" });
    const start = model.priorities.find((item) => item.key === "start")!;
    expect(start.title).toBe("أنشئوا خدمتكم الأولى");
    expect(start.action.href.startsWith("/ar/franchise/")).toBe(true);
    expect(start.action.steps.every((step) => !/[A-Za-z]{4,}/u.test(step))).toBe(true);
  });
});
