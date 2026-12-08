import type { EvaluationResult } from "@matricia/prediagnostic-engine";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { PrediagnosticServiceLabel } from "./evaluate";

type Result = Extract<EvaluationResult, { kind: "result" }>;

const maxNeedLength = 500;

/**
 * Passage from the prediagnostic result to `/besoin`: the first detected need gives the library and, when it
 * is clear, the service; the request is prefilled with the detected needs. Only catalogue codes and labels
 * go in the URL, never personal data.
 */
export function buildPrediagnosticHandoff(
  locale: Locale,
  result: Result,
  services: Readonly<Record<string, PrediagnosticServiceLabel>>,
): { href: string; need: string; library: string | null; serviceCode: string | null } {
  const params = new URLSearchParams({ source: "diagnostic" });
  const needs = result.needs.map((need) => ({ need, label: services[need.service] })).filter((entry): entry is { need: Result["needs"][number]; label: PrediagnosticServiceLabel } => Boolean(entry.label));
  const first = needs[0];
  if (!first) return { href: `/${locale}/besoin?${params.toString()}`, need: "", library: null, serviceCode: null };
  const names = needs.map((entry) => entry.label.name);
  const need = (locale === "ar"
    ? `الاحتياجات التي حددها التشخيص الأولي: ${names.join("؛ ")}.`
    : `Besoins détectés par le prédiagnostic : ${names.join(" ; ")}.`).slice(0, maxNeedLength);
  const serviceCode = first.need.level === "NET" ? first.label.code : null;
  params.set("library", first.label.library);
  if (serviceCode) params.set("serviceCode", serviceCode);
  params.set("q", need);
  return { href: `/${locale}/besoin?${params.toString()}`, need, library: first.label.library, serviceCode };
}
