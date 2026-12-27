import Link from "next/link";
import { PublicFooter } from "@/modules/public/ui/site/public-footer";
import { PublicNavigation } from "@/modules/public/ui/site/public-navigation";
import { PublicPathArt } from "@/modules/public/ui/site/public-art";
import { isLocale, type Locale } from "@/modules/shared/lib/i18n/locale";
export function NotFoundScreen({ locale }: { locale: Locale }) {
  const safe = isLocale(locale) ? locale : "fr";
  const fr = safe === "fr";
  return (
    <div dir={fr ? "ltr" : "rtl"} className="public-root not-found-root flex min-h-dvh flex-col text-[var(--mat-navy)]">
      <PublicNavigation locale={safe} />
      <main id="contenu-principal" className="public-page flex-1 pb-16">
        <section className="public-wrap public-error-hero">
          <div>
            <p className="journey-eyebrow">{fr ? "Toujours plus loin, ensemble" : "دائماً أبعد، معاً"}</p>
            <h1>{fr ? "Cette page n’est pas disponible" : "هذه الصفحة غير متاحة"}</h1>
            <p className="public-lead mt-4">{fr ? "L’adresse que vous avez demandée peut avoir changé, ne plus être disponible ou nécessiter une connexion à votre compte." : "قد يكون العنوان الذي طلبتموه قد تغيّر أو لم يعد متاحاً أو يتطلب تسجيلاً في حسابكم."}</p>
            <div className="journey-actions">
              <Link className="journey-primary is-coral" href={`/${safe}`}>{fr ? "Retour à l’accueil" : "العودة إلى الرئيسية"}</Link>
              <Link className="journey-secondary" href={`/${safe}/diagnostic`}>{fr ? "Reprendre mon parcours" : "استئناف مساري"}</Link>
              <Link className="journey-known" href={`/${safe}/contact`}>{fr ? "Nous contacter" : "اتصلوا بنا"}</Link>
            </div>
            <p className="public-muted mt-5">{fr ? "Une question ? Notre équipe est là pour vous accompagner." : "سؤال؟ فريقنا حاضر لمرافقتكم."}</p>
          </div>
          <PublicPathArt
            caption={fr ? "Le bon chemin vous ramène toujours plus loin" : "الطريق الصحيح يعيدكم دائماً أبعد"}
            signs={fr ? ["OPPORTUNITÉS", "PARTENARIATS", "RÉUSSITE"] : ["فرص", "شراكات", "نجاح"]}
          />
        </section>
        <section className="public-wrap public-error-help">
          <div>
            <h2>{fr ? "Besoin d’aide ?" : "هل تحتاجون مساعدة؟"}</h2>
            <p className="public-muted">{fr ? "Notre équipe peut vous répondre rapidement, du lundi au vendredi." : "يمكن لفريقنا الرد بسرعة من الاثنين إلى الجمعة."}</p>
          </div>
          <Link className="journey-known" href={`/${safe}/contact`}>{fr ? "Nous contacter" : "اتصلوا بنا"}</Link>
        </section>
      </main>
      <PublicFooter locale={safe} />
    </div>
  );
}
