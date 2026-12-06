import { createServerDiagnosticsRepository } from "@/modules/shared/lib/diagnostics-opportunities/server-repository";
import { loadSubscriptionDashboard } from "@/modules/shared/lib/subscriptions/repository";
import { toHomeHealth, toHomeSubscription, type HomeHealth, type HomeSubscription } from "./extras-model";

export type ClientHomeExtras = { health: HomeHealth; subscription: HomeSubscription };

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

/** Company health and subscription line of the client home. Failures degrade to "unavailable". */
export async function loadClientHomeExtras(input: { organizationId: string | null; locale: "fr" | "ar"; now: string }): Promise<ClientHomeExtras> {
  if (!input.organizationId) return { health: { status: "none" }, subscription: { status: "unavailable" } };
  const organizationId = input.organizationId;
  const [health, subscription] = await Promise.all([
    loadHealth(organizationId, input.locale).catch((): HomeHealth => ({ status: "unavailable" })),
    loadSubscription(organizationId, input.now).catch((): HomeSubscription => ({ status: "unavailable" })),
  ]);
  return { health, subscription };
}
