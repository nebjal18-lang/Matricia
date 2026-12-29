import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { conditionsMessages } from "./messages";
import { availableEvents, buildBundle, draftSchema, evidenceSource, latestDeliveryHash, obligationStatus, OBLIGATION_EVENT_TYPES, splitKnown, stableJson, type ConditionsDraft, type ObligationEvent } from "./model";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const context = { clientOrganizationId: "11111111-1111-4111-8111-111111111111", providerOrganizationId: "22222222-2222-4222-8222-222222222222", contractVersion: 3 };
const draft: ConditionsDraft = {
  effectiveDate: "2027-01-01",
  expiryDate: "",
  renewalMode: "NONE",
  renewalNoticeDays: 30,
  suspensionNoticeDays: 15,
  suspensionConditions: "Non-paiement après mise en demeure",
  terminationNoticeDays: 30,
  terminationConditions: "Manquement grave non corrigé",
  documentPriority: "CONTRACT_FIRST",
  legalHold: false,
  annexes: [{ titleFr: "Périmètre", titleAr: "النطاق", documentHash: "2".repeat(64) }],
  obligations: [{ obligor: "PROVIDER", label: "Remettre le rapport", dueDate: "2027-02-01", criteria: "Rapport complet", reviewDays: 10, noticeDays: 8 }],
};

describe("saisie guidée des conditions", () => {
  it("accepte une saisie complète, avec ou sans obligation", () => {
    expect(draftSchema.safeParse(draft).success).toBe(true);
    expect(draftSchema.safeParse({ ...draft, obligations: [], annexes: [] }).success).toBe(true);
  });

  it("refuse les dates incohérentes et les champs vides", () => {
    for (const invalid of [
      { ...draft, expiryDate: "2027-01-01" },
      { ...draft, effectiveDate: "2027-02-30" },
      { ...draft, obligations: [{ ...draft.obligations[0]!, dueDate: "2026-12-31" }] },
      { ...draft, suspensionConditions: "   " },
      { ...draft, annexes: [{ ...draft.annexes[0]!, documentHash: "" }] },
      { ...draft, renewalNoticeDays: 731 },
    ]) expect(draftSchema.safeParse(invalid).success).toBe(false);
  });

  it("produit le contenu attendu par la base, le débiteur et le bénéficiaire étant les deux parties", () => {
    const bundle = buildBundle(draft, context, sha256);
    for (const key of ["effective_at", "renewal_mode", "renewal_notice_days", "suspension_terms", "termination_terms", "document_priority", "clauses_version", "content_hash"]) expect(bundle.terms).toHaveProperty(key);
    expect(bundle.terms).not.toHaveProperty("expires_at");
    expect(bundle.terms).toMatchObject({ effective_at: "2027-01-01T00:00:00Z", renewal_notice_days: 0, document_priority: ["CONTRACT", "ANNEX"], clauses_version: "CONTRACT-V3" });
    expect(bundle.annexes).toEqual([{ annex_key: "ANNEX_1", version: 1, priority: 1, title_fr: "Périmètre", title_ar: "النطاق", document_hash: "2".repeat(64) }]);
    expect(bundle.obligations[0]).toMatchObject({ obligation_key: "OBL_1", obligor_organization_id: context.providerOrganizationId, beneficiary_organization_id: context.clientOrganizationId, due_rule: { label: "Remettre le rapport", due_date: "2027-02-01" }, notice_rule: { channel: "PLATFORM", notice_days: 8 } });
    expect(bundle.obligations[0]!.content_hash).toMatch(/^[0-9a-f]{64}$/u);
  });

  it("donne la même empreinte à la même saisie, pour qu'un rejeu reste un rejeu", () => {
    expect(buildBundle(draft, context, sha256)).toEqual(buildBundle(structuredClone(draft), context, sha256));
    expect(stableJson({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe('{"a":[2,{"c":4,"d":3}],"b":1}');
    expect(buildBundle({ ...draft, legalHold: true }, context, sha256).terms.content_hash).not.toBe(buildBundle(draft, context, sha256).terms.content_hash);
  });
});

describe("suivi d'une obligation", () => {
  const owes = { owes: true, receives: false, canDecide: true };
  const receives = { owes: false, receives: true, canDecide: true };
  const events = (...types: ObligationEvent["type"][]) => types.map((type) => ({ type, evidenceHash: null }));

  it("suit le dernier événement", () => {
    expect(obligationStatus([])).toBe("UPCOMING");
    expect(obligationStatus(events("BECAME_DUE", "EVIDENCE_SUBMITTED"))).toBe("IN_REVIEW");
    expect(obligationStatus(events("BREACHED", "CURED"))).toBe("IN_REVIEW");
    expect(obligationStatus(events("EVIDENCE_SUBMITTED", "ACCEPTED"))).toBe("ACCEPTED");
  });

  it("réserve la preuve au débiteur et la réception au bénéficiaire", () => {
    expect(availableEvents("UPCOMING", owes)).toEqual(["EVIDENCE_SUBMITTED", "BECAME_DUE"]);
    expect(availableEvents("UPCOMING", receives)).toEqual(["WAIVED", "BECAME_DUE"]);
    expect(availableEvents("IN_REVIEW", owes)).toEqual([]);
    expect(availableEvents("IN_REVIEW", receives)).toEqual(["ACCEPTED", "REJECTED"]);
    expect(availableEvents("DUE", receives)).toEqual(["BREACHED", "WAIVED"]);
    expect(availableEvents("BREACHED", owes)).toEqual(["CURED"]);
  });

  it("ne propose rien après la réception, ni à qui ne peut pas trancher ou tient les deux côtés", () => {
    for (const actor of [owes, receives]) for (const status of ["ACCEPTED", "WAIVED"] as const) expect(availableEvents(status, actor)).toEqual([]);
    expect(availableEvents("IN_REVIEW", { ...receives, canDecide: false })).toEqual([]);
    expect(availableEvents("DUE", { owes: true, receives: true, canDecide: true })).toEqual([]);
    expect(availableEvents("DUE", { owes: false, receives: false, canDecide: true })).toEqual([]);
  });

  it("demande un document quand la base exige une preuve propre, sinon reprend celle examinée", () => {
    expect(OBLIGATION_EVENT_TYPES.map(evidenceSource)).toEqual(["NONE", "FILE", "LATEST", "LATEST", "NONE", "FILE", "FILE"]);
    expect(latestDeliveryHash([{ type: "EVIDENCE_SUBMITTED", evidenceHash: "a" }, { type: "BREACHED", evidenceHash: "b" }, { type: "CURED", evidenceHash: "c" }])).toBe("c");
    expect(latestDeliveryHash([{ type: "BREACHED", evidenceHash: "b" }])).toBeNull();
  });
});

describe("affichage", () => {
  it("garde visibles les mentions inconnues d'une proposition", () => {
    expect(splitKnown({ notice_days: 1, penalty: "1000 MAD" }, ["notice_days"])).toEqual({ known: { notice_days: 1 }, extra: { penalty: "1000 MAD" } });
    expect(splitKnown(null, ["notice_days"])).toEqual({ known: {}, extra: {} });
  });

  it("a les mêmes libellés en français et en arabe, tous remplis", () => {
    const fr = conditionsMessages("fr"), ar = conditionsMessages("ar");
    expect(Object.keys(ar).sort()).toEqual(Object.keys(fr).sort());
    for (const value of [...Object.values(fr), ...Object.values(ar)]) expect(value.trim()).not.toBe("");
  });
});
