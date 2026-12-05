import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Onglets de la fiche organisation unique (plan admin, lot 2). */
export type OrganizationFicheTabId = "synthese" | "client" | "sous-traitant" | "conformite" | "utilisateurs" | "fusion";

export type OrganizationFicheTab = {
  id: OrganizationFicheTabId;
  label: string;
  href: string;
  /** Vrai quand l’onglet s’affiche dans la fiche ; faux quand il ouvre l’écran spécialisé. */
  inline: boolean;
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

export function parseOrganizationFicheTab(value: string | string[] | undefined): OrganizationFicheTabId {
  const raw = typeof value === "string" ? value : "";
  return raw === "client" ? "client" : "synthese";
}

export function buildOrganizationFicheTabs(locale: Locale, query: string, input: OrganizationFicheTabInput): OrganizationFicheTab[] {
  const fr = locale !== "ar";
  const base = `/${locale}/administration`;
  const fiche = `${base}/entreprises/${input.organizationId}`;
  const roles = new Set(input.roleCodes.map((role) => role.toUpperCase()));
  const tabs: OrganizationFicheTab[] = [
    { id: "synthese", label: fr ? "Synthèse" : "ملخص", href: withQuery(fiche, query), inline: true },
  ];
  if (roles.has("CLIENT")) {
    tabs.push({ id: "client", label: fr ? "Client" : "العميل", href: withQuery(fiche, query, { onglet: "client" }), inline: true });
  }
  if (roles.has("PROVIDER")) {
    tabs.push({ id: "sous-traitant", label: fr ? "Sous-traitant" : "المقاول من الباطن", href: withQuery(`${base}/providers/${input.organizationId}`, query), inline: false });
  }
  if (input.complianceCaseId) {
    tabs.push({ id: "conformite", label: fr ? "Conformité" : "الامتثال", href: withQuery(`${base}/conformite-clients/${input.complianceCaseId}`, query), inline: false });
  }
  tabs.push(
    { id: "utilisateurs", label: fr ? "Utilisateurs" : "المستخدمون", href: withQuery(`${base}/utilisateurs`, query, { organizationId: input.organizationId }), inline: false },
    { id: "fusion", label: fr ? "Fusion et doublons" : "الدمج والمكررات", href: withQuery(`${base}/fusion-organisations`, "", { source: input.organizationId }), inline: false },
  );
  return tabs;
}

/** Ancienne fiche client → onglet Client de la fiche unique. */
export function legacyClientFicheRedirect(locale: Locale, organizationId: string, query: string): string {
  return withQuery(`/${locale}/administration/entreprises/${organizationId}`, query, { onglet: "client" });
}
