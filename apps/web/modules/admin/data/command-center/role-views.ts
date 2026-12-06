import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminWorkItem } from "./model";

/**
 * Accueil par rôle (Gold Master §18) : chaque rôle voit d’abord ses dossiers.
 * Les droits restent décidés côté serveur (admin_queue_versions.required_role_codes) ;
 * ces vues ne font que trier l’affichage de ce que le serveur a déjà autorisé.
 */
export type AdminRoleView = "tout" | "finance" | "conformite" | "litiges" | "catalogue" | "support";

const VIEW_SOURCES: Record<Exclude<AdminRoleView, "tout">, readonly string[]> = {
  finance: ["FINANCE", "APPROVAL", "POOL"],
  conformite: ["DOCUMENT", "MANUAL_REVIEW", "RISK_FLAG", "EXCEPTION"],
  litiges: ["DISPUTE", "SLA_BREACH"],
  catalogue: ["CATALOG", "APPROVAL"],
  support: ["EXCEPTION", "SLA_BREACH"],
};

const ROLE_VIEW: Record<string, Exclude<AdminRoleView, "tout">> = {
  FINANCE_MANAGER: "finance",
  COMPLIANCE_MANAGER: "conformite",
  DISPUTE_MANAGER: "litiges",
  LIBRARY_MANAGER: "catalogue",
  SUPPORT_AGENT: "support",
};

const GLOBAL_ROLES = new Set(["SUPER_ADMIN", "MATRICIA_ADMIN", "READ_ONLY_AUDITOR"]);

/** Vues proposées : toutes pour un rôle global, sinon « tout » + les vues des rôles détenus. */
export function availableRoleViews(roles: Iterable<string>): AdminRoleView[] {
  const owned = [...roles];
  if (owned.some((role) => GLOBAL_ROLES.has(role))) return ["tout", "finance", "conformite", "litiges", "catalogue", "support"];
  const specific = [...new Set(owned.map((role) => ROLE_VIEW[role]).filter((view): view is Exclude<AdminRoleView, "tout"> => Boolean(view)))];
  return ["tout", ...specific];
}

/** Vue par défaut : la vue métier si l’utilisateur n’a qu’un rôle spécialisé, sinon tout. */
export function defaultRoleView(roles: Iterable<string>): AdminRoleView {
  const owned = [...roles];
  if (owned.some((role) => GLOBAL_ROLES.has(role))) return "tout";
  const specific = [...new Set(owned.map((role) => ROLE_VIEW[role]).filter(Boolean))];
  return specific.length === 1 ? (specific[0] as AdminRoleView) : "tout";
}

export function resolveRoleView(requested: string | undefined, roles: Iterable<string>): AdminRoleView {
  const allowed = availableRoleViews(roles);
  return allowed.includes(requested as AdminRoleView) ? (requested as AdminRoleView) : defaultRoleView(roles);
}

export function filterByRoleView(items: AdminWorkItem[], view: AdminRoleView): AdminWorkItem[] {
  if (view === "tout") return items;
  const sources = VIEW_SOURCES[view];
  return items.filter((item) => sources.includes(item.sourceKind));
}

export function roleViewLabel(view: AdminRoleView, locale: Locale): string {
  const fr = locale !== "ar";
  const labels: Record<AdminRoleView, [string, string]> = {
    tout: ["Tous les dossiers", "كل الملفات"],
    finance: ["Finance", "المالية"],
    conformite: ["Conformité", "الامتثال"],
    litiges: ["Litiges", "النزاعات"],
    catalogue: ["Catalogue", "الدليل"],
    support: ["Support", "الدعم"],
  };
  const [frLabel, arLabel] = labels[view];
  return fr ? frLabel : arLabel;
}

