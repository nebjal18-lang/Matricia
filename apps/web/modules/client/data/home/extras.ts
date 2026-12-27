import { createServerDiagnosticsRepository } from "@/modules/shared/lib/diagnostics-opportunities/server-repository";
import { loadSubscriptionDashboard } from "@/modules/shared/lib/subscriptions/repository";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { createServerClientRfqRepository } from "@/modules/client/data/rfq/server-repository";
import { toHomeComparison, toHomeHealth, toHomeProgress, toHomeSubscription, type HomeComparison, type HomeHealth, type HomeProgress, type HomeSubscription } from "./extras-model";

export type ClientHomeExtras = { health: HomeHealth; subscription: HomeSubscription; progress: HomeProgress; comparison: HomeComparison };

/** Above this many rows the curve would be cut short: it is hidden instead of drawn wrong. */
const PROGRESS_ROW_LIMIT = 1000;

async function loadProgress(organizationId: string, now: string): Promise<HomeProgress> {
  const client = await getSupabaseServerClient();
  const results = await Promise.all([
    client.from("service_requests").select("created_at").eq("client_organization_id", organizationId).limit(PROGRESS_ROW_LIMIT),
    client.from("quotes").select("created_at,rfqs!inner(service_requests!inner(client_organization_id))").eq("rfqs.service_requests.client_organization_id", organizationId).neq("status", "DRAFT").limit(PROGRESS_ROW_LIMIT),
    client.from("missions").select("created_at").eq("client_organization_id", organizationId).limit(PROGRESS_ROW_LIMIT),
  ]);
  if (results.some((result) => result.error || !result.data || result.data.length >= PROGRESS_ROW_LIMIT)) return { status: "unavailable" };
  const [requests, offers, missions] = results.map((result) => (result.data ?? []).map((row) => String(row.created_at)));
  return toHomeProgress({ now, requests: requests ?? [], offers: offers ?? [], missions: missions ?? [] });
}

/** Last comparison the client ran for this request. Reading it never creates one. */
async function loadComparison(organizationId: string, requestId: string | null): Promise<HomeComparison> {
  if (!requestId) return { status: "none" };
  const repository = await createServerClientRfqRepository({ organizationId, allForOrganization: true });
  const request = await repository.detail(requestId);
  if (request.status !== "success") return { status: "unavailable" };
  if (!request.value?.rfqId) return { status: "none" };
  const comparison = await repository.comparison(request.value.rfqId);
  if (comparison.status !== "success") return { status: "unavailable" };
  return toHomeComparison(comparison.value?.rows ?? []);
}

async function loadHealth(organizationId: string, locale: "fr" | "ar"): Promise<HomeHealth> {
  const repository = await createServerDiagnosticsRepository(organizationId);
  const list = await repository.list();
  if (list.status !== "success") return { status: "unavailable" };
  const latest = list.value.runs.find((run) => run.status === "COMPLETED") ?? null;
  if (!latest) return { status: "none" };
  const detail = await repository.detail(latest.id);
  return toHomeHealth({
    locale,
    run: { id: latest.id, score: latest.score, rating: latest.rating, completedAt: latest.completedAt },
    subscores: detail.status === "success" && detail.value ? detail.value.subscores : [],
    recommendations: detail.status === "success" && detail.value ? detail.value.recommendations : [],
  });
}

async function loadSubscription(organizationId: string, now: string): Promise<HomeSubscription> {
  const result = await loadSubscriptionDashboard(organizationId);
  if (result.status !== "success") return { status: "unavailable" };
  return toHomeSubscription({ subscription: result.dashboard.subscription, canStartTrial: result.dashboard.capabilities.canStartTrial, now });
}

/** Company health, subscription, activity curve and offer comparison of the client home. Failures degrade to "unavailable". */
export async function loadClientHomeExtras(input: { organizationId: string | null; locale: "fr" | "ar"; now: string; featuredRequestId: string | null }): Promise<ClientHomeExtras> {
  if (!input.organizationId) return { health: { status: "none" }, subscription: { status: "unavailable" }, progress: { status: "unavailable" }, comparison: { status: "none" } };
  const organizationId = input.organizationId;
  const [health, subscription, progress, comparison] = await Promise.all([
    loadHealth(organizationId, input.locale).catch((): HomeHealth => ({ status: "unavailable" })),
    loadSubscription(organizationId, input.now).catch((): HomeSubscription => ({ status: "unavailable" })),
    loadProgress(organizationId, input.now).catch((): HomeProgress => ({ status: "unavailable" })),
    loadComparison(organizationId, input.featuredRequestId).catch((): HomeComparison => ({ status: "unavailable" })),
  ]);
  return { health, subscription, progress, comparison };
}
