import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { libraryCodes } from "@/modules/public/data/journey/diagnostic-domains";
import { canonicalizePublicNeedClassification } from "@/modules/public/data/need-intent/model";
import type { PrediagnosticServiceLabel } from "./evaluate";

/** Client-facing name of a catalogue service, looked up in every library of the public projection. */
export function prediagnosticServiceLabel(code: string, locale: Locale): PrediagnosticServiceLabel | null {
  for (const library of libraryCodes) {
    const classification = canonicalizePublicNeedClassification({ libraryCode: library, serviceCode: code }, locale);
    if (classification?.serviceCode && classification.serviceName) {
      return { code, name: classification.serviceName, library: classification.libraryCode, libraryName: classification.libraryName };
    }
  }
  return null;
}
