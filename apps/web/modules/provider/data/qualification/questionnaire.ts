import "server-only";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { createServerQuestionnaireSessionsRepository } from "@/modules/shared/lib/questionnaire-sessions/server-repository";
import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import type { QuestionnaireDashboard } from "@/modules/shared/lib/questionnaire-sessions/model";

const EDITOR_ROLES = ["PROVIDER_OWNER", "PROVIDER_MANAGER", "PROVIDER_SALES", "PROVIDER_TECHNICIAN"];

const membershipRows = z.array(z.object({ organization_member_roles: z.array(z.object({ role_code: z.string(), revoked_at: z.string().nullable() })) }));

export type ProviderQualificationQuestionnaire =
  | { status: "success"; dashboard: QuestionnaireDashboard; canEdit: boolean }
  | { status: "error"; reason: "FORBIDDEN" | "UNAVAILABLE" };

/** Qualification questionnaire of the selected provider organization (server-authorized). */
export async function loadProviderQualificationQuestionnaire(organizationId: string, sessionId?: string, locale: "fr" | "ar" = "fr"): Promise<ProviderQualificationQuestionnaire> {
  const result = await (await createServerQuestionnaireSessionsRepository("PROVIDER")).load(sessionId, organizationId);
  if (result.status !== "success") return { status: "error", reason: result.reason === "FORBIDDEN" ? "FORBIDDEN" : "UNAVAILABLE" };
  // The database names a document "CODE · v1": people read its name, not its code.
  const dashboard = { ...result.value, documents: (result.value.documents ?? []).map((document) => {
    const [code = document.name, ...version] = document.name.split(" · ");
    return { ...document, name: [providerDocumentLabel(code, locale), ...version].join(" · ") };
  }) };
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { status: "success", dashboard, canEdit: false };
  const roles = await client
    .from("organization_memberships")
    .select("organization_member_roles!inner(role_code,revoked_at)")
    .eq("organization_id", organizationId)
    .eq("user_id", auth.user.id)
    .eq("status", "ACTIVE")
    .is("organization_member_roles.revoked_at", null);
  const parsed = membershipRows.safeParse(roles.data);
  const canEdit = !roles.error && parsed.success && parsed.data.some((member) => member.organization_member_roles.some((role) => role.revoked_at === null && EDITOR_ROLES.includes(role.role_code)));
  return { status: "success", dashboard, canEdit };
}

/** Counts used by the qualification progress (published questionnaires, submitted sessions). */
export function questionnaireProgressCounts(dashboard: QuestionnaireDashboard): { published: number; submitted: number } {
  return {
    published: dashboard.questionnaires.length,
    submitted: dashboard.sessions.filter((session) => session.status === "SUBMITTED").length,
  };
}
