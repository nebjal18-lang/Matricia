import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { CircleAlert,LockKeyhole } from "lucide-react";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { loadBookOpeningContext } from "./book-opening-actions";
import { FranchiseBookOpeningForm } from "./book-opening-form";
import { bookOpeningError,bookOpeningMessages } from "./book-opening-messages";
export async function FranchiseBookOpeningPanel({ locale, franchiseId }: { locale: "fr" | "ar"; franchiseId?: string }) {
  const m = bookOpeningMessages(locale);
  const path = `/${locale}/administration/gouvernance-franchise/livres${franchiseId ? `?${new URLSearchParams({ franchiseId })}` : ""}`;
  const result = await loadBookOpeningContext(franchiseId);
  if (result.status === "error") {
    const denied = result.reason === "FORBIDDEN";
    return <WorkspaceEmpty Icon={denied ? LockKeyhole : CircleAlert} title={denied ? m.deniedTitle : m.failedTitle} detail={denied ? m.deniedHelp : bookOpeningError(result.reason, locale)}>
      {denied ? <><Link className="admin-primary-cta" href={`/${locale}/administration/utilisateurs?role=FINANCE_MANAGER`}>{m.whoCan}</Link><Link className="admin-soft-cta" href={`/${locale}/administration/finance#pnl`}>{m.seeBooks}</Link></>
        : result.reason === "MFA_REQUIRED" ? <Link className="admin-primary-cta" href={`/${locale}/securite/compte?${new URLSearchParams({ next: path })}`}>{m.mfa}</Link>
        : result.reason === "UNAUTHENTICATED" ? <Link className="admin-primary-cta" href={connexionHref(locale, { next: path })}>{m.login}</Link>
        : <Link className="admin-primary-cta" href={path}>{m.retry}</Link>}
    </WorkspaceEmpty>;
  }
  return <FranchiseBookOpeningForm locale={locale} context={result.context} keys={result.context.choices.map(() => randomUUID())} returnPath={path}/>;
}
