import Link from "next/link";
import { formatCivilDay, formatMinorAmount } from "@/modules/shared/lib/format/display";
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
  const current =
    data.blocked_reason === "PROVIDER_VAT_STATUS_EXPIRED"
      ? m.expired
      : data.blocked_reason
        ? m.ruleUnavailable
        : data.current_status
          ? m[data.current_status]
          : m.none;
  return (
    <div className="client-stack">
      <section className="client-card mat-hero" data-tone={data.blocked_reason ? "peach" : "mint"}>
        <h2>{m.current}</h2>
        <p role="status">{current}</p>
        {data.ceiling_minor ? (
          <p>
            {m.ceiling} : <bdi>{formatMinorAmount(data.ceiling_minor, "MAD", locale)}</bdi>
          </p>
        ) : null}
      </section>

      <section className="client-card" data-tone="sky">
        <header>
          <h2>{m.declare}</h2>
        </header>
        {!data.can_declare ? (
          <p>{m.readOnly}</p>
        ) : awaiting ? (
          <p role="status">{m.awaiting}</p>
        ) : (
          <>
            {data.evidence_options.length === 0 ? <p>{m.noEvidence}</p> : null}
            <Link href={documentsHref} className="client-text-link min-h-11">
              {m.upload}
            </Link>
            <VatDeclarationForm organizationId={organizationId} locale={locale} requestKey={requestKey} today={data.today} evidence={data.evidence_options} />
          </>
        )}
      </section>

      <section className="client-card" data-tone="peach">
        <header>
          <h2>{m.history}</h2>
        </header>
        {data.declarations.length === 0 ? (
          <p>{m.noHistory}</p>
        ) : (
          <ul className="client-stack">
            {data.declarations.map((item) => (
              <li key={item.id} className="rounded-lg border p-3">
                <h3 className="font-semibold">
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
                <a className="client-text-link min-h-11" href={`/api/provider/documents/${item.evidence_document_version_id}`}>
                  {m.document}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
