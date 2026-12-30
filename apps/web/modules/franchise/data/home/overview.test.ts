import { describe, expect, it } from "vitest";
import type { FranchiseCrmDashboard, PipelineStage } from "@/modules/franchise/data/crm/model";
import type { FranchiseCatalogRow, FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import { buildFranchiseHomeOverview, franchiseJourney, franchiseWorkQueue, libraryTotal } from "./overview";

const F = "11111111-1111-4111-8111-111111111111", NOW = "2026-12-20T10:00:00.000Z";

function row(kind: FranchiseCatalogRow["kind"], status: string, overrides: Partial<FranchiseCatalogRow> = {}): FranchiseCatalogRow {
  return { id: `${kind}-${status}`, kind, title: `${kind} ${status}`, code: "code", status, versionLabel: "v1", href: `/x/${kind}-${status}`, category: null, subcategory: null, subcategoryId: null, description: null, nameFr: "Reportage photo", nameAr: "تصوير", ...overrides };
}

function library(overrides: Partial<FranchiseLibraryWorkspace> = {}): FranchiseLibraryWorkspace {
  return {
    mandate: { franchiseId: F, operatorCode: "OP", type: "STANDARD", libraryId: "lib", libraryCode: "COM", libraryName: "Communication", libraryStatus: "ACTIVE", libraryRowVersion: 1, currentReleaseId: null },
    counts: { drafts: 0, inReview: 0, published: 0, returns: 0 },
    categories: [], services: [], questionnaires: [], rules: [], questions: [], releases: [],
    ...overrides,
  };
}

type Prospect = FranchiseCrmDashboard["prospects"][number];
function client(id: string, stage: PipelineStage, overrides: Partial<Prospect> = {}): Prospect {
  return { id, franchiseId: F, territoryVersionId: "t", type: "CLIENT", displayName: id, contactEmail: `${id}@example.test`, organizationName: null, sourceCode: "INVITE", stage, nextFollowupAt: null, rowVersion: 1, activities: [], pipelineEvents: [], ...overrides };
}
const crm = (prospects: Prospect[]): FranchiseCrmDashboard => ({ currentUserId: "u", canWrite: true, canRecordPerformance: false, franchises: [], prospects, metrics: [], snapshots: [], alerts: [], objectives: [] });
const states = (steps: ReturnType<typeof franchiseJourney>) => steps.map((step) => step.state).join(" ");

describe("franchiseJourney", () => {
  it("starts with the services when the library is empty", () => {
    expect(states(franchiseJourney(library(), crm([])))).toBe("current upcoming upcoming upcoming upcoming upcoming upcoming");
  });

  it("counts a simulation as done only once a questionnaire has left it", () => {
    const base = { services: [row("SERVICE", "DRAFT")], rules: [row("RULE", "DRAFT")] };
    const open = franchiseJourney(library({ ...base, questionnaires: [row("QUESTIONNAIRE", "LOCAL_TEST")] }), crm([]));
    expect(states(open)).toBe("done done done current upcoming upcoming upcoming");
    expect(open[3]?.value).toBe(1);
    const sent = franchiseJourney(library({ ...base, questionnaires: [row("QUESTIONNAIRE", "CENTRAL_REVIEW")], counts: { drafts: 2, inReview: 1, published: 0, returns: 0 } }), crm([]));
    expect(states(sent)).toBe("done done done done done current upcoming");
  });

  it("ends when an invited client has started a diagnostic, and says so when the network is unreadable", () => {
    const ready = library({ services: [row("SERVICE", "PUBLISHED")], questionnaires: [row("QUESTIONNAIRE", "PUBLISHED")], rules: [row("RULE", "PUBLISHED")], counts: { drafts: 0, inReview: 0, published: 3, returns: 0 } });
    expect(franchiseJourney(ready, crm([client("a", "REGISTERED"), client("b", "RFQ_STARTED"), client("c", "VERIFIED", { type: "PROVIDER" })]))[6]).toEqual({ id: "answers", state: "done", value: 1 });
    expect(franchiseJourney(ready, null)[6]).toEqual({ id: "answers", state: "current", value: null });
  });

  it("does not count archived contents", () => {
    expect(franchiseJourney(library({ services: [row("SERVICE", "ARCHIVED")] }), crm([]))[0]).toEqual({ id: "services", state: "current", value: 0 });
  });
});

describe("libraryTotal", () => {
  it("uses the exact size when the library is larger than the loaded page", () => {
    const group = (total: number) => ({ total, page: 1, totalPages: 1 });
    const serverPage = { pageSize: 25, groups: { SERVICE: group(41), QUESTIONNAIRE: group(3), RULE: group(0), QUESTION: group(600) } } as unknown as NonNullable<FranchiseLibraryWorkspace["serverPage"]>;
    expect(libraryTotal(library({ serverPage }), "SERVICE", 25)).toBe(41);
    expect(libraryTotal(library({ serverPage }), "QUESTIONNAIRE", 2)).toBe(2);
    expect(libraryTotal(library(), "SERVICE", 7)).toBe(7);
  });
});

describe("franchiseWorkQueue", () => {
  const rejected = { id: "e1", versionId: "v", status: "REJECTED", requestedAt: NOW, reviewedAt: NOW, comment: "Ajoutez les formats en arabe." };

  it("puts Matricia's returns first, with the reason, and leaves published contents out", () => {
    const queue = franchiseWorkQueue(library({
      services: [row("SERVICE", "PUBLISHED"), row("SERVICE", "IN_REVIEW"), row("SERVICE", "DRAFT", { id: "returned", reviewEvents: [rejected] })],
      questionnaires: [row("QUESTIONNAIRE", "DRAFT")],
      counts: { drafts: 2, inReview: 1, published: 1, returns: 1 },
    }), "fr");
    expect(queue.rows.map((item) => item.state)).toEqual(["RETURNED", "DRAFT", "REVIEW"]);
    expect(queue.rows[0]).toMatchObject({ id: "returned", next: "FIX", comment: "Ajoutez les formats en arabe." });
    expect(queue.rows[1]).toMatchObject({ next: "SUBMIT", comment: null });
    expect(queue.total).toBe(3);
  });

  it("asks for the missing language before submission", () => {
    const next = (overrides: Partial<FranchiseCatalogRow>) => franchiseWorkQueue(library({ services: [row("SERVICE", "DRAFT", overrides)] }), "fr").rows[0]?.next;
    expect(next({ nameAr: null })).toBe("ADD_ARABIC");
    expect(next({ nameAr: "Reportage photo" })).toBe("ADD_ARABIC");
    expect(next({ nameFr: null })).toBe("ADD_FRENCH");
  });

  it("names a rule by the label of its first result, in the reader's language", () => {
    const rule = row("RULE", "DRAFT", { nameFr: null, nameAr: null, rulePayload: { actions: [{ metadata: { title_fr: "Campagne saisonnière", title_ar: "حملة موسمية" } }] } as unknown as NonNullable<FranchiseCatalogRow["rulePayload"]> });
    expect(franchiseWorkQueue(library({ rules: [rule] }), "fr").rows[0]).toMatchObject({ title: "Campagne saisonnière", french: true, arabic: true });
    expect(franchiseWorkQueue(library({ rules: [rule] }), "ar").rows[0]?.title).toBe("حملة موسمية");
  });

  it("keeps the exact total when the page shows only part of the work", () => {
    const services = Array.from({ length: 9 }, (_, index) => row("SERVICE", "DRAFT", { id: `s${index}` }));
    const queue = franchiseWorkQueue(library({ services, counts: { drafts: 30, inReview: 4, published: 0, returns: 0 } }), "fr");
    expect(queue.rows).toHaveLength(5);
    expect(queue.total).toBe(34);
  });
});

describe("buildFranchiseHomeOverview — network progress", () => {
  it("accumulates invited, registered and diagnosed contacts at the date each stage was first reached", () => {
    const event = (to: PipelineStage, occurredAt: string) => ({ id: `${to}-${occurredAt}`, from: null, to, occurredAt }) as unknown as Prospect["pipelineEvents"][number];
    const { progress } = buildFranchiseHomeOverview({ locale: "fr", now: NOW, library: library(), crm: crm([
      client("a", "DIAGNOSTIC_STARTED", { createdAt: "2026-10-02T09:00:00Z", pipelineEvents: [event("REGISTERED", "2026-11-03T09:00:00Z"), event("DIAGNOSTIC_STARTED", "2026-12-04T09:00:00Z")] }),
      client("b", "SENT", { createdAt: "2026-12-05T09:00:00Z" }),
      client("other", "REGISTERED", { franchiseId: "22222222-2222-4222-8222-222222222222", createdAt: "2026-10-02T09:00:00Z" }),
    ]) });
    expect(progress).toMatchObject({ status: "ready", requests: [0, 0, 0, 1, 1, 2], offers: [0, 0, 0, 0, 1, 1], missions: [0, 0, 0, 0, 0, 1] });
  });

  it("stays unavailable when the network could not be read", () => {
    expect(buildFranchiseHomeOverview({ locale: "fr", now: NOW, library: library(), crm: null })).toMatchObject({ progress: { status: "unavailable" }, territory: null });
  });
});
