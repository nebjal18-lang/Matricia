"use client";

import type { TestAccounts } from "@/modules/shared/lib/test-accounts";
import Link from "@/modules/shared/ui/intent-link";
import { useRouter } from "next/navigation";
import { type FormEvent,useTransition } from "react";
import { actorOrganizationLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { selectAdminOrganizations } from "@/modules/admin/data/spaces/selectable-organizations";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import type { FinanceAuditOrganizationContext } from "./audit-organization-context";

export type FinanceWorkshop = "offres" | "credits";

const HINTS: Record<FinanceWorkshop, { fr: string; ar: string }> = {
  offres: { fr: "Demandée pour créer ou publier : l’action est gardée à son dossier.", ar: "مطلوبة للإنشاء أو النشر: تُحفظ العملية في ملفها." },
  credits: { fr: "Demandée pour ajouter des crédits, un pack ou une promotion.", ar: "مطلوبة لإضافة أرصدة أو حزمة أو عرض." },
};

export function FinanceAuditOrganizationSelector({
  locale,
  context,
  workshop,
  preserveParams,
  testAccounts,
}: {
  testAccounts?: TestAccounts | undefined;
  locale: "fr" | "ar";
  context: FinanceAuditOrganizationContext;
  workshop: FinanceWorkshop;
  /** Keep territory/subject (etc.) when unlocking the org context. */
  preserveParams?: Record<string, string | null | undefined>;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { visible } = selectAdminOrganizations(context.organizations, {
    id: (row) => row.id,
    testAccounts,
    status: (row) => row.status,
    selectedId: context.organizationId,
  });

  function workshopPath(organizationId: string) {
    const params = new URLSearchParams();
    params.set("organizationId", organizationId);
    for (const [key, value] of Object.entries(preserveParams ?? {})) {
      if (value?.trim()) params.set(key, value.trim());
    }
    const q = `?${params.toString()}`;
    return `/${locale}/administration/finance/${workshop}${q}`;
  }

  function confirmOrganization(organizationId: string) {
    const href = workshopPath(organizationId);
    startTransition(() => {
      router.replace(href);
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const organizationId = String(data.get("organizationId") ?? "");
    if (!organizationId) return;
    confirmOrganization(organizationId);
  }

  const unavailable = context.state === "UNAVAILABLE";
  return (
    <section id="finance-contexte" className="client-card ws-panel scroll-mt-24" aria-label={ar ? "المؤسسة" : "Entreprise"}>
      {unavailable ? (
        <p role="alert">{ar ? "تعذّر تحميل المؤسسات. القراءة ممكنة، لكن لا يمكن التسجيل. أعيدوا تحميل الصفحة." : "Impossible de charger les entreprises. Vous pouvez toujours lire les enregistrements, mais pas en ajouter. Rechargez la page."}</p>
      ) : visible.length ? (
        <form onSubmit={onSubmit} className="ws-form" data-inline>
          <WorkspaceField id="finance-audit-organization" label={ar ? "المؤسسة المعنية" : "Entreprise concernée"} hint={HINTS[workshop][ar ? "ar" : "fr"]}>
            <select id="finance-audit-organization" name="organizationId" defaultValue={context.organizationId ?? ""} required aria-describedby="finance-audit-organization-hint">
              <option value="" disabled>{ar ? "اختيار مؤسسة" : "Choisir une entreprise"}</option>
              {visible.map((row) => <option key={row.id} value={row.id}>{actorOrganizationLabel(row.display_name || row.legal_name, locale)}{row.status === "ACTIVE" ? "" : ` · ${localizeStatus(row.status, locale)}`}</option>)}
            </select>
          </WorkspaceField>
          <div className="ws-form__foot">
            <button className="admin-soft-cta" type="submit" disabled={pending}>{pending ? (ar ? "جارٍ الفتح…" : "Ouverture…") : ar ? "اختيار هذه المؤسسة" : "Choisir cette entreprise"}</button>
          </div>
        </form>
      ) : (
        <p role="status">{ar ? "لا مؤسسة بعد." : "Aucune entreprise visible."} <Link className="client-text-link" href={`/${locale}/administration/entreprises/nouvelle`}>{ar ? "إنشاء مؤسسة" : "Créer une entreprise"}</Link></p>
      )}
      {context.state === "INVALID" ? <p role="alert">{ar ? "هذه المؤسسة غير متاحة. اختاروا أخرى من القائمة." : "Cette entreprise n’est pas disponible. Choisissez-en une autre dans la liste."}</p> : null}
    </section>
  );
}
