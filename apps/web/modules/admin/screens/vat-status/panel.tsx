import Link from "@/modules/shared/ui/intent-link";
import { BadgePercent,FileCheck2,Hourglass } from "lucide-react";
import { actorOrganizationLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { randomUUID } from "node:crypto";
import { formatCivilDay,formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import type { ProviderVatReviews } from "@/modules/shared/lib/provider-vat/model";
import { VatDecisionForm } from "./decision-form";
import { VatEndingForm } from "./ending-form";
import { VatRuleForm } from "./rule-form";

export function ProviderVatReviewPanel({ locale, data, today }: { locale: Locale; data: ProviderVatReviews; today: string }) {
  const m = providerVatMessages(locale);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const rule = data.exemption_rule, waiting = data.items.filter((item) => !item.decision);
  const exempt = data.items.filter((item) => item.decision === "VALIDATED" && item.status === "EXEMPT" && item.effective_from <= today && (!item.valid_until || item.valid_until >= today)).length;
  return (
    <div className="client-stack">
      <WorkspaceFigures
        title={t("Chiffres clés", "الأرقام الأساسية")}
        items={[
          { id: "waiting", label: t("Déclarations à vérifier", "تصريحات للتحقق"), value: waiting.length, tone: "peach", Icon: Hourglass },
          { id: "exempt", label: t("Exonérations en cours", "إعفاءات جارية"), value: exempt, tone: "violet", Icon: BadgePercent },
          { id: "done", label: t("Déclarations décidées", "تصريحات محسومة"), value: data.items.length - waiting.length, tone: "mint", Icon: FileCheck2 },
        ]}
      />
      {data.items.length === 0 ? (
        <WorkspaceEmpty Icon={FileCheck2} title={m.adminEmpty} detail={t("Une déclaration arrive ici quand un sous-traitant change son statut de TVA dans son espace.", "يصل التصريح إلى هنا عندما يغير متعاقد وضعه الضريبي في فضائه.")}>
          <Link className="admin-primary-cta" href={`/${locale}/administration/sous-traitants`}>
            {t("Voir les sous-traitants", "عرض المتعاقدين")}
          </Link>
        </WorkspaceEmpty>
      ) : (
        <PagedList
          className="ws-cards"
          pageSize={6}
          locale={locale}
          label={m.adminTitle}
          items={[...waiting, ...data.items.filter((item) => item.decision)].map((item) => (
            <li key={item.id}>
              <div className="ws-cards__head">
                <h3>
                  <bdi>{actorOrganizationLabel(item.provider_name, locale)}</bdi>
                </h3>
                <span className="client-status-chip" data-tone={!item.decision ? "peach" : item.decision === "VALIDATED" ? "mint" : "coral"}>
                  {m.decision[item.decision ?? "PENDING"]}
                </span>
              </div>
              <p>{m.situations[item.liability_basis ?? "EXEMPT"]}</p>
              <dl className="ws-lines">
                <div>
                  <dt>{t("Dates", "التواريخ")}</dt>
                  <dd>
                    {m.from} {formatCivilDay(item.effective_from, locale)}
                    {item.valid_until ? ` ${m.until} ${formatCivilDay(item.valid_until, locale)}` : ""}
                  </dd>
                </div>
                {item.turnover_history.map((entry) => (
                  <div key={entry.year}>
                    <dt>
                      {t("Chiffre d’affaires", "رقم المعاملات")} {entry.year}
                    </dt>
                    <dd>
                      <bdi>{formatMinorAmount(entry.turnover_minor, "MAD", locale)}</bdi>
                    </dd>
                  </div>
                ))}
                {item.option_filed_on ? (
                  <div>
                    <dt>{m.optionFiled}</dt>
                    <dd>{formatCivilDay(item.option_filed_on, locale)}</dd>
                  </div>
                ) : null}
                {item.ending_reason ? (
                  <div>
                    <dt>{m.endedBecause}</dt>
                    <dd>
                      <bdi>{item.ending_reason}</bdi>
                    </dd>
                  </div>
                ) : null}
                {item.decision && item.reason ? (
                  <div>
                    <dt>{t("Motif de la décision", "سبب القرار")}</dt>
                    <dd>
                      <bdi>{item.reason}</bdi>
                    </dd>
                  </div>
                ) : null}
              </dl>
              {item.previously_liable ? <p>{m.previouslyLiableYes}</p> : null}
              <a className="admin-soft-cta justify-self-start" href={`/api/provider/documents/${item.evidence_document_version_id}`} target="_blank" rel="noreferrer">
                {m.document}
              </a>
              {item.can_end ? (
                <details className="ws-more">
                  <summary>{m.endExemption}</summary>
                  <VatEndingForm locale={locale} declarationId={item.id} contentHash={item.content_hash} requestKey={randomUUID()} today={today} />
                </details>
              ) : null}
              {item.decision ? null : item.declared_by_me ? <p>{m.ownDeclaration}</p> : <VatDecisionForm locale={locale} declarationId={item.id} contentHash={item.content_hash} requestKey={randomUUID()} exempt={item.status === "EXEMPT"} />}
            </li>
          ))}
        />
      )}
      {rule ? (
        <section className="client-card client-stack" aria-labelledby="vat-rule">
          <WorkspaceHeading id="vat-rule" Icon={BadgePercent} title={t("Qui peut être exonéré", "من يمكن إعفاؤه")} detail={m.ruleStatus(rule.status)}>
            <Link className="admin-soft-cta" href={`/${locale}/administration/fiscalite-maroc`}>
              {t("Voir les taux", "عرض النسب")}
            </Link>
          </WorkspaceHeading>
          <dl className="ws-lines">
            <div>
              <dt>{m.ceiling}</dt>
              <dd>
                <bdi>{formatMinorAmount(rule.ceiling_minor, "MAD", locale)}</bdi>
              </dd>
            </div>
            <div>
              <dt>{m.reversionYears}</dt>
              <dd>{rule.reversion_years}</dd>
            </div>
            <div>
              <dt>{m.optionYears}</dt>
              <dd>{rule.option_years}</dd>
            </div>
            <div>
              <dt>{m.delayDays}</dt>
              <dd>{rule.option_delay_days}</dd>
            </div>
          </dl>
          <details className="ws-more">
            <summary>{m.newRule}</summary>
            <VatRuleForm locale={locale} rule={rule} requestKey={randomUUID()} />
          </details>
        </section>
      ) : null}
    </div>
  );
}
