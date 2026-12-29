import { z } from "zod";

export const corePotReadRoles = ["SUPER_ADMIN", "MATRICIA_ADMIN", "FINANCE_MANAGER", "READ_ONLY_AUDITOR"] as const;
export const corePotWriteRoles = ["SUPER_ADMIN", "FINANCE_MANAGER"] as const;
export const corePotBeneficiaries = ["NEOXA_JALIL", "ASMA_MATRICIA"] as const;
export const corePotExpenseCategories = ["MARKETING_COST", "OPERATING_CHARGE"] as const;
export type CorePotBeneficiary = (typeof corePotBeneficiaries)[number];

const uuid = z.string().uuid();
/** Decimal string for PostgreSQL bigint — never coerce via Number (precision loss). */
const ledgerId = z
  .string()
  .regex(/^\d+$/u)
  .refine((value) => {
    try {
      const id = BigInt(value);
      return id >= 0n && id <= 9223372036854775807n;
    } catch {
      return false;
    }
  }, "LEDGER_ID_OUT_OF_RANGE");
const reason = z.string().trim().min(3).max(1000);
const idempotencyKey = z.string().trim().min(8).max(150);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
/** Kept as the exact database text: a closure sends it back with its microseconds. */
const instant = z.string().refine((value) => !Number.isNaN(Date.parse(value)), "INVALID_INSTANT");
const signedMinor = z.string().regex(/^-?\d+$/u);
const positiveMinor = z.string().regex(/^[1-9]\d{0,14}$/u);

export const ingestPlatformCorePotSourceSchema = z
  .object({
    bookId: uuid,
    financialJournalId: uuid,
    creditRevenueLedgerId: ledgerId.optional(),
    franchiseEntryFeeLedgerId: ledgerId.optional(),
    reason,
    idempotencyKey: z.string().trim().min(8).max(200),
    correlationId: uuid,
  })
  .strict()
  .superRefine((value, ctx) => {
    const hasCredit = value.creditRevenueLedgerId !== undefined;
    const hasEntryFee = value.franchiseEntryFeeLedgerId !== undefined;
    if (hasCredit === hasEntryFee) {
      ctx.addIssue({ code: "custom", message: "EXACTLY_ONE_SOURCE_REQUIRED" });
    }
  });

export type IngestPlatformCorePotSourceInput = z.infer<typeof ingestPlatformCorePotSourceSchema>;

export const ingestPlatformCorePotSourceOutputSchema = z
  .object({
    outcome: z.literal("PLATFORM_CORE_POT_SOURCE_INGESTED"),
    source_type: z.enum(["CREDIT_REVENUE_LEDGER", "FRANCHISE_ENTRY_FEE_PAYMENT"]),
    source_id: z.string().min(1),
    amount_minor: z.union([z.number().int().positive(), z.string().regex(/^\d+$/u)]),
    category: z.enum(["CORE_SUBSCRIPTION_REVENUE_ACQUIRED", "ENTRY_FEE_ACQUIRED"]),
    post: z.object({ outcome: z.literal("PLATFORM_CORE_POT_ENTRY_POSTED"), entry_id: uuid }).passthrough(),
  })
  .passthrough();

export const openCorePotBookSchema = z.object({ organizationId: uuid, ruleVersionId: uuid, idempotencyKey }).strict();

export const corePotExpenseSchema = z.object({
  bookId: uuid,
  category: z.enum(corePotExpenseCategories),
  amountMinor: positiveMinor,
  spentOn: day,
  reason: z.string().trim().min(3).max(900),
  idempotencyKey,
}).strict();

export const corePotClosureSchema = z.object({
  bookId: uuid,
  periodStart: day,
  periodEnd: day,
  ruleVersionId: uuid,
  cutoffAt: instant,
  reason: z.string().trim().min(10).max(1000),
  idempotencyKey,
}).strict();

export const corePotPaymentSchema = z.object({
  bookId: uuid,
  beneficiary: z.enum(corePotBeneficiaries),
  amountMinor: positiveMinor,
  paidOn: day,
  reference: z.string().trim().min(3).max(200),
  idempotencyKey,
}).strict();

export const corePotCancellationSchema = z.object({ bookId: uuid, journalId: uuid, reason: z.string().trim().min(3).max(900) }).strict();

export const corePotConfirmationSchema = z.object({
  bookId: uuid,
  journalId: uuid,
  beneficiary: z.enum(corePotBeneficiaries),
  amountMinor: positiveMinor,
  reference: z.string().trim().min(3).max(200),
  proofHash: z.string().regex(/^[0-9a-f]{64}$/u),
  idempotencyKey,
}).strict();

export const corePotWorkspaceSchema = z.object({
  asOf: instant,
  today: day,
  canWrite: z.boolean(),
  rule: z.object({ id: uuid, version: z.number().int(), effectiveFrom: day, neoxaBps: z.number().int(), asmaBps: z.number().int() }).nullable(),
  books: z.array(z.object({ id: uuid, organizationName: z.string(), currency: z.string().length(3), status: z.enum(["OPEN", "CLOSED"]) })),
  organizations: z.array(z.object({ id: uuid, name: z.string() })),
  bookId: uuid.nullable(),
  open: z.object({ revenueMinor: signedMinor, costsMinor: signedMinor, remainderMinor: signedMinor, count: z.number().int() }),
  entries: z.array(z.object({
    id: uuid,
    date: day,
    effect: z.enum(["REVENUE", "COST", "REVERSAL_REVENUE", "REVERSAL_COST"]),
    category: z.enum(["CORE_SUBSCRIPTION_REVENUE_ACQUIRED", "ENTRY_FEE_ACQUIRED", "REFUND_CREDIT_NOTE", "MARKETING_COST", "OPERATING_CHARGE"]),
    amountMinor: signedMinor,
    reason: z.string(),
    payerName: z.string().nullable(),
    closed: z.boolean(),
    reversed: z.boolean(),
  })),
  entryCount: z.number().int(),
  closures: z.array(z.object({
    id: uuid,
    periodStart: day,
    periodEnd: day,
    version: z.number().int(),
    revenueMinor: signedMinor,
    costsMinor: signedMinor,
    remainderMinor: signedMinor,
    neoxaMinor: signedMinor,
    asmaMinor: signedMinor,
    closedAt: instant,
    needsRecalculation: z.boolean(),
  })),
  balances: z.object({ neoxaDueMinor: signedMinor, asmaDueMinor: signedMinor, neoxaPaidMinor: signedMinor, asmaPaidMinor: signedMinor }),
  payouts: z.array(z.object({ id: z.string(), beneficiary: z.enum(corePotBeneficiaries), amountMinor: signedMinor, reference: z.string(), at: instant })),
  pendingPayments: z.array(z.object({
    journalId: uuid,
    beneficiary: z.enum(corePotBeneficiaries),
    amountMinor: positiveMinor,
    paidOn: day,
    reference: z.string(),
    preparedByMe: z.boolean(),
  })),
  candidates: z.array(z.object({
    kind: z.enum(["SUBSCRIPTION", "ENTRY_FEE"]),
    ledgerId,
    journalId: uuid,
    amountMinor: positiveMinor,
    date: day,
    payerName: z.string(),
  })),
  candidateCount: z.number().int(),
});

export type CorePotWorkspace = z.infer<typeof corePotWorkspaceSchema>;

export type AdminCorePotErrorReason =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "MFA_REQUIRED"
  | "INVALID_INPUT"
  | "CONFLICT"
  | "UNAVAILABLE"
  | "INVALID_RESPONSE"
  | "INSUFFICIENT_BALANCE"
  | "SECOND_PERSON_REQUIRED"
  | "CLOSE_FIRST"
  | "CHANGED_SINCE_DISPLAY"
  | "PERIOD_OVERLAP"
  | "INVALID_PERIOD";
export type AdminCorePotResult<T> = { status: "success"; value: T } | { status: "error"; reason: AdminCorePotErrorReason };
