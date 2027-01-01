import { Megaphone,Palette,ShieldCheck } from "lucide-react";
import Link from "@/modules/shared/ui/intent-link";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { MarketingDashboard } from "@/modules/shared/lib/marketing-autopilot/model";
import type { MarketingBrandDefaults } from "@/modules/shared/lib/marketing-autopilot/brand-defaults-model";
import { BrandAdministration,CampaignForm,CampaignList,ConsentForm } from "@/modules/admin/screens/marketing-autopilot/marketing-panel";
import type { MarketingMessages } from "@/modules/admin/screens/marketing-autopilot/messages";

export type ProviderMarketingStep = 1 | 2 | 3;

export function parseProviderMarketingStep(value: string | undefined): ProviderMarketingStep {
  return value === "2" ? 2 : value === "3" ? 3 : 1;
}

const copy = {
  fr: {
    nav: "Étapes de votre première campagne",
    steps: ["Ma marque", "Mes autorisations", "Ma première campagne"] as const,
    leads: [
      "Votre couleur, votre ton et le lien vers lequel vos publications renvoient.",
      "Votre accord pour publier sur vos réseaux au nom de votre entreprise.",
      "Le sujet, le public et le rythme de votre campagne.",
    ] as const,
    step: (n: number) => `Étape ${n} sur 3`,
    next: "Étape suivante",
    previous: "Étape précédente",
    newCampaign: "Créer une campagne",
  },
  ar: {
    nav: "مراحل حملتكم الأولى",
    steps: ["علامتي", "موافقاتي", "حملتي الأولى"] as const,
    leads: ["لونكم ونبرتكم والرابط الذي توجه إليه منشوراتكم.", "موافقتكم على النشر في شبكاتكم باسم مؤسستكم.", "موضوع حملتكم وجمهورها ووتيرتها."] as const,
    step: (n: number) => `المرحلة ${n} من 3`,
    next: "المرحلة التالية",
    previous: "المرحلة السابقة",
    newCampaign: "إنشاء حملة",
  },
} as const;

/** Provider marketing as a 3-step assistant: brand, consents, first campaign. */
export function ProviderMarketingWizard({
  locale,
  query,
  step,
  dashboard,
  brandDefaults,
  m,
  keys,
}: {
  locale: Locale;
  query: string;
  step: ProviderMarketingStep;
  dashboard: MarketingDashboard;
  brandDefaults: MarketingBrandDefaults | null;
  m: MarketingMessages;
  keys: Record<string, string>;
}) {
  const c = copy[locale];
  const base = `/${locale}/sous-traitant/marketing`;
  const href = (target: ProviderMarketingStep) => {
    const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
    params.set("etape", String(target));
    return `${base}?${params.toString()}#assistant`;
  };
  return (
    <div className="client-stack">
      {dashboard.campaigns.length > 0 ? (
        <div className="client-card">
          <CampaignList dashboard={dashboard} locale={locale} m={m} />
        </div>
      ) : null}
      <section id="assistant" className="client-card provider-wizard" aria-labelledby="provider-wizard-title">
        <nav aria-label={c.nav}>
          <ol className="provider-wizard-steps">
            {c.steps.map((label, index) => {
              const target = (index + 1) as ProviderMarketingStep;
              return (
                <li key={label} data-state={target < step ? "done" : target === step ? "current" : "todo"}>
                  <Link href={href(target)} aria-current={target === step ? "step" : undefined}>
                    <span aria-hidden>{target}</span>
                    {label}
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
        <WorkspaceHeading
          id="provider-wizard-title"
          Icon={step === 1 ? Palette : step === 2 ? ShieldCheck : Megaphone}
          title={`${c.step(step)} : ${c.steps[step - 1]}`}
          detail={c.leads[step - 1]}
        />
        {step === 1 ? <BrandAdministration dashboard={dashboard} locale={locale} m={m} keys={keys} workspace defaults={brandDefaults} /> : null}
        {step === 2 ? <ConsentForm dashboard={dashboard} locale={locale} m={m} keyValue={keys.consent ?? ""} /> : null}
        {step === 3 ? <CampaignForm dashboard={dashboard} locale={locale} m={m} keyValue={keys.campaign ?? ""} /> : null}
        <div className="provider-wizard-nav">
          {step > 1 ? (
            <Link href={href((step - 1) as ProviderMarketingStep)} className="admin-soft-cta">
              {c.previous}
            </Link>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <Link href={href((step + 1) as ProviderMarketingStep)} className="admin-primary-cta">
              {c.next}
            </Link>
          ) : null}
        </div>
      </section>
    </div>
  );
}
