import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { loadMissionCommissionDashboard } from "@/modules/admin/data/mission-commission/repository";
import { missionCommissionReadRoles } from "@/modules/admin/data/mission-commission/model";
import { MissionCommissionScreen } from "@/modules/admin/screens/finance/mission-commission-screen";
import { missionCommissionCopy } from "@/modules/admin/screens/finance/mission-commission-copy";

export const dynamic = "force-dynamic";

/** Finance › Règle de commission: active version, server example, history and new-version workflow. */
export default async function MissionCommissionRulePage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ resultat?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const c = missionCommissionCopy[locale], path = "finance/regle-commission";
  const context = await sensitivePageContext({ locale, active: "finance", path, title: c.title, lead: c.lead, roles: missionCommissionReadRoles });
  if (context.status === "blocked") return context.view;
  const result = await loadMissionCommissionDashboard(context.access.client);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/${path}` }));
  const status = typeof query.resultat === "string" && /^[A-Z][A-Z0-9_]{2,40}$/.test(query.resultat) ? query.resultat : null;
  return context.wrap(<div className="client-page space-y-5">
    <Link href={`/${locale}/administration/finance`} className="inline-flex min-h-11 items-center underline">{c.backFinance}</Link>
    {result.status === "error"
      ? <section role="alert" className="rounded-xl border p-4"><p>{c.loadFailed}</p><p>{c.results[result.reason]}</p></section>
      : <MissionCommissionScreen locale={locale} dashboard={result.value} result={status} />}
  </div>);
}
