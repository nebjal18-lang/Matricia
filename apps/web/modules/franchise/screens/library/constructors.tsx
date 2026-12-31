import { FranchiseRuleEditor } from "./rule-editor";
import { QuestionnaireCompositionEditor } from "./composition-editor";
import Link from "@/modules/shared/ui/intent-link";
import { CheckCircle2,Copy,FileText,FlaskConical } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { getFranchiseBuilderMessages } from "@/modules/franchise/data/library/builder-messages";
import { QuestionnaireBuilder } from "@/modules/shared/catalogue-builders/questionnaire-builder";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import type { FranchiseCatalogRow,FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { StatusChip } from "./library-boards";
import { FranchiseArchiveServiceForm,FranchiseCatalogSubmitForm,FranchiseCloneQuestionnaireForm,FranchiseDuplicateServiceForm,FranchisePublishReleaseForm } from "./catalog-commands";
import { FranchiseServiceCommandForms,FranchiseServiceDraftForm } from "./service-builder";
import { FranchiseQuestionnaireSandbox } from "./sandbox-form";

export function FranchiseServiceConstructor({
  locale,
  query,
  workspace,
  service,
  createMode,
  commandIdentity,
  organizationId,
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  service: FranchiseCatalogRow | null;
  createMode: boolean;
  commandIdentity: { idempotencyKey: string; correlationId: string };
  organizationId: string | null;
}) {
  const c = libraryCopy(locale);
  const title = service?.title ?? c.createService;
  const description = service?.description ?? c.servicePreviewFallback;
  const storedDeliverables = service?.command?.fulfillmentConfig.deliverables;
  const deliverables = Array.isArray(storedDeliverables)
    ? storedDeliverables.flatMap((item: unknown) => {
        if (typeof item === "string") return [item];
        if (item && typeof item === "object") {
          const text = (item as Record<string, unknown>)[locale === "ar" ? "label_ar" : "label_fr"];
          return typeof text === "string" ? [text] : [];
        }
        return [];
      })
    : [];
  return (
    <main className="client-page">
      <div className="ws-split" data-side="end">
        <section className="client-card" aria-labelledby="service-form">
          <WorkspaceHeading id="service-form" Icon={FileText} title={service ? c.generalInfo : c.serviceConstructorTitle}>
            {service ? <StatusChip status={service.status} locale={locale} /> : null}
          </WorkspaceHeading>
          {createMode || !service ? (
            <FranchiseServiceDraftForm locale={locale} workspace={workspace} commandIdentity={commandIdentity} organizationId={organizationId} />
          ) : service.command ? (
            <FranchiseServiceCommandForms locale={locale} workspace={workspace} service={service} commandIdentity={commandIdentity} organizationId={organizationId} />
          ) : (
            <dl className="franchise-props">
              <div>
                <dt>{c.labelFr}</dt>
                <dd>{service.nameFr ?? service.title}</dd>
              </div>
              <div>
                <dt>{c.labelAr}</dt>
                <dd dir="rtl" lang="ar">
                  {service.nameAr ?? "—"}
                </dd>
              </div>
              <div>
                <dt>{c.linked}</dt>
                <dd>
                  {service.category ?? "—"} / {service.subcategory ?? "—"}
                </dd>
              </div>
              <div>
                <dt>{c.version}</dt>
                <dd>{service.versionLabel ?? "—"}</dd>
              </div>
            </dl>
          )}
        </section>
        <section className="client-card" aria-labelledby="service-preview">
          <WorkspaceHeading id="service-preview" Icon={CheckCircle2} tone="mint" title={c.clientPreview} detail={c.previewIndicative} />
          <strong>{title}</strong>
          <p>{description}</p>
          <h3>{c.includedDeliverables}</h3>
          {deliverables.length === 0 ? (
            <p className="client-access-note">{locale === "ar" ? "لم تُحفظ مخرجات لهذا الإصدار بعد." : "Aucun livrable n’a encore été enregistré pour cette version."}</p>
          ) : (
            <ul className="franchise-can">
              {deliverables.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          <div className="ws-actions">
            {service ? (
              <Link href={`/${locale}/franchise/services/${service.id}/simulation${query}`} className="client-ghost-link">
                {c.simulate}
              </Link>
            ) : null}
            <Link href={`/${locale}/franchise/services${query}`} className="client-ghost-link">
              {locale === "ar" ? "كل الخدمات" : "Tous les services"}
            </Link>
          </div>
        </section>
      </div>
      {service?.command ? (
        <WorkspaceDisclosure
          id="service-more"
          Icon={Copy}
          tone="peach"
          title={locale === "ar" ? "نسخ أو أرشفة" : "Dupliquer ou archiver"}
          detail={locale === "ar" ? "النسخة خدمة مستقلة؛ الأرشفة تسحب الخدمة من المكتبة." : "La copie devient un service à part ; l’archivage retire le service de la bibliothèque."}
        >
          <div className="ws-pair">
            <section>
              <h3>{c.duplicateService}</h3>
              <FranchiseDuplicateServiceForm locale={locale} workspace={workspace} service={service} commandIdentity={commandIdentity} organizationId={organizationId} />
            </section>
            <section>
              <h3>{c.archiveService}</h3>
              <FranchiseArchiveServiceForm locale={locale} workspace={workspace} service={service} commandIdentity={commandIdentity} organizationId={organizationId} />
            </section>
          </div>
        </WorkspaceDisclosure>
      ) : null}
      {service?.status === "APPROVED" ? <FranchisePublishReleaseForm locale={locale} workspace={workspace} commandIdentity={commandIdentity} organizationId={organizationId} /> : null}
    </main>
  );
}

export function FranchiseServiceSimulation({ locale, service }: { locale: Locale; service: FranchiseCatalogRow }) {
  const c = libraryCopy(locale);
  return (
    <main className="client-page">
      <section className="client-card" aria-labelledby="service-simulation-title">
        <h2 id="service-simulation-title">
          {locale === "ar" ? "معاينة الخدمة" : "Aperçu du service"} : {service.title}
        </h2>
        <p className="mt-2">{locale === "ar" ? "هذه معاينة للنسخة الحالية. لا تغيّر بيانات الخدمة." : "Aperçu de la version actuelle. Cette consultation ne modifie pas le service."}</p>
        <StatusChip status={service.status} locale={locale} />
        <dl className="franchise-props mt-5">
          <div>
            <dt>{c.version}</dt>
            <dd>{service.versionLabel ?? "—"}</dd>
          </div>
          <div>
            <dt>{c.labelFr}</dt>
            <dd lang="fr">{service.nameFr ?? service.title}</dd>
          </div>
          <div>
            <dt>{c.labelAr}</dt>
            <dd lang="ar" dir="rtl">
              {service.nameAr ?? "—"}
            </dd>
          </div>
          <div>
            <dt>{c.linked}</dt>
            <dd>
              {service.category ?? "—"} / {service.subcategory ?? "—"}
            </dd>
          </div>
        </dl>
        <p className="mt-4">{service.description ?? c.servicePreviewFallback}</p>
      </section>
    </main>
  );
}

export function FranchiseQuestionnaireConstructor({
  locale,
  query,
  workspace,
  selectedId,
  createMode,
  commandIdentity,
  organizationId = null,
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  selectedId: string | null;
  createMode: boolean;
  commandIdentity: { idempotencyKey: string; correlationId: string };
  organizationId?: string | null;
}) {
  const c = libraryCopy(locale);
  const selected = workspace.questionnaires.find((item) => item.id === selectedId) ?? workspace.questionnaires[0] ?? null;
  return (
    <main className="client-page">
      {createMode && !workspace.mandate.currentReleaseId ? (
        <p className="client-access-note" role="status">
          {locale === "ar"
            ? "لا توجد نسخة منشورة نشطة لهذه المكتبة. يجب نشر نسخة من الدليل قبل إنشاء استبيان مرتبط بها."
            : "Aucune publication active pour cette bibliothèque. Une version du catalogue doit être publiée avant de créer un questionnaire lié à celle-ci."}{" "}
          <Link href={`/${locale}/franchise/bibliotheque/version${query}`} className="underline">
            {locale === "ar" ? "عرض إصدار المكتبة" : "Voir la version de la bibliothèque"}
          </Link>
        </p>
      ) : null}
      {createMode || !selected ? (
        <QuestionnaireBuilder
          locale={locale}
          messages={getFranchiseBuilderMessages(locale)}
          library={{ id: workspace.mandate.libraryId, code: workspace.mandate.libraryName, currentReleaseId: workspace.mandate.currentReleaseId }}
          commandIdentity={commandIdentity}
        />
      ) : (
        <>
          <QuestionnaireCompositionEditor key={selected.draftVersionId ?? selected.id} workspace={workspace} selected={selected} locale={locale} organizationId={organizationId} />
          <section className="client-card" aria-labelledby="questionnaire-submit">
            <WorkspaceHeading id="questionnaire-submit" Icon={CheckCircle2} tone="mint" title={locale === "ar" ? "الإرسال والنسخ" : "Soumettre ou dupliquer"}>
              <StatusChip status={selected.status} locale={locale} />
              <Link href={`/${locale}/franchise/questionnaires/${selected.id}/simulation${query}`} className="client-ghost-link">
                {locale === "ar" ? "تجربة" : "Tester le questionnaire"}
              </Link>
            </WorkspaceHeading>
            <FranchiseCatalogSubmitForm locale={locale} workspace={workspace} item={selected} commandIdentity={commandIdentity} organizationId={organizationId} />
            <details className="ws-more">
              <summary>{locale === "ar" ? "نسخ الاستبيان" : "Dupliquer ce questionnaire"}</summary>
              <FranchiseCloneQuestionnaireForm locale={locale} workspace={workspace} item={selected} commandIdentity={commandIdentity} organizationId={organizationId} />
            </details>
          </section>
        </>
      )}
      <Link href={`/${locale}/franchise/questionnaires${query}`} className="client-ghost-link">
        {c.cancel}
      </Link>
    </main>
  );
}

export function FranchiseClientPreviewBranches({
  locale,
  query,
  workspace,
  questionnaireId,
  organizationId = null,
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  questionnaireId: string | null;
  organizationId?: string | null;
}) {
  const selected = workspace.questionnaires.find((item) => item.id === questionnaireId) ?? workspace.questionnaires[0] ?? null;
  return (
    <main className="client-page">
      <section className="client-card client-stack" aria-labelledby="questionnaire-simulation">
        <WorkspaceHeading id="questionnaire-simulation" Icon={FlaskConical} title={locale === "ar" ? "محاكاة الاستبيان" : "Simulation du questionnaire"} detail={locale === "ar" ? "أجيبوا كما يفعل العميل لتروا نتيجة القواعد. لا يُسجَّل أي شيء." : "Répondez comme un client pour voir ce que les règles décident. Rien n’est enregistré."} />
        <FranchiseQuestionnaireSandbox key={selected?.id} locale={locale} workspace={workspace} organizationId={organizationId} selectedQuestionnaireId={selected?.id ?? null} />
      </section>
      <Link href={`/${locale}/franchise/questionnaires${query}`} className="client-ghost-link">
        {locale === "ar" ? "العودة إلى الاستبيانات" : "Retour aux questionnaires"}
      </Link>
    </main>
  );
}

export function FranchiseRuleConstructor({
  locale,
  query,
  workspace,
  selectedId,
  createMode,
  commandIdentity,
  organizationId = null,
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  selectedId: string | null;
  createMode: boolean;
  commandIdentity: { idempotencyKey: string; correlationId: string };
  organizationId?: string | null;
}) {
  const selected = createMode ? null : (workspace.rules.find((item) => item.id === selectedId) ?? workspace.rules[0] ?? null);
  return (
    <main className="client-page">
      <FranchiseRuleEditor key={selected?.id ?? "new"} locale={locale} workspace={workspace} selected={selected} organizationId={organizationId} />
      {selected ? <FranchiseCatalogSubmitForm locale={locale} workspace={workspace} item={selected} commandIdentity={commandIdentity} organizationId={organizationId} /> : null}
      <Link href={`/${locale}/franchise/regles${query}`} className="client-ghost-link">
        {locale === "ar" ? "العودة إلى القواعد" : "Retour aux règles"}
      </Link>
    </main>
  );
}
