import { z } from "zod";
const identifier = z.string().uuid();
/** Delays frozen into a contract template; without them no dispute can be opened on the resulting contracts. */
export const disputePolicySchema = z.object({
  version: z.string().trim().min(1).max(80),
  response_hours: z.number().int().min(1).max(99999),
  urgent_response_hours: z.number().int().min(1).max(99999),
  correction_business_days: z.number().int().min(1).max(3650),
  review_business_days: z.number().int().min(1).max(3650),
  appeal_hours: z.number().int().min(1).max(99999),
});
export const contractPolicyConsoleSchema = z.object({
  policies: z.array(z.object({
    id: identifier, kind: z.enum(["TEMPLATE", "COMMISSION"]), code: z.string(), version: z.number().int(),
    library_id: identifier, service_id: identifier.nullable(), currency: z.string().nullable(), country_code: z.string(),
    title_fr: z.string(), title_ar: z.string(), data: z.object({clauses: z.object({fr: z.string(), ar: z.string(), dispute_policy: z.record(z.string(), z.unknown()).optional()}).optional(), commission_basis_points: z.number().int().optional(), basis_code: z.string().optional()}),
    valid_from: z.string(), valid_until: z.string().nullable(), approval_reference: z.string(), content_hash: z.string(), created_by: identifier,
    decision: z.object({decision: z.enum(["APPROVE", "REJECT"]), reason: z.string(), decided_at: z.string()}).nullable(),
  })),
  libraries: z.array(z.object({id: identifier, name_fr: z.string(), name_ar: z.string()})),
  services: z.array(z.object({id: identifier, library_id: identifier, name_fr: z.string(), name_ar: z.string()})),
  page: z.number().int(), has_next: z.boolean(),
});
export type ContractPolicyConsole = z.infer<typeof contractPolicyConsoleSchema>;
export type ContractPolicyState = {status: "idle" | "success" | "error"; reason?: string};
