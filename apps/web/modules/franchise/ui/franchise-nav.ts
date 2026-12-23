import { BarChart3, BookOpen, ClipboardCheck, FolderKanban, Home, Landmark, Megaphone, MessageSquare, Users, Wallet } from "lucide-react";
import type { ComponentType } from "react";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Page keys: one per franchise route rendered by the shell. */
export type FranchiseNavKey =
  | "home"
  | "library"
  | "services"
  | "questionnaires"
  | "needs"
  | "rules"
  | "validations"
  | "perimeter"
  | "network"
  | "requests"
  | "quality"
  | "performance"
  | "followups"
  | "marketing"
  | "documents"
  | "messages"
  | "governance"
  | "finance";

/** Menu sections: the 10 entries of the franchise side menu. */
export type FranchiseSectionKey =
  | "home"
  | "library"
  | "submissions"
  | "network"
  | "requests"
  | "supervision"
  | "marketing"
  | "messages"
  | "finance"
  | "mandate";

export type FranchiseNavItem = {
  key: FranchiseSectionKey;
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

export type FranchiseSectionTab = { key: FranchiseNavKey; href: string; label: string };

/** Route segment of each page, relative to `/{locale}/franchise/`. */
export const FRANCHISE_ROUTE_BY_PAGE: Record<FranchiseNavKey, string> = {
  home: "accueil",
  library: "bibliotheque",
  services: "services",
  questionnaires: "questionnaires",
  needs: "besoin",
  rules: "regles",
  validations: "validations",
  perimeter: "perimetre",
  network: "fournisseurs",
  requests: "demandes",
  quality: "qualite",
  performance: "performance",
  followups: "relances",
  marketing: "marketing",
  documents: "documents",
  messages: "messages",
  governance: "gouvernance",
  finance: "finance",
};

/** Pages grouped under each menu section; the first page is the section entry point. */
export const FRANCHISE_SECTION_PAGES: Record<FranchiseSectionKey, readonly FranchiseNavKey[]> = {
  home: ["home"],
  library: ["library", "services", "questionnaires", "needs", "rules"],
  submissions: ["validations"],
  network: ["network"],
  requests: ["requests", "followups"],
  supervision: ["quality", "performance"],
  marketing: ["marketing"],
  messages: ["messages"],
  finance: ["finance"],
  mandate: ["perimeter", "governance", "documents"],
};

const SECTION_ORDER: readonly FranchiseSectionKey[] = [
  "home",
  "library",
  "submissions",
  "network",
  "requests",
  "supervision",
  "marketing",
  "messages",
  "finance",
  "mandate",
];

const SECTION_ICONS: Record<FranchiseSectionKey, ComponentType<{ className?: string }>> = {
  home: Home,
  library: BookOpen,
  submissions: ClipboardCheck,
  network: Users,
  requests: FolderKanban,
  supervision: BarChart3,
  marketing: Megaphone,
  messages: MessageSquare,
  finance: Wallet,
  mandate: Landmark,
};

export function franchiseSectionOf(page: FranchiseNavKey): FranchiseSectionKey {
  for (const section of SECTION_ORDER) {
    if (FRANCHISE_SECTION_PAGES[section].includes(page)) return section;
  }
  return "home";
}

function pageLabel(locale: Locale, page: FranchiseNavKey): string {
  const n = libraryCopy(locale);
  const labels: Record<FranchiseNavKey, string> = {
    home: n.navHome,
    library: n.navLibraryOverview,
    services: n.navServices,
    questionnaires: n.navQuestionnaires,
    needs: n.navNeeds,
    rules: n.navRules,
    validations: n.navValidations,
    perimeter: n.navPerimeter,
    network: n.navProviders,
    requests: n.navRequests,
    quality: n.navQuality,
    performance: n.navPerformance,
    followups: n.navFollowups,
    marketing: n.navMarketing,
    documents: n.navDocuments,
    messages: n.navMessages,
    governance: n.navGovernance,
    finance: n.navFinance,
  };
  return labels[page];
}

function sectionLabel(locale: Locale, section: FranchiseSectionKey): string {
  const n = libraryCopy(locale);
  const labels: Record<FranchiseSectionKey, string> = {
    home: n.navHome,
    library: n.navLibrary,
    submissions: n.navValidations,
    network: n.navProviders,
    requests: n.navRequests,
    supervision: n.navSupervision,
    marketing: n.navMarketing,
    messages: n.navMessages,
    finance: n.navFinance,
    mandate: n.navMandate,
  };
  return labels[section];
}

/** Sections kept when the mandate is not ready: only surfaces that explain or regularize access. */
const MANDATE_PENDING_SECTIONS: readonly FranchiseSectionKey[] = ["home", "mandate"];

export function buildFranchiseNav(
  locale: Locale,
  selectedQuery: string,
  options?: { mandateReady?: boolean },
): FranchiseNavItem[] {
  const sections = options?.mandateReady === false ? SECTION_ORDER.filter((section) => MANDATE_PENDING_SECTIONS.includes(section)) : SECTION_ORDER;
  return sections.map((section) => ({
    key: section,
    href: `/${locale}/franchise/${FRANCHISE_ROUTE_BY_PAGE[FRANCHISE_SECTION_PAGES[section][0]!]}${selectedQuery}`,
    label: sectionLabel(locale, section),
    icon: SECTION_ICONS[section],
  }));
}

/** Tabs shown under the page header when the active section groups several pages. */
export function buildFranchiseSectionTabs(
  locale: Locale,
  selectedQuery: string,
  active: FranchiseNavKey,
  options?: { mandateReady?: boolean },
): FranchiseSectionTab[] {
  const section = franchiseSectionOf(active);
  const allPages = FRANCHISE_SECTION_PAGES[section];
  const pages = options?.mandateReady === false && section === "mandate" ? allPages.filter((page) => page === "perimeter" || page === "governance") : allPages;
  if (pages.length < 2) return [];
  return pages.map((page) => ({
    key: page,
    href: `/${locale}/franchise/${FRANCHISE_ROUTE_BY_PAGE[page]}${selectedQuery}`,
    label: pageLabel(locale, page),
  }));
}

/** Former franchise URLs replaced by a single canonical page. */
const LEGACY_FRANCHISE_ROUTES: Record<string, string> = {
  reseau: "fournisseurs",
};

/**
 * Canonical franchise path for a former URL (and its sub-pages), preserving the query string.
 * Returns null when the segment is not a former URL.
 */
export function franchiseLegacyRedirect(locale: Locale, segments: readonly string[], query: Record<string, string | string[] | undefined>): string | null {
  const [first, ...rest] = segments;
  const base = first ? LEGACY_FRANCHISE_ROUTES[first] : undefined;
  if (!base) return null;
  const target = [base, ...rest.map((part) => encodeURIComponent(part))].join("/");
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") params.append(key, value);
    else if (Array.isArray(value)) for (const item of value) params.append(key, item);
  }
  const search = params.toString();
  return `/${locale}/franchise/${target}${search ? `?${search}` : ""}`;
}
