import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Onglets de la fiche organisation unique (plan admin, lot 2). */
export type OrganizationFicheTabId = "synthese" | "sous-traitant" | "conformite" | "utilisateurs" | "fusion";

export type OrganizationFicheTab = {
  id: OrganizationFicheTabId;
  label: string;
  href: string;
};

export type OrganizationFicheTabInput = {
  organizationId: string;
  roleCodes: readonly string[];
  complianceCaseId: string | null;
};

function withQuery(path: string, query: string, extra?: Record<string, string>) {
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  for (const [key, value] of Object.entries(extra ?? {})) params.set(key, value);
  const suffix = params.toString();
  return suffix ? `${path}?${suffix}` : path;
}

export function buildOrganizationFicheTabs(locale: Locale, query: string, input: OrganizationFicheTabInput): OrganizationFicheTab[] {
  const fr = locale !== "ar";
  const base = `/${locale}/administration`;
  const fiche = `${base}/entreprises/${input.organizationId}`;
  const roles = new Set(input.roleCodes.map((role) => role.toUpperCase()));
  const tabs: OrganizationFicheTab[] = [{ id: "synthese", label: fr ? "Fiche" : "البطاقة", href: withQuery(fiche, query) }];
  if (roles.has("PROVIDER")) {
    tabs.push({ id: "sous-traitant", label: fr ? "Sous-traitant" : "المقاول من الباطن", href: withQuery(`${base}/providers/${input.organizationId}`, query) });
  }
  if (input.complianceCaseId) {
    tabs.push({ id: "conformite", label: fr ? "Conformité" : "الامتثال", href: withQuery(`${base}/conformite-clients/${input.complianceCaseId}`, query) });
  }
  tabs.push(
    { id: "utilisateurs", label: fr ? "Comptes" : "الحسابات", href: withQuery(`${base}/utilisateurs`, query, { organizationId: input.organizationId }) },
    { id: "fusion", label: fr ? "Fusion et doublons" : "الدمج والمكررات", href: withQuery(`${base}/fusion-organisations`, "", { source: input.organizationId }) },
  );
  return tabs;
}

/** Ancienne fiche client → fiche unique de l’entreprise. */
export function legacyClientFicheRedirect(locale: Locale, organizationId: string, query: string): string {
  return withQuery(`/${locale}/administration/entreprises/${organizationId}`, query);
}
