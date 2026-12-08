import { createHash } from "node:crypto";
import { queryWithWorkspace } from "@/modules/shared/lib/auth/workspace-navigation";
import Link from "next/link";
import { ArrowRight, Bell, Settings2 } from "lucide-react";
import { PreferenceForm } from "@/app/[locale]/notifications/notification-forms";
import { getNotificationMessages } from "@/app/[locale]/notifications/messages";
import type { NotificationDashboard } from "@/modules/shared/lib/notifications/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Stable UUID for preference idempotency across re-renders of the same channel. */
function preferenceIdempotencyKey(seed: string): string {
  const chars = createHash("sha256").update(seed).digest("hex").slice(0, 32).split("");
  chars[12] = "4";
  chars[16] = ((Number.parseInt(chars[16]!, 16) & 3) | 8).toString(16);
  return `${chars.slice(0, 8).join("")}-${chars.slice(8, 12).join("")}-${chars.slice(12, 16).join("")}-${chars.slice(16, 20).join("")}-${chars.slice(20).join("")}`;
}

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
    saveHint: "Enregistrez chaque canal pour appliquer le rythme choisi.",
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
    saveHint: "احفظوا كل قناة لتطبيق الوتيرة المختارة.",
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
                <div className="provider-settings-notif">
                  {notifications.categories
                    .filter((category) => !/ADMIN|FRANCHISE|DIAGNOSTIC|PLATFORM|MATRICIA/i.test(category.code) && !/administrateur|admin/i.test(category.label))
                    .map((category) => (
                    <section key={category.code} className="provider-settings-notif-card">
                      <header>
                        <h3>{category.label}</h3>
                        {category.mandatory ? <span className="client-status-chip" data-tone="peach">{n.mandatory}</span> : null}
                      </header>
                      <div className="space-y-3">
                        {(["IN_APP", "EMAIL"] as const).map((channel) => {
                          const current = notifications.preferences.find((p) => p.category_code === category.code && p.channel === channel);
                          return (
                          <PreferenceForm
                            key={`${category.code}-${channel}`}
                            organizationId={notifications.organizationId}
                            categoryCode={category.code}
                            channel={channel}
                            mandatory={category.mandatory}
                            {...(current === undefined ? {} : { current })}
                            locale={locale}
                            keyValue={preferenceIdempotencyKey(`${notifications.organizationId}:${category.code}:${channel}`)}
                            m={n}
                          />
                        ); })}
                      </div>
                    </section>
                  ))}
                </div>
              </>
            )}
          </article>
        </div>
      </div>
    </main>
  );
}
