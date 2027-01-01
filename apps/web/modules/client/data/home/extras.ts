import { z } from "zod";
import { createServerDiagnosticsRepository } from "@/modules/shared/lib/diagnostics-opportunities/server-repository";
import { loadSubscriptionDashboard } from "@/modules/shared/lib/subscriptions/repository";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { createServerClientRfqRepository } from "@/modules/client/data/rfq/server-repository";
import { toHomeComparison,toHomeHealth,toHomeProgress,toHomeSubscription,type HomeComparison,type HomeHealth,type HomeProgress,type HomeSubscription } from "./extras-model";

export type ClientHomeExtras = { health: HomeHealth; subscription: HomeSubscription; progress: HomeProgress; comparison: HomeComparison };

/** Above this many rows the curve would be cut short: it is hidden instead of drawn wrong. */
const PROGRESS_ROW_LIMIT = 1000;
const progressRequest = z.object({ created_at: z.string(), rfqs: z.array(z.object({ quotes: z.array(z.object({ created_at: z.string(), status: z.string() })) })) });

async function loadProgress(organizationId: string, now: string): Promise<HomeProgress> {
  const client = await getSupabaseServerClient();
  const results = await Promise.all([
    // The offers are reached from the company's own requests: starting from every offer made the database check
    // the reading right on each offer of the platform before keeping the few that matter.
    client.from("service_requests").select("created_at,rfqs(quotes(created_at,status))").eq("client_organization_id", organizationId).limit(PROGRESS_ROW_LIMIT),
    client.from("missions").select("created_at").eq("client_organization_id", organizationId).limit(PROGRESS_ROW_LIMIT),
  ]);
  if (results.some((result) => result.error || !result.data || result.data.length >= PROGRESS_ROW_LIMIT)) return { status: "unavailable" };
  const requests = z.array(progressRequest).safeParse(results[0]?.data), missions = z.array(z.object({ created_at: z.string() })).safeParse(results[1]?.data);
  if (!requests.success || !missions.success) return { status: "unavailable" };
  const offers = requests.data.flatMap((request) => request.rfqs.flatMap((rfq) => rfq.quotes)).filter((quote) => quote.status !== "DRAFT");
  return toHomeProgress({ now, requests: requests.data.map((row) => row.created_at), offers: offers.map((row) => row.created_at), missions: missions.data.map((row) => row.created_at) });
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
