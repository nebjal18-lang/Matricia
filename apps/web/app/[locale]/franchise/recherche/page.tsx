import Link from "@/modules/shared/ui/intent-link";
import { Compass,Search } from "lucide-react";
import { notFound } from "next/navigation";
import { requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAccessPage } from "@/modules/franchise/ui/franchise-access-page";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { catalogStatusLabel } from "@/modules/franchise/data/library/workspace-model";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

export const generateMetadata = franchiseRouteMetadata("recherche");

export default async function FranchiseSearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; franchiseId?: string; q?: string; page?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const search = (query.q ?? "").trim().slice(0, 120);
  const { space, result } = await requireFranchiseLibrary({
    locale,
    organizationId: query.organizationId,
    franchiseId: query.franchiseId,
    returnPath: `/${locale}/franchise/recherche`,
    returnQuery: query,
    catalog: { kind: "ALL", search, page: query.page },
  });
  if (result.status === "error") return <FranchiseAccessPage locale={locale} space={space} reason={result.reason} active="library" returnPath={space.currentPath} />;
  const ar = locale === "ar",
    workspace = result.workspace;
  const rows = [
    ...workspace.services,
    ...workspace.questionnaires,
    ...workspace.rules,
    ...workspace.questions.map((row) => ({ id: row.id, title: row.label, status: row.status, kind: "QUESTION" as const, href: `/${locale}/franchise/questions/${row.id}${space.selectedQuery}` })),
  ];
  const labels = { SERVICE: ar ? "خدمة" : "Service", QUESTIONNAIRE: ar ? "استبيان" : "Questionnaire", RULE: ar ? "قاعدة" : "Règle", QUESTION: ar ? "سؤال" : "Question" };
  // The same words serve several needs: the place of each result tells them apart.
  const details = new Map([
    ...[...workspace.services, ...workspace.questionnaires, ...workspace.rules].map((row) => [`${row.kind}-${row.id}`, row.subcategory ?? row.category] as const),
    ...workspace.questions.map((row) => [`QUESTION-${row.id}`, workspace.questionnaires.find((item) => item.id === row.questionnaireId)?.title ?? null] as const),
  ]);
  const page = workspace.serverPage;
  const totals = page ? Object.values(page.groups).map((group) => group.total) : [];
  const total = page ? totals.reduce((sum, n) => sum + n, 0) : rows.length;
  const last = page ? Math.max(1, ...totals.map((n) => Math.ceil(n / page.pageSize))) : 1;
  const href = (number: number) => {
    const p = new URLSearchParams(space.selectedQuery);
    p.set("q", search);
    p.set("page", String(number));
    return `/${locale}/franchise/recherche?${p}`;
  };
  return (
    <FranchiseAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      mandates={space.mandates}
      languagePath={space.currentPath}
      active="library"
      title={ar ? "البحث في مكتبتكم" : "Rechercher dans votre bibliothèque"}
      mandateName={workspace.mandate.libraryName}
    >
      <main className="client-page client-stack">
          <form method="get" action={`/${locale}/franchise/recherche`} role="search" className="client-card ws-search">
            <input type="hidden" name="organizationId" value={space.selectedOrganizationId ?? ""} />
            <input type="hidden" name="franchiseId" value={workspace.mandate.franchiseId} />
            <Search aria-hidden />
            <input
              id="franchise-library-search"
              type="search"
              name="q"
              defaultValue={search}
              maxLength={120}
              aria-label={ar ? "خدمة أو سؤال أو قاعدة" : "Service, question ou règle"}
              placeholder={ar ? "خدمة أو سؤال أو قاعدة" : "Service, question ou règle"}
            />
            <button className="client-cta" type="submit">
              {ar ? "بحث" : "Rechercher"}
            </button>
          </form>
          {!search ? (
            <section className="client-card" aria-labelledby="library-places">
              <WorkspaceHeading id="library-places" Icon={Compass} title={ar ? "أو اذهبوا مباشرة" : "Ou allez directement"} detail={ar ? "اكتبوا اسم خدمة أو بضع كلمات من سؤال أو قاعدة، أو افتحوا قائمة." : "Tapez le nom d’un service, quelques mots d’une question ou d’une règle, ou ouvrez une liste."} />
              <nav className="ws-actions" aria-labelledby="library-places">
                {([["services", "Services", "الخدمات"], ["questionnaires", "Questionnaires", "الاستبيانات"], ["questions", "Questions", "الأسئلة"], ["regles", "Règles", "القواعد"]] as const).map(([path, label, arabic]) => (
                  <Link key={path} href={`/${locale}/franchise/${path}${space.selectedQuery}`} className="client-ghost-link">{ar ? arabic : label}</Link>
                ))}
              </nav>
            </section>
          ) : (
            <section className="client-card">
              <p role="status">
                {ar ? `عدد النتائج: ${total}` : `${total} résultat${total > 1 ? "s" : ""}`} — <bdi>{search}</bdi>
              </p>
              {rows.length ? (
                <ul className="client-feed">
                  {rows.map((row) => (
                    <li key={`${row.kind}-${row.id}`}>
                      <span>
                        <strong>{row.title}</strong>
                        <small>{[labels[row.kind], details.get(`${row.kind}-${row.id}`)].filter(Boolean).join(" · ")}</small>
                      </span>
                      <span className="client-status-chip" data-tone="sky">
                        {catalogStatusLabel(row.status, locale)}
                      </span>
                      <Link href={row.href} className="client-ghost-link">
                        {ar ? "فتح" : "Ouvrir"}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{ar ? "لا توجد نتيجة لهذا البحث ضمن التكليف المحدد. جرّبوا عبارة أخرى." : "Aucun résultat pour cette recherche dans le mandat sélectionné. Essayez un autre terme."}</p>
              )}
              {last > 1 ? (
                <nav className="workspace-pager" aria-label={ar ? "صفحات نتائج البحث" : "Pages des résultats de recherche"}>
                  <span>
                    {ar ? `الصفحة ${page?.page ?? 1} من ${last}` : `Page ${page?.page ?? 1} sur ${last}`}
                  </span>
                  {page && page.page > 1 ? (
                    <Link href={href(page.page - 1)} className="client-ghost-link">
                      {ar ? "السابق" : "Précédent"}
                    </Link>
                  ) : null}
                  {page && page.page < last ? (
                    <Link href={href(page.page + 1)} className="client-ghost-link">
                      {ar ? "التالي" : "Suivant"}
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </section>
          )}
      </main>
    </FranchiseAppShell>
  );
}
