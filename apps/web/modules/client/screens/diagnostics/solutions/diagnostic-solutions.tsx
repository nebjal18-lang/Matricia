import Link from "@/modules/shared/ui/intent-link";
import { Sparkles } from "lucide-react";
import { messages } from "@/modules/client/screens/diagnostics/messages";
import type { DiagnosticDetail } from "@/modules/shared/lib/diagnostics-opportunities/model";
import { publishedOpportunityTitle } from "@/modules/shared/lib/diagnostics-opportunities/opportunity-title";
import { createServerDiagnosticsRepository } from "@/modules/shared/lib/diagnostics-opportunities/server-repository";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

/** The latest completed diagnostic when it proposes solutions, else null. */
export async function loadDiagnosticSolutions(organizationId: string): Promise<DiagnosticDetail | null> {
  const repository = await createServerDiagnosticsRepository(organizationId);
  const list = await repository.list();
  const latest = list.status === "success" ? list.value.runs.find((run) => run.status === "COMPLETED") : undefined;
  if (!latest) return null;
  const detail = await repository.detail(latest.id);
  return detail.status === "success" && detail.value?.opportunities.length ? detail.value : null;
}

/** Solutions already proposed by the diagnostic: each one is accepted on the result page. */
export function DiagnosticSolutions({ detail, locale }: { detail: DiagnosticDetail; locale: Locale }) {
  const ar = locale === "ar", m = messages(locale);
  const href = `/${locale}/client/diagnostics/${detail.id}?${new URLSearchParams({ organizationId: detail.organizationId })}#diagnostic-opportunities`;
  // Two solutions can carry the same service: the point each one answers tells them apart.
  const reason = (anomalyId: string | null) => { const found = anomalyId ? detail.anomalies.find((entry) => entry.id === anomalyId) : undefined; return found ? (ar ? found.titleAr : found.titleFr) : null; };
  return (
    <section className="client-card" aria-labelledby="diagnostic-solutions">
      <WorkspaceHeading id="diagnostic-solutions" Icon={Sparkles} tone="mint" title={ar ? "حلول تشخيصكم الأخير" : "Les solutions de votre dernier bilan"} detail={ar ? `تشخيص ${formatDateCasablanca(detail.completedAt, locale)}. لا يُطلب أي شيء دون موافقتكم.` : `Bilan du ${formatDateCasablanca(detail.completedAt, locale)}. Rien n’est commandé sans votre accord.`}>
        <Link href={href} className="client-cta">{ar ? "الاختيار في نتيجة التشخيص" : "Choisir dans mon bilan"}</Link>
      </WorkspaceHeading>
      <ul className="ws-lines ws-lines--list">
        {detail.opportunities.map((item) => (
          <li key={item.id}>
            <span>
              <strong dir="auto">{publishedOpportunityTitle(item, locale) ?? (ar ? "حل مقترح" : "Solution proposée")}</strong>
              {reason(item.anomalyId) ? <small>{ar ? "يعالج: " : "Répond à : "}<bdi>{reason(item.anomalyId)}</bdi></small> : null}
            </span>
            <span className="client-status-chip" data-tone={item.status === "DETECTED" ? "violet" : "mint"}>{m.statuses[item.status]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
