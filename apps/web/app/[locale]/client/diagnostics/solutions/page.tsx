import { SolutionBundlesPanel } from "@/modules/client/screens/diagnostics/solutions/bundles-panel";
import { DiagnosticSolutions,loadDiagnosticSolutions } from "@/modules/client/screens/diagnostics/solutions/diagnostic-solutions";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { Lightbulb } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { SolutionDecisionAccess } from "@/modules/client/screens/diagnostics/solutions/decision-access";
import { BookmarkForm } from "@/modules/client/screens/diagnostics/solutions/bookmark-form";
import { messages } from "@/modules/client/screens/diagnostics/solutions/messages";
import { createServerSolutionInsightsRepository } from "@/modules/shared/lib/solution-insights/server-repository";
import { formatMinorExact,formatScoreBps,narrativeText } from "@/modules/shared/lib/solution-insights/model";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
export default async function SolutionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; anomalyId?: string; q?: string; level?: string; saved?: string; page?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const fr = locale === "fr";
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/diagnostics/solutions` }));
  const page = Math.min(100000, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const result = await (
    await createServerSolutionInsightsRepository(space.selectedOrganizationId, {
      ...(query.q === undefined ? {} : { query: query.q }),
      ...(query.level === undefined ? {} : { level: query.level }),
      saved: query.saved === "true",
      ...(query.anomalyId === undefined ? {} : { anomalyId: query.anomalyId }),
      page,
    })
  ).list();
  const m = messages(locale);
  const client = await getSupabaseServerClient();
  const setIds = result.status === "success" ? result.value.sets.map((set) => set.id) : [];
  const bookmarks = setIds.length ? await client.from("client_solution_bookmarks").select("solution_set_id").in("solution_set_id", setIds) : { data: [], error: null };
  const saved = new Set((bookmarks.data ?? []).map((r) => r.solution_set_id));
  const selected = result.status === "success" ? result.value.sets.find((s) => s.anomalyId === query.anomalyId) : null;
  const hasNext = result.status === "success" && result.value.sets.length > 20;
  const pageHref = (value: number) =>
    `?${new URLSearchParams({ organizationId: space.selectedOrganizationId, q: query.q ?? "", level: query.level ?? "", saved: query.saved ?? "", ...(query.anomalyId ? { anomalyId: query.anomalyId } : {}), page: String(value) })}`;
  const sets =
    result.status === "success"
      ? result.value.sets
          .slice(0, 20)
          .map((s) => ({ ...s, options: s.options.filter((o) => !query.level || o.level === query.level) }))
          .filter((s) => s.options.length)
      : [];
  const nothingPrepared = result.status === "success" && !sets.length && !query.q && !query.level && !query.saved && !query.anomalyId && !result.value.bundles.some((bundle) => bundle.organizationId === space.selectedOrganizationId);
  const latest = nothingPrepared && space.selectedOrganizationId ? await loadDiagnosticSolutions(space.selectedOrganizationId) : null;
  return (
    <ClientAppShell
      languagePath={`/${locale}/client/diagnostics/solutions${pageHref(page)}`}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="needs"
      title={fr ? "Solutions adaptées à vos priorités" : "حلول ملائمة لأولوياتكم"}
      lead={fr ? "Pour chaque point du bilan : ce que nous proposons, le prix estimé et les limites." : "لكل نقطة في التشخيص: ما نقترحه والسعر التقديري والحدود."}
      actions={<Link className="client-cta" href={`/${locale}/besoin${space.selectedQuery}`}>{fr ? "Décrire mon besoin" : "وصف احتياجي"}</Link>}
    >
      <main className="client-page client-stack">
        <p className="provider-breadcrumb"><Link href={`/${locale}/client/diagnostics${space.selectedQuery}`} className="client-text-link">{fr ? "Mes diagnostics" : "تشخيصاتي"}</Link>{selected ? <span> · {fr ? selected.rationaleFr : selected.rationaleAr}</span> : null}</p>
        {sets.length || query.q || query.level || query.saved ? (
        <form method="get" className="client-card ws-form">
          <input type="hidden" name="organizationId" value={space.selectedOrganizationId} />
          {query.anomalyId ? <input type="hidden" name="anomalyId" value={query.anomalyId} /> : null}
          <div className="ws-field"><label htmlFor="solution-q">{fr ? "Rechercher une priorité" : "البحث عن أولوية"}</label><input id="solution-q" name="q" defaultValue={query.q} maxLength={200} /></div>
          <div className="ws-field"><label htmlFor="solution-level">{fr ? "Niveau de solution" : "مستوى الحل"}</label><select id="solution-level" name="level" defaultValue={query.level ?? ""}>
              <option value="">{fr ? "Tous les niveaux" : "كل المستويات"}</option>
              {(["ESSENTIAL", "STANDARD", "ADVANCED"] as const).map((l) => (
                <option key={l} value={l}>
                  {m.levels[l]}
                </option>
              ))}
            </select></div>
          <label className="ws-check">
            <input type="checkbox" name="saved" value="true" defaultChecked={query.saved === "true"} />
            {fr ? "Éléments enregistrés uniquement" : "المحفوظات فقط"}
          </label>
          <div className="ws-form__foot"><button className="client-ghost-link">{fr ? "Appliquer les filtres" : "تطبيق المرشحات"}</button><Link className="client-text-link" href={`/${locale}/client/diagnostics/solutions${space.selectedQuery}`}>
            {fr ? "Réinitialiser" : "إعادة التعيين"}
          </Link></div>
        </form>
        ) : null}
        {bookmarks.error ? <p role="alert">{fr ? "Les éléments enregistrés sont momentanément indisponibles. Réessayez." : "المحفوظات غير متاحة مؤقتاً. حاولوا مجدداً."}</p> : null}
        {result.status === "error" ? (
          <WorkspaceFailure
            locale={locale}
            reason={result.reason === "FORBIDDEN" ? "FORBIDDEN" : "UNAVAILABLE"}
            returnPath={`/${locale}/client/diagnostics/solutions${space.selectedQuery}`}
            supportReference="CLIENT-SOLUTION-INSIGHTS"
          />
        ) : sets.length ? (
          sets.map((set) => (
            <article key={set.id} className="client-card">
              <WorkspaceHeading id={`solution-${set.id}`} Icon={Lightbulb} title={fr ? set.rationaleFr : set.rationaleAr} />
              <div className="ws-cards">
                {set.options.map((option) => (
                  <section key={option.id}>
                    <div className="ws-cards__head"><h3>{m.levels[option.level]}</h3></div>
                    <dl className="ws-lines">
                      <div><dt>{m.amount}</dt><dd><bdi dir="ltr">{option.estimatedAmountMinor !== null && option.currency ? formatMinorExact(option.estimatedAmountMinor, option.currency, locale) : m.unavailable}</bdi></dd></div>
                      <div><dt>{fr ? "Note attendue" : "النتيجة المتوقعة"}</dt><dd><bdi dir="ltr">{formatScoreBps(option.expectedScoreBps, locale)}</bdi></dd></div>
                    </dl>
                    <ul>
                      {option.benefits.map((b, i) => (
                        <li key={i}>{narrativeText(b, locale)}</li>
                      ))}
                    </ul>
                    <p>
                      {fr ? "Conditions et limites" : "الشروط والحدود"} : {option.tradeoffs.map((b) => narrativeText(b, locale)).join(" · ") || m.unavailable}
                    </p>
                    <p>
                      {Object.values(option.explanation)
                        .map((v) => narrativeText(v, locale))
                        .join(" · ")}
                    </p>
                    <SolutionDecisionAccess canDecide={set.canDecide} locale={locale} solutionSetId={set.id} level={option.level} idempotencyKey={randomUUID()} messages={m} />
                  </section>
                ))}
              </div>
              {bookmarks.error ? (
                <p role="alert">{fr ? "Les éléments enregistrés sont indisponibles." : "المحفوظات غير متاحة."}</p>
              ) : (
                <BookmarkForm locale={locale} id={set.id} saved={saved.has(set.id)} />
              )}
            </article>
          ))
        ) : latest ? (
          <DiagnosticSolutions detail={latest} locale={locale} />
        ) : (bookmarks.error && query.saved === "true") || result.value.bundles.some((bundle) => bundle.organizationId === space.selectedOrganizationId) ? null : (
          <WorkspaceEmpty Icon={Lightbulb} title={m.empty} detail={fr ? "Les solutions naissent de votre bilan. Terminez-en un, ou demandez l’avis d’un conseiller." : "تنبثق الحلول من تشخيصكم. أكملوا تشخيصا أو اطلبوا رأي مستشار."}>
            <Link className="client-ghost-link" href={`/${locale}/client/questionnaires${space.selectedQuery}`}>{fr ? "Faire un bilan" : "إجراء تشخيص"}</Link>
            <Link className="client-ghost-link" href={`/${locale}/client/diagnostics/assistance${space.selectedQuery}`}>{fr ? "Demander l’avis d’un conseiller" : "طلب رأي مستشار"}</Link>
          </WorkspaceEmpty>
        )}
        {result.status === "success" ? <SolutionBundlesPanel locale={locale} bundles={result.value.bundles.filter((bundle) => bundle.organizationId === space.selectedOrganizationId)} /> : null}
        <nav className="workspace-pager" aria-label={fr ? "Pages des solutions" : "صفحات الحلول"}>
          {page > 1 ? <Link href={pageHref(page - 1)}>{fr ? "Précédent" : "السابق"}</Link> : null}
          {hasNext ? <Link href={pageHref(page + 1)}>{fr ? "Suivant" : "التالي"}</Link> : null}
        </nav>
        
      </main>
    </ClientAppShell>
  );
}
