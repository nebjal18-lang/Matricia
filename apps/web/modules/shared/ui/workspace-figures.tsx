import Link from "@/modules/shared/ui/intent-link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ArrowRight,ChevronDown } from "lucide-react";
import { accord } from "@/modules/shared/lib/format/accord";

export type WorkspaceTone = "violet" | "coral" | "peach" | "mint";

export type WorkspaceFigure = {
  id: string;
  label: string;
  value: ReactNode;
  note?: string | undefined;
  tone: WorkspaceTone;
  Icon: LucideIcon;
  /** Omit when no screen answers the question the figure raises. */
  href?: string | undefined;
};

/** Key figures at the top of a page, with the look of the reference homes. Styles: workspace-standard.css. */
export function WorkspaceFigures({ title, items }: { title: string; items: readonly WorkspaceFigure[] }) {
  if (items.length === 0) return null;
  return (
    <section className="ws-figures" aria-label={title} data-count={items.length}>
      {items.map(({ id, label, value, note, tone, Icon, href }) => {
        const body = (
          <>
            <span className="ws-icon" data-tone={tone} aria-hidden><Icon className="size-5" /></span>
            <span className="ws-figure__text"><strong data-text={typeof value === "string" && value.length > 12 ? "true" : undefined}>{value}</strong><span>{label}</span>{note ? <small>{accord(note)}</small> : null}</span>
            {href ? <ArrowRight aria-hidden className="ws-figure__go size-4 rtl:rotate-180" /> : null}
          </>
        );
        return href
          ? <Link key={id} href={href} className="client-card ws-figure">{body}</Link>
          : <div key={id} className="client-card ws-figure">{body}</div>;
      })}
    </section>
  );
}

/** Nothing to show yet: says why, and what to do next. */
export function WorkspaceEmpty({ Icon, title, detail, children }: { Icon: LucideIcon; title: string; detail?: string | undefined; children?: ReactNode }) {
  return (
    <section className="client-card ws-empty">
      <span className="ws-icon" data-tone="violet" aria-hidden><Icon className="size-5" /></span>
      <div>
        <p className="ws-empty__title">{title}</p>
        {detail ? <p>{accord(detail)}</p> : null}
        {children ? <div className="ws-empty__actions">{children}</div> : null}
      </div>
    </section>
  );
}

/** A form or a detail opened on demand: the page shows its content first, the action stays one click away. */
export function WorkspaceDisclosure({ id, Icon, title, detail, tone = "violet", open, className, children }: { id?: string | undefined; Icon: LucideIcon; title: string; detail?: string | undefined; tone?: WorkspaceTone; open?: boolean | undefined; className?: string | undefined; children: ReactNode }) {
  return (
    <details id={id} className={className ? `client-card ws-disclosure ${className}` : "client-card ws-disclosure"} open={open}>
      <summary>
        <span className="ws-icon" data-tone={tone} aria-hidden><Icon className="size-5" /></span>
        <span className="ws-disclosure__text"><strong>{title}</strong>{detail ? <small>{accord(detail)}</small> : null}</span>
        <ChevronDown aria-hidden className="ws-disclosure__mark size-5" />
      </summary>
      <div className="ws-disclosure__body">{children}</div>
    </details>
  );
}

/** Title of a card, with its icon and one line saying what the reader finds in it. */
export function WorkspaceHeading({ id, Icon, title, detail, tone = "violet", children }: { id: string; Icon: LucideIcon; title: string; detail?: string | undefined; tone?: WorkspaceTone; children?: ReactNode }) {
  return (
    <header className="ws-heading">
      <span className="ws-icon" data-tone={tone} aria-hidden><Icon className="size-5" /></span>
      <div className="ws-heading__text"><h2 id={id}>{title}</h2>{detail ? <p>{accord(detail)}</p> : null}</div>
      {children ? <div className="ws-heading__actions">{children}</div> : null}
    </header>
  );
}
