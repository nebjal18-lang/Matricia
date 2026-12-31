import Link from "@/modules/shared/ui/intent-link";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export function CompanyFooter({ locale, query }: { locale: Locale; query: string }) {
  const c = spaceCopy(locale);
  return (
    <footer className="client-space-footer">
      <p>Matricia — {c.footerLine}</p>
      <nav>
        <Link href={`/${locale}/contact${query}`}>{c.help}</Link>
        <Link href={`/${locale}/confidentialite`}>{c.privacy}</Link>
        <Link href={`/${locale}/conditions`}>{c.terms}</Link>
      </nav>
    </footer>
  );
}
