import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { Badge } from "@/modules/shared/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/modules/shared/ui/card";
import { PublicDiagnosticPanel, type PublicPromotion } from "./public-diagnostic-panel";
import { AdaptiveIntakeSummary } from "./adaptive-intake-summary";

import { organizationDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import { getDiagnosticDomainCopy } from "@/modules/public/data/journey/diagnostic-domain-copy";
import { domainTemplateKeys, isSpecificDomain, type DomainTemplateKey } from "@/modules/public/data/journey/diagnostic-domains";
type Intake = { id: string; organizationId: string; organizationName: string; priorities: unknown; projectionVersion?: string | null; domain?: string | null; result?: unknown; createdAt: string; promotion: PublicPromotion | null; idempotencyKey: string; organizationQuery: string };
const labels = { fr: { title: "Bilans indicatifs enregistrés", intro: "Lancez le diagnostic pour obtenir le score, les anomalies, les risques, les recommandations et les opportunités.", empty: "Aucun bilan indicatif enregistré.", status: "Indicatif", diagnosed: "Diagnostic lancé", error: "Les bilans indicatifs sont temporairement indisponibles.", organization: "Organisation", sales: "Suivi commercial", security: "Continuité numérique", verify: "Point à vérifier" }, ar: { title: "التقييمات الإرشادية المحفوظة", intro: "ابدؤوا التشخيص للحصول على النتيجة والشذوذ والمخاطر والتوصيات والفرص.", empty: "لا يوجد تقييم إرشادي محفوظ.", status: "إرشادي", diagnosed: "بدأ التشخيص", error: "التقييمات الإرشادية غير متاحة مؤقتا.", organization: "التنظيم", sales: "المتابعة التجارية", security: "الاستمرارية الرقمية", verify: "نقطة للتحقق" } } as const;

export function IndicativeIntakes({ locale, rows, failed }: { locale: "fr" | "ar"; rows: Intake[]; failed: boolean }) {
  const copy = labels[locale];
  return <section aria-labelledby="indicative-intakes"><h2 id="indicative-intakes" className="text-xl font-semibold">{copy.title}</h2><p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>{failed ? <p role="alert" className="mt-3 rounded-xl border p-4 text-destructive">{copy.error}</p> : !rows.length ? <p className="mt-3 rounded-xl border bg-card p-4">{copy.empty}</p> : <div className="mt-3 grid gap-4 sm:grid-cols-2">{rows.map((row) => <Card key={row.id}><CardHeader><div className="flex flex-wrap items-start justify-between gap-2"><CardTitle className="text-base">{organizationDisplayLabel(row.organizationName, locale)}</CardTitle><Badge variant="secondary">{row.promotion ? copy.diagnosed : copy.status}</Badge></div></CardHeader><CardContent>{row.projectionVersion === "PUBLIC_INTAKE_V3" ? <AdaptiveIntakeSummary locale={locale} domain={row.domain} priorities={row.priorities} result={row.result} /> : row.projectionVersion === "PUBLIC_INTAKE_V2" ? <DomainIntakeSummary locale={locale} domain={row.domain} priorities={row.priorities} /> : <ul className="flex flex-wrap gap-2">{priorityCodes(row.priorities).map((code) => <li key={code} className="rounded-full border px-3 py-1 text-sm">{copy[code]}</li>)}</ul>}<time className="mt-3 block text-sm text-muted-foreground" dateTime={row.createdAt}>{casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.createdAt))}</time>{row.projectionVersion === "PUBLIC_INTAKE_V2" || row.projectionVersion === "PUBLIC_INTAKE_V3" ? null : <PublicDiagnosticPanel locale={locale} intakeId={row.id} organizationQuery={row.organizationQuery} promotion={row.promotion} idempotencyKey={row.idempotencyKey} />}</CardContent></Card>)}</div>}</section>;
}
function priorityCodes(value: unknown): Array<"organization" | "sales" | "security" | "verify"> { if (!Array.isArray(value)) return []; return value.flatMap((item) => { if (!item || typeof item !== "object" || !("code" in item)) return []; const code = item.code; return code === "organization" || code === "sales" || code === "security" || code === "verify" ? [code] : []; }); }

/** Bilan par domaine (PUBLIC_INTAKE_V2) : domaine et priorités recalculées côté base, sans score ni promotion V1. */
function DomainIntakeSummary({ locale, domain, priorities }: { locale: "fr" | "ar"; domain: string | null | undefined; priorities: unknown }) {
  const copy = getDiagnosticDomainCopy(locale);
  const items = Array.isArray(priorities) ? priorities.flatMap((item: unknown) => {
    if (!item || typeof item !== "object" || !("code" in item)) return [];
    const code = (item as { code: unknown }).code;
    if (code === "verify") return [copy.verifyChain];
    return (domainTemplateKeys as readonly unknown[]).includes(code) ? [copy.chain[code as DomainTemplateKey]] : [];
  }) : [];
  return <div data-domain-intake>{isSpecificDomain(domain) ? <p className="text-sm font-medium">{copy.domains[domain][0]}</p> : null}<ul className="mt-2 grid gap-2">{items.map((chain) => <li key={chain.title} className="rounded-xl border p-3 text-sm"><strong>{chain.title}</strong><p className="text-muted-foreground">{copy.chainLabels.recommendation} : {chain.recommendation}</p></li>)}</ul>{!items.length ? <p className="text-sm text-muted-foreground">{copy.noPriority}</p> : null}</div>;
}
