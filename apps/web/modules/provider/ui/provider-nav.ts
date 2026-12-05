import { withDashboardWorkspaceHint } from "@/modules/shared/lib/auth/workspace-navigation";
import {
  Building2,
  FileText,
  FolderKanban,
  Home,
  Landmark,
  Megaphone,
  MessageSquare,
  ShieldCheck,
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
  | "messages"
  | "modeClient"
  | "company"
  | "settings";

/** Menu-level key: the nine entries of the provider menu. */
export type ProviderSectionKey =
  | "home"
  | "opportunities"
  | "missions"
  | "billing"
  | "documents"
  | "messages"
  | "profile"
  | "marketing"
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
  documents: "documents",
  messages: "messages",
  qualify: "profile",
  questionnaires: "profile",
  services: "profile",
  reputation: "profile",
  marketing: "marketing",
  company: "company",
  settings: "company",
  modeClient: "company",
  purchases: "company",
};

const labels = {
  fr: {
    home: "Accueil",
    opportunities: "Opportunités",
    missions: "Missions",
    billing: "Facturation",
    documents: "Documents",
    messages: "Messages",
    profile: "Mon profil professionnel",
    marketing: "Marketing",
    company: "Mon entreprise",
    tabs: {
      consult: "Consultations",
      quotes: "Mes devis",
      missions: "Missions et livrables",
      contracts: "Contrats et avenants",
      planning: "Planning",
      disputes: "Litiges",
      qualify: "Qualification",
      services: "Services et capacité",
      certifications: "Certifications",
      identity: "Identité juridique",
      reputation: "Réputation",
      company: "Équipe et sécurité",
      settings: "Préférences et notifications",
      partner: "Contrat partenaire",
      modeClient: "Acheter des services",
    },
  },
  ar: {
    home: "الرئيسية",
    opportunities: "الفرص",
    missions: "المهام",
    billing: "الفوترة",
    documents: "المستندات",
    messages: "الرسائل",
    profile: "ملفي المهني",
    marketing: "التسويق",
    company: "مؤسستي",
    tabs: {
      consult: "الاستشارات",
      quotes: "عروضي",
      missions: "المهام والتسليمات",
      contracts: "العقود والملاحق",
      planning: "التخطيط",
      disputes: "النزاعات",
      qualify: "التأهيل",
      services: "الخدمات والقدرة",
      certifications: "الشهادات",
      identity: "الهوية القانونية",
      reputation: "السمعة",
      company: "الفريق والأمان",
      settings: "التفضيلات والإشعارات",
      partner: "عقد الشراكة",
      modeClient: "شراء خدمات",
    },
  },
} as const;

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
    { key: "documents", href: href("documents"), label: l.documents, icon: FileText },
    { key: "messages", href: href("messages"), label: l.messages, icon: MessageSquare },
    { key: "profile", href: href("qualify"), label: l.profile, icon: ShieldCheck },
    { key: "marketing", href: href("marketing"), label: l.marketing, icon: Megaphone },
    { key: "company", href: href("company"), label: l.company, icon: Building2 },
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
    case "profile":
      return { label: l.profile, tabs: [
        { path: "sous-traitant/qualification", href: p("qualification"), label: t.qualify },
        { path: "sous-traitant/services", href: p("services"), label: t.services },
        { path: "sous-traitant/qualification/certifications", href: p("qualification/certifications"), label: t.certifications },
        { path: "sous-traitant/identite", href: p("identite"), label: t.identity },
        { path: "sous-traitant/reputation", href: p("reputation"), label: t.reputation },
      ] };
    case "company":
      return { label: l.company, tabs: [
        { path: "sous-traitant/entreprise", href: p("entreprise"), label: t.company },
        { path: "sous-traitant/parametres", href: p("parametres"), label: t.settings },
        { path: "sous-traitant/entreprise/contrat", href: p("entreprise/contrat"), label: t.partner },
        { path: "sous-traitant/mode-client", href: p("mode-client"), label: t.modeClient },
      ] };
    default:
      return { label: "", tabs: [] };
  }
}

/** Picks the tab of the rendered page: exact path first, then the page's own route. */
export function currentProviderTabPath(tabs: readonly ProviderSectionTab[], active: ProviderNavKey, currentPath: string | undefined): string | null {
  const bare = (currentPath ?? "").split(/[?#]/)[0]?.replace(/^\/(fr|ar)\//, "") ?? "";
  const byPath = [...tabs].sort((a, b) => b.path.length - a.path.length).find((tab) => bare === tab.path || bare.startsWith(`${tab.path}/`));
  if (byPath) return byPath.path;
  return tabs.find((tab) => tab.path === pagePath[active])?.path ?? null;
}
