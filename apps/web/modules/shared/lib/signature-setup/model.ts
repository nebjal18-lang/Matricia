import { z } from "zod";

const side = z.enum(["CLIENT", "PROVIDER"]);

export const signatureSetupSchema = z.object({
  side,
  contractId: z.string().uuid(),
  contractStatus: z.string().min(1),
  contractVersionId: z.string().uuid(),
  versionNumber: z.number().int().positive(),
  priceMinor: z.string().regex(/^\d+$/u),
  currency: z.string().length(3),
  policy: z.object({ providerCode: z.string().min(1), environment: z.string().min(1), level: z.enum(["SIMPLE", "ADVANCED", "QUALIFIED"]) }).nullable(),
  reason: z.string().nullable(),
  envelope: z.object({ id: z.string().uuid(), status: z.string().min(1) }).nullable(),
  signers: z.array(z.object({ id: z.string().uuid(), userId: z.string().uuid(), side, name: z.string(), authorized: z.boolean() })),
  candidates: z.array(z.object({ userId: z.string().uuid(), side, name: z.string() })),
});

export type SignatureSetup = z.infer<typeof signatureSetupSchema>;
export type SignatureSide = z.infer<typeof side>;

export type SignatureSetupState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; reason: "VALIDATION" | "UNAUTHENTICATED" | "MFA_REQUIRED" | "FORBIDDEN" | "NOT_CONFIGURED" | "DOCUMENT" | "FILE" | "CONFLICT" | "FAILED" };
