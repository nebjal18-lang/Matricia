import { randomUUID } from "node:crypto";
import { formatCivilDay, formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import type { ProviderVatReviews } from "@/modules/shared/lib/provider-vat/model";
import { VatDecisionForm } from "./decision-form";
import { VatEndingForm } from "./ending-form";
import { VatRuleForm } from "./rule-form";

export function ProviderVatReviewPanel({ locale, data, today }: { locale: Locale; data: ProviderVatReviews; today: string }) {
  const m = providerVatMessages(locale);
  return (
    <div className="client-stack">
      {data.exemption_rule ? (
        <section className="client-card" data-tone={data.exemption_rule.status === "ACTIVE" ? "mint" : "peach"}>
          <p role="status">{m.ruleStatus(data.exemption_rule.status)}</p>
          <p>
            {m.ceiling} : <bdi>{formatMinorAmount(data.exemption_rule.ceiling_minor, "MAD", locale)}</bdi> · {m.version(data.exemption_rule.version)}
          </p>
          <p>
            {m.reversionYears} : <bdi>{data.exemption_rule.reversion_years}</bdi>
          </p>
          <p>
            {m.optionYears} : <bdi>{data.exemption_rule.option_years}</bdi> · {m.delayDays} : <bdi>{data.exemption_rule.option_delay_days}</bdi>
          </p>
          <a className="client-text-link min-h-11" href={`/${locale}/administration/fiscalite-maroc`}>
            {locale === "ar" ? "الضرائب المغربية" : "Fiscalité Maroc"}
          </a>
          <details>
            <summary className="min-h-11 cursor-pointer font-semibold">{m.newRule}</summary>
            <VatRuleForm locale={locale} rule={data.exemption_rule} requestKey={randomUUID()} />
          </details>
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
            {item.can_end ? (
              <details>
                <summary className="min-h-11 cursor-pointer font-semibold">{m.endExemption}</summary>
                <VatEndingForm locale={locale} declarationId={item.id} contentHash={item.content_hash} requestKey={randomUUID()} today={today} />
              </details>
            ) : null}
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
