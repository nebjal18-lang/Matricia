import { FileClock } from "lucide-react";
import { AmendmentScope } from "@/modules/shared/ui/amendment-scope";
import { MissionAmendmentExecution } from "@/modules/shared/ui/mission-amendment-execution";
import { SignatureReadinessNotice } from "@/modules/shared/ui/signature-readiness-notice";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { formatSignedMinorLocalized } from "@/modules/shared/lib/commercial-documents/money";
import { shortReference } from "@/modules/shared/lib/format/display";
import type { ProviderAmendmentDashboard } from "@/modules/provider/data/missions/amendments";

/** Changes proposed to signed contracts. Drawn only when at least one exists. */
export function ProviderAmendmentPanel({ d, locale }: { d: ProviderAmendmentDashboard; locale: "fr" | "ar" }) {
  const ar = locale === "ar";
  if (!d.items.length) return null;
  const days = (count: number) => (count === 0 ? (ar ? "بدون تغيير" : "Inchangé") : ar ? `${count > 0 ? "+" : ""}${count} يوما` : `${count > 0 ? "+" : ""}${count} jour${Math.abs(count) > 1 ? "s" : ""}`);
  return (
    <section className="client-card" aria-labelledby="provider-amendments">
      <WorkspaceHeading id="provider-amendments" Icon={FileClock} tone="peach" title={ar ? "ملاحق العقود" : "Avenants"} detail={ar ? "التغييرات المقترحة على العقود الموقعة." : "Les changements proposés à vos contrats signés."} />
      <div className="ws-cards">
        {d.items.map((item) => (
          <article key={item.id} id={`amendment-${item.id}`}>
            <div className="ws-cards__head">
              <h3>{ar ? "ملحق" : "Avenant"} {item.number}</h3>
              <span className="client-status-chip" data-tone={item.status === "ACTIVE" ? "mint" : "sky"}>{workflowStatusLabel(item.status, locale)}</span>
            </div>
            <dl className="ws-lines">
              <div><dt>{ar ? "تغيير السعر" : "Variation du prix"}</dt><dd>{item.currency ? <bdi dir="ltr">{formatSignedMinorLocalized(item.priceDeltaMinor, item.currency, locale)}</bdi> : ar ? "المبلغ غير متاح" : "Montant indisponible"}</dd></div>
              <div><dt>{ar ? "تغيير الأجل" : "Variation du délai"}</dt><dd>{days(item.deadlineDeltaDays)}</dd></div>
            </dl>
            <AmendmentScope {...(item.reason === undefined ? {} : { reason: item.reason })} {...(item.scopeDelta === undefined ? {} : { scope: item.scopeDelta })} {...(item.deliverablesDelta === undefined ? {} : { deliverables: item.deliverablesDelta })} locale={locale} />
            <SignatureReadinessNotice locale={locale} {...(item.signatureReadiness === undefined ? {} : { readiness: item.signatureReadiness })} />
            {item.status === "ACTIVE" ? <MissionAmendmentExecution value={item.execution} locale={locale} returnPath={`/${locale}/sous-traitant/contrats/${item.contractId}?organizationId=${d.organizationId}#amendment-${item.id}`} /> : <p>{ar ? "لا يسجل التوقيع إلا بعد استلام إثبات متحقق منه. ممثل العميل المخول هو من يرسل الملحق للتوقيع." : "La signature est enregistrée quand sa preuve est vérifiée. C’est le représentant habilité du client qui envoie l’avenant à signer."}</p>}
            <details className="ws-more"><summary>{ar ? "مرجع التحقق" : "Référence de contrôle"}</summary><p><bdi title={item.contentHash}>{shortReference(item.contentHash)}</bdi></p></details>
          </article>
        ))}
      </div>
    </section>
  );
}
