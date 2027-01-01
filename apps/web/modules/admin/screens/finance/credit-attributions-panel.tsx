"use client";

import Link from "@/modules/shared/ui/intent-link";
import { ArrowLeftRight,CalendarSync,Gift } from "lucide-react";
import type { AdminBoxesDashboard } from "@/modules/admin/data/boxes/model";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { ManualCreditGrantPanel } from "./manual-credit-panel";
import { SubscriptionGrantPanel } from "./subscription-grant-panel";

/** Credits given to one company, and the last credits added or used. */
export function CreditAttributionsPanel({ locale, dashboard, auditOrganizationId }: { locale: Locale; dashboard: AdminBoxesDashboard; auditOrganizationId: string | null }) {
  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const canWrite = dashboard.capabilities.can_write && Boolean(auditOrganizationId);
  const wallets = auditOrganizationId ? dashboard.wallets.filter((wallet) => wallet.organization_id === auditOrganizationId) : [];
  const clients = [...new Map(wallets.map((wallet) => [wallet.organization_id, { id: wallet.organization_id, name: wallet.organization_name }])).values()];
  const owner = new Map(dashboard.wallets.map((wallet) => [wallet.organization_id, wallet.organization_name]));
  const company = (id: string) => owner.get(id) ?? t("Entreprise", "مؤسسة");
  const boxes = `/${locale}/administration/finance/offres${auditOrganizationId ? `?organizationId=${encodeURIComponent(auditOrganizationId)}` : ""}`;

  return (
    <div className="client-stack">
      <WorkspaceDisclosure id="attributions" Icon={Gift} tone="coral" title={t("Offrir des crédits", "إهداء أرصدة")} detail={t("Une personne demande, une autre accepte.", "شخص يطلب وآخر يوافق.")}>
        {!canWrite ? <p className="client-access-note">{t("Choisissez l’entreprise en haut de la page.", "اختاروا المؤسسة في أعلى الصفحة.")}</p>
          : wallets.length === 0 ? <p className="client-access-note">{t("Cette entreprise n’a pas encore de compte de crédits.", "لا حساب أرصدة لهذه المؤسسة بعد.")} <Link className="client-text-link" href={`${boxes}#compte`}>{t("L’ouvrir", "فتحه")}</Link></p>
          : <ManualCreditGrantPanel locale={locale} wallets={wallets} />}
      </WorkspaceDisclosure>
      {canWrite && wallets.length ? (
        <WorkspaceDisclosure id="cycle" Icon={CalendarSync} title={t("Crédits d’un mois d’abonnement", "أرصدة شهر اشتراك")} detail={t("À utiliser si l’ajout automatique n’a pas eu lieu.", "عند عدم حدوث الإضافة التلقائية.")}>
          <SubscriptionGrantPanel locale={locale} organizations={clients} />
        </WorkspaceDisclosure>
      ) : null}
      <WorkspaceDisclosure id="mouvements" Icon={ArrowLeftRight} tone="mint" title={t("Derniers mouvements", "آخر الحركات")} detail={dashboard.lots.length + dashboard.redemptions.length ? t(`${dashboard.lots.length} ajouts, ${dashboard.redemptions.length} utilisations.`, `${dashboard.lots.length} إضافات، ${dashboard.redemptions.length} استعمالات.`) : t("Aucun mouvement pour l’instant.", "لا حركات حالياً.")}>
        {dashboard.lots.length ? (
          <PagedTable
            locale={locale} pageSize={10} label={t("Crédits ajoutés", "أرصدة مضافة")}
            head={<thead><tr><th scope="col">{t("Entreprise", "المؤسسة")}</th><th scope="col">{t("Crédits ajoutés", "أرصدة مضافة")}</th><th scope="col">{t("Origine", "المصدر")}</th><th scope="col">{t("À utiliser avant le", "تُستعمل قبل")}</th></tr></thead>}
            rows={dashboard.lots.map((item) => (
              <tr key={item.id}><th scope="row">{company(item.organization_id)}</th><td data-label={t("Crédits ajoutés", "أرصدة مضافة")}>{item.quantity}</td><td data-label={t("Origine", "المصدر")}>{localizeStatus(item.source_type, locale)}</td><td data-label={t("À utiliser avant le", "تُستعمل قبل")}>{formatDateTimeCasablanca(item.expires_at, locale)}</td></tr>
            ))}
          />
        ) : null}
        {dashboard.redemptions.length ? (
          <PagedTable
            locale={locale} pageSize={10} label={t("Crédits utilisés", "أرصدة مستعملة")}
            head={<thead><tr><th scope="col">{t("Entreprise", "المؤسسة")}</th><th scope="col">{t("Crédits utilisés", "أرصدة مستعملة")}</th><th scope="col">{t("État", "الحالة")}</th><th scope="col">{t("Date", "التاريخ")}</th></tr></thead>}
            rows={dashboard.redemptions.map((item) => (
              <tr key={item.id}><th scope="row">{company(item.organization_id)}</th><td data-label={t("Crédits utilisés", "أرصدة مستعملة")}>{item.reserved_credits}</td><td data-label={t("État", "الحالة")}>{localizeStatus(item.status, locale)}</td><td data-label={t("Date", "التاريخ")}>{formatDateTimeCasablanca(item.created_at, locale)}</td></tr>
            ))}
          />
        ) : null}
        {dashboard.lots.length + dashboard.redemptions.length === 0 ? <p>{t("Les ajouts et les utilisations de crédits s’afficheront ici.", "ستظهر هنا إضافات الأرصدة واستعمالاتها.")}</p> : null}
      </WorkspaceDisclosure>
    </div>
  );
}
