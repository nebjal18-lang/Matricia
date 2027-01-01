import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { loadMyFranchiseApplications } from "@/modules/franchise/data/candidature/repository";
import { MyFranchiseApplications } from "@/modules/franchise/screens/candidature/my-applications";
import { getFranchisePresentation } from "@/modules/public/data/franchise-presentation";
import { notFound } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { FranchiseApplicationForm } from "../../(public)/franchise/franchise-application-form";
import { PublicPhoto } from "@/modules/public/ui/site/public-photo";
import { PublicFooter } from "@/modules/public/ui/site/public-footer";
import { PublicNavigation } from "@/modules/public/ui/site/public-navigation";
import { getPublicMessages } from "../../(public)/messages";
import "../../(public)/experience.css";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("candidature");

export default async function FranchiseCandidaturePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const fr = locale === "fr";
  const presentation = getFranchisePresentation(locale);
  const steps = presentation.steps;
  const mine = await loadMyFranchiseApplications();
  const keys = mine.status === "success" ? Object.fromEntries(mine.applications.map((application) => [application.id, randomUUID()])) : {};

  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} className="public-root flex min-h-dvh flex-col text-[var(--mat-navy)]">
      <a href="#contenu-principal" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 z-50 bg-white text-slate-950 p-3">{getPublicMessages(locale).common.skipToContent}</a>
      <PublicNavigation locale={locale} />
      <main id="contenu-principal" className="public-page flex-1 pb-16">
        <section className="public-wrap grid gap-10 py-14 lg:grid-cols-[1.1fr_.9fr] lg:items-center">
          <div>
            <p className="journey-eyebrow">{fr ? "Franchise Matricia" : "امتياز ماتريسيا"}</p>
            <h1>{presentation.title}</h1>
            <p className="public-lead mt-4">
              {presentation.definition}
            </p>
            <Link className="public-link mt-4 inline-block" href={`/${locale}/franchise`}>{fr ? "Comprendre le modèle de franchise" : "فهم نموذج الامتياز"}</Link>
          </div>
          <PublicPhoto scene="terrace" caption={presentation.caption} />
        </section>
        <section className="public-wrap grid gap-8 lg:grid-cols-[.85fr_1.15fr_.8fr]">
          <PublicPhoto scene="zellige" caption={presentation.catalogCaption} />
          <div id="candidature-franchise">
            <FranchiseApplicationForm locale={locale} />
          </div>
          <aside className="journey-rail">
            <h2>{fr ? "Votre candidature" : "ترشيحكم"}</h2>
            <ol>
              {steps.map(([title, text], index) => (
                <li key={title}>
                  <span>{index + 1}</span>
                  <strong>{title}<br /><span className="font-normal text-slate-600">{text}</span></strong>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-sm leading-6 text-slate-600">
              {fr
                ? "La sélection, le territoire et la bibliothèque sont soumis à une étude et à une approbation de l’équipe Matricia. Déposer une candidature ne garantit pas son acceptation."
                : "يخضع الاختيار والإقليم والمكتبة لدراسة وموافقة فريق ماتريسيا. إيداع ترشيح لا يضمن القبول."}
            </p>
          </aside>
        </section>
        {mine.status === "success" ? <MyFranchiseApplications locale={locale} applications={mine.applications} organizations={mine.ownedOrganizations} idempotencyKeys={keys} /> : null}
        {mine.status === "error" ? <p role="alert" className="public-wrap mt-6">{fr ? "Vos dossiers de candidature sont momentanément indisponibles." : "ملفات ترشيحكم غير متاحة مؤقتاً."}</p> : null}
        {mine.status === "anonymous" ? (
          <p className="public-wrap mt-6">
            <Link className="journey-known" href={`/${locale}/connexion?next=${encodeURIComponent(`/${locale}/franchise/candidature`)}`}>
              {fr ? "J’ai déjà commencé une candidature" : "لقد بدأت ترشيحاً بالفعل"}
            </Link>
          </p>
        ) : null}
        {mine.status === "success" && !mine.applications.length ? <p className="public-wrap mt-6 text-sm text-slate-600">{fr ? "Aucune candidature n’est associée à l’adresse de ce compte." : "لا يوجد ترشيح مرتبط بعنوان هذا الحساب."}</p> : null}
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}
