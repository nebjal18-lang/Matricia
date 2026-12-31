import Link from "@/modules/shared/ui/intent-link";
import { CircleAlert } from "lucide-react";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { z } from "zod";
import { corePotReadRoles } from "@/modules/admin/data/core-pot/model";
import { loadAdminCorePotWorkspace } from "@/modules/admin/data/core-pot/repository";
import { corePotCopy } from "@/modules/admin/screens/finance/core-pot-copy";
import { CorePotScreen } from "@/modules/admin/screens/finance/core-pot-screen";
import { sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export const dynamic = "force-dynamic";

const count = (value: unknown) => (typeof value === "string" && /^\d{1,4}$/u.test(value) ? Number(value) : null);

/** Finance › Caisse 50/50: receipts, platform expenses, closures and payments to the two partners. */
export default async function CorePotPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ resultat?: string; caisse?: string; n?: string; echecs?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const c = corePotCopy[locale], path = "finance/caisse-partenaires";
  const context = await sensitivePageContext({ locale, active: "finance", path, title: c.title, lead: c.lead, roles: corePotReadRoles });
  if (context.status === "blocked") return context.view;
  const bookId = z.string().uuid().safeParse(query.caisse);
  const result = await loadAdminCorePotWorkspace(context.access.client, bookId.success ? bookId.data : null);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/${path}` }));
  const status = typeof query.resultat === "string" && /^[A-Z][A-Z0-9_]{2,40}$/u.test(query.resultat) ? query.resultat : null;
  const added = count(query.n), failed = count(query.echecs);
  return context.wrap(<div className="client-page">
    {result.status === "error"
      ? <WorkspaceEmpty Icon={CircleAlert} title={c.loadFailed} detail={c.results[result.reason]}/>
      : <CorePotScreen locale={locale} data={result.value} result={status} counts={added !== null && failed !== null ? { added, failed } : null} />}
    <Link href={`/${locale}/administration/finance`} className="client-ghost-link justify-self-start">{c.backFinance}</Link>
  </div>);
}
