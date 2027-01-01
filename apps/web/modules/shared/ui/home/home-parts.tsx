import Image from "next/image";
import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight, Check, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";

/** Building blocks shared by the client, provider, franchise and admin homes. Styles: client-home-overview.css. */

export type HomeTone = "violet" | "coral" | "peach" | "mint";

export function HomeGo() {
  return <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />;
}

export function HomeIcon({ Icon, tone }: { Icon: LucideIcon; tone: HomeTone }) {
  return <span className="client-ov-icon" data-tone={tone} aria-hidden><Icon className="size-5" /></span>;
}

export function HomeCard({ id, title, lead, aside, className, children }: { id: string; title: string; lead?: string | undefined; aside?: ReactNode; className: string; children: ReactNode }) {
  return (
    <section id={id} className={`client-card ${className}`} aria-labelledby={`${id}-title`}>
      <header>
        <h2 id={`${id}-title`}>{title}</h2>
        {aside}
        {lead ? <p>{lead}</p> : null}
      </header>
      {children}
    </section>
  );
}

/** Page title with the one main action of the day and the reason for it. */
export function HomeHello({ title, lead, tip, action }: { title: string; lead: string; tip?: string | null; action?: { label: string; href: string } | null }) {
  return (
    <header className="client-ov-hello">
      <div>
        <h1>{title}</h1>
        <p>{lead}</p>
      </div>
      {tip ? <p className="client-ov-tip" role="status">{tip}</p> : null}
      {action ? <HashAwareLink href={action.href} className="client-need-cta">{action.label}<HomeGo /></HashAwareLink> : null}
    </header>
  );
}

export type HomeActionTile = { id: string; tone: HomeTone; Icon: LucideIcon; badge: string; title: string; detail: string; note?: string | null; href: string };

/** What to do now: one tile per action, the whole tile is the link. */
export function HomeActionTiles({ tiles }: { tiles: readonly HomeActionTile[] }) {
  return (
    <ul className="client-ov-actions">
      {tiles.map(({ id, tone, Icon, badge, title, detail, note, href }) => (
        <li key={id}>
          <Link href={href}>
            <span className="client-ov-actions-top"><HomeIcon Icon={Icon} tone={tone} /><span className="client-ov-badge" data-tone={tone}>{badge}</span></span>
            <strong>{title}</strong>
            <span>{detail}</span>
            {note ? <small>{note}</small> : null}
            <HomeGo />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export type HomeJourneyStep = { id: string; state: "done" | "current" | "upcoming"; Icon: LucideIcon; label: string; detail: string; href: string };

/** Numbered path from the first step to the last; the state is written, never carried by colour alone. */
export function HomeJourney({ label, stateLabels, steps }: { label: string; stateLabels: Record<HomeJourneyStep["state"], string>; steps: readonly HomeJourneyStep[] }) {
  return (
    <ol className="client-ov-journey" aria-label={label}>
      {steps.map(({ id, state, Icon, label: name, detail, href }) => (
        <li key={id} data-state={state} aria-current={state === "current" ? "step" : undefined}>
          <Link href={href}>
            <span aria-hidden>{state === "done" ? <Check className="size-4" /> : <Icon className="size-4" />}</span>
            <strong>{name}</strong>
            <small>{detail}</small>
            <span className="sr-only">({stateLabels[state]})</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export type HomeRow = { id: string; tone: HomeTone; Icon: LucideIcon; title: string; detail?: string | null; badge?: string | null; href: string; extra?: ReactNode };

export function HomeRows({ rows }: { rows: readonly HomeRow[] }) {
  return (
    <ul className="client-ov-rows">
      {rows.map(({ id, tone, Icon, title, detail, badge, href, extra }) => (
        <li key={id}>
          <HashAwareLink href={href}>
            <HomeIcon Icon={Icon} tone={tone} />
            <span><strong>{title}</strong>{detail ? <small>{detail}</small> : null}</span>
            {badge ? <span className="client-ov-badge" data-tone={tone}>{badge}</span> : null}
            <HomeGo />
          </HashAwareLink>
          {extra}
        </li>
      ))}
    </ul>
  );
}

export type HomeStatTile = { id: string; tone: HomeTone; Icon: LucideIcon; value: string; label: string; note?: string | null; href: string };

/** Clickable figures, with the shared photo when the row has room for it. */
export function HomeStatTiles({ title, tiles, photo }: { title: string; tiles: readonly HomeStatTile[]; photo?: string }) {
  return (
    <section className="client-ov-tiles" aria-label={title}>
      <h2 className="sr-only">{title}</h2>
      {tiles.map(({ id, tone, Icon, value, label, note, href }) => (
        <Link key={id} href={href} className="client-card client-ov-tile client-ov-stat">
          <HomeIcon Icon={Icon} tone={tone} />
          <span><strong>{value}</strong><span>{label}</span>{note ? <small>{note}</small> : null}</span>
          <HomeGo />
        </Link>
      ))}
      {photo ? <HomePhoto caption={photo} /> : null}
    </section>
  );
}

export function HomePhoto({ caption }: { caption: string }) {
  return (
    <figure className="client-ov-photo">
      <Image src="/home-v2/hero-collaboration.png" alt="" fill sizes="(max-width: 960px) 100vw, 360px" />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const RING = 2 * Math.PI * 52;

/** One share of a whole, written in the middle of the ring. */
export function HomeScoreRing({ percent, value, unit }: { percent: number; value: string; unit: string }) {
  const arc = (Math.min(100, Math.max(0, percent)) / 100) * RING;
  return (
    <div className="client-ov-ring-figure">
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle cx="64" cy="64" r="52" className="client-ov-ring-track" />
        {arc > 0 ? <circle cx="64" cy="64" r="52" data-series="requests" strokeDasharray={`${arc} ${RING}`} transform="rotate(-90 64 64)" /> : null}
      </svg>
      <p><strong>{value}</strong><span>{unit}</span></p>
    </div>
  );
}
