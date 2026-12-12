import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page introuvable | الصفحة غير موجودة",
  robots: { index: false, follow: false },
};

/**
 * 404 racine : adresses sans préfixe de langue. Les adresses /fr/... et /ar/... utilisent
 * app/[locale]/not-found.tsx. Cette page est volontairement bilingue, sans dépendance à la session.
 */
export default function RootNotFound() {
  return (
    <main id="contenu-principal" className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-8 px-6 py-12 text-[var(--mat-navy,#0f2a43)]">
      <section lang="fr" dir="ltr" aria-labelledby="not-found-fr">
        <h1 id="not-found-fr" className="text-2xl font-semibold">Cette page n’est pas disponible</h1>
        <p className="mt-3">L’adresse demandée a peut-être changé ou n’existe plus.</p>
        <p className="mt-4">
          <Link className="font-semibold underline" href="/fr">Retour à l’accueil</Link>
        </p>
      </section>
      <section lang="ar" dir="rtl" aria-labelledby="not-found-ar">
        <h2 id="not-found-ar" className="text-2xl font-semibold">هذه الصفحة غير متاحة</h2>
        <p className="mt-3">ربما تغيّر العنوان المطلوب أو لم يعد موجوداً.</p>
        <p className="mt-4">
          <Link className="font-semibold underline" href="/ar">العودة إلى الرئيسية</Link>
        </p>
      </section>
    </main>
  );
}
