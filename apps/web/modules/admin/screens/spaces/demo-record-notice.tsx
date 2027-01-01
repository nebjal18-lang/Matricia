import Link from "@/modules/shared/ui/intent-link";
import { FileQuestion } from "lucide-react";

import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import type { AdminNavKey } from "@/modules/admin/ui/admin-nav";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";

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
      <div className="client-page">
        <WorkspaceEmpty
          Icon={FileQuestion}
          title={fr ? "Cette ligne est un exemple" : "هذا السطر مثال"}
          detail={fr ? "Elle vient du mode démonstration : il n’y a rien à consulter ni à modifier." : "يأتي من وضع العرض التجريبي: لا شيء للاطلاع عليه أو تعديله."}
        >
          <Link className="admin-soft-cta" href={`/${locale}/administration/${backPath}`}>{fr ? "Retour à la liste" : "العودة إلى القائمة"}</Link>
        </WorkspaceEmpty>
      </div>
    </AdminModulePage>
  );
}
