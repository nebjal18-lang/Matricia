import { z } from "zod";

export const providerInvitationLinkSchema = z.object({
  invitationId: z.string().uuid(), token: z.string().regex(/^[A-Za-z0-9_-]{43}$/u), locale: z.enum(["fr", "ar"]),
});
export const openedProviderInvitationSchema = z.object({
  invitation_id: z.string().uuid(), provider_name: z.string().min(1), status: z.enum(["OPENED", "REGISTERED"]),
  organizations: z.array(z.object({ id: z.string().uuid(), name: z.string().min(1) })), expires_at: z.string(),
  delivery_mode: z.enum(["EXTERNAL", "NON_CONTRACTUAL_DEMO"]),
});
export type ProviderInvitationState =
  | { status: "idle" }
  | { status: "opened"; invitation: z.infer<typeof openedProviderInvitationSchema> }
  | { status: "success"; organizationId: string }
  | { status: "error"; reason: "VALIDATION" | "UNAUTHENTICATED" | "FORBIDDEN" | "INACTIVE" | "CONFLICT" | "MFA_REQUIRED" | "FAILED" };

export function providerInvitationFailure(error: { code?: string; message?: string }): Extract<ProviderInvitationState, { status: "error" }>["reason"] {
  if (/MFA_REQUIRED/u.test(error.message ?? "")) return "MFA_REQUIRED";
  if (error.code === "42501") return "FORBIDDEN";
  if (error.code === "55000") return "INACTIVE";
  if (error.code === "23505" || error.code === "22000") return "CONFLICT";
  return "FAILED";
}
