import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { domainIds,type StartDomainId } from "@matricia/prediagnostic-engine";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { prediagnosticRulesReadRoles } from "@/modules/admin/data/prediagnostic-rules/model";
import { loadPrediagnosticMeasure,loadPrediagnosticRuleVersion,loadPrediagnosticRulesDashboard } from "@/modules/admin/data/prediagnostic-rules/repository";
import { parseSimulationAnswers,simulatePrediagnostic } from "@/modules/admin/data/prediagnostic-rules/simulate";
import { measurePeriods,PrediagnosticRulesScreen,type MeasureView,type SimulatorView } from "@/modules/admin/screens/prediagnostic/screen";
import { prediagnosticRulesCopy } from "@/modules/admin/screens/prediagnostic/copy";
import { loadPendingNeedQuestions } from "@/modules/franchise/screens/besoin/data";
import { franchiseOperatorLabel,humanizeTechnicalCode } from "@/modules/admin/data/spaces/franchise-presentation";
import { NeedQuestionDecisions } from "@/modules/franchise/screens/besoin/panel";

export const dynamic = "force-dynamic";

type Query = { resultat?: string; controle?: string; v?: string; d?: string; s?: string; t?: string; r?: string; periode?: string };
const one = (value: unknown) => (typeof value === "string" ? value : undefined);

/** Catalogue › Prédiagnostic: rules versions, four-eyes decision, new version and simulator. */
export default async function PrediagnosticRulesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Query> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const c = prediagnosticRulesCopy[locale],
    path = "catalogue/prediagnostic";
  const context = await sensitivePageContext({ locale, active: "catalog", path, title: c.title, lead: c.lead, roles: prediagnosticRulesReadRoles });
  if (context.status === "blocked") return context.view;
  const dashboard = await loadPrediagnosticRulesDashboard();
  if (dashboard.status === "error" && dashboard.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/${path}` }));

  let simulator: SimulatorView | null = null;
  if (dashboard.status === "success") {
    const requested = Number.parseInt(one(query.v) ?? "", 10);
    const known = dashboard.value.versions.find((row) => row.version === requested && row.status !== "REJECTED" && row.status !== "SUPERSEDED");
    const version = known?.version ?? dashboard.value.live?.version ?? null;
    const rules = version === null ? null : version === dashboard.value.live?.version ? dashboard.value.live.rules : await loadPrediagnosticRuleVersion(version);
    if (version !== null && rules) {
      const domain = one(query.d);
      const sector = one(query.s);
      const size = one(query.t);
      const answers = parseSimulationAnswers(one(query.r));
      const validDomain = domain === "general" || (domainIds as readonly string[]).includes(domain ?? "");
      const validContext = rules.sectors.some((entry) => entry.code === sector) && rules.sizes.some((entry) => entry.code === size);
      if (validDomain && validContext && answers) {
        const input = { domain: domain as StartDomainId, sector: sector!, size: size!, answers };
        simulator = { version, rules, input, result: simulatePrediagnostic(rules, input) };
      } else {
        simulator = { version, rules, input: null, result: null };
      }
    }
  }

  const requestedPeriod = Number.parseInt(one(query.periode) ?? "", 10);
  const periodDays = (measurePeriods as readonly number[]).includes(requestedPeriod) ? requestedPeriod : 90;
  const measure: MeasureView | null = dashboard.status === "success" ? { periodDays, data: await loadPrediagnosticMeasure(periodDays) } : null;
  const pendingNeedQuestions = dashboard.status === "success" ? await loadPendingNeedQuestions() : [];
  const franchiseLabels = Object.fromEntries((pendingNeedQuestions ?? []).flatMap(({ id, franchise }) => franchise
    ? [[id, `${franchiseOperatorLabel(franchise.operatorCode, locale)} · ${(locale === "ar" ? franchise.territoryAr : franchise.territoryFr)?.trim() || humanizeTechnicalCode(franchise.territoryCode, locale)}`]]
    : []));
  const result = typeof query.resultat === "string" && /^[A-Z][A-Z0-9_]{2,40}$/u.test(query.resultat) ? query.resultat : null;
  const issues = typeof query.controle === "string" ? query.controle.slice(0, 600) : null;
  return context.wrap(
    <div className="client-page">
      <Link href={`/${locale}/administration/catalogue`} className="client-text-link">
        {c.backCatalogue}
      </Link>
      {dashboard.status === "error" ? (
        <section role="alert" className="rounded-xl border p-4">
          <p>{c.loadFailed}</p>
          <p>{c.results[dashboard.reason]}</p>
        </section>
      ) : (
        <>
          <PrediagnosticRulesScreen locale={locale} dashboard={dashboard.value} result={result} issues={issues} simulator={simulator} measure={measure} />
          <NeedQuestionDecisions locale={locale} rows={pendingNeedQuestions} franchiseLabels={franchiseLabels} />
        </>
      )}
    </div>,
  );
}
