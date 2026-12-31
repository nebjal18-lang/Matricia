import type { ReactNode } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { CircleAlert,Inbox,ListChecks,type LucideIcon } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

export type ReviewQueueCopy = {
  figure: string; listTitle: string; listLead: string;
  emptyTitle: string; emptyLead: string; steps: readonly string[];
  links: readonly { href: string; label: string }[];
};

/**
 * A page that only shows files waiting for a decision: how many there are, the files, or — when there are none —
 * how one gets here and where to go meanwhile.
 */
export function AdminReviewQueue({ locale, Icon, copy, total, page, hasNext, href, failedPath, cards = false, children }: {
  locale: Locale; Icon: LucideIcon; copy: ReviewQueueCopy; /** Leave out when the source does not count: no figure rather than a partial one. */ total?: ReactNode; page: number; hasNext: boolean; href: (page: number) => string;
  /** Set when the list could not be read: the page to open again. */
  failedPath?: string | undefined; /** The children are `<li>` cards laid side by side. */ cards?: boolean; children: readonly ReactNode[];
}) {
  const ar = locale === "ar";
  if (failedPath) {
    return (
      <WorkspaceEmpty Icon={CircleAlert} title={ar ? "لم يتم تحميل القائمة" : "La liste ne s’est pas chargée"} detail={ar ? "قد لا يسمح دوركم بهذه الصفحة، أو أن الخدمة متوقفة مؤقتاً. لم يتغير أي شيء." : "Votre rôle n’ouvre peut-être pas cette page, ou le service est momentanément arrêté. Rien n’a été modifié."}>
        <Link className="admin-primary-cta" href={failedPath}>{ar ? "إعادة المحاولة" : "Réessayer"}</Link>
      </WorkspaceEmpty>
    );
  }
  return (
    <>
      {total === undefined ? null : <WorkspaceFigures title={copy.figure} items={[{ id: "total", label: copy.figure, value: total, tone: "violet", Icon }]} />}
      {children.length === 0 ? (
        <>
          <WorkspaceEmpty Icon={Inbox} title={copy.emptyTitle} detail={copy.emptyLead}>
            {copy.links.map((link, index) => <Link key={link.href} className={index === 0 ? "admin-primary-cta" : "admin-soft-cta"} href={link.href}>{link.label}</Link>)}
          </WorkspaceEmpty>
          <section className="client-card" aria-labelledby="review-queue-steps">
            <WorkspaceHeading id="review-queue-steps" Icon={ListChecks} tone="mint" title={ar ? "كيف يصل ملف إلى هنا" : "Comment un dossier arrive ici"} />
            <ol className="ws-steps">{copy.steps.map((step) => <li key={step}>{step}</li>)}</ol>
          </section>
        </>
      ) : (
        <section aria-labelledby="review-queue-list" className="client-card">
          <WorkspaceHeading id="review-queue-list" Icon={Icon} title={copy.listTitle} detail={copy.listLead} />
          {cards ? <ul className="ws-cards">{children}</ul> : children}
        </section>
      )}
      {page > 1 || hasNext ? (
        <nav className="workspace-pager" aria-label={ar ? "صفحات القائمة" : "Pages de la liste"}>
          {page > 1 ? <Link className="client-soft-link" rel="prev" href={href(page - 1)}>{ar ? "السابق" : "Précédent"}</Link> : null}
          {hasNext ? <Link className="client-soft-link" rel="next" href={href(page + 1)}>{ar ? "التالي" : "Suivant"}</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
