import { queryWithWorkspace } from "@/modules/shared/lib/auth/workspace-navigation";
import Link from "next/link";
import { ArrowRight, Bell, Settings2 } from "lucide-react";
import { ProviderPreferenceTable } from "./preference-table";
import { getNotificationMessages } from "@/app/[locale]/notifications/messages";
import type { NotificationDashboard } from "@/modules/shared/lib/notifications/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const copy = {
  fr: {
    title: "Préférences",
    lead: "Ajustez vos modalités d’intervention et le rythme de vos alertes. Les modifications sensibles passent par les écrans métier liés.",
    missionTitle: "Disponibilité et zones",
    missionLead: "Pour éviter deux réglages différents, ils ne se modifient pas ici.",
    editCapacity: "Ouvrir Services et disponibilité",
    notifTitle: "Notifications de l’entreprise",
    notifLead: "Choisissez le rythme par catégorie et canal pour l’organisation active. Les alertes critiques restent immédiates.",
    openCenter: "Ouvrir le centre de notifications",
    saveHint: "Changez les rythmes voulus, puis enregistrez une seule fois.",
    notifUnavailable: "Les préférences de notification n’ont pas pu être chargées. Réessayez depuis le centre de notifications.",
    digestOrg: "Résumé de l’entreprise",
  },
  ar: {
    title: "التفضيلات",
    lead: "اضبطوا طرق التدخل ووتيرة التنبيهات. التعديلات الحساسة تمر عبر الشاشات المهنية المرتبطة.",
    missionTitle: "التوافر والمناطق",
    missionLead: "لتفادي إعدادين مختلفين، لا تعدل هنا.",
    editCapacity: "فتح الخدمات والتوافر",
    notifTitle: "إشعارات المؤسسة",
    notifLead: "اختاروا الوتيرة حسب الفئة والقناة للمؤسسة النشطة. تبقى التنبيهات الحرجة فورية.",
    openCenter: "فتح مركز الإشعارات",
    saveHint: "غيروا الوتيرة المرغوبة ثم احفظوا مرة واحدة.",
    notifUnavailable: "تعذر تحميل تفضيلات الإشعارات. أعيدوا المحاولة من مركز الإشعارات.",
    digestOrg: "ملخص المؤسسة",
  },
} as const;


export function ProviderSettingsBoard({
  locale,
  query,
  notifications,
  notificationsUnavailable = false,
}: {
  locale: Locale;
  query: string;
  notifications: NotificationDashboard | null;
  notificationsUnavailable?: boolean;
}) {
  const c = copy[locale];
  const n = { ...getNotificationMessages(locale), digest: c.digestOrg };
  const notificationsQuery = queryWithWorkspace(query, "provider");
  const servicesHref = `/${locale}/sous-traitant/services${query}`;

  return (
    <main className="client-page provider-settings">
      <div className="provider-settings-layout">
        <div className="client-stack">
          <article className="client-card">
            <header className="client-priority-head">
              <div>
                <h2><Settings2 className="size-4" aria-hidden /> {c.missionTitle}</h2>
                <p>{c.missionLead}</p>
              </div>
              <Link href={servicesHref} className="client-ghost-link">{c.editCapacity}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
            </header>
            <p className="client-access-note">{locale==="ar"?"التوافر والكيفيات والمناطق تضبط في صفحة واحدة: الخدمات والتوافر.":"Disponibilité, modalités et régions se règlent à un seul endroit : Services et disponibilité."}</p>
          </article>

          <article className="client-card" id="notifications">
            <header className="client-priority-head">
              <div>
                <h2><Bell className="size-4" aria-hidden /> {c.notifTitle}</h2>
                <p>{c.notifLead}</p>
              </div>
              <Link href={`/${locale}/notifications${notificationsQuery}`} className="client-text-link">{c.openCenter}</Link>
            </header>
            {notificationsUnavailable || !notifications ? (
              <p role="status">{c.notifUnavailable}</p>
            ) : (
              <>
                <p className="client-access-note">{c.saveHint}</p>
                <ProviderPreferenceTable
                  organizationId={notifications.organizationId}
                  categories={notifications.categories.filter((category) => !/ADMIN|FRANCHISE|DIAGNOSTIC|PLATFORM|MATRICIA/i.test(category.code) && !/administrateur|admin/i.test(category.label))}
                  preferences={notifications.preferences}
                  locale={locale}
                  m={n}
                />
              </>
            )}
          </article>
        </div>
      </div>
    </main>
  );
}
