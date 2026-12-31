import { BookOpen,CircleAlert,ClipboardList,GitBranch,Globe,Hourglass,LibraryBig,ListChecks,MessageCircleQuestion,Rocket } from "lucide-react";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { presentCatalogEntityLabel } from "@/modules/shared/lib/catalogue-builder/model";
import { createServerCatalogBuilderRepository } from "@/modules/shared/lib/catalogue-builder/server-repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getBuilderMessages } from "@/modules/shared/catalogue-builders/messages";
import { ReleaseWorkflow } from "@/modules/admin/screens/catalogue/release-workflow";
import { QuestionBuilder } from "@/modules/shared/catalogue-builders/question-builder";
import { QuestionnaireBuilder } from "@/modules/shared/catalogue-builders/questionnaire-builder";
import { RuleBuilder } from "@/modules/shared/catalogue-builders/rule-builder";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";

export const dynamic = "force-dynamic";

function queryValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export default async function CatalogueReleaseAdministrationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const libraryId = queryValue(query.library);
  const selectedServiceId = queryValue(query.service);
  const context = new URLSearchParams();
  for (const key of ["organizationId", "library", "service"] as const) {
    const value = queryValue(query[key]);
    if (value) context.set(key, value);
  }
  const contextQuery = context.size ? `?${context.toString()}` : "";
  const catalogueHref = `/${locale}/administration/catalogue${contextQuery}`;
  const repository = await createServerCatalogBuilderRepository();
  const result = await repository.loadWorkspace(libraryId);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: catalogueHref }));
  const messages = getBuilderMessages(locale);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const libraries = result.status === "success" ? result.value.libraries : [], services = result.status === "success" ? result.value.services : [];
  const online = libraries.filter((item) => item.currentReleaseId).length;
  const contextHref = (library?: string, service?: string) => {
    const next = new URLSearchParams();
    const organizationId = queryValue(query.organizationId);
    if (organizationId) next.set("organizationId", organizationId);
    if (library) next.set("library", library);
    if (service) next.set("service", service);
    return `/${locale}/administration/catalogue${next.size ? `?${next}` : ""}`;
  };

  const selectedLibrary = result.status === "success" ? result.value.libraries.find((item) => item.id === libraryId) : undefined;
  const selectedService = result.status === "success" ? result.value.services.find((item) => item.id === selectedServiceId) : undefined;

  return (
    <AdminModulePage locale={locale} active="catalog" path="catalogue" title={t("Catalogue des services", "دليل الخدمات")} lead={t("Les services que les clients peuvent demander, et les questions qu’on leur pose.", "الخدمات التي يمكن للعملاء طلبها والأسئلة المطروحة عليهم.")} querySuffix={context.toString()}>
      <div className="client-page">
      {result.status === "error" ? (
        <WorkspaceEmpty
          Icon={CircleAlert}
          title={result.reason === "FORBIDDEN" ? messages.forbiddenLoad : t("Le catalogue ne s’est pas chargé", "لم يتم تحميل الدليل")}
          detail={result.reason === "FORBIDDEN" ? t("Demandez le rôle « Gestionnaire du catalogue » à un administrateur.", "اطلبوا دور « مدير الدليل » من مسؤول.") : t("Réessayez, ou repartez de la liste des bibliothèques.", "أعيدوا المحاولة أو عودوا إلى قائمة المكتبات.")}
        >
          <a className="admin-primary-cta" href={catalogueHref}>
            {messages.retry}
          </a>
          <Link className="admin-soft-cta" href={`/${locale}/administration/catalogue`}>
            {t("Toutes les bibliothèques", "كل المكتبات")}
          </Link>
        </WorkspaceEmpty>
      ) : (
        <>
          {!selectedLibrary ? (
            <>
              <WorkspaceFigures
                title={t("Chiffres clés", "الأرقام الأساسية")}
                items={[
                  { id: "libraries", label: t("Bibliothèques", "المكتبات"), value: libraries.length, tone: "violet", Icon: LibraryBig },
                  { id: "online", label: t("En ligne", "متاحة"), value: online, tone: "mint", Icon: Globe },
                  { id: "offline", label: t("Pas encore en ligne", "غير متاحة بعد"), value: libraries.length - online, tone: "peach", Icon: Hourglass },
                ]}
              />
              <section id="domaines" className="client-card scroll-mt-24" aria-labelledby="catalogue-libraries">
                <WorkspaceHeading id="catalogue-libraries" Icon={LibraryBig} title={t("Choisissez une bibliothèque", "اختاروا مكتبة")} detail={t("Chacune regroupe les services d’un métier.", "تضم كل مكتبة خدمات مهنة.")} />
                {libraries.length === 0 ? (
                  <WorkspaceEmpty Icon={LibraryBig} title={t("Aucune bibliothèque", "لا توجد مكتبة")} detail={t("Aucune bibliothèque approuvée n’est visible avec votre compte.", "لا توجد مكتبة معتمدة ظاهرة لحسابكم.")} />
                ) : (
                  <PagedList
                    className="ws-cards"
                    pageSize={12}
                    locale={locale}
                    label={t("Bibliothèques", "المكتبات")}
                    items={libraries.map((library) => (
                      <li key={library.id}>
                        <div className="ws-cards__head">
                          <h3>{presentCatalogEntityLabel(locale, library)}</h3>
                          <span className="client-status-chip" data-tone={library.currentReleaseId ? "mint" : "peach"}>
                            {library.currentReleaseId ? t("En ligne", "متاحة") : t("À préparer", "قيد الإعداد")}
                          </span>
                        </div>
                        <Link className="admin-soft-cta justify-self-start" href={contextHref(library.id)}>
                          {t("Voir ses services", "عرض خدماتها")}
                        </Link>
                      </li>
                    ))}
                  />
                )}
              </section>
            </>
          ) : !selectedService ? (
            <section id="domaines" className="client-card scroll-mt-24" aria-labelledby="catalogue-services">
              <WorkspaceHeading id="catalogue-services" Icon={BookOpen} title={presentCatalogEntityLabel(locale, selectedLibrary)} detail={t("Choisissez le service à modifier.", "اختاروا الخدمة المراد تعديلها.")}>
                <Link className="admin-soft-cta" href={contextHref()}>
                  {t("Changer de bibliothèque", "تغيير المكتبة")}
                </Link>
              </WorkspaceHeading>
              {selectedServiceId ? <p className="client-access-note">{t("Ce service n’appartient pas à cette bibliothèque. Choisissez-en un autre.", "هذه الخدمة لا تنتمي إلى هذه المكتبة. اختاروا خدمة أخرى.")}</p> : null}
              {services.length === 0 ? (
                <WorkspaceEmpty Icon={BookOpen} title={t("Aucun service", "لا توجد خدمة")} detail={t("Cette bibliothèque n’a pas encore de service.", "لا تضم هذه المكتبة أي خدمة بعد.")} />
              ) : (
                <PagedList
                  className="ws-cards"
                  pageSize={24}
                  locale={locale}
                  label={t("Services", "الخدمات")}
                  items={services.map((service) => (
                    <li key={service.id}>
                      <div className="ws-cards__head">
                        <h3>{presentCatalogEntityLabel(locale, service)}</h3>
                        <span className="client-status-chip" data-tone={service.status === "PUBLISHED" ? "mint" : service.status === "ARCHIVED" ? "sky" : "peach"}>
                          {messages.entityStatuses[service.status]}
                        </span>
                      </div>
                      <Link className="admin-soft-cta justify-self-start" href={contextHref(selectedLibrary.id, service.id)}>
                        {t("Modifier", "تعديل")}
                      </Link>
                    </li>
                  ))}
                />
              )}
            </section>
          ) : (
            <section id="domaines" className="client-card scroll-mt-24" aria-labelledby="catalogue-service">
              <WorkspaceHeading id="catalogue-service" Icon={BookOpen} title={presentCatalogEntityLabel(locale, selectedService)} detail={presentCatalogEntityLabel(locale, selectedLibrary)}>
                <Link className="admin-soft-cta" href={contextHref(selectedLibrary.id)}>
                  {t("Changer de service", "تغيير الخدمة")}
                </Link>
              </WorkspaceHeading>
              <nav className="client-tabs" aria-label={t("Étapes", "الخطوات")}>
                <a href={`${catalogueHref}#questions`}>{t("1. Questions", "1. الأسئلة")}</a>
                <a href={`${catalogueHref}#questionnaires`}>{t("2. Questionnaire", "2. الاستبيان")}</a>
                <a href={`${catalogueHref}#regles`}>{t("3. Règles", "3. القواعد")}</a>
                <a href={`${catalogueHref}#publications`}>{t("4. Mise en ligne", "4. النشر")}</a>
              </nav>
            </section>
          )}
          {selectedLibrary && selectedService ? (
            <>
              <WorkspaceDisclosure id="questions" open Icon={MessageCircleQuestion} title={t("Ajouter une question", "إضافة سؤال")} detail={t("Écrite en français et en arabe, puis relue par une autre personne.", "تُكتب بالفرنسية والعربية ثم يراجعها شخص آخر.")}>
                <QuestionBuilder
                  locale={locale}
                  library={selectedLibrary}
                  service={selectedService}
                  messages={messages}
                  commandIdentity={{ idempotencyKey: randomUUID(), correlationId: randomUUID() }}
                />
              </WorkspaceDisclosure>
              <WorkspaceDisclosure id="questionnaires" Icon={ClipboardList} tone="mint" title={t("Créer un questionnaire", "إنشاء استبيان")} detail={t("Il regroupe les questions posées au client ou au sous-traitant.", "يجمع الأسئلة المطروحة على العميل أو المتعاقد.")}>
                <QuestionnaireBuilder locale={locale} library={selectedLibrary} messages={messages} commandIdentity={{ idempotencyKey: randomUUID(), correlationId: randomUUID() }} />
              </WorkspaceDisclosure>
              <WorkspaceDisclosure id="regles" Icon={GitBranch} tone="peach" title={t("Ajouter une règle", "إضافة قاعدة")} detail={t("Une réponse peut montrer, cacher ou bloquer une étape.", "يمكن لإجابة أن تُظهر أو تخفي أو توقف مرحلة.")}>
                <RuleBuilder locale={locale} library={selectedLibrary} messages={messages} commandIdentity={{ idempotencyKey: randomUUID(), correlationId: randomUUID() }} />
              </WorkspaceDisclosure>
              <WorkspaceDisclosure id="publications" Icon={Rocket} tone="coral" title={t("Préparer la mise en ligne", "تحضير النشر")} detail={t("Rassemblez les services approuvés, puis envoyez à la relecture.", "اجمعوا الخدمات المعتمدة ثم أرسلوها للمراجعة.")}>
                <ReleaseWorkflow
                  locale={locale}
                  library={selectedLibrary}
                  service={selectedService}
                  draftReleases={result.value.draftReleases}
                  approvedVersions={result.value.approvedServiceVersions.filter((item) => item.serviceId === selectedService.id)}
                  messages={messages}
                  commandIdentities={{
                    create: { idempotencyKey: randomUUID(), correlationId: randomUUID() },
                    add: { idempotencyKey: randomUUID(), correlationId: randomUUID() },
                    submit: { idempotencyKey: randomUUID(), correlationId: randomUUID() },
                  }}
                />
              </WorkspaceDisclosure>
            </>
          ) : null}
          <section className="client-card" aria-labelledby="catalogue-next">
            <WorkspaceHeading id="catalogue-next" Icon={ListChecks} tone="mint" title={t("Vérifier et mettre en ligne", "التحقق والنشر")} detail={t("Les étapes après l’écriture.", "المراحل بعد الكتابة.")} />
            <ul className="ws-cards">
              {[
                { href: `/${locale}/administration/catalogue/validation${contextQuery}`, title: t("Tester les règles", "اختبار القواعد"), text: t("Répondez comme un client et voyez ce qui se passe.", "أجيبوا كعميل وشاهدوا النتيجة.") },
                { href: `/${locale}/administration/catalogue/revues${contextQuery}`, title: t("Relire les changements", "مراجعة التغييرات"), text: t("Approuvez ou refusez ce qu’une autre personne a écrit.", "وافقوا على ما كتبه شخص آخر أو ارفضوه.") },
                { href: `/${locale}/administration/catalogue/publications${contextQuery}`, title: t("Versions en ligne", "الإصدارات المتاحة"), text: t("Voyez ce que les clients utilisent aujourd’hui.", "شاهدوا ما يستخدمه العملاء اليوم.") },
                { href: `/${locale}/administration/catalogue/calendrier${libraryId ? `?${new URLSearchParams({ library: libraryId })}` : ""}`, title: t("Dates des versions", "تواريخ الإصدارات"), text: t("Corrigez deux versions qui se chevauchent.", "صححوا إصدارين متداخلين.") },
              ].map((item) => (
                <li key={item.href}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  <Link className="admin-soft-cta justify-self-start" href={item.href}>
                    {t("Ouvrir", "فتح")}
                    <span className="sr-only"> — {item.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      </div>
    </AdminModulePage>
  );
}
