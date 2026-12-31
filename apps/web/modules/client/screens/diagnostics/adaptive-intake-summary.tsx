import Link from "@/modules/shared/ui/intent-link";
import { getDiagnosticDomainCopy } from "@/modules/public/data/journey/diagnostic-domain-copy";
import { isSpecificDomain } from "@/modules/public/data/journey/diagnostic-domains";
import { getAdaptivePrediagnosticCopy } from "@/modules/public/data/prediagnostic/copy";
import { buildPrediagnosticHandoff } from "@/modules/public/data/prediagnostic/handoff";
import { prediagnosticServiceLabel } from "@/modules/public/data/prediagnostic/service-names";
import type { PrediagnosticServiceLabel } from "@/modules/public/data/prediagnostic/evaluate";

type SavedNeed = { service: string; level: "NET" | "PROBABLE"; urgent: boolean };

function savedNeeds(value: unknown): SavedNeed[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (!item || typeof item !== "object") return [];
    const { service, level, urgent } = item as Record<string, unknown>;
    return typeof service === "string" && (level === "NET" || level === "PROBABLE") ? [{ service, level, urgent: urgent === true }] : [];
  });
}

function count(value: unknown, key: string): number {
  if (!value || typeof value !== "object") return 0;
  const list = (value as Record<string, unknown>)[key];
  return Array.isArray(list) ? list.length : 0;
}

/** Saved adaptive prediagnostic (PUBLIC_INTAKE_V3): needs named as the client saw them, and a way to act on them. */
export function AdaptiveIntakeSummary({ locale, domain, priorities, result }: { locale: "fr" | "ar"; domain: string | null | undefined; priorities: unknown; result: unknown }) {
  const domains = getDiagnosticDomainCopy(locale);
  const copy = getAdaptivePrediagnosticCopy(locale);
  const needs = savedNeeds(priorities);
  const services: Record<string, PrediagnosticServiceLabel> = {};
  for (const need of needs) {
    const label = prediagnosticServiceLabel(need.service, locale);
    if (label) services[need.service] = label;
  }
  const shown = needs.filter((need) => services[need.service]);
  const toVerify = count(result, "to_verify");
  const handoff = buildPrediagnosticHandoff(locale, {
    kind: "result",
    domain: isSpecificDomain(domain) ? domain : "general",
    needs: shown.map((need) => ({ ...need, score: 0, evidence: [] })),
    related: [],
    toVerify: [],
    otherDomains: [],
    rulesVersion: 1,
  }, services);
  return (
    <div data-adaptive-intake>
      <p className="text-sm font-medium">{isSpecificDomain(domain) ? domains.domains[domain][0] : copy.generalShort}</p>
      {shown.length ? (
        <ul className="mt-2 grid gap-2">
          {shown.map((need) => (
            <li key={need.service} className="rounded-xl border p-3 text-sm" data-service={need.service}>
              <strong>{services[need.service]!.name}</strong>
              <p className="text-muted-foreground">
                {need.level === "NET" ? copy.result.net : copy.result.probable}
                {need.urgent ? ` · ${copy.result.urgent}` : ""}
              </p>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm text-muted-foreground">{copy.result.emptyTitle}</p>}
      {toVerify ? <p className="mt-2 text-sm text-muted-foreground">{copy.result.toVerifyTitle} : {toVerify}</p> : null}
      {shown.length ? <Link className="mt-3 inline-block text-sm font-medium underline underline-offset-4" href={handoff.href}>{copy.result.request}</Link> : null}
    </div>
  );
}
