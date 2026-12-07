import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { loadProviderSnapshotOnce } from "@/modules/provider/data/home/cached-snapshot";
import { buildSectionAdvice, type ProviderAdviceSection, type ProviderSectionFacts } from "@/modules/provider/data/home/section-advice";
import { ProviderHomeAdvice } from "./home-sections";

/** Reads the provider snapshot and shows the advice that applies to one section; renders nothing otherwise. */
export async function ProviderSectionAdvice({ section, locale, organizationId, query }: {
  section: ProviderAdviceSection;
  locale: Locale;
  organizationId: string | null;
  query: string;
}) {
  if (!organizationId) return null;
  const snapshot = await loadProviderSnapshotOnce(organizationId, locale);
  if (snapshot.status !== "success") return null;
  const facts: ProviderSectionFacts = {
    deliverablesDue: snapshot.counts.deliverablesDue,
    activeMissions: snapshot.counts.activeMissions,
    consultationsDue: snapshot.counts.consultationsDue,
    invoicesOutstanding: snapshot.counts.invoicesOutstanding,
    clientBillableNow: snapshot.clientReceivables?.billableNow ?? null,
    matriciaOverdue: snapshot.advice?.matriciaOverdue ?? null,
    documentsExpired: snapshot.advice?.documentsExpired ?? null,
    documentsExpiringSoon: snapshot.advice?.documentsExpiringSoon ?? null,
    qualificationNextStep: snapshot.qualification?.nextStep ?? null,
  };
  return <ProviderHomeAdvice locale={locale} advice={buildSectionAdvice(section, facts, locale, query)} />;
}
