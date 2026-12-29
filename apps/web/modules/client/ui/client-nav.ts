import {
  Building2,
  ClipboardList,
  FileText,
  FolderKanban,
  Gift,
  Home,
  Landmark,
  LifeBuoy,
  MessageSquare,
  Star,
  Wallet,
} from "lucide-react";
import type { ComponentType } from "react";
import { clientDashboardCopy } from "@/modules/client/data/home/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { isLaunchFeatureOpen, type LaunchFeature } from "@/modules/shared/lib/launch-features";

export type ClientNavKey =
  | "home"
  | "needs"
  | "requests"
  | "missions"
  | "documents"
  | "messages"
  | "finance"
  | "rewards"
  | "company"
  | "actions"
  | "contracts"
  | "disputes"
  | "portfolio"
  | "credits"
  | "memberBoxes"
  | "volume"
  | "subscription"
  | "favorites";

export type ClientNavItem = {
  key: ClientNavKey;
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  badge?: boolean;
  group: "primary" | "utility" | "section";
};

export type ClientSectionTab = { key: ClientNavKey; href: string; label: string };

/** The 8 top-level entries of the client menu, as in the Design Authority mockup (00-accueil-client.png). Help & disputes sit under "Plus" and in each project. */
export const CLIENT_PRIMARY_NAV_KEYS = [
  "home",
  "needs",
  "requests",
  "missions",
  "documents",
  "messages",
  "finance",
  "company",
] as const satisfies readonly ClientNavKey[];

/** Pages reached through a section tab or the home inbox, mapped to their menu entry. */
const PARENT_ENTRY: Partial<Record<ClientNavKey, ClientNavKey>> = {
  actions: "home",
  contracts: "missions",
  portfolio: "missions",
  subscription: "finance",
  credits: "finance",
  memberBoxes: "finance",
  volume: "finance",
};

/** Section tabs: Projets (missions, contrats, sites) and Finances (factures, abonnement, crédits & Box, achats groupés). */
const SECTION_TABS: Partial<Record<ClientNavKey, readonly ClientNavKey[]>> = {
  missions: ["missions", "contracts", "portfolio"],
  finance: ["finance", "subscription", "credits", "volume"],
};

/** Entrées gelées au lancement (MATRICIA_OPEN_FEATURES) : absentes du menu, des onglets et du changement de langue. */
const NAV_FEATURE: Partial<Record<ClientNavKey, LaunchFeature>> = {
  credits: "CREDITS",
  memberBoxes: "CREDITS",
  rewards: "REWARDS",
  favorites: "FAVORITES",
};
type FeatureEnv = Record<string, string | undefined>;
export function isClientNavKeyOpen(key: ClientNavKey, env: FeatureEnv = process.env): boolean {
  const feature = NAV_FEATURE[key];
  return feature === undefined || isLaunchFeatureOpen(feature, env);
}
export function clientNavEntryFor(active: ClientNavKey | undefined): ClientNavKey | undefined {
  if (!active) return undefined;
  return PARENT_ENTRY[active] ?? active;
}

function paths(locale: Locale): Record<ClientNavKey, string> {
  return {
    home: `/${locale}/tableau-de-bord`,
    needs: `/${locale}/client/diagnostics`,
    requests: `/${locale}/client/demandes`,
    missions: `/${locale}/client/missions`,
    documents: `/${locale}/client/documents`,
    messages: `/${locale}/messagerie`,
    finance: `/${locale}/client/finances`,
    rewards: `/${locale}/client/recompenses`,
    company: `/${locale}/organisation`,
    actions: `/${locale}/tableau-de-bord`,
    contracts: `/${locale}/client/contrats`,
    disputes: `/${locale}/client/litiges`,
    portfolio: `/${locale}/client/portefeuille`,
    credits: `/${locale}/client/credits`,
    memberBoxes: `/${locale}/client/boxes/mon-enveloppe`,
    volume: `/${locale}/client/achats-groupes`,
    subscription: `/${locale}/client/abonnement`,
    favorites: `/${locale}/client/favoris`,
  };
}

function labels(locale: Locale): Record<ClientNavKey, string> {
  const c = clientDashboardCopy[locale];
  return {
    home: c.navHome,
    needs: c.navNeeds,
    requests: c.navRequests,
    missions: c.navMissions,
    documents: c.navDocuments,
    messages: c.navMessages,
    finance: c.navFinance,
    rewards: c.navRewards,
    company: c.navCompany,
    actions: c.navActions,
    contracts: c.navContracts,
    disputes: c.navDisputes,
    portfolio: c.navPortfolio,
    credits: c.navCredits,
    memberBoxes: c.navMemberBox,
    volume: c.navVolume,
    subscription: c.navSubscription,
    favorites: c.navFavorites,
  };
}

const ICONS: Partial<Record<ClientNavKey, ComponentType<{ className?: string }>>> = {
  home: Home,
  needs: ClipboardList,
  requests: FolderKanban,
  missions: Landmark,
  documents: FileText,
  messages: MessageSquare,
  finance: Wallet,
  company: Building2,
  disputes: LifeBuoy,
  rewards: Gift,
  favorites: Star,
};

function item(locale: Locale, q: string, key: ClientNavKey, group: ClientNavItem["group"], badge?: boolean): ClientNavItem {
  return { key, href: `${paths(locale)[key]}${q}`, label: labels(locale)[key], icon: ICONS[key] ?? FileText, group, ...(badge ? { badge } : {}) };
}

export function buildClientPrimaryNav(input: {
  locale: Locale;
  selectedQuery: string;
  messagesUnread?: boolean;
  env?: FeatureEnv;
}): ClientNavItem[] {
  return CLIENT_PRIMARY_NAV_KEYS.map((key) =>
    item(input.locale, input.selectedQuery, key, "primary", key === "messages" ? input.messagesUnread : undefined),
  );
}

/** "Plus": secondary pages that are not part of a daily workflow. */
export function buildClientUtilityNav(input: { locale: Locale; selectedQuery: string; env?: FeatureEnv }): ClientNavItem[] {
  return (["disputes", "rewards", "favorites"] as const)
    .filter((key) => isClientNavKeyOpen(key, input.env))
    .map((key) => item(input.locale, input.selectedQuery, key, "utility"));
}

/** Tabs shown under the page header when the active page belongs to a merged section. */
export function buildClientSectionTabs(input: { locale: Locale; selectedQuery: string; active?: ClientNavKey; env?: FeatureEnv }): ClientSectionTab[] {
  const entry = clientNavEntryFor(input.active);
  const keys = (entry ? SECTION_TABS[entry] : undefined)?.filter((key) => isClientNavKeyOpen(key, input.env));
  if (!keys) return [];
  const c = clientDashboardCopy[input.locale];
  const tabLabel = (key: ClientNavKey) => key === "finance" ? c.navInvoices : key === "missions" ? c.navMissionsTab : labels(input.locale)[key];
  return keys.map((key) => ({ key, href: `${paths(input.locale)[key]}${input.selectedQuery}`, label: tabLabel(key) }));
}

/** Tab that should be marked current: Mon enveloppe Box lives under "Crédits & Box". */
export function clientSectionTabFor(active: ClientNavKey | undefined): ClientNavKey | undefined {
  return active === "memberBoxes" ? "credits" : active;
}

/** Every client destination (menu, "Plus" and section tabs), used for language switching. */
export function buildClientNav(input: {
  locale: Locale;
  selectedQuery: string;
  messagesUnread?: boolean;
  env?: FeatureEnv;
}): ClientNavItem[] {
  const listed = [...buildClientPrimaryNav(input), ...buildClientUtilityNav(input)];
  const listedKeys = new Set(listed.map((entry) => entry.key));
  const sections = (Object.keys(paths(input.locale)) as ClientNavKey[])
    .filter((key) => !listedKeys.has(key) && key !== "actions" && isClientNavKeyOpen(key, input.env))
    .map((key) => item(input.locale, input.selectedQuery, key, "section"));
  return [...listed, ...sections];
}
