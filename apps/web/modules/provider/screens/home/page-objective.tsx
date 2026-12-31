import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderSectionKey } from "@/modules/provider/ui/provider-nav";
import type { ProviderHomeSnapshot } from "@/modules/provider/data/home/repository";
import { loadProviderSnapshotOnce } from "@/modules/provider/data/home/cached-snapshot";
import { providerObjectiveStatus, providerRestriction, type ProviderObjectiveFacts, type ProviderObjectiveStatus } from "@/modules/provider/data/home/page-objective";

export function objectiveFacts(snapshot: Extract<ProviderHomeSnapshot, { status: "success" }>): ProviderObjectiveFacts {
  return {
    profileStatus: snapshot.profileStatus ?? null,
    qualification: snapshot.qualification ?? null,
    consultationsDue: snapshot.counts.consultationsDue,
    quotesInProgress: snapshot.counts.quotesInProgress,
    activeMissions: snapshot.counts.activeMissions,
    deliverablesDue: snapshot.counts.deliverablesDue,
    invoicesOutstanding: snapshot.counts.invoicesOutstanding,
    matriciaBalance: snapshot.matriciaBalance ?? null,
    documentsExpired: snapshot.advice?.documentsExpired ?? null,
    documentsExpiringSoon: snapshot.advice?.documentsExpiringSoon ?? null,
    regionCount: snapshot.advice?.regionCount ?? null,
    capacityStatus: snapshot.advice?.capacityStatus ?? null,
    clientReceivables: snapshot.clientReceivables ?? null,
    reviewSlaBusinessDays: snapshot.reviewSlaBusinessDays ?? null,
  };
}

/**
 * "Où vous en êtes · Prochaine action" under the page objective, plus the account
 * restriction banner. Reads real facts; renders nothing when they are unavailable.
 */
export async function ProviderObjectiveStatusBar({ section, locale, organizationId, query, override = null, restrictionOnly = false }: {
  section: ProviderSectionKey;
  locale: Locale;
  organizationId: string;
  query: string;
  override?: ProviderObjectiveStatus | null;
  /** Optional commercial pages show an account restriction, but no company progress. */
  restrictionOnly?: boolean;
}) {
  const snapshot = await loadProviderSnapshotOnce(organizationId, locale);
  if (snapshot.status !== "success") return null;
  const facts = objectiveFacts(snapshot);
  const restriction = providerRestriction(facts, locale, query);
  const status = restrictionOnly ? null : override ?? providerObjectiveStatus(section, facts, locale, query);
  const ar = locale === "ar";
  return (
    <>
      {restriction ? (
        <section role="alert" className="provider-restriction" aria-labelledby="provider-restriction-title">
          <div>
            <h2 id="provider-restriction-title">{restriction.title}</h2>
            <p>{restriction.why}</p>
          </div>
          <Link href={restriction.action.href} className="client-ghost-link">{restriction.action.label}</Link>
        </section>
      ) : null}
      {status ? (
        <div className={`provider-objective-status provider-objective-${status.tone}`} role="status">
          <p><strong>{ar ? "أين وصلتم:" : "Où vous en êtes :"}</strong> {status.status}</p>
          {status.action ? <Link href={status.action.href} className="client-ghost-link">{status.action.label}</Link> : null}
        </div>
      ) : null}
    </>
  );
}
