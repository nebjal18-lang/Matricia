import { Building2,ClipboardCheck,Languages,Package,Plug } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { BoxFormulaForm,CatalogueNamesForm,PreparationField } from "@/modules/admin/screens/delivery-preparation/forms";
import { loadDeliveryPreparationWorkspace } from "@/modules/admin/screens/delivery-preparation/load";
import { type PreparationItem,type PreparationSection } from "@/modules/admin/screens/delivery-preparation/model";
import { AdminAppShell } from "@/modules/admin/ui/admin-app-shell";
import { AdminStep1Gate } from "@/modules/admin/ui/admin-step1-gate";
import { hasPlatformRole,loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { PLATFORM_ADMIN_ROLES } from "@/modules/shared/lib/connected-space/workspace-landing";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";

const pageSize = 20;

export default async function DeliveryPreparationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ serviceQ?: string; servicePage?: string; categoryQ?: string; categoryPage?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const access = await loadMyPlatformAccess();
  const fr = locale === "fr";
  const selfPath = `/${locale}/administration/preparation`;
  if (access.status === "error" && access.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: selfPath }));
  const shell = {
    locale,
    selectedQuery: "",
    selectedOrganizationId: null,
    userEmail: access.status === "ok" ? access.email : null,
    active: "settings" as const,
    alternateHref: `/${fr ? "ar" : "fr"}/administration/preparation`,
    title: fr ? "Préparation de la plateforme" : "تجهيز المنصة",
    lead: fr ? "Complétez les brouillons manquants avant d’ouvrir les candidatures franchise. Rien n’est publié ici." : "أكملوا المسودات الناقصة قبل فتح ترشيحات الامتياز. لا يُنشر شيء هنا.",
  };
  if (access.status === "error" || !hasPlatformRole(access.roles, PLATFORM_ADMIN_ROLES)) {
    return (
      <AdminAppShell {...shell}>
        <WorkspaceFailure locale={locale} reason={access.status === "error" ? access.reason : "FORBIDDEN"} returnPath={selfPath} />
      </AdminAppShell>
    );
  }
  if (!access.requirementSatisfied)
    return (
      <AdminAppShell {...shell}>
        <WorkspaceFailure locale={locale} reason="MFA_REQUIRED" returnPath={selfPath} />
      </AdminAppShell>
    );
  const loaded = await loadDeliveryPreparationWorkspace(access.client, query);
  const servicePage = loaded.status === "success" ? loaded.workspace.servicePage : loaded.servicePage;
  const categoryPage = loaded.status === "success" ? loaded.workspace.categoryPage : loaded.categoryPage;
  const workspace = loaded.status === "success" ? loaded.workspace : null;
  const loadFailure = loaded.status === "error" ? loaded.reason : "QUERY_FAILED";
  const href = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const merged = { serviceQ: query.serviceQ, servicePage: String(servicePage), categoryQ: query.categoryQ, categoryPage: String(categoryPage), ...patch };
    for (const [key, value] of Object.entries(merged)) if (value && value !== "1" && value !== "") next.set(key, value);
    const suffix = next.toString();
    return suffix ? `${selfPath}?${suffix}` : selfPath;
  };
  return (
    <AdminAppShell {...shell}>
      <div className="client-page">
        {!workspace ? (
          <WorkspaceFailure locale={locale} reason={loadFailure} returnPath={selfPath} />
        ) : (
          <>
            {workspace.unavailableSections.length ? (
              <p role="alert" className="mt-4 text-sm">
                {fr
                  ? `Certaines sections sont temporairement indisponibles : ${workspace.unavailableSections.map((section) => (({ CATALOG_SERVICE_AR: "Noms arabes des services", CATALOG_CATEGORY_AR: "Noms arabes des catégories", LEGAL: "Identité légale", BOX: "Formules Box", INTEGRATION: "Intégrations", RELEASE: "Décisions de livraison" }) as Record<string, string>)[section] ?? section).join(", ")}.`
                  : `بعض الأقسام غير متاحة مؤقتاً: ${workspace.unavailableSections.map((section) => (({ CATALOG_SERVICE_AR: "الأسماء العربية للخدمات", CATALOG_CATEGORY_AR: "الأسماء العربية للفئات", LEGAL: "الهوية القانونية", BOX: "صيغ الصناديق", INTEGRATION: "التكاملات", RELEASE: "قرارات التسليم" }) as Record<string, string>)[section] ?? section).join("، ")}.`}
              </p>
            ) : null}
            <WorkspaceFigures
              title={fr ? "Avancement" : "التقدم"}
              items={[
                {
                  id: "names",
                  label: fr ? "Noms arabes à écrire" : "أسماء عربية للكتابة",
                  value: workspace.overview.services_pending + workspace.overview.categories_pending,
                  tone: workspace.overview.services_pending + workspace.overview.categories_pending ? "peach" : "mint",
                  Icon: Languages,
                  href: "#catalogue",
                },
                {
                  id: "legal",
                  label: fr ? "Identité de l’entreprise" : "هوية المؤسسة",
                  value: `${workspace.overview.legal_drafted}/${workspace.overview.legal_total}`,
                  tone: "violet",
                  Icon: Building2,
                  href: "#legal",
                },
                {
                  id: "integrations",
                  label: fr ? "Services à brancher" : "خدمات للربط",
                  value: `${workspace.overview.integrations_drafted}/${workspace.overview.integrations_total}`,
                  tone: "coral",
                  Icon: Plug,
                  href: "#integrations",
                },
                {
                  id: "release",
                  label: fr ? "Décisions à noter" : "قرارات للتسجيل",
                  value: `${workspace.overview.release_drafted}/${workspace.overview.release_total}`,
                  tone: "mint",
                  Icon: ClipboardCheck,
                  href: "#release",
                },
              ]}
            />
            <section id="catalogue" className="client-card client-stack scroll-mt-24" aria-labelledby="preparation-names">
              <WorkspaceHeading
                id="preparation-names"
                Icon={Languages}
                title={fr ? "Noms arabes du catalogue" : "الأسماء العربية للدليل"}
                detail={
                  fr ? "Écrivez le nom arabe sous chaque nom français. Le catalogue en ligne ne change pas tout de suite." : "اكتبوا الاسم العربي تحت كل اسم فرنسي. لا يتغير الدليل المنشور فوراً."
                }
              />
              <CatalogueList
                locale={locale}
                title={fr ? "Services" : "الخدمات"}
                queryName="serviceQ"
                pageName="servicePage"
                queryValue={query.serviceQ ?? ""}
                page={servicePage}
                total={workspace.services.total}
                items={workspace.services.items}
                section="CATALOG_SERVICE_AR"
                href={href}
                preserve={{ categoryQ: query.categoryQ, categoryPage: String(categoryPage) }}
              />
              <CatalogueList
                locale={locale}
                title={fr ? "Catégories" : "الفئات"}
                queryName="categoryQ"
                pageName="categoryPage"
                queryValue={query.categoryQ ?? ""}
                page={categoryPage}
                total={workspace.categories.total}
                items={workspace.categories.items}
                section="CATALOG_CATEGORY_AR"
                href={href}
                preserve={{ serviceQ: query.serviceQ, servicePage: String(servicePage) }}
              />
            </section>
            <WorkspaceDisclosure
              id="legal"
              Icon={Building2}
              tone="violet"
              title={fr ? "Identité de l’entreprise" : "هوية المؤسسة"}
              detail={fr ? "Ces informations rempliront les pages légales. Rien n’est publié ici." : "ستملأ هذه المعلومات الصفحات القانونية. لا يُنشر شيء هنا."}
            >
              <DraftSection
                locale={locale}
                section="LEGAL"
                items={workspace.legal.items}
                multilineKeys={["LEGAL_ENTITY_ADDRESS", "LEGAL_HOST_ADDRESS", "LEGAL_RETENTION_FR", "LEGAL_RETENTION_AR", "LEGAL_TERMS_APPROVAL_REFERENCE"]}
              />
            </WorkspaceDisclosure>
            <WorkspaceDisclosure
              id="box"
              Icon={Package}
              tone="peach"
              title={fr ? "Formules Box" : "صيغ الصناديق"}
              detail={fr ? "Ce que chaque formule contient. Aucun prix n’est créé." : "ما تتضمنه كل صيغة. لا يُنشأ أي سعر."}
            >
              <div className="client-stack">
                <BoxFormulaForm locale={locale} idempotencyKeys={{ quota: randomUUID(), privileges: randomUUID(), conditions: randomUUID() }} />
                {workspace.box.items.map((item) => (
                  <PreparationField key={item.key} locale={locale} section="BOX" item={item} idempotencyKey={randomUUID()} multiline />
                ))}
              </div>
            </WorkspaceDisclosure>
            <WorkspaceDisclosure
              id="integrations"
              Icon={Plug}
              tone="coral"
              title={fr ? "Services à brancher" : "خدمات للربط"}
              detail={fr ? "Le fournisseur choisi pour chaque service, et sa clé. La clé n’est jamais réaffichée." : "المزود المختار لكل خدمة ومفتاحه. لا يُعرض المفتاح مجدداً."}
            >
              <DraftSection locale={locale} section="INTEGRATION" items={workspace.integrations.items} secret />
            </WorkspaceDisclosure>
            <WorkspaceDisclosure
              id="release"
              Icon={ClipboardCheck}
              tone="mint"
              title={fr ? "Décisions avant la mise en ligne" : "قرارات قبل التشغيل"}
              detail={fr ? "La référence de chaque décision signée avant la mise en ligne." : "مرجع كل قرار موقع قبل التشغيل."}
            >
              <DraftSection locale={locale} section="RELEASE" items={workspace.release.items} multiline />
            </WorkspaceDisclosure>
          </>
        )}
        <AdminStep1Gate locale={locale} current="preparation" />
      </div>
    </AdminAppShell>
  );
}

function CatalogueList({
  locale,
  title,
  queryName,
  pageName,
  queryValue,
  page,
  total,
  items,
  section,
  href,
  preserve,
}: {
  locale: "fr" | "ar";
  title: string;
  queryName: string;
  pageName: string;
  queryValue: string;
  page: number;
  total: number;
  items: PreparationItem[];
  section: PreparationSection;
  href: (patch: Record<string, string | undefined>) => string;
  preserve: Record<string, string | undefined>;
}) {
  const fr = locale === "fr";
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="grid gap-3">
      <h3 className="font-semibold">
        {title} · {total}
      </h3>
      {total > pageSize || queryValue ? (
        <form className="ws-form" role="search" action={`/${locale}/administration/preparation`}>
          <WorkspaceField wide id={queryName} label={fr ? "Rechercher un nom" : "البحث عن اسم"}>
            <input id={queryName} name={queryName} type="search" defaultValue={queryValue} />
          </WorkspaceField>
          {Object.entries(preserve).map(([key, value]) => (value && value !== "1" ? <input key={key} type="hidden" name={key} value={value} /> : null))}
          <div className="ws-form__foot">
            <button type="submit" className="admin-soft-cta">
              {fr ? "Rechercher" : "بحث"}
            </button>
          </div>
        </form>
      ) : null}
      {items.length === 0 ? (
        <p>{queryValue ? (fr ? "Aucun nom ne correspond à cette recherche." : "لا يوجد اسم يطابق هذا البحث.") : fr ? "Tous les noms arabes sont écrits." : "كُتبت كل الأسماء العربية."}</p>
      ) : (
        <CatalogueNamesForm key={`${section}-${page}-${queryValue}`} locale={locale} section={section} rows={items.map((item) => ({ item, idempotencyKey: randomUUID() }))} />
      )}
      {pages > 1 ? (
        <nav className="workspace-pager" aria-label={title}>
          {page > 1 ? (
            <Link rel="prev" href={href({ [pageName]: String(page - 1) })}>
              {fr ? "Précédent" : "السابق"}
            </Link>
          ) : null}
          <span>
            {page} / {pages}
          </span>
          {page < pages ? (
            <Link rel="next" href={href({ [pageName]: String(page + 1) })}>
              {fr ? "Suivant" : "التالي"}
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

function DraftSection({
  locale,
  section,
  items,
  secret = false,
  multiline = false,
  multilineKeys = [],
}: {
  locale: "fr" | "ar";
  section: PreparationSection;
  items: PreparationItem[];
  secret?: boolean;
  multiline?: boolean;
  multilineKeys?: string[];
}) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {items.map((item) => (
        <PreparationField key={item.key} locale={locale} section={section} item={item} idempotencyKey={randomUUID()} secret={secret} multiline={multiline || multilineKeys.includes(item.key)} />
      ))}
    </div>
  );
}
