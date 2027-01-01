import Link from "@/modules/shared/ui/intent-link";
import { BadgePercent,FilePen,Gauge,History } from "lucide-react";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatCivilDay,formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import type { ProviderVatStatus } from "@/modules/shared/lib/provider-vat/model";
import { VatDeclarationForm } from "./declaration-form";

export function ProviderVatStatusPanel({
  locale,
  organizationId,
  data,
  requestKey,
  documentsHref,
}: {
  locale: Locale;
  organizationId: string;
  data: ProviderVatStatus;
  requestKey: string;
  documentsHref: string;
}) {
  const m = providerVatMessages(locale);
  const awaiting = data.declarations.some((item) => item.decision === null);
  const current = data.blocked_reason === "PROVIDER_VAT_STATUS_EXPIRED" ? m.expired : data.blocked_reason ? m.ruleUnavailable : data.current_status ? m[data.current_status] : m.none;
  return (
    <div className="client-stack">
      <WorkspaceFigures title={m.current} items={[
        { id: "current", label: m.current, value: data.current_status && !data.blocked_reason ? current : locale === "ar" ? "لا وضع مصادق عليه" : "Aucun statut validé", ...(data.current_status && !data.blocked_reason ? {} : { note: current }), tone: data.blocked_reason ? "coral" : "mint", Icon: BadgePercent },
        ...(data.ceiling_minor ? [{ id: "ceiling", label: m.ceiling, value: <bdi>{formatMinorAmount(data.ceiling_minor, "MAD", locale)}</bdi>, tone: "peach" as const, Icon: Gauge }] : []),
        { id: "history", label: m.history, value: awaiting ? m.decision.PENDING : data.declarations.length ? <bdi>{data.declarations.length}</bdi> : locale === "ar" ? "لا شيء" : "Aucune déclaration", tone: "violet", Icon: History },
      ]} />

      <section className="client-card" aria-labelledby="vat-declare-title">
        <WorkspaceHeading id="vat-declare-title" Icon={FilePen} title={m.declare}>{data.can_declare && !awaiting ? <Link href={documentsHref} className="client-ghost-link">{m.upload}</Link> : null}</WorkspaceHeading>
        {!data.can_declare ? (
          <p>{m.readOnly}</p>
        ) : awaiting ? (
          <p role="status">{m.awaiting}</p>
        ) : (
          <>
            {data.evidence_options.length === 0 ? <p>{m.noEvidence}</p> : null}
            
            <VatDeclarationForm organizationId={organizationId} locale={locale} requestKey={requestKey} today={data.today} evidence={data.evidence_options} />
          </>
        )}
      </section>

      {data.declarations.length ? <section className="client-card" aria-labelledby="vat-history-title">
        <WorkspaceHeading id="vat-history-title" Icon={History} tone="peach" title={m.history} />
        <ul className="ws-cards">
            {data.declarations.map((item) => (
              <li key={item.id}>
                <h3>
                  {m.version(item.version)} · {m.decision[item.decision ?? "PENDING"]}
                </h3>
                <p>{m.situations[item.liability_basis ?? "EXEMPT"]}</p>
                <p>
                  {m.from} {formatCivilDay(item.effective_from, locale)}
                  {item.valid_until ? ` ${m.until} ${formatCivilDay(item.valid_until, locale)}` : ""}
                </p>
                {item.option_filed_on ? (
                  <p>
                    {m.optionFiled} {formatCivilDay(item.option_filed_on, locale)}
                  </p>
                ) : null}
                {item.ending_reason ? (
                  <p>
                    {m.endedBecause} : <bdi>{item.ending_reason}</bdi>
                  </p>
                ) : null}
                {item.decision === "REJECTED" && item.reason ? (
                  <p>
                    {m.reason} : <bdi>{item.reason}</bdi>
                  </p>
                ) : null}
                <a className="client-text-link" href={`/api/provider/documents/${item.evidence_document_version_id}`}>
                  {m.document}
                </a>
              </li>
            ))}
          </ul>
      </section> : null}
    </div>
  );
}
