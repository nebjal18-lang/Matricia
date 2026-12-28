import { randomUUID } from "node:crypto";
import { formatCivilDay, formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import type { ProviderVatReviews } from "@/modules/shared/lib/provider-vat/model";
import { VatDecisionForm } from "./decision-form";

export function ProviderVatReviewPanel({ locale, data }: { locale: Locale; data: ProviderVatReviews }) {
  const m = providerVatMessages(locale);
  return (
    <div className="client-stack">
      {data.exemption_rule ? (
        <section className="client-card" data-tone={data.exemption_rule.status === "ACTIVE" ? "mint" : "peach"}>
          <p role="status">{m.ruleStatus(data.exemption_rule.status)}</p>
          <p>
            {m.ceiling} : <bdi>{formatMinorAmount(data.exemption_rule.ceiling_minor, "MAD", locale)}</bdi>
          </p>
          <a className="client-text-link min-h-11" href={`/${locale}/administration/fiscalite-maroc`}>
            {locale === "ar" ? "الضرائب المغربية" : "Fiscalité Maroc"}
          </a>
        </section>
      ) : null}
      {data.items.length === 0 ? (
        <p className="client-card" role="status">
          {m.adminEmpty}
        </p>
      ) : (
        data.items.map((item) => (
          <article key={item.id} className="client-card" data-tone={item.decision ? "sky" : "violet"}>
            <header>
              <h2>
                <bdi>{item.provider_name}</bdi> · {m.version(item.version)}
              </h2>
              <p>
                {m.decision[item.decision ?? "PENDING"]} · {m.situations[item.liability_basis ?? "EXEMPT"]}
              </p>
            </header>
            <p>
              {m.from} {formatCivilDay(item.effective_from, locale)}
              {item.valid_until ? ` ${m.until} ${formatCivilDay(item.valid_until, locale)}` : ""}
            </p>
            {item.previously_liable ? <p>{m.previouslyLiableYes}</p> : null}
            {item.turnover_history.length > 0 ? (
              <ul>
                {item.turnover_history.map((entry) => (
                  <li key={entry.year}>
                    {m.year(entry.year)} : <bdi>{formatMinorAmount(entry.turnover_minor, "MAD", locale)}</bdi>
                  </li>
                ))}
              </ul>
            ) : null}
            <a className="client-text-link min-h-11" href={`/api/provider/documents/${item.evidence_document_version_id}`}>
              {m.document}
            </a>
            {item.decision ? (
              <p>
                {m.reference} : <bdi>{item.validation_reference}</bdi> · <bdi>{item.reason}</bdi>
              </p>
            ) : item.declared_by_me ? (
              <p>{m.ownDeclaration}</p>
            ) : (
              <VatDecisionForm locale={locale} declarationId={item.id} contentHash={item.content_hash} requestKey={randomUUID()} exempt={item.status === "EXEMPT"} />
            )}
          </article>
        ))
      )}
    </div>
  );
}
