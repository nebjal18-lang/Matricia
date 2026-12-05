/**
 * Former provider URLs merged by the provider space restructuring
 * (PROVIDER_SPACE_CONTENT_ANALYSIS_2026-12-04 §3.1). Every former URL keeps
 * working: it redirects to the screen that now holds its content.
 */
type LegacyTarget = { path: string; hash?: string; keep: readonly string[] };

const legacy: Record<string, LegacyTarget> = {
  questionnaires: { path: "qualification", hash: "questionnaire", keep: ["organizationId", "session"] },
  achats: { path: "mode-client", keep: ["organizationId"] },
  "litiges/nouveau": { path: "litiges", keep: ["organizationId"] },
};

export function providerLegacyRedirect(
  locale: "fr" | "ar",
  subPath: string,
  searchParams: Readonly<Record<string, string | string[] | undefined>>,
): string | null {
  const key = subPath.replace(/^\/+|\/+$/g, "");
  const target = legacy[key];
  if (!target) return null;
  const params = new URLSearchParams();
  for (const name of target.keep) {
    const value = searchParams[name];
    const single = Array.isArray(value) ? value[0] : value;
    if (single) params.set(name, single);
  }
  const query = params.toString();
  return `/${locale}/sous-traitant/${target.path}${query ? `?${query}` : ""}${target.hash ? `#${target.hash}` : ""}`;
}
