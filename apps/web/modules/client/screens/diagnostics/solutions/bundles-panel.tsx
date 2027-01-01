import { Layers } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatMinorExact,type SolutionBundle } from "@/modules/shared/lib/solution-insights/model";

export function SolutionBundlesPanel({ locale, bundles }: { locale: Locale; bundles: SolutionBundle[] }) {
  if (bundles.length === 0) return null;
  const fr = locale === "fr";
  return (
    <section aria-labelledby="solution-bundles-title" className="client-card client-stack">
      <WorkspaceHeading
        id="solution-bundles-title"
        Icon={Layers}
        title={fr ? "Solutions qui réunissent plusieurs métiers" : "حلول تجمع عدة مجالات"}
        detail={fr ? "Vous préparez votre besoin, puis vous décidez." : "تعدّون احتياجكم ثم تقررون."}
      />
      <div className="ws-cards">
        {bundles.map((bundle) => {
          const title = fr ? bundle.titleFr : bundle.titleAr;
          const description = fr ? bundle.descriptionFr : bundle.descriptionAr;
          const query = new URLSearchParams({ organizationId: bundle.organizationId, q: `${title}\n${description}`.slice(0, 500) });
          return (
            <article key={bundle.id}>
              <h3>{title}</h3>
              <p>{description}</p>
              <p>
                {fr
                  ? `${bundle.libraryCodes.length} domaines · ${bundle.items.length} prestations regroupées`
                  : `${bundle.libraryCodes.length} مجالات · ${bundle.items.length} خدمات مجمعة`}
              </p>
              <p className="ws-cards__price">
                <small>{fr ? "Prix estimé" : "السعر التقديري"}</small> <bdi>{formatMinorExact(bundle.totalAmountMinor, bundle.currency, locale)}</bdi>
              </p>
              <Link className="admin-primary-cta" href={`/${locale}/besoin?${query}`}>
                {fr ? "Préparer ce besoin" : "إعداد هذا الاحتياج"}
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}
