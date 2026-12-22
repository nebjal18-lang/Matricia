import { describe, expect, it } from "vitest";
import { libraryPageGoal, spacePageGoal } from "./page-goals";

const item = (status: string) => ({ status }) as never;
const workspace = (over: Partial<{ services: never[]; questionnaires: never[]; rules: never[]; counts: { drafts: number; inReview: number; published: number; returns: number } }> = {}) => ({
  services: [], questionnaires: [], rules: [], counts: { drafts: 0, inReview: 0, published: 0, returns: 0 }, ...over,
}) as never;
const board = (over: Record<string, unknown> = {}) => ({ requests: [], followups: [], quality: [], documents: [], renewals: [], messages: [], unavailableSections: [], people: [], finance: [], ...over }) as never;

describe("franchise page goals", () => {
  it("library: returns come first, then the first missing element", () => {
    expect(libraryPageGoal("library", workspace({ counts: { drafts: 0, inReview: 0, published: 0, returns: 2 } }), "fr", "").nextAction?.href).toBe("/fr/franchise/validations");
    expect(libraryPageGoal("library", workspace(), "fr", "?f=1").nextAction?.href).toBe("/fr/franchise/services/nouveau?f=1");
    expect(libraryPageGoal("library", workspace({ services: [item("PUBLISHED")] }), "fr", "").nextAction?.href).toBe("/fr/franchise/questionnaires/nouveau");
  });

  it("library: archived items are not counted", () => {
    expect(libraryPageGoal("services", workspace({ services: [item("ARCHIVED"), item("DRAFT")] }), "fr", "").status).toBe("1 service dans votre bibliothèque");
  });

  it("validations: only an empty queue points back to the library", () => {
    expect(libraryPageGoal("validations", workspace(), "ar", "").nextAction?.href).toBe("/ar/franchise/bibliotheque");
    expect(libraryPageGoal("validations", workspace({ counts: { drafts: 1, inReview: 0, published: 0, returns: 0 } }), "fr", "").nextAction).toBeUndefined();
  });

  it("requests: empty state unblocks with a client invitation", () => {
    expect(spacePageGoal("requests", board(), "fr", "")?.nextAction?.href).toBe("/fr/franchise/clients/inviter");
    expect(spacePageGoal("requests", board({ requests: [{}, {}] }), "fr", "")?.status).toBe("2 demandes client suivies");
  });

  it("hides the status when its source is unavailable", () => {
    expect(spacePageGoal("requests", board({ unavailableSections: ["CRM"] }), "fr", "")).toBeNull();
    expect(spacePageGoal("quality", board({ unavailableSections: ["QUALITY"] }), "fr", "")).toBeNull();
  });
  it("network leaves the invitation to its header; finance counts only statements", () => {
    expect(spacePageGoal("network", board(), "fr", "")?.nextAction).toBeUndefined();
    expect(spacePageGoal("network", board({ unavailableSections: ["OPERATIONS"] }), "fr", "")).toBeNull();
    expect(spacePageGoal("finance", board({ finance: [{ kind: "statement" }, { kind: "payout" }] }), "fr", "")?.status).toBe("1 relevé émis");
  });
});

describe("network status counts the rows the table lists", () => {
  it("counts invited professionals as well as qualified dossiers", () => {
    const goal = spacePageGoal("network", board({ people: [{ id: "a" }, { id: "b" }, { id: "c" }] }), "fr", "");
    expect(goal?.status).toBe("3 professionnels dans votre réseau");
  });
});
