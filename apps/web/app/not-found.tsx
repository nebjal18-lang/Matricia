import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: { absolute: "Page introuvable · الصفحة غير موجودة | Matricia" },
  robots: { index: false, follow: false },
};

/**
 * 404 des chemins hors locale (FR / AR). La locale n’étant pas connue ici,
 * les deux langues sont proposées avec leur navigation propre.
 */
const copy = {
  fr: {
    eyebrow: "Erreur 404",
    title: "Page introuvable",
    lead: "Cette adresse n’existe pas ou a changé. Revenez à l’accueil ou reprenez votre parcours.",
    home: "Accueil",
    diagnostic: "Reprendre mon diagnostic",
    contact: "Nous contacter",
    navLabel: "Navigation de secours",
  },
  ar: {
    eyebrow: "خطأ 404",
    title: "الصفحة غير موجودة",
    lead: "هذا العنوان غير موجود أو تغيّر. ارجعوا إلى الرئيسية أو تابعوا مساركم.",
    home: "الرئيسية",
    diagnostic: "متابعة تشخيصي",
    contact: "اتصلوا بنا",
    navLabel: "التنقل الاحتياطي",
  },
} as const;

const linkClass =
  "inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2";

function Section({ locale }: { locale: "fr" | "ar" }) {
  const t = copy[locale];
  return (
    <section lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="mx-auto w-full max-w-md space-y-4 text-start" aria-labelledby={`not-found-${locale}`}>
      <p className="text-sm text-muted-foreground">{t.eyebrow}</p>
      <h1 id={`not-found-${locale}`} className="text-2xl font-semibold">{t.title}</h1>
      <p>{t.lead}</p>
      <nav aria-label={t.navLabel} className="flex flex-wrap gap-3">
        <Link className={linkClass} href={`/${locale}`}>{t.home}</Link>
        <Link className={linkClass} href={`/${locale}/diagnostic`}>{t.diagnostic}</Link>
        <Link className={linkClass} href={`/${locale}/contact`}>{t.contact}</Link>
      </nav>
    </section>
  );
}

export default function RootNotFound() {
  return (
    <main id="contenu-principal" className="flex min-h-dvh flex-col items-center justify-center gap-10 p-6">
      <Section locale="fr" />
      <hr className="w-full max-w-md border-border" />
      <Section locale="ar" />
    </main>
  );
}
