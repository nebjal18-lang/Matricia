import Link from "@/modules/shared/ui/intent-link";
import { CheckCircle2, Circle, ClipboardCheck } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type {
  ProviderFolderState,
  ProviderPartnerContractState,
  ProviderQualificationProgress,
  ProviderQualificationStepId,
  ProviderServicesState,
} from "@/modules/provider/data/qualification/progress";

const copy = {
  fr: {
    title: "Où en est votre dossier",
    progress: (done: number, total: number, percent: number) => `${done} étape${done > 1 ? "s" : ""} sur ${total} · ${percent} %`,
    steps: {
      company: "Entreprise",
      services: "Services et régions",
      documents: "Pièces justificatives",
      questionnaire: "Questionnaire",
      capacity: "Capacité",
      contract: "Contrat partenaire",
    } satisfies Record<ProviderQualificationStepId, string>,
    next: {
      company: "Compléter mon entreprise",
      services: "Déclarer mes services et régions",
      documents: "Ajouter mes pièces",
      questionnaire: "Remplir le questionnaire",
      capacity: "Indiquer ma capacité",
      contract: "Signer le contrat partenaire",
    } satisfies Record<ProviderQualificationStepId, string>,
    done: "Fait",
    todo: "À faire",
    folder: {
      incomplete: "Dossier à compléter",
      under_review: "En cours d’examen par Matricia",
      information_required: "Informations demandées par Matricia",
      qualified: "Dossier qualifié",
      restricted: "Activité restreinte",
    } satisfies Record<ProviderFolderState, string>,
    folderLead: {
      incomplete: "Terminez les étapes restantes : votre dossier sera examiné dès qu’il sera complet.",
      under_review: "Toutes les étapes sont faites. Vous serez prévenu dès la décision.",
      information_required: "Matricia vous demande un complément. Complétez votre dossier ou écrivez-nous.",
      qualified: "Vous recevez les demandes compatibles avec vos services.",
      restricted: "Certaines activités sont suspendues. Contactez Matricia pour demander un réexamen.",
    } satisfies Record<ProviderFolderState, string>,
    qualifiedOpenTitle: "Entreprise acceptée, dossier à compléter",
    qualifiedOpen: "Matricia a accepté votre entreprise. Terminez les étapes restantes pour recevoir de nouvelles demandes.",
    contract: {
      signed: "Contrat partenaire signé.",
      pending: "Contrat partenaire en cours de signature.",
      to_sign: "Contrat partenaire à signer avant de recevoir des demandes.",
      required_for_new: "Vos missions en cours continuent. Signez le contrat partenaire pour recevoir de nouvelles demandes.",
      expired: "Contrat partenaire à renouveler pour recevoir de nouvelles demandes.",
    } satisfies Record<ProviderPartnerContractState, string>,
    contractAction: "Voir le contrat partenaire",
    contractLater: "Le contrat partenaire vous sera proposé une fois vos services, vos pièces, le questionnaire et votre capacité renseignés.",
    services: {
      declared: null,
      none: null,
      declare_from_missions: "Vous réalisez déjà des missions : déclarez les services correspondants pour être visible sur de nouvelles demandes.",
    } satisfies Record<ProviderServicesState, string | null>,
    messages: "Écrire à Matricia",
    contactMatricia: "Écrire à Matricia",
    identity: "Votre identité juridique doit être vérifiée par Matricia avant de nouvelles opportunités.",
    identityAction: "Mettre à jour mon identité juridique",
  },
  ar: {
    title: "أين وصل ملفكم",
    progress: (done: number, total: number, percent: number) => `${done} من ${total} خطوات · ${percent}٪`,
    steps: {
      company: "المؤسسة",
      services: "الخدمات والجهات",
      documents: "الوثائق الداعمة",
      questionnaire: "الاستبيان",
      capacity: "القدرة",
      contract: "عقد الشراكة",
    } satisfies Record<ProviderQualificationStepId, string>,
    next: {
      company: "استكمال بيانات مؤسستي",
      services: "التصريح بخدماتي وجهاتي",
      documents: "إضافة وثائقي",
      questionnaire: "ملء الاستبيان",
      capacity: "تحديد قدرتي",
      contract: "توقيع عقد الشراكة",
    } satisfies Record<ProviderQualificationStepId, string>,
    done: "تم",
    todo: "مطلوب",
    folder: {
      incomplete: "ملف يحتاج إلى استكمال",
      under_review: "قيد الفحص لدى ماتريسيا",
      information_required: "معلومات مطلوبة من ماتريسيا",
      qualified: "ملف مؤهل",
      restricted: "نشاط مقيد",
    } satisfies Record<ProviderFolderState, string>,
    folderLead: {
      incomplete: "أكملوا الخطوات المتبقية: سيتم فحص ملفكم بمجرد اكتماله.",
      under_review: "اكتملت جميع الخطوات. سيتم إخباركم فور صدور القرار.",
      information_required: "تطلب ماتريسيا معلومات إضافية. أكملوا ملفكم أو راسلونا.",
      qualified: "تتلقون الطلبات المتوافقة مع خدماتكم.",
      restricted: "بعض الأنشطة موقوفة. تواصلوا مع ماتريسيا لطلب إعادة الفحص.",
    } satisfies Record<ProviderFolderState, string>,
    qualifiedOpenTitle: "مؤسسة مقبولة، ملف يحتاج إلى استكمال",
    qualifiedOpen: "قبلت ماتريسيا مؤسستكم. أكملوا الخطوات المتبقية لتلقي طلبات جديدة.",
    contract: {
      signed: "عقد الشراكة موقع.",
      pending: "عقد الشراكة قيد التوقيع.",
      to_sign: "يجب توقيع عقد الشراكة قبل تلقي الطلبات.",
      required_for_new: "تستمر مهامكم الجارية. وقعوا عقد الشراكة لتلقي طلبات جديدة.",
      expired: "يجب تجديد عقد الشراكة لتلقي طلبات جديدة.",
    } satisfies Record<ProviderPartnerContractState, string>,
    contractAction: "عرض عقد الشراكة",
    contractLater: "سيُقترح عليكم عقد الشراكة بعد إدخال خدماتكم ووثائقكم والاستبيان وقدرتكم.",
    services: {
      declared: null,
      none: null,
      declare_from_missions: "تنجزون مهام بالفعل: صرحوا بالخدمات المقابلة لتظهروا في طلبات جديدة.",
    } satisfies Record<ProviderServicesState, string | null>,
    messages: "مراسلة ماتريسيا",
    contactMatricia: "مراسلة ماتريسيا",
    identity: "يجب أن تتحقق ماتريسيا من هويتكم القانونية قبل فرص جديدة.",
    identityAction: "تحديث هويتي القانونية",
  },
} as const;

export function providerQualificationStepHref(locale: Locale, query: string, step: ProviderQualificationStepId): string {
  const base = `/${locale}/sous-traitant`;
  switch (step) {
    case "company":
      return `${base}/identite${query}`;
    case "services":
      return `${base}/services${query}`;
    case "documents":
      return `${base}/qualification${query}#documents`;
    case "questionnaire":
      return `${base}/qualification${query}#questionnaire`;
    case "capacity":
      return `${base}/qualification${query}#capacite`;
    case "contract":
      return `${base}/entreprise/contrat${query}`;
  }
}

export function providerQualificationNextLabel(locale: Locale, step: ProviderQualificationStepId): string {
  return copy[locale].next[step];
}

const folderTone = { incomplete: "peach", under_review: "sky", information_required: "peach", qualified: "mint", restricted: "coral" } as const satisfies Record<ProviderFolderState, string>;

/** Single status block of the qualification folder: progress, next step, contract. */
export function QualificationOverview({
  locale,
  query,
  progress,
  identityReviewPending = false,
}: {
  locale: Locale;
  query: string;
  progress: ProviderQualificationProgress;
  identityReviewPending?: boolean;
}) {
  const c = copy[locale];
  // Accepted by Matricia, yet some steps still block new requests: never claim the folder is complete.
  const qualifiedOpen = progress.folderState === "qualified" && progress.nextStep !== null;
  const servicesNote = c.services[progress.services];
  // The partner contract is the last step: offered once the earlier steps are done (missions already running keep the link).
  const contractLater = progress.partnerContract === "to_sign" && progress.nextStep !== "contract";
  return (
    <section className="client-card provider-qual-overview" aria-labelledby="provider-qual-overview-title">
      <WorkspaceHeading id="provider-qual-overview-title" Icon={ClipboardCheck} title={c.title} detail={qualifiedOpen ? c.qualifiedOpen : c.folderLead[progress.folderState]}>
        <span className="client-status-chip" data-tone={qualifiedOpen ? "peach" : folderTone[progress.folderState]}>
          {qualifiedOpen ? c.qualifiedOpenTitle : c.folder[progress.folderState]}
        </span>
        {progress.nextStep ? (
          <Link className="client-cta" href={providerQualificationStepHref(locale, query, progress.nextStep)}>
            {c.next[progress.nextStep]}
          </Link>
        ) : progress.folderState === "restricted" ? (
          // Messages only reach clients: a review request goes through the contact page.
          <Link className="client-cta" href={`/${locale}/contact`}>{c.contactMatricia}</Link>
        ) : progress.folderState === "information_required" ? (
          <Link className="client-cta" href={`/${locale}/contact`}>{c.messages}</Link>
        ) : null}
      </WorkspaceHeading>
      <div className="provider-qual-progress">
        <p id="provider-qual-progress-label">{c.progress(progress.completed, progress.total, progress.percent)}</p>
        <progress className="provider-qual-bar" aria-labelledby="provider-qual-progress-label" max={100} value={progress.percent} />
        <ol className="provider-qual-steps">
          {progress.steps.map((step) => {
            const body = (
              <>
                {step.done ? <CheckCircle2 className="size-4" aria-hidden /> : <Circle className="size-4" aria-hidden />}
                <span>{c.steps[step.id]}</span>
                <small>{step.done ? c.done : c.todo}</small>
              </>
            );
            return (
              <li key={step.id} data-done={step.done ? "true" : "false"}>
                {step.id === "contract" && contractLater ? <span className="provider-qual-step-locked">{body}</span> : <Link href={providerQualificationStepHref(locale, query, step.id)}>{body}</Link>}
              </li>
            );
          })}
        </ol>
      </div>
      {progress.partnerContract !== "signed" || servicesNote || identityReviewPending ? (
        <ul className="provider-qual-notes">
          {progress.partnerContract !== "signed" ? (
            contractLater ? (
              <li><span>{c.contractLater}</span></li>
            ) : (
              <li>
                <span>{c.contract[progress.partnerContract]}</span>
                <Link className="client-text-link" href={`/${locale}/sous-traitant/entreprise/contrat${query}`}>{c.contractAction}</Link>
              </li>
            )
          ) : null}
          {identityReviewPending ? (
            <li>
              <span>{c.identity}</span>
              <Link className="client-text-link" href={`/${locale}/sous-traitant/identite${query}`}>{c.identityAction}</Link>
            </li>
          ) : null}
          {servicesNote ? (
            <li>
              <span>{servicesNote}</span>
              <Link className="client-text-link" href={`/${locale}/sous-traitant/services${query}`}>{c.next.services}</Link>
            </li>
          ) : null}
        </ul>
      ) : null}
      <nav className="provider-qual-links" aria-label={locale === "ar" ? "عناصر أخرى من ملفي" : "Autres éléments de mon dossier"}>
        <Link className="client-text-link" href={`/${locale}/sous-traitant/identite${query}`}>{locale === "ar" ? "الهوية القانونية" : "Identité juridique"}</Link>
        <Link className="client-text-link" href={`/${locale}/sous-traitant/qualification/certifications${query}`}>{locale === "ar" ? "الشهادات" : "Certifications"}</Link>
        {contractLater ? null : <Link className="client-text-link" href={`/${locale}/sous-traitant/entreprise/contrat${query}`}>{locale === "ar" ? "عقد الشراكة" : "Contrat partenaire"}</Link>}
      </nav>
    </section>
  );
}
