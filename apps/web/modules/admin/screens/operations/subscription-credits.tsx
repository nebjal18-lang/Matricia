import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { z } from "zod";
import { loadMyPlatformAccess,hasPlatformRole } from "@/modules/shared/lib/account-security/platform-access";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { Coins } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { SubscriptionCreditRetryForm } from "./subscription-credit-form";
const schema = z.object({
  can_act: z.boolean(),
  counts: z.record(z.string(), z.string().regex(/^\d+$/u)),
  jobs: z.array(
    z.object({ id: z.string().uuid(), state: z.string(), month_index: z.number().int(), due_at: z.string(), last_error_code: z.string().nullable(), source_hash: z.string().regex(/^[a-f0-9]{64}$/u) }),
  ),
  requests: z.array(z.object({ id: z.string().uuid(), job_id: z.string().uuid(), source_hash: z.string().regex(/^[a-f0-9]{64}$/u), reason: z.string().min(10).max(1000), can_review: z.boolean() })),
});
export async function SubscriptionCredits({ locale }: { locale: "fr" | "ar" }) {
  const access = await loadMyPlatformAccess();
  if (access.status !== "ok" || !access.requirementSatisfied || !hasPlatformRole(access.roles, ["SUPER_ADMIN", "MATRICIA_ADMIN", "FINANCE_MANAGER", "READ_ONLY_AUDITOR"])) return null;
  const result = await access.client.rpc("get_subscription_credit_worker_operations_v1").abortSignal(AbortSignal.timeout(5000)),
    parsed = schema.safeParse(result.data);
  const ar = locale === "ar";
  return (
    <section className="client-stack" aria-labelledby="subscription-credits-title">
      <WorkspaceHeading id="subscription-credits-title" Icon={Coins} tone="mint" title={ar ? "إصدار رصيد الاشتراك الشهري" : "Crédits d’abonnement du mois"} detail={ar
          ? "يتلقى كل اشتراك مدفوع أرصدته في اليوم المحدد. تُعاد محاولة الرصيد المتوقف بموافقة شخص ثانٍ."
          : "Chaque abonnement payé reçoit ses crédits le jour prévu. Un crédit bloqué se relance avec l’accord d’une deuxième personne."} />
      {result.error || !parsed.success ? (
        <p role="status">{ar ? "حالة الإصدار غير متاحة." : "État des émissions indisponible."}</p>
      ) : (
        <>
          <dl className="ws-lines">
            {Object.entries(parsed.data.counts).map(([status, count]) => (
              <div key={status}>
                <dt>{localizeStatus(status, locale)}</dt>
                <dd>{count}</dd>
              </div>
            ))}
          </dl>
          {parsed.data.jobs.map((job) => (
            <article key={job.id} className="ws-panel">
              <p>
                {ar ? "الشهر" : "Mois"} {job.month_index} · {formatDateTimeCasablanca(job.due_at, locale)} · {localizeStatus(job.state, locale)}
              </p>
              {job.last_error_code ? <p>{localizeStatus(job.last_error_code, locale)}</p> : null}
              {parsed.data.can_act && job.state === "DEAD_LETTER" ? <SubscriptionCreditRetryForm locale={locale} id={job.id} sourceHash={job.source_hash} /> : null}
            </article>
          ))}
          {parsed.data.requests.map((request) => (
            <article key={request.id} className="ws-panel">
              <p>{ar ? "طلب استئناف" : "Demande de reprise"}</p>
              <p>{request.reason}</p>
              {parsed.data.can_act && request.can_review ? (
                <SubscriptionCreditRetryForm locale={locale} id={request.id} sourceHash={request.source_hash} review />
              ) : (
                <p>{ar ? "المراجعة محجوزة لمراجع آخر مخول." : "Revue réservée à un autre responsable habilité."}</p>
              )}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
