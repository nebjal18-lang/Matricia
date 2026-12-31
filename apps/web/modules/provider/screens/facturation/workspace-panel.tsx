import Link from "@/modules/shared/ui/intent-link";
import { FileClock,HandCoins,TriangleAlert } from "lucide-react";
import type { BillingWorkspace } from "@/modules/provider/data/billing/workspace";
import { formatMinor } from "@/modules/provider/data/billing/model";
import { formatCivilDay,formatDateTimeCasablanca,humanizeIsoDatesInText,shortReference } from "@/modules/shared/lib/format/display";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { PagedBillingRecords } from "./paged-history";
import { FinanceDecisionForm } from "./workflow-form";

type Line = BillingWorkspace["lines"][number]["source_snapshot"];

/** Declared money and the statement lines that can still be contested. Used by the provider, the client and Finance. */
export function ProviderBillingWorkspace({ value: v, locale, admin = false, client = false, missionNames = {} }: { value: BillingWorkspace; locale: "fr" | "ar"; organizationId?: string; admin?: boolean; client?: boolean; missionNames?: Record<string, string> }) {
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const declared = client ? tr("Paiements que vos sous-traitants disent avoir reçus", "مبالغ يصرح مقدمو الخدمة بتسلمها") : tr("Paiements et encaissements déclarés", "المدفوعات والتحصيلات المصرح بها");
  const lineKind = (s: Line) => s.event_type === "PENALTY_ACCRUAL" ? tr("Pénalité contractuelle", "غرامة تعاقدية") : s.event_type === "COMMISSION_ACCRUAL" ? tr("Commission contractuelle sur décision définitive", "عمولة تعاقدية بناء على قرار نهائي") : tr("Commission sur encaissement confirmé", "عمولة على تحصيل مؤكد");
  return (
    <div className="client-stack">
      {v.declarations.length === 0 ? (
        <WorkspaceEmpty Icon={HandCoins} title={tr("Aucun paiement déclaré pour le moment", "لا يوجد دفع مصرح به حالياً")} detail={client ? tr("Quand un sous-traitant déclare avoir reçu votre paiement, vous le confirmez ici.", "عندما يصرح مقدم خدمة بتسلم أدائكم تؤكدونه هنا.") : undefined} />
      ) : (
        <section className="client-card" aria-labelledby="billing-declared-title">
          <WorkspaceHeading id="billing-declared-title" Icon={HandCoins} tone="mint" title={declared} detail={client ? tr("Confirmez si le montant est exact. Sinon, contestez en expliquant pourquoi.", "أكدوا إذا كان المبلغ صحيحا، وإلا اعترضوا مع ذكر السبب.") : tr("Le solde change après la vérification de Matricia.", "يتغير الرصيد بعد تحقق ماتريسيا.")} />
          <PagedBillingRecords locale={locale}>
            {v.declarations.map((d) => {
              const decisions = v.decisions.filter((x) => x.declaration_id === d.id);
              const reviewed = decisions.some((x) => ["APPROVED", "REJECTED"].includes(x.decision));
              const confirmed = decisions.some((x) => ["CLIENT_CONFIRMED", "CLIENT_CONTESTED"].includes(x.decision));
              const refused = decisions.some((x) => ["REJECTED", "CLIENT_CONTESTED"].includes(x.decision));
              const reference = String(d.payload.paymentReference ?? d.payload.clientReceiptReference ?? "");
              return (
                <article key={d.id} className="ws-panel">
                  <div className="client-priority-head">
                    <h3>{d.kind === "PAYMENT" ? tr("Paiement déclaré à Matricia", "دفع مصرح به إلى Matricia") : tr("Encaissement client déclaré", "تحصيل من العميل مصرح به")}</h3>
                    <span className="client-status-chip" data-tone={refused ? "coral" : reviewed ? "mint" : "peach"}>{refused ? tr("Refusé", "مرفوض") : reviewed ? tr("Vérifié", "تم التحقق") : tr("En vérification", "قيد التحقق")}</span>
                  </div>
                  <dl className="ws-lines">
                    <div><dt>{tr("Montant", "المبلغ")}</dt><dd><bdi dir="ltr">{formatMinor(String(d.payload.amountMinor ?? d.payload.grossAmountMinor), String(d.payload.currency), locale)}</bdi></dd></div>
                    {reference ? <div><dt>{tr("Référence", "المرجع")}</dt><dd><bdi>{reference}</bdi></dd></div> : null}
                    <div><dt>{tr("Déclaré le", "تاريخ التصريح")}</dt><dd><bdi>{formatDateTimeCasablanca(d.declared_at, locale)}</bdi></dd></div>
                    {decisions.map((x) => <div key={x.decision}><dt>{decisionLabel(x.decision, locale)}</dt><dd>{x.reason}</dd></div>)}
                  </dl>
                  <p><a className="client-text-link" href={`/api/provider/finance/declarations/${d.id}/proof`}>{tr("Voir le justificatif", "عرض المستند المؤيد")}</a></p>
                  {admin && !reviewed ? <details className="ws-more"><summary>{tr("Vérifier cette déclaration", "التحقق من هذا التصريح")}</summary><FinanceDecisionForm locale={locale} operation="review" id={d.id} choices /></details> : null}
                  {client && d.kind === "PAYABLE" && !confirmed && d.can_client_confirm === true ? <FinanceDecisionForm locale={locale} operation="confirm" id={d.id} choices /> : null}
                  {client && !confirmed && d.can_client_confirm === false ? (
                    <p className="client-access-note">{tr("La confirmation appartient à un représentant indépendant du client ; votre appartenance au sous-traitant ne permet pas cette action.", "يجب أن يؤكد ممثل مستقل للعميل؛ لا تتيح عضويتكم لدى مقدم الخدمة هذا الإجراء.")}</p>
                  ) : null}
                </article>
              );
            })}
          </PagedBillingRecords>
        </section>
      )}
      {!client && v.periods.length > 0 ? (
        <section className="client-card" aria-labelledby="billing-periods-title">
          <WorkspaceHeading id="billing-periods-title" Icon={FileClock} title={tr("Relevés à vérifier", "كشوف للمراجعة")} detail={tr("Contestez une ligne si elle ne correspond pas à votre mission.", "اعترضوا على سطر إذا لم يطابق مهمتكم.")} />
          <PagedBillingRecords locale={locale}>
            {v.periods.map((p) => {
              const closed = v.completions.some((c) => c.period_id === p.id);
              return (
                <article key={p.id} className="ws-panel">
                  <div className="client-priority-head">
                    <h3>{tr("Relevé au", "كشف إلى غاية")} <bdi>{formatCivilDay(p.period_end, locale)}</bdi> · {p.currency}</h3>
                    <span className="client-status-chip" data-tone={closed ? "mint" : "peach"}>{closed ? tr("Clôturé", "مغلق") : tr("À vérifier", "للمراجعة")}</span>
                  </div>
                  <p>{closed ? tr("Période clôturée ; lignes contestées reportées.", "أغلقت الفترة ورحلت السطور المعترض عليها.") : <>{tr("Contestation possible jusqu’au", "يمكن الاعتراض إلى")} <bdi>{formatDateTimeCasablanca(p.dispute_until, locale)}</bdi></>}</p>
                  {v.lines.filter((l) => l.period_id === p.id).map((l) => {
                    const s = l.source_snapshot;
                    const fixed = s.commission_rule_snapshot?.calculation === "FIXED_CONTRACTUAL_AMOUNT";
                    const dispute = v.disputes.find((item) => item.period_id === p.id && item.payable_event_id === l.payable_event_id);
                    const money = (value: string) => <bdi dir="ltr">{formatMinor(value, s.currency, locale)}</bdi>;
                    return (
                      <section className="ws-topic" key={l.payable_event_id}>
                        <h4>{missionNames[s.mission_id] ?? lineKind(s)}</h4>
                        <dl className="ws-lines">
                          <div><dt>{tr("Nature", "النوع")}</dt><dd>{lineKind(s)}</dd></div>
                          <div><dt>{tr("Date et référence", "التاريخ والمرجع")}</dt><dd>{humanizeIsoDatesInText(s.occurred_on, locale)}{s.client_receipt_reference ? <> · <bdi>{s.client_receipt_reference}</bdi></> : null}</dd></div>
                          <div><dt>{fixed ? tr("Montant fixe de la clause / décision", "المبلغ الثابت للبند والقرار") : s.event_type === "PENALTY_ACCRUAL" ? tr("Montant contractuel de la pénalité", "المبلغ التعاقدي للغرامة") : tr("Base commissionnable", "أساس العمولة")}</dt><dd>{money(fixed ? s.commission_amount_minor : s.gross_amount_minor)}</dd></div>
                          <div><dt>{tr("Taux contractuel", "النسبة التعاقدية")}</dt><dd>{fixed || s.event_type === "PENALTY_ACCRUAL" ? tr("Montant fixe de la clause", "مبلغ ثابت بموجب البند") : `${s.commission_basis_points / 100}%`}</dd></div>
                          <div><dt>{tr("Commission HT", "العمولة دون ضريبة")}</dt><dd>{money(s.commission_amount_minor)}</dd></div>
                          <div><dt>{tr("TVA", "الضريبة")}</dt><dd>{money(s.tax_amount_minor)}</dd></div>
                          <div><dt>{tr("Total à payer", "المجموع المستحق")}</dt><dd>{money(s.total_due_minor)}</dd></div>
                          {dispute ? <div><dt>{tr("Ligne contestée :", "سطر معترض عليه:")}</dt><dd>{dispute.reason}</dd></div> : null}
                        </dl>
                        {admin ? null : <p><Link className="client-text-link" href={`/${locale}/sous-traitant/missions/${s.mission_id}?organizationId=${p.provider_organization_id}`}>{tr("Ouvrir la mission et son contrat", "فتح المهمة وعقدها")}</Link></p>}
                        {dispute ? (admin && !v.resolutions.some((r) => r.dispute_id === dispute.id) ? <FinanceDecisionForm locale={locale} operation="resolve" id={dispute.id} choices /> : null)
                          : !closed && new Date(p.dispute_until).getTime() > Date.now() && !admin ? <details className="ws-more"><summary>{tr("Contester cette ligne", "الاعتراض على هذا السطر")}</summary><FinanceDecisionForm locale={locale} operation="dispute" id={p.id} eventId={l.payable_event_id} /></details> : null}
                      </section>
                    );
                  })}
                </article>
              );
            })}
          </PagedBillingRecords>
        </section>
      ) : null}
      {admin && v.exceptions.length > 0 ? (
        <WorkspaceDisclosure Icon={TriangleAlert} tone="coral" open title={`${tr("Exceptions à résoudre avant facturation", "الاستثناءات المطلوب حلها قبل الفوترة")} (${v.exceptions.length})`}>
          <ul className="ws-cards">
            {v.exceptions.map((e) => (
              <li key={`${e.source_id}:${e.reason_code}:${e.period_end}`}>
                <h3>{exceptionLabel(e.reason_code, locale)}</h3>
                <dl className="ws-lines"><div><dt>{tr("Période", "الفترة")}</dt><dd><bdi>{formatCivilDay(e.period_end, locale)}</bdi></dd></div><div><dt>{tr("Dossier", "الملف")}</dt><dd><bdi>{shortReference(e.source_id)}</bdi></dd></div></dl>
                {e.resolvedCreditNoteId ? <a className="client-text-link" href={`/api/provider/billing/credit_note/${e.resolvedCreditNoteId}?locale=${locale}`}>{tr("Avoir émis ; original conservé", "صدر إشعار دائن؛ الأصل محفوظ")}</a> : null}
                {e.reason_code === "DISPUTE_REVERSAL_CREDIT_NOTE_REQUIRED" && !e.resolvedCreditNoteId ? <FinanceDecisionForm locale={locale} operation="reversalCredit" id={e.source_id} /> : null}
                {e.reason_code === "INDEPENDENT_RECEIPT_REVIEW_REQUIRED" ? <FinanceDecisionForm locale={locale} operation="admit" id={e.source_id} /> : null}
              </li>
            ))}
          </ul>
        </WorkspaceDisclosure>
      ) : null}
    </div>
  );
}

export function decisionLabel(value:string,locale:"fr"|"ar"){const labels:Record<string,[string,string]>={APPROVED:["Validé par Finance","تحققت المالية"],REJECTED:["Refusé par Finance","رفضت المالية"],CLIENT_CONFIRMED:["Confirmé par le client","أكده العميل"],CLIENT_CONTESTED:["Contesté par le client","اعترض عليه العميل"]};return labels[value]?.[locale==="ar"?1:0]??(locale==="ar"?"قرار مسجل":"Décision enregistrée");}
export function exceptionLabel(value:string,locale:"fr"|"ar"){const labels:Record<string,[string,string]>={APPROVED_SIGNED_ECONOMIC_RULE_REQUIRED:["Clause économique approuvée et signée requise avant toute créance","يلزم بند مالي معتمد وموقع قبل إنشاء أي مستحق"],CLIENT_BENEFICIARY_COLLECTION_MANDATE_REQUIRED:["Pénalité due au client : mandat de collecte approuvé requis","غرامة مستحقة للعميل: يلزم تفويض تحصيل معتمد"],PENALTY_BENEFICIARY_REVIEW_REQUIRED:["Bénéficiaire de la pénalité à faire valider","يلزم التحقق من مستفيد الغرامة"],CONTRACT_RECIPIENT_REVIEW_REQUIRED:["Destinataire contractuel à vérifier","يلزم التحقق من المستفيد التعاقدي"],VALIDATED_TAX_RULE_REQUIRED:["Validation fiscale professionnelle requise","يلزم تحقق ضريبي مهني"],INDEPENDENT_RECEIPT_REVIEW_REQUIRED:["Encaissement à revoir indépendamment","يلزم تحقق مستقل من التحصيل"],DISPUTE_REVERSAL_CREDIT_NOTE_REQUIRED:["Décision inversée après facturation : avoir gouverné requis","عكس القرار بعد الفوترة: يلزم إشعار دائن معتمد"],BILLING_POLICY_REQUIRED:["Politique légale d’émission approuvée requise","تلزم سياسة إصدار قانونية معتمدة"]};return labels[value]?.[locale==="ar"?1:0]??(locale==="ar"?"تعذر التنفيذ؛ يلزم فحص المالية":"Exécution impossible ; investigation Finance requise");}
