import { cache } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { loadProviderHomeSnapshot } from "./repository";

/** One snapshot read per request, shared by the page header and the section advice. */
export const loadProviderSnapshotOnce = cache((organizationId: string, locale: Locale) =>
  loadProviderHomeSnapshot({ organizationId, locale, actionItems: [], now: new Date().toISOString() }));
