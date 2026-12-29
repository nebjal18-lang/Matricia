import Link from "next/link";

import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import type { AdminNavKey } from "@/modules/admin/ui/admin-nav";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Page reached from an example row of the demo mode: there is no record to show or change. */
export function DemoRecordNotice({ locale, active, path, backPath }: {
  locale: Locale;
  active: AdminNavKey;
  path: string;
  backPath: string;
}) {
  const fr = locale === "fr";
  return (
    <AdminModulePage locale={locale} active={active} path={path} title={fr ? "Fiche d’exemple" : "بطاقة تجريبية"}>
      <section className="admin-panel space-y-2">
        <p>{fr
          ? "Cette ligne est un exemple du mode démonstration. Elle n’existe pas dans la base : il n’y a rien à consulter ni à modifier."
          : "هذا السطر مثال من وضع العرض التجريبي. لا يوجد في قاعدة البيانات، فلا شيء للاطلاع عليه أو تعديله."}</p>
        <p className="client-actions">
          <Link className="admin-soft-cta" href={`/${locale}/administration/${backPath}`}>{fr ? "Retour à la liste" : "العودة إلى القائمة"}</Link>
        </p>
      </section>
    </AdminModulePage>
  );
}
