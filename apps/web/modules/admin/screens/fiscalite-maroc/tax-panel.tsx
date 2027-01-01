"use client";

import { CalendarClock,Calculator,FilePlus2,History,Hourglass,Percent } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { ChooseDecisionOption } from "@/modules/shared/ui/choose-decision-option";
import { useActionState,useId,useState,type FormEvent,type ReactNode } from "react";
import { Alert,AlertDescription } from "@/modules/shared/ui/alert";
import { PagedList,PagedTable } from "@/modules/shared/ui/paged-rows";
import Link from "@/modules/shared/ui/intent-link";
import { formatCivilDay,formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { MoroccoTaxDashboard } from "@/modules/shared/lib/morocco-tax/model";
import { decideTaxRule,proposeTaxRule,simulateTax,type TaxActionState } from "./actions";
import type { MoroccoTaxMessages } from "./messages";

const initial: TaxActionState = { status: "idle" };
const commandId = () => crypto.randomUUID();

function label(values: Record<string, string>, code: string, unknown: string) {
  return values[code] ?? unknown;
}
function formatPercent(bps: number, locale: "fr" | "ar") {
  const whole = Math.trunc(bps / 100);
  const frac = bps % 100;
  if (frac === 0) return `${whole}\u00a0%`;
  const decimals = String(frac).padStart(2, "0");
  return locale === "ar" ? `${whole}.${decimals}\u00a0%` : `${whole},${decimals}\u00a0%`;
}
function percentInputDefault(bps: number) {
  const whole = Math.trunc(bps / 100);
  const frac = bps % 100;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, "0")}`;
}
/** Exact percent → basis points (no float money path). */
function percentToBasisPoints(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(",", ".");
  const match = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const bps = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0") || "0");
  return bps >= 0 && bps <= 10_000 ? bps : null;
}
/** MAD → minor units as integer string. */
function madToMinor(raw: string): string | null {
  const cleaned = raw.trim().replace(/\s/g, "").replace(",", ".");
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const sign = match[1] === "-" ? -1 : 1;
  const minor = Number(match[2]) * 100 + Number((match[3] ?? "").padEnd(2, "0") || "0");
  return String(sign * minor);
}
function formatDate(value: string, locale: "fr" | "ar") {
  return formatCivilDay(value, locale);
}
function categoryName(dashboard: MoroccoTaxDashboard, code: string, locale: "fr" | "ar") {
  const category = dashboard.categories.find((value) => value.code === code);
  return category ? (locale === "ar" ? category.nameAr : category.nameFr) : code;
}
function Feedback({ state, m }: { state: TaxActionState; m: MoroccoTaxMessages }) {
  if (state.status === "idle") return null;
  const message =
    state.status === "success"
      ? m.success
      : ({ VALIDATION: m.invalid, FORBIDDEN: m.forbidden, AAL2_REQUIRED: m.aal2, CONFLICT: m.conflict, UNAUTHENTICATED: m.forbidden, FAILED: m.failed } as const)[state.reason];
  return (
    <Alert variant={state.status === "error" ? "destructive" : "default"} role={state.status === "error" ? "alert" : "status"} aria-live="polite">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
function Field({ id, label: text, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <WorkspaceField id={id} label={text}>
      {children}
    </WorkspaceField>
  );
}
function TaxContextFields({ context }: { context: MoroccoTaxDashboard["context"] }) {
  return (
    <>
      <input type="hidden" name="contextKind" value={context.kind} />
      {context.kind === "ORGANIZATION" ? <input type="hidden" name="organizationId" value={context.organizationId} /> : null}
    </>
  );
}
function PercentField({ id, label: text, defaultBps, name = "rateBasisPoints" }: { id: string; label: string; defaultBps: number; name?: string }) {
  const [bps, setBps] = useState(defaultBps);
  return (
    <Field id={id} label={text}>
      <input
        id={id}
        inputMode="decimal"
        defaultValue={percentInputDefault(defaultBps)}
        required
        onChange={(event) => {
          const next = percentToBasisPoints(event.target.value);
          if (next !== null) setBps(next);
        }}
        onBlur={(event) => {
          const next = percentToBasisPoints(event.target.value);
          if (next === null) event.target.setCustomValidity("0–100");
          else {
            event.target.setCustomValidity("");
            setBps(next);
          }
        }}
      />
      <input type="hidden" name={name} value={bps} />
    </Field>
  );
}

type Rule = MoroccoTaxDashboard["rules"][number];

/** A validated rate is not always today's rate: it applies between its two dates, both included. */
export function ratePhase(rule: Pick<Rule, "status" | "effectiveFrom" | "effectiveTo">, today: string): "NOW" | "LATER" | "OVER" {
  if (rule.status !== "ACTIVE" || (rule.effectiveTo !== null && rule.effectiveTo < today)) return "OVER";
  return rule.effectiveFrom > today ? "LATER" : "NOW";
}

export function TaxPanel({ dashboard, locale, m, keys, today }: { dashboard: MoroccoTaxDashboard; locale: "fr" | "ar"; m: MoroccoTaxMessages; keys: Record<string, string>; /** Day in Morocco, yyyy-mm-dd. */ today: string }) {
  const [changeFor, setChangeFor] = useState<string | null>(null);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const drafts = dashboard.rules.filter((rule) => rule.status === "DRAFT"), decided = dashboard.rules.filter((rule) => rule.status !== "DRAFT");
  const current = decided.filter((rule) => ratePhase(rule, today) === "NOW"), later = decided.filter((rule) => ratePhase(rule, today) === "LATER").sort((x, y) => x.effectiveFrom.localeCompare(y.effectiveFrom)), over = decided.filter((rule) => ratePhase(rule, today) === "OVER").sort((x, y) => y.effectiveFrom.localeCompare(x.effectiveFrom));
  const covered = new Set(current.map((rule) => rule.categoryCode));
  // A category without a rate today still shows the last known one, so it can be proposed again.
  const missing = [...new Set(over.map((rule) => rule.categoryCode))].filter((code) => !covered.has(code)).map((code) => over.find((rule) => rule.categoryCode === code)!);
  const span = (rule: Rule) => `${m.period} ${formatDate(rule.effectiveFrom, locale)}${rule.effectiveTo ? ` ${t("jusqu’au", "إلى غاية")} ${formatDate(rule.effectiveTo, locale)}` : ""}`;
  const card = (rule: Rule, live: boolean) => (
    <li key={rule.id}>
      <div className="ws-cards__head">
        <h3>{categoryName(dashboard, rule.categoryCode, locale)}</h3>
        <span className="client-status-chip" data-tone={live ? "mint" : "coral"}>
          {live ? t("En vigueur", "سارية") : t("Aucun taux aujourd’hui", "لا نسبة اليوم")}
        </span>
      </div>
      <p className="ws-cards__price">
        <bdi>{formatPercent(rule.rateBasisPoints, locale)}</bdi>
      </p>
      <dl className="ws-lines">
        <div>
          <dt>{m.type}</dt>
          <dd>{label(m.codes.types, rule.ruleType, m.codes.unknown)}</dd>
        </div>
        <div>
          <dt>{live ? t("Dates", "التواريخ") : t("Dernier taux connu", "آخر نسبة معروفة")}</dt>
          <dd>{span(rule)}</dd>
        </div>
        <div>
          <dt>{m.validation}</dt>
          <dd>{label(m.codes.validations, rule.validationStatus, m.codes.unknown)}</dd>
        </div>
      </dl>
      {RULES_WITH_CONDITIONS.includes(rule.categoryCode) ? (
        <Link className="admin-soft-cta justify-self-start" href={`/${locale}/administration/statuts-tva`}>
          {m.change}
        </Link>
      ) : (
        <button type="button" className="admin-soft-cta justify-self-start" aria-expanded={changeFor === rule.id} onClick={() => setChangeFor(changeFor === rule.id ? null : rule.id)}>
          {changeFor === rule.id ? m.cancelChange : m.change}
        </button>
      )}
      {changeFor === rule.id ? <ChangeForm rule={rule} dashboard={dashboard} locale={locale} m={m} onDone={() => setChangeFor(null)} /> : null}
      {live ? (
        <details className="ws-more">
          <summary>{m.retire}</summary>
          <DecisionForm rule={rule} dashboard={dashboard} locale={locale} m={m} commandKey={keys[rule.id] ?? commandId()} mode="retire" />
        </details>
      ) : null}
    </li>
  );
  const table = (rules: Rule[], name: string) => (
    <PagedTable
      locale={locale}
      label={name}
      head={
        <thead>
          <tr>
            <th>{m.category}</th>
            <th>{m.type}</th>
            <th>{m.rate}</th>
            <th>{t("Dates", "التواريخ")}</th>
          </tr>
        </thead>
      }
      rows={rules.map((rule) => (
        <tr key={rule.id}>
          <td>{categoryName(dashboard, rule.categoryCode, locale)}</td>
          <td>{label(m.codes.types, rule.ruleType, m.codes.unknown)}</td>
          <td>
            <bdi>{formatPercent(rule.rateBasisPoints, locale)}</bdi>
          </td>
          <td>{span(rule)}</td>
        </tr>
      ))}
    />
  );

  return (
    <div className="client-stack">
      <WorkspaceFigures
        title={t("Chiffres clés", "الأرقام الأساسية")}
        items={[
          { id: "current", label: m.rules, value: current.length, tone: "mint", Icon: Percent },
          { id: "later", label: t("Taux à venir", "نسب قادمة"), value: later.length, tone: "violet", Icon: CalendarClock },
          { id: "drafts", label: m.drafts, value: drafts.length, tone: "peach", Icon: Hourglass },
        ]}
      />
      {drafts.length ? (
        <section className="client-card" aria-labelledby="tax-drafts">
          <WorkspaceHeading id="tax-drafts" Icon={Hourglass} tone="peach" title={m.drafts} detail={m.activationRule} />
          <PagedList
            className="ws-cards"
            pageSize={6}
            locale={locale}
            label={m.drafts}
            items={drafts.map((rule) => (
              <li key={rule.id}>
                <div className="ws-cards__head">
                  <h3>{categoryName(dashboard, rule.categoryCode, locale)}</h3>
                  <span className="client-status-chip" data-tone="peach">
                    {label(m.codes.statuses, rule.status, m.codes.unknown)}
                  </span>
                </div>
                <p className="ws-cards__price">
                  <bdi>{formatPercent(rule.rateBasisPoints, locale)}</bdi>
                </p>
                <dl className="ws-lines">
                  <div>
                    <dt>{m.type}</dt>
                    <dd>{label(m.codes.types, rule.ruleType, m.codes.unknown)}</dd>
                  </div>
                  <div>
                    <dt>{m.from}</dt>
                    <dd>{formatDate(rule.effectiveFrom, locale)}</dd>
                  </div>
                  <div>
                    <dt>{m.legal}</dt>
                    <dd>
                      <bdi>{rule.legalReference}</bdi>
                    </dd>
                  </div>
                </dl>
                <details className="ws-more">
                  <summary>{t("Décider", "اتخاذ القرار")}</summary>
                  <DecisionForm rule={rule} dashboard={dashboard} locale={locale} m={m} commandKey={keys[rule.id] ?? commandId()} mode="draft" />
                </details>
              </li>
            ))}
          />
        </section>
      ) : null}
      <section className="client-card" aria-labelledby="tax-current">
        <WorkspaceHeading id="tax-current" Icon={Percent} tone="mint" title={m.rules} detail={t(`Au ${formatDate(today, locale)}. Un taux « Démo » sert aux essais : il ne va jamais sur une vraie facture.`, `بتاريخ ${formatDate(today, locale)}. النسبة « التجريبية » للاختبار فقط ولا تستعمل في فاتورة حقيقية.`)}>
          <Link className="admin-soft-cta" href={`/${locale}/administration/classification-fiscale`}>
            {t("Classer les services", "تصنيف الخدمات")}
          </Link>
        </WorkspaceHeading>
        {current.length + missing.length === 0 ? <WorkspaceEmpty Icon={Percent} title={m.noRules} detail={t("Sans taux validé, aucune facture ne peut être émise. Ajoutez une règle ci-dessous.", "دون نسبة معتمدة لا يمكن إصدار أي فاتورة. أضيفوا قاعدة أدناه.")} /> : <PagedList className="ws-cards" pageSize={9} locale={locale} label={m.rules} items={[...current.map((rule) => card(rule, true)), ...missing.map((rule) => card(rule, false))]} />}
      </section>
      {later.length ? (
        <WorkspaceDisclosure Icon={CalendarClock} title={t("Taux à venir", "نسب قادمة")} detail={t(`${later.length} taux validé(s), pas encore appliqué(s). Le prochain : ${formatDate(later[0]!.effectiveFrom, locale)}.`, `${later.length} نسبة معتمدة لم تطبق بعد. القادمة: ${formatDate(later[0]!.effectiveFrom, locale)}.`)}>
          {table(later, t("Taux à venir", "نسب قادمة"))}
        </WorkspaceDisclosure>
      ) : null}
      <WorkspaceDisclosure Icon={Calculator} tone="mint" title={m.simulation} detail={m.simulationHint}>
        <SimulationForm dashboard={dashboard} locale={locale} m={m} />
      </WorkspaceDisclosure>
      <WorkspaceDisclosure Icon={FilePlus2} tone="peach" title={m.newRule} detail={m.newRuleHint}>
        <NewRuleForm dashboard={dashboard} locale={locale} m={m} commandKey={keys.proposal ?? commandId()} />
      </WorkspaceDisclosure>
      {over.length ? (
        <WorkspaceDisclosure Icon={History} title={m.retired} detail={t(`${over.length} taux terminé(s) ou retiré(s).`, `عدد النسب المنتهية أو المسحوبة: ${over.length}.`)}>
          {table(over, m.retired)}
        </WorkspaceDisclosure>
      ) : null}
    </div>
  );
}

function ChangeForm({
  rule,
  dashboard,
  locale,
  m,
  onDone,
}: {
  rule: MoroccoTaxDashboard["rules"][number];
  dashboard: MoroccoTaxDashboard;
  locale: "fr" | "ar";
  m: MoroccoTaxMessages;
  onDone: () => void;
}) {
  const prefix = useId();
  const [idempotencyKey] = useState(() => commandId());
  const [state, action, pending] = useActionState(async (prev: TaxActionState, form: FormData) => {
    const result = await proposeTaxRule(prev, form);
    if (result.status === "success") onDone();
    return result;
  }, initial);
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <TaxContextFields context={dashboard.context} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="categoryCode" value={rule.categoryCode} />
      <input type="hidden" name="ruleType" value={rule.ruleType} />
      <input type="hidden" name="priority" value="100" />
      <p className="ws-form__wide">
        {m.currentRate}: <bdi>{formatPercent(rule.rateBasisPoints, locale)}</bdi>
      </p>
      <PercentField id={`${prefix}-rate`} label={m.newRate} defaultBps={rule.rateBasisPoints} />
      <Field id={`${prefix}-from`} label={m.from}>
        <input id={`${prefix}-from`} name="effectiveFrom" type="date" required />
      </Field>
      <div className="ws-form__wide">
        <Field id={`${prefix}-legal`} label={m.legal}>
          <input id={`${prefix}-legal`} name="legalReference" minLength={10} defaultValue={rule.legalReference} required />
        </Field>
      </div>
      <div className="ws-form__wide">
        <Field id={`${prefix}-reason`} label={m.reason}>
          <input id={`${prefix}-reason`} name="changeReason" minLength={10} required />
        </Field>
      </div>
      <button type="submit" disabled={pending} className="admin-primary-cta justify-self-start">
        {pending ? m.pending : m.proposeChange}
      </button>
      <div className="ws-form__wide">
        <Feedback state={state} m={m} />
      </div>
    </form>
  );
}

function DecisionForm({
  rule,
  dashboard,
  locale,
  m,
  commandKey,
  mode,
}: {
  rule: MoroccoTaxDashboard["rules"][number];
  dashboard: MoroccoTaxDashboard;
  locale: "fr" | "ar";
  m: MoroccoTaxMessages;
  commandKey: string;
  mode: "draft" | "retire";
}) {
  const prefix = useId();
  const [state, action, pending] = useActionState(decideTaxRule, initial);
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <TaxContextFields context={dashboard.context} />
      <input type="hidden" name="taxRuleVersionId" value={rule.id} />
      <input type="hidden" name="rowVersion" value={rule.rowVersion} />
      <input type="hidden" name="idempotencyKey" value={commandKey} />
      {mode === "retire" ? (
        <input type="hidden" name="decision" value="RETIRE" />
      ) : (
        <Field id={`${prefix}-decision`} label={m.decision}>
          <select id={`${prefix}-decision`} name="decision" required defaultValue="">
            <ChooseDecisionOption locale={locale} />
            <option value="APPROVE">{m.approve}</option>
            <option value="REJECT">{m.reject}</option>
          </select>
        </Field>
      )}
      <Field id={`${prefix}-validation`} label={m.validation}>
        <select
          id={`${prefix}-validation`}
          name="professionalValidationStatus"
         
          required
          aria-describedby={mode === "draft" ? `${prefix}-activation` : undefined}
          defaultValue={rule.validationStatus === "VALIDATED" ? "VALIDATED" : ""}
        >
          <option value="" disabled>
            {m.chooseValidation}
          </option>
          <option value="DEMO">{m.codes.validations.DEMO}</option>
          <option value="VALIDATED">{m.codes.validations.VALIDATED}</option>
        </select>
      </Field>
      {mode === "draft" && (
        <p id={`${prefix}-activation`} className="ws-form__wide">
          {m.activationRule}
        </p>
      )}
      <Field id={`${prefix}-reference`} label={m.validationReference}>
        <input id={`${prefix}-reference`} name="validationReference" minLength={3} required />
      </Field>
      <Field id={`${prefix}-reason`} label={m.reason}>
        <input id={`${prefix}-reason`} name="reason" minLength={10} required />
      </Field>
      <button type="submit" disabled={pending} className="admin-primary-cta justify-self-start">
        {pending ? m.pending : mode === "retire" ? m.retire : m.execute}
      </button>
      <div className="ws-form__wide">
        <Feedback state={state} m={m} />
      </div>
    </form>
  );
}

/** The exemption rule carries a turnover ceiling and durations: it is versioned on the VAT status screen. */
const RULES_WITH_CONDITIONS = ["PROVIDER_SMALL_BUSINESS_EXEMPTION"];
function NewRuleForm({ dashboard, locale, m, commandKey }: { dashboard: MoroccoTaxDashboard; locale: "fr" | "ar"; m: MoroccoTaxMessages; commandKey: string }) {
  const prefix = useId();
  const [state, action, pending] = useActionState(proposeTaxRule, initial);
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <TaxContextFields context={dashboard.context} />
      <input type="hidden" name="idempotencyKey" value={commandKey} />
      <Field id={`${prefix}-category`} label={m.category}>
        <select id={`${prefix}-category`} name="categoryCode" required>
          {dashboard.categories
            .filter((value) => !RULES_WITH_CONDITIONS.includes(value.code))
            .map((value) => (
              <option key={value.code} value={value.code}>
                {locale === "ar" ? value.nameAr : value.nameFr}
              </option>
            ))}
        </select>
      </Field>
      <Field id={`${prefix}-type`} label={m.type}>
        <select id={`${prefix}-type`} name="ruleType">
          {Object.entries(m.codes.types).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </Field>
      <PercentField id={`${prefix}-rate`} label={m.newRate} defaultBps={2000} />
      <Field id={`${prefix}-priority`} label={m.priority}>
        <input id={`${prefix}-priority`} name="priority" type="number" min="1" max="10000" defaultValue="100" required />
      </Field>
      <Field id={`${prefix}-from`} label={m.from}>
        <input id={`${prefix}-from`} name="effectiveFrom" type="date" required />
      </Field>
      <Field id={`${prefix}-to`} label={m.to}>
        <input id={`${prefix}-to`} name="effectiveTo" type="date" />
      </Field>
      <div className="ws-form__wide">
        <Field id={`${prefix}-legal`} label={m.legal}>
          <input id={`${prefix}-legal`} name="legalReference" minLength={10} required />
        </Field>
      </div>
      <div className="ws-form__wide">
        <Field id={`${prefix}-reason`} label={m.reason}>
          <input id={`${prefix}-reason`} name="changeReason" minLength={10} required />
        </Field>
      </div>
      <button type="submit" disabled={pending} className="admin-primary-cta justify-self-start">
        {pending ? m.pending : m.propose}
      </button>
      <div className="ws-form__wide">
        <Feedback state={state} m={m} />
      </div>
    </form>
  );
}

function SimulationForm({ dashboard, locale, m }: { dashboard: MoroccoTaxDashboard; locale: "fr" | "ar"; m: MoroccoTaxMessages }) {
  const prefix = useId();
  const [state, action, pending] = useActionState(simulateTax, initial);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const mad = (form.elements.namedItem("netMad") as HTMLInputElement).value;
    const minor = madToMinor(mad);
    if (minor === null) {
      event.preventDefault();
      (form.elements.namedItem("netMad") as HTMLInputElement).setCustomValidity("MAD");
      (form.elements.namedItem("netMad") as HTMLInputElement).reportValidity();
      return;
    }
    (form.elements.namedItem("netMad") as HTMLInputElement).setCustomValidity("");
    (form.elements.namedItem("netMinor") as HTMLInputElement).value = minor;
  }
  return (
    <form action={action} onSubmit={onSubmit} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="netMinor" value="0" />
      <Field id={`${prefix}-category`} label={m.category}>
        <select id={`${prefix}-category`} name="categoryCode" required>
          {dashboard.categories.map((value) => (
            <option key={value.code} value={value.code}>
              {locale === "ar" ? value.nameAr : value.nameFr}
            </option>
          ))}
        </select>
      </Field>
      <Field id={`${prefix}-date`} label={m.date}>
        <input id={`${prefix}-date`} name="effectiveOn" type="date" required />
      </Field>
      <Field id={`${prefix}-net`} label={m.netMad}>
        <input id={`${prefix}-net`} name="netMad" inputMode="decimal" required />
      </Field>
      <Field id={`${prefix}-source`} label={m.sourceRule}>
        <input id={`${prefix}-source`} name="sourceRuleVersionId" dir="ltr" />
      </Field>
      <button type="submit" disabled={pending} className="admin-primary-cta justify-self-start">
        {pending ? m.pending : m.simulate}
      </button>
      <div className="ws-form__wide">
        <Feedback state={state} m={m} />
        {state.status === "success" && state.simulation ? (
          <dl className="ws-lines">
            <div>
              <dt>{m.category}</dt>
              <dd>{categoryName(dashboard, state.simulation.categoryCode, locale)}</dd>
            </div>
            <div>
              <dt>{m.type}</dt>
              <dd>{label(m.codes.types, state.simulation.ruleType, m.codes.unknown)}</dd>
            </div>
            <div>
              <dt>{m.rate}</dt>
              <dd>
              <bdi>{formatPercent(state.simulation.rateBasisPoints, locale)}</bdi>
            </dd>
            </div>
            <div>
              <dt>{m.netMad}</dt>
              <dd>
              <bdi>{formatMinorAmount(state.simulation.netMinor, "MAD", locale)}</bdi>
            </dd>
            </div>
            <div>
              <dt>{m.taxAmount}</dt>
              <dd>
              <bdi>{formatMinorAmount(state.simulation.taxMinor, "MAD", locale)}</bdi>
            </dd>
            </div>
            <div>
              <dt>{m.grossAmount}</dt>
              <dd>
              <bdi>{formatMinorAmount(state.simulation.grossMinor, "MAD", locale)}</bdi>
            </dd>
            </div>
          </dl>
        ) : null}
      </div>
    </form>
  );
}
