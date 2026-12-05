import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import { buildHubMetrics } from "@/modules/admin/data/spaces/hub-metrics";
import { loadAdminSupervisionDashboard } from "@/modules/admin/data/supervision/repository";
import { AdminHubBoard } from "@/modules/admin/screens/spaces/boards";
import { AdminAppShell, AdminCrumb } from "@/modules/admin/ui/admin-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export default async function AdminActorsHubPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveAdminSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/administration/acteurs` }));
  const c = adminCopy(locale);
  const alternate = locale === "fr" ? "ar" : "fr";
  const supervision = await loadAdminSupervisionDashboard(80);
  const metrics = buildHubMetrics("actors", supervision.status === "success" ? supervision.value : null, locale);

  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="actors"
      alternateHref={`/${alternate}/administration/acteurs${space.selectedQuery}`}
      crumb={
        <AdminCrumb
          locale={locale}
          query={space.selectedQuery}
          items={[
            { href: `/${locale}/administration/command-center${space.selectedQuery}`, label: c.crumbAdmin },
            { label: c.navActors },
          ]}
        />
      }
      title={c.actors}
      lead={
        locale === "fr"
          ? "Gérez les organisations, les utilisateurs et les étapes d’entrée dans le réseau : franchise, invitations, puis vérification des clients et prestataires."
          : "أديروا المؤسسات والمستخدمين ومراحل الدخول إلى الشبكة: الامتياز، الدعوات، ثم التحقق من العملاء ومقدمي الخدمات."
      }
      kicker={c.kicker}
    >
      <nav aria-label={locale === "fr" ? "Entrée dans le réseau, dans l’ordre" : "الدخول إلى الشبكة بالترتيب"} className="mb-6">
        <h2 className="mb-3 text-base font-semibold">{locale === "fr" ? "Entrée dans le réseau, dans l’ordre" : "الدخول إلى الشبكة بالترتيب"}</h2>
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { href: "candidatures-franchise", fr: ["Candidatures franchise", "Instruire les dossiers et valider les mandats."], ar: ["ترشيحات الامتياز", "دراسة الملفات واعتماد التفويضات."] },
            { href: "invitations-reseau", fr: ["Invitations réseau", "Suivre les invitations envoyées par les franchisés."], ar: ["دعوات الشبكة", "تتبع الدعوات المرسلة من أصحاب الامتياز."] },
            { href: "conformite-clients", fr: ["Conformité clients", "Vérifier l’identité et les justificatifs des clients."], ar: ["امتثال العملاء", "التحقق من هوية العملاء ووثائقهم."] },
            { href: "qualification", fr: ["Qualification prestataires", "Qualifier chaque prestataire par service."], ar: ["تأهيل مقدمي الخدمات", "تأهيل كل مقدم خدمة حسب الخدمة."] },
          ].map((item, index) => {
            const [title, text] = locale === "fr" ? item.fr : item.ar;
            return (
              <li key={item.href}>
                <Link href={`/${locale}/administration/${item.href}${space.selectedQuery}`} className="client-card block h-full p-4">
                  <span className="text-sm text-[var(--ad-muted)]">{locale === "fr" ? `Étape ${index + 1}` : `الخطوة ${index + 1}`}</span>
                  <span className="mt-1 block font-semibold">{title}</span>
                  <span className="mt-1 block text-sm text-[var(--ad-muted)]">{text}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>
      <AdminHubBoard locale={locale} query={space.selectedQuery} groupId="actors" metrics={metrics} title={locale === "fr" ? "Annuaires et accès" : "الأدلة والصلاحيات"} />
    </AdminAppShell>
  );
}
