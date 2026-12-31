import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminAccessIssueKind } from "@/modules/admin/data/spaces/access-issue";

const COPY: Record<AdminAccessIssueKind, { fr: [string, string]; ar: [string, string] }> = {
  MFA_REQUIRED: {
    fr: ["Authentification renforcée requise", "Cette page exige un second facteur (application d’authentification). Activez-le, puis revenez sur cette page."],
    ar: ["المصادقة المعززة مطلوبة", "تتطلب هذه الصفحة عاملاً ثانياً (تطبيق المصادقة). فعّلوه ثم عودوا إلى هذه الصفحة."],
  },
  ROLE_MISSING: {
    fr: ["Rôle manquant", "Votre compte n’a pas le rôle requis pour cette page. Demandez-le à un super administrateur."],
    ar: ["دور غير متوفر", "لا يملك حسابكم الدور المطلوب لهذه الصفحة. اطلبوه من مشرف أعلى."],
  },
  CONFIGURATION: {
    fr: ["Configuration à compléter", "Les éléments nécessaires à cette page ne sont pas encore configurés. Complétez d’abord la préparation de la plateforme."],
    ar: ["إعداد غير مكتمل", "العناصر اللازمة لهذه الصفحة غير مُعدّة بعد. أكملوا أولاً تجهيز المنصة."],
  },
  UNAVAILABLE: {
    fr: ["Service momentanément indisponible", "Les données n’ont pas pu être chargées. Rien n’a été modifié. Réessayez dans quelques instants."],
    ar: ["الخدمة غير متاحة مؤقتاً", "تعذر تحميل البيانات. لم يتم تغيير أي شيء. أعيدوا المحاولة بعد لحظات."],
  },
};

/** Erreur d'accès admin : cause précise et action correspondante, jamais un simple « indisponible ». */
export function AdminAccessIssue({
  locale,
  kind,
  retryHref,
  requiredRole,
}: {
  locale: Locale;
  kind: AdminAccessIssueKind;
  retryHref: string;
  requiredRole?: string;
}) {
  const fr = locale === "fr";
  const [title, text] = fr ? COPY[kind].fr : COPY[kind].ar;
  const action =
    kind === "MFA_REQUIRED"
      ? { href: `/${locale}/securite/compte`, label: fr ? "Activer l’authentification renforcée" : "تفعيل المصادقة المعززة" }
      : kind === "ROLE_MISSING"
        ? { href: `/${locale}/administration/utilisateurs`, label: fr ? "Voir les rôles et accès" : "عرض الأدوار والصلاحيات" }
        : kind === "CONFIGURATION"
          ? { href: `/${locale}/administration/preparation`, label: fr ? "Ouvrir la préparation" : "فتح التجهيز" }
          : { href: retryHref, label: fr ? "Réessayer" : "إعادة المحاولة" };
  return (
    <section role="alert" className="admin-panel space-y-2" data-tone="coral" data-access-issue={kind}>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-sm">{text}</p>
      {kind === "ROLE_MISSING" && requiredRole ? (
        <p className="text-sm">{fr ? `Rôle requis : ${requiredRole}.` : `الدور المطلوب: ${requiredRole}.`}</p>
      ) : null}
      <p className="client-actions">
        <Link href={action.href} className="admin-soft-cta">{action.label}</Link>
        {kind !== "UNAVAILABLE" ? <Link href={retryHref} className="client-ghost-link">{fr ? "Réessayer" : "إعادة المحاولة"}</Link> : null}
      </p>
    </section>
  );
}
