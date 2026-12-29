import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { HashAwareCta, HashAwareFilterLink } from "@/modules/shared/ui/hash-aware-actions";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { CompanyFooter } from "./company-footer";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";

export { RequestsBoard } from "./requests-board";
export { MissionsBoard } from "./missions-board";
export { DocumentsBoard } from "./documents-board";
export { FinancesBoard } from "./finances-board";
export { MessagesBoard } from "./messages-board";
export { DiagnosticsBoard } from "./diagnostics-board";
export { CompanyBoard } from "./company-board";

function Cta({
  href,
  children,
  soft = false,
  tone,
}: {
  href: string;
  children: ReactNode;
  soft?: boolean;
  tone?: "violet" | "peach" | "mint" | "sky" | undefined;
}) {
  const className = tone && !soft ? "client-kpi-cta" : soft ? "client-soft-link" : "client-ghost-link";
  return (
    <HashAwareLink href={href} className={className} data-tone={tone}>
      {children}
      <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
    </HashAwareLink>
  );
}

export function CompanySetup({ locale, children }: { locale: Locale; children: ReactNode }) {
  const c = spaceCopy(locale);
  return (
    <main className="client-page" data-client-layout="company">
      <section className="client-card space-y-4 p-5 sm:p-7" aria-labelledby="company-setup-title">
        <p className="text-sm font-semibold text-primary">{c.orgSetupStep}</p>
        <h2 id="company-setup-title">{c.orgSetupTitle}</h2>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{c.orgSetupLead}</p>
        <div className="flex flex-wrap gap-3">
          <Cta href="#creer" tone="violet">{c.createBusiness}</Cta>
          <Cta href={`/${locale}/organisation/rattachements`} soft>{c.joinBusiness}</Cta>
        </div>
      </section>
      <section id="creer" className="client-card space-y-4 p-5 sm:p-7" aria-labelledby="company-create-title">
        <h2 id="company-create-title">{c.createBusiness}</h2>
        <p className="text-sm leading-6 text-muted-foreground">{c.createBusinessLead}</p>
        {children}
      </section>
      <CompanyFooter locale={locale} query="" />
    </main>
  );
}

export function SpaceActions({ href, label, variant = "primary" }: { href: string; label: string; variant?: "primary" | "soft" | "ghost" }) {
  const className = variant === "ghost" ? "client-ghost-link" : variant === "soft" ? "client-soft-link" : "client-cta";
  return <HashAwareCta href={href} label={label} className={className} withPlus />;
}

export function SpaceFilters({ href, label }: { href: string; label: string }) {
  return <HashAwareFilterLink href={href} label={label} className="client-ghost-link" />;
}
