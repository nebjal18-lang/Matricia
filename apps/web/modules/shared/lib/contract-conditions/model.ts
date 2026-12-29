import { z } from "zod";

/** Conditions et obligations d'un contrat : règles partagées par l'écran et les commandes serveur. */

export const SIDES = ["CLIENT", "PROVIDER"] as const;
export type Side = (typeof SIDES)[number];
export const otherSide = (side: Side): Side => (side === "CLIENT" ? "PROVIDER" : "CLIENT");

export const RENEWAL_MODES = ["NONE", "MANUAL", "AUTOMATIC"] as const;
export const DOCUMENT_PRIORITIES = ["CONTRACT_FIRST", "ANNEX_FIRST"] as const;
export const DECISIONS = ["ACCEPT", "REJECT", "WITHDRAW"] as const;
export type Decision = (typeof DECISIONS)[number];
export const OBLIGATION_EVENT_TYPES = ["BECAME_DUE", "EVIDENCE_SUBMITTED", "ACCEPTED", "REJECTED", "WAIVED", "BREACHED", "CURED"] as const;
export type ObligationEventType = (typeof OBLIGATION_EVENT_TYPES)[number];
export type ObligationStatus = "UPCOMING" | "DUE" | "IN_REVIEW" | "ACCEPTED" | "REJECTED" | "BREACHED" | "WAIVED";

export const MAX_ANNEXES = 10;
export const MAX_OBLIGATIONS = 20;

export const sha256Hex = z.string().regex(/^[0-9a-f]{64}$/u);
const civilDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).refine((value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
});
const wholeDays = (min: number, max: number) => z.number().int().min(min).max(max);
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const draftSchema = z
  .object({
    effectiveDate: civilDay,
    expiryDate: z.union([z.literal(""), civilDay]),
    renewalMode: z.enum(RENEWAL_MODES),
    renewalNoticeDays: wholeDays(0, 730),
    suspensionNoticeDays: wholeDays(0, 730),
    suspensionConditions: text(3, 2000),
    terminationNoticeDays: wholeDays(0, 730),
    terminationConditions: text(3, 2000),
    documentPriority: z.enum(DOCUMENT_PRIORITIES),
    legalHold: z.boolean(),
    annexes: z.array(z.object({ titleFr: text(3, 200), titleAr: text(2, 200), documentHash: sha256Hex })).max(MAX_ANNEXES),
    obligations: z
      .array(z.object({
        obligor: z.enum(SIDES),
        label: text(3, 200),
        dueDate: civilDay,
        criteria: text(3, 2000),
        reviewDays: wholeDays(1, 365),
        noticeDays: wholeDays(0, 365),
      }))
      .max(MAX_OBLIGATIONS),
  })
  .superRefine((draft, context) => {
    if (draft.expiryDate && draft.expiryDate <= draft.effectiveDate) context.addIssue({ code: "custom", path: ["expiryDate"], message: "EXPIRY_BEFORE_EFFECT" });
    draft.obligations.forEach((obligation, index) => {
      if (obligation.dueDate < draft.effectiveDate) context.addIssue({ code: "custom", path: ["obligations", index, "dueDate"], message: "DUE_BEFORE_EFFECT" });
    });
  });
export type ConditionsDraft = z.infer<typeof draftSchema>;

export type BundleContext = { clientOrganizationId: string; providerOrganizationId: string; contractVersion: number };
export type Json = Record<string, unknown>;

/** JSON à clés triées : la même saisie donne toujours la même empreinte, donc un rejeu reste un rejeu. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.keys(value as Json).sort().map((key) => `${JSON.stringify(key)}:${stableJson((value as Json)[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** Transforme la saisie guidée en contenu attendu par record_contract_lifecycle_bundle_v41. */
export function buildBundle(draft: ConditionsDraft, context: BundleContext, sha256: (value: string) => string) {
  const sealed = <T extends Json>(content: T) => ({ ...content, content_hash: sha256(stableJson(content)) });
  const organization = (side: Side) => (side === "CLIENT" ? context.clientOrganizationId : context.providerOrganizationId);
  const terms = sealed({
    effective_at: `${draft.effectiveDate}T00:00:00Z`,
    ...(draft.expiryDate ? { expires_at: `${draft.expiryDate}T00:00:00Z` } : {}),
    renewal_mode: draft.renewalMode,
    renewal_notice_days: draft.renewalMode === "NONE" ? 0 : draft.renewalNoticeDays,
    suspension_terms: { notice_days: draft.suspensionNoticeDays, conditions: draft.suspensionConditions },
    termination_terms: { notice_days: draft.terminationNoticeDays, conditions: draft.terminationConditions },
    document_priority: draft.documentPriority === "CONTRACT_FIRST" ? ["CONTRACT", "ANNEX"] : ["ANNEX", "CONTRACT"],
    clauses_version: `CONTRACT-V${context.contractVersion}`,
    legal_hold_required: draft.legalHold,
  });
  const annexes = draft.annexes.map((annex, index) => ({
    annex_key: `ANNEX_${index + 1}`,
    version: 1,
    priority: index + 1,
    title_fr: annex.titleFr,
    title_ar: annex.titleAr,
    document_hash: annex.documentHash,
  }));
  const obligations = draft.obligations.map((obligation, index) => sealed({
    obligation_key: `OBL_${index + 1}`,
    obligor_organization_id: organization(obligation.obligor),
    beneficiary_organization_id: organization(otherSide(obligation.obligor)),
    due_rule: { label: obligation.label, due_date: obligation.dueDate },
    acceptance_rule: { criteria: obligation.criteria, review_days: obligation.reviewDays },
    notice_rule: { channel: "PLATFORM", notice_days: obligation.noticeDays },
  }));
  return { terms, annexes, obligations };
}

export type ObligationEvent = { type: ObligationEventType; evidenceHash: string | null };

const STATUS_AFTER: Record<ObligationEventType, ObligationStatus> = {
  BECAME_DUE: "DUE",
  EVIDENCE_SUBMITTED: "IN_REVIEW",
  CURED: "IN_REVIEW",
  ACCEPTED: "ACCEPTED",
  REJECTED: "REJECTED",
  BREACHED: "BREACHED",
  WAIVED: "WAIVED",
};

/** Événements du plus ancien au plus récent. */
export function obligationStatus(events: readonly ObligationEvent[]): ObligationStatus {
  const last = events.at(-1);
  return last ? STATUS_AFTER[last.type] : "UPCOMING";
}

/** La preuve que le bénéficiaire examine : la dernière transmise par le débiteur. */
export function latestDeliveryHash(events: readonly ObligationEvent[]): string | null {
  return [...events].reverse().find((event) => event.type === "EVIDENCE_SUBMITTED" || event.type === "CURED")?.evidenceHash ?? null;
}

export type EventActor = { owes: boolean; receives: boolean; canDecide: boolean };

/**
 * Suites proposables. La base réserve chaque suite au bon côté et impose le même ordre des étapes
 * (record_contract_obligation_delivery_v41) : garder les deux alignés.
 */
export function availableEvents(status: ObligationStatus, actor: EventActor): ObligationEventType[] {
  if (actor.owes === actor.receives || status === "ACCEPTED" || status === "WAIVED") return [];
  const events: ObligationEventType[] = [];
  if (actor.owes) {
    if (status === "UPCOMING" || status === "DUE" || status === "REJECTED") events.push("EVIDENCE_SUBMITTED");
    if (status === "BREACHED") events.push("CURED");
  } else if (actor.canDecide) {
    if (status === "IN_REVIEW") events.push("ACCEPTED", "REJECTED");
    if (status === "DUE" || status === "REJECTED") events.push("BREACHED");
    if (status !== "IN_REVIEW") events.push("WAIVED");
  }
  if (status === "UPCOMING") events.push("BECAME_DUE");
  return events;
}

/** FILE : la personne joint un document ; LATEST : reprend la preuve examinée ; NONE : motif seul. */
export function evidenceSource(type: ObligationEventType): "FILE" | "LATEST" | "NONE" {
  if (type === "EVIDENCE_SUBMITTED" || type === "CURED" || type === "BREACHED") return "FILE";
  if (type === "ACCEPTED" || type === "REJECTED") return "LATEST";
  return "NONE";
}

/** Sépare les mentions connues du reste : rien de ce qu'une partie accepte ne doit rester invisible. */
export function splitKnown<K extends string>(record: unknown, keys: readonly K[]): { known: Partial<Record<K, unknown>>; extra: Json } {
  const source = record !== null && typeof record === "object" && !Array.isArray(record) ? (record as Json) : {};
  const known: Partial<Record<K, unknown>> = {};
  const extra: Json = {};
  for (const [key, value] of Object.entries(source)) {
    if ((keys as readonly string[]).includes(key)) known[key as K] = value;
    else extra[key] = value;
  }
  return { known, extra };
}
