import { withDashboardWorkspaceHint } from "@/modules/shared/lib/auth/workspace-navigation";
import {
  Building2,
  FolderKanban,
  Home,
  Landmark,
  Megaphone,
  MessageSquare,
  Wallet,
} from "lucide-react";
import type { ComponentType } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Page-level key: identifies the screen being rendered. */
export type ProviderNavKey =
  | "home"
  | "qualify"
  | "questionnaires"
  | "services"
  | "consult"
  | "quotes"
  | "missions"
  | "contracts"
  | "planning"
  | "documents"
  | "billing"
  | "disputes"
  | "purchases"
  | "reputation"
  | "marketing"
  | "inviteClient"
  | "messages"
  | "modeClient"
  | "company"
  | "settings";

/** Menu-level key: the seven entries of the provider menu. */
export type ProviderSectionKey =
  | "home"
  | "opportunities"
  | "missions"
  | "billing"
  | "messages"
  | "company";

export type ProviderNavItem = {
  key: ProviderSectionKey;
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

/** `path` is the route without locale or query, used to mark the current tab. */
export type ProviderSectionTab = { path: string; href: string; label: string };

const pagePath: Record<ProviderNavKey, string> = {
  home: "tableau-de-bord",
  qualify: "sous-traitant/qualification",
  questionnaires: "sous-traitant/qualification",
  services: "sous-traitant/services",
  consult: "sous-traitant/consultations",
  quotes: "sous-traitant/devis",
  missions: "sous-traitant/missions",
  contracts: "sous-traitant/contrats",
  planning: "sous-traitant/planning",
  documents: "sous-traitant/documents",
  billing: "sous-traitant/facturation",
  disputes: "sous-traitant/litiges",
  purchases: "sous-traitant/mode-client",
  reputation: "sous-traitant/reputation",
  marketing: "sous-traitant/marketing",
  inviteClient: "sous-traitant/inviter-client",
  messages: "sous-traitant/messages",
  modeClient: "sous-traitant/mode-client",
  company: "sous-traitant/entreprise",
  settings: "sous-traitant/parametres",
};

export const providerSectionOf: Record<ProviderNavKey, ProviderSectionKey> = {
  home: "home",
  consult: "opportunities",
  quotes: "opportunities",
  missions: "missions",
  contracts: "missions",
  planning: "missions",
  disputes: "missions",
  billing: "billing",
  documents: "company",
  messages: "messages",
  qualify: "company",
  questionnaires: "company",
  services: "company",
  reputation: "company",
  marketing: "company",
  inviteClient: "company",
  company: "company",
  settings: "company",
  modeClient: "company",
  purchases: "company",
};

const labels = {
  fr: {
    home: "Accueil",
    opportunities: "Demandes & devis",
    missions: "Missions",
    billing: "Facturation",
    messages: "Messages",
    company: "Mon entreprise",
    tabs: {
      consult: "Demandes reçues",
      quotes: "Mes devis",
      missions: "Missions et livrables",
      contracts: "Contrats et avenants",
      planning: "Planning",
      disputes: "Litiges",
      qualify: "Mon dossier",
      services: "Services et disponibilité",
      documents: "Documents",
      marketing: "Marketing",
      inviteClient: "Inviter mon client",
      certifications: "Certifications",
      identity: "Identité juridique",
      reputation: "Réputation",
      company: "Équipe et sécurité",
      settings: "Préférences",
      partner: "Contrat partenaire",
      modeClient: "Acheter des services",
      billingClients: "Mes encaissements",
      billingMatricia: "Ce que je dois à Matricia",
    },
  },
  ar: {
    home: "الرئيسية",
    opportunities: "الطلبات والعروض",
    missions: "المهام",
    billing: "الفوترة",
    messages: "الرسائل",
    company: "مؤسستي",
    tabs: {
      consult: "الطلبات الواردة",
      quotes: "عروضي",
      missions: "المهام والتسليمات",
      contracts: "العقود والملاحق",
      planning: "التخطيط",
      disputes: "النزاعات",
      qualify: "ملفي",
      services: "الخدمات والتوفر",
      documents: "المستندات",
      marketing: "التسويق",
      inviteClient: "دعوة عميلي",
      certifications: "الشهادات",
      identity: "الهوية القانونية",
      reputation: "السمعة",
      company: "الفريق والأمان",
      settings: "التفضيلات",
      partner: "عقد الشراكة",
      modeClient: "شراء خدمات",
      billingClients: "تحصيلاتي",
      billingMatricia: "ما أدين به لماتريسيا",
    },
  },
} as const;

const growthLabel = { fr: "Développer mon activité", ar: "تطوير نشاطي" } as const;
/** Optional commercial pages: outside the company dossier, one group of their own. */
const growthPages = ["marketing", "inviteClient", "modeClient"] as const;

export function isProviderGrowthPage(active: ProviderNavKey): boolean {
  return active === "purchases" || (growthPages as readonly ProviderNavKey[]).includes(active);
}

/** Secondary menu group, under the six main entries. */
export function buildProviderGrowthNav(locale: Locale, selectedQuery: string): { label: string; items: { key: (typeof growthPages)[number]; href: string; label: string }[] } {
  const t = labels[locale].tabs;
  return { label: growthLabel[locale], items: growthPages.map((key) => ({ key, href: providerPageHref(locale, selectedQuery, key), label: t[key] })) };
}

export function providerPageHref(locale: Locale, selectedQuery: string, key: ProviderNavKey): string {
  if (key === "home") return withDashboardWorkspaceHint(`/${locale}/tableau-de-bord${selectedQuery}`, locale, "provider");
  return `/${locale}/${pagePath[key]}${selectedQuery}`;
}

export function buildProviderNav(locale: Locale, selectedQuery: string): ProviderNavItem[] {
  const l = labels[locale];
  const href = (key: ProviderNavKey) => providerPageHref(locale, selectedQuery, key);
  return [
    { key: "home", href: href("home"), label: l.home, icon: Home },
    { key: "opportunities", href: href("consult"), label: l.opportunities, icon: FolderKanban },
    { key: "missions", href: href("missions"), label: l.missions, icon: Landmark },
    { key: "billing", href: href("billing"), label: l.billing, icon: Wallet },
    { key: "messages", href: href("messages"), label: l.messages, icon: MessageSquare },
    { key: "company", href: href("qualify"), label: l.company, icon: Building2 },
  ];
}

/**
 * Second-level tabs of the active menu entry. Replaces the former
 * "Mon espace professionnel" rail: one menu + one tab row, never three levels.
 */
export function buildProviderSectionTabs(
  locale: Locale,
  selectedQuery: string,
  active: ProviderNavKey,
): { tabs: ProviderSectionTab[]; label: string } {
  const l = labels[locale];
  const t = l.tabs;
  const q = selectedQuery;
  const p = (path: string) => `/${locale}/sous-traitant/${path}${q}`;
  const section = providerSectionOf[active];
  if (isProviderGrowthPage(active)) {
    return { label: growthLabel[locale], tabs: [
      { path: "sous-traitant/marketing", href: p("marketing"), label: t.marketing },
      { path: "sous-traitant/inviter-client", href: p("inviter-client"), label: t.inviteClient },
      { path: "sous-traitant/mode-client", href: p("mode-client"), label: t.modeClient },
    ] };
  }
  switch (section) {
    case "opportunities":
      return { label: l.opportunities, tabs: [
        { path: "sous-traitant/consultations", href: p("consultations"), label: t.consult },
        { path: "sous-traitant/devis", href: p("devis"), label: t.quotes },
      ] };
    case "missions":
      return { label: l.missions, tabs: [
        { path: "sous-traitant/missions", href: p("missions"), label: t.missions },
        { path: "sous-traitant/contrats", href: p("contrats"), label: t.contracts },
        { path: "sous-traitant/planning", href: p("planning"), label: t.planning },
        { path: "sous-traitant/litiges", href: p("litiges"), label: t.disputes },
      ] };
    case "company":
      return { label: l.company, tabs: [
        { path: "sous-traitant/qualification", href: p("qualification"), label: t.qualify },
        { path: "sous-traitant/services", href: p("services"), label: t.services },
        { path: "sous-traitant/documents", href: p("documents"), label: t.documents },
        { path: "sous-traitant/reputation", href: p("reputation"), label: t.reputation },
        { path: "sous-traitant/entreprise", href: p("entreprise"), label: t.company },
        { path: "sous-traitant/parametres", href: p("parametres"), label: t.settings },
      ] };
    case "billing":
      return { label: l.billing, tabs: [
        { path: "sous-traitant/facturation", href: p("facturation"), label: t.billingClients },
        { path: LEDGER_TAB_PATH, href: p("facturation/pre-releve"), label: t.billingMatricia },
      ] };
    default:
      return { label: "", tabs: [] };
  }
}

/** The four Matricia ledger pages (statement, invoices, schedule, commissions) share one billing tab. */
const LEDGER_PATHS = ["sous-traitant/facturation/pre-releve", "sous-traitant/facturation/factures-matricia", "sous-traitant/facturation/echeancier", "sous-traitant/facturation/commissions"];
const LEDGER_TAB_PATH = "sous-traitant/facturation/pre-releve";

/** Picks the tab of the rendered page: exact path first, then the page's own route. */
export function currentProviderTabPath(tabs: readonly ProviderSectionTab[], active: ProviderNavKey, currentPath: string | undefined): string | null {
  const bare = (currentPath ?? "").split(/[?#]/)[0]?.replace(/^\/(fr|ar)\//, "") ?? "";
  const dossier = ["sous-traitant/identite", "sous-traitant/entreprise/contrat"];
  if (LEDGER_PATHS.some((path) => bare === path || bare.startsWith(`${path}/`)) && tabs.some((tab) => tab.path === LEDGER_TAB_PATH)) return LEDGER_TAB_PATH;
  if (dossier.some((path) => bare === path || bare.startsWith(`${path}/`)) && tabs.some((tab) => tab.path === "sous-traitant/qualification")) return "sous-traitant/qualification";
  const byPath = [...tabs].sort((a, b) => b.path.length - a.path.length).find((tab) => bare === tab.path || bare.startsWith(`${tab.path}/`));
  if (byPath) return byPath.path;
  return tabs.find((tab) => tab.path === pagePath[active])?.path ?? null;
}
