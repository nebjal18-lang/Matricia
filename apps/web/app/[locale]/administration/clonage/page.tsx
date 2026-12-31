import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { hasPlatformRole,loadMyPlatformAccess,mfaRequiredMessage } from "@/modules/shared/lib/account-security/platform-access";
import { ClonePanel,type CloneChoices } from "@/modules/admin/screens/clonage/clone-panel";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { AdminStep1Gate } from "@/modules/admin/ui/admin-step1-gate";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { selectAdminOrganizations } from "@/modules/admin/data/spaces/selectable-organizations";
import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";

const MUTATION_ROLES = new Set(["SUPER_ADMIN", "MATRICIA_ADMIN", "LIBRARY_MANAGER"]);

/** « Client et Sous-traitant »: a contract is recognised by its two companies, not by an identifier. */
function contractParties(contract: unknown): string {
  const one = <T,>(value: T | T[] | null | undefined): T | undefined => (Array.isArray(value) ? value[0] : value ?? undefined);
  const row = one(contract as { client?: unknown; provider?: unknown } | null);
  return [row?.client, row?.provider].map((side) => one(side as { display_name?: string } | null)?.display_name).filter(Boolean).join(" · ");
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar";
  const access = await loadMyPlatformAccess();
  if (access.status === "error" && access.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/clonage` }));
  const needsMfa = access.status === "ok" && hasPlatformRole(access.roles, [...MUTATION_ROLES, "READ_ONLY_AUDITOR"]) && !access.requirementSatisfied;
  const client = access.status === "ok" && !needsMfa ? access.client : null;
  const empty = { data: [], error: access.status === "error" ? { code: "42501" } : null };
  const [questionnaireVersions, releases, contractVersions, clauseVersions, checklistTemplates, serviceVersions, organizations] = client
    ? await Promise.all([
    client.from("questionnaire_versions").select("id,library_id,version,status,title_fr,title_ar").in("status", ["DRAFT", "LOCAL_TEST", "FRANCHISE_REVIEW", "CENTRAL_REVIEW", "APPROVED", "PUBLISHED"]).order("created_at", { ascending: false }).limit(200),
    client.from("catalog_releases").select("id,library_id,release_key,status").in("status", ["DRAFT", "IN_REVIEW", "APPROVED"]).order("created_at", { ascending: false }).limit(100),
    client.from("contract_versions").select("id,version,contracts(client:organizations!contracts_client_organization_id_fkey(display_name),provider:organizations!contracts_provider_organization_id_fkey(display_name))").order("created_at", { ascending: false }).limit(200),
    client.from("contract_clause_set_versions").select("id,version").order("created_at", { ascending: false }).limit(200),
    client.from("service_checklist_templates").select("id,service_version_id,version").order("created_at", { ascending: false }).limit(200),
    client.from("catalog_service_versions").select("id,version,status,name_fr,name_ar").in("status", ["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED"]).order("created_at", { ascending: false }).limit(200),
    client.from("organizations").select("id,display_name").eq("status", "ACTIVE").order("display_name").limit(200),
  ])
    : [empty, empty, empty, empty, empty, empty, empty];
  const failed = needsMfa ? null : [questionnaireVersions, releases, contractVersions, clauseVersions, checklistTemplates, serviceVersions, organizations].find((query) => query.error)?.error;
  const canMutate = access.status === "ok" && access.requirementSatisfied && hasPlatformRole(access.roles, [...MUTATION_ROLES]);
  const serviceNames = new Map((serviceVersions.data ?? []).map((row) => [String(row.id), locale === "ar" ? String(row.name_ar) : String(row.name_fr)]));
  const testAccounts = await loadTestAccounts();
  const choices: CloneChoices = {
    questionnaires: (questionnaireVersions.data ?? []).map((row) => ({ value: String(row.id), label: `${locale === "ar" ? row.title_ar : row.title_fr} · v${row.version} · ${localizeStatus(String(row.status), locale)}`, scope: String(row.library_id) })),
    releases: (releases.data ?? []).map((row) => ({ value: String(row.id), label: `${row.release_key} · ${localizeStatus(String(row.status), locale)}`, scope: String(row.library_id) })),
    contracts: (contractVersions.data ?? []).map((row) => ({ value: String(row.id), label: `${contractParties(row.contracts) || (ar ? "عقد" : "Contrat")} · v${row.version}` })),
    clauseSets: (clauseVersions.data ?? []).map((row) => ({ value: String(row.id), label: `${ar ? "مجموعة بنود" : "Jeu de clauses"} · v${row.version}` })),
    checklists: (checklistTemplates.data ?? []).map((row) => ({ value: String(row.id), label: `${serviceNames.get(String(row.service_version_id)) ?? (ar ? "خدمة" : "Service")} · ${ar ? "قائمة" : "checklist"} v${row.version}` })),
    services: (serviceVersions.data ?? []).map((row) => ({ value: String(row.id), label: `${locale === "ar" ? row.name_ar : row.name_fr} · v${row.version} · ${localizeStatus(String(row.status), locale)}` })),
    organizations: selectAdminOrganizations(organizations.data ?? [], { id: (row) => String(row.id), testAccounts }).visible.map((row) => ({ value: String(row.id), label: String(row.display_name) })),
  };
  return (
    <AdminModulePage
      locale={locale}
      active="catalog"
      path="clonage"
      title={ar ? "نسخ محتوى" : "Copier un contenu"}
      lead={ar ? "الانطلاق من استبيان أو بنود أو قائمة تحقق موجودة." : "Repartir d’un questionnaire, de clauses ou d’une liste de contrôle qui existe déjà."}
    >
      <AdminStep1Gate locale={locale} current="clonage" />
      {needsMfa ? (
        <Alert variant="destructive">
          <AlertTitle>{mfaRequiredMessage(locale)}</AlertTitle>
          <AlertDescription>{ar ? "الاستنساخ يبقى مغلقاً حتى تفعيل العامل الثاني." : "La copie s’ouvre après votre code de sécurité."}</AlertDescription>
        </Alert>
      ) : failed ? (
        <Alert variant="destructive">
          <AlertTitle>{ar ? "تعذر تحميل خيارات الاستنساخ" : "Les contenus ne s’affichent pas"}</AlertTitle>
          <AlertDescription>{failed.code === "42501" ? (ar ? "لا يسمح دورك بالوصول إلى هذه البيانات." : "Votre rôle ne permet pas d’accéder à ces données.") : (ar ? "أعد المحاولة لاحقاً؛ لم يتم تنفيذ أي استنساخ." : "Réessayez dans un moment. Rien n’a été copié.")}</AlertDescription>
        </Alert>
      ) : (
        <ClonePanel locale={locale} keys={[randomUUID(), randomUUID(), randomUUID()]} choices={choices} canMutate={canMutate} />
      )}
    </AdminModulePage>
  );
}
