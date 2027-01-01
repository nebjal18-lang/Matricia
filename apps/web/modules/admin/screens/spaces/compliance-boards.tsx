import type { ReactNode } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { CheckCircle2,ClipboardCheck,FileText,Gavel,HelpCircle,Hourglass,MessageSquareWarning,Route,TriangleAlert,UsersRound } from "lucide-react";
import { actorOrganizationLabel,adminFixturesHiddenLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import type { ComplianceEvidenceType,SafeComplianceCase } from "@/modules/admin/screens/conformite-clients/actions";
import { getComplianceMessages,type ComplianceMessages } from "@/modules/admin/screens/conformite-clients/messages";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { plural } from "@/modules/shared/lib/format/plural";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { isTestAccount,type TestAccounts } from "@/modules/shared/lib/test-accounts";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

type Filter = "all" | "check" | "complement" | "review" | "decided";
const REQUIRED: readonly ComplianceEvidenceType[] = ["REGISTRATION_DOCUMENT", "REPRESENTATIVE_AUTHORITY", "TAX_DOCUMENT"];
const groups: Record<Exclude<Filter, "all">, readonly SafeComplianceCase["status"][]> = {
  check: ["DOCUMENTS_REQUIRED"],
  complement: ["QUESTION_REQUIRED"],
  review: ["UNDER_REVIEW", "RESPONSE_RECEIVED"],
  decided: ["VERIFIED", "REJECTED"],
};

function deposited(item: SafeComplianceCase) {
  return REQUIRED.filter((type) => item.evidence.some((evidence) => evidence.type === type && evidence.status !== "REJECTED"));
}

/** What the file still waits for, in one line. */
function documentsLine(item: SafeComplianceCase, messages: ComplianceMessages, locale: Locale) {
  const have = deposited(item);
  if (have.length === REQUIRED.length) return locale === "ar" ? "الوثائق الثلاث مودعة" : "Les 3 documents sont déposés";
  const missing = REQUIRED.filter((type) => !have.includes(type)).map((type) => messages.evidenceTypes[type]);
  return `${locale === "ar" ? "ناقص" : "Il manque"} : ${missing.join(" · ")}`;
}

function nextStep(item: SafeComplianceCase, locale: Locale) {
  const ar = locale === "ar";
  switch (item.status) {
    case "UNDER_REVIEW":
      return ar ? "اتخاذ القرار" : "Décider";
    case "RESPONSE_RECEIVED":
      return ar ? "قراءة جواب العميل" : "Lire la réponse du client";
    case "QUESTION_REQUIRED":
      return ar ? "بانتظار جواب العميل" : "Attendre la réponse du client";
    case "DOCUMENTS_REQUIRED":
    case "PROFILE_IN_PROGRESS":
      return ar ? "بانتظار وثائق العميل" : "Attendre les documents du client";
    default:
      return ar ? "لا شيء" : "Rien à faire";
  }
}

export function ComplianceBoard({
  testAccounts,
  locale,
  query,
  cases,
  filter,
  serverCounts,
  fixtureCount = 0,
  includeFixtures = false,
}: {
  testAccounts?: TestAccounts | undefined;
  locale: Locale;
  query: string;
  cases: SafeComplianceCase[];
  filter?: string;
  serverCounts?: Record<Filter, number>;
  fixtureCount?: number;
  includeFixtures?: boolean;
}) {
  const ar = locale === "ar";
  const messages = getComplianceMessages(locale);
  const operational = includeFixtures ? cases : cases.filter((item) => !isTestAccount(testAccounts, { names: [item.organizationName] }));
  const hidden = Math.max(fixtureCount, cases.length - operational.length);
  const active: Filter = filter && filter in groups ? (filter as Filter) : "all";
  const inGroup = (group: Filter) => (group === "all" ? operational : operational.filter((item) => groups[group].includes(item.status)));
  const count = (group: Filter) => serverCounts?.[group] ?? inGroup(group).length;
  const rows = inGroup(active);
  const base = `/${locale}/administration/conformite-clients`;
  const link = (group: Filter, fixtures = includeFixtures) => {
    const params = new URLSearchParams(query);
    if (fixtures) params.set("fixtures", "1");
    else params.delete("fixtures");
    if (group !== "all") params.set("filter", group);
    else params.delete("filter");
    const value = params.toString();
    return value ? `${base}?${value}` : base;
  };
  const pills: readonly [Filter, string][] = [
    ["all", ar ? "الكل" : "Tous"],
    ["review", ar ? "للبت" : "À décider"],
    ["check", ar ? "وثائق منتظرة" : "Documents attendus"],
    ["complement", ar ? "جواب منتظر" : "Réponse attendue"],
    ["decided", ar ? "تم البت" : "Décidés"],
  ];
  return (
    <div className="client-page client-stack">
      <WorkspaceFigures
        title={messages.title}
        items={[
          { id: "review", label: ar ? "ملفات للبت" : "Dossiers à décider", value: count("review"), tone: "coral", Icon: Gavel, href: link("review") },
          { id: "check", label: ar ? "وثائق منتظرة" : "Documents attendus", value: count("check"), tone: "peach", Icon: FileText, href: link("check") },
          { id: "complement", label: ar ? "جواب منتظر" : "Réponse attendue", value: count("complement"), tone: "violet", Icon: Hourglass, href: link("complement") },
          { id: "decided", label: ar ? "تم البت" : "Décidés", value: count("decided"), tone: "mint", Icon: CheckCircle2, href: link("decided") },
        ]}
      />
      <section className="client-card" aria-labelledby="compliance-list">
        <WorkspaceHeading id="compliance-list" Icon={UsersRound} title={ar ? "ملفات العملاء" : "Dossiers clients"} detail={ar ? "افتحوا ملفا لقراءة وثائقه واتخاذ القرار." : "Ouvrez un dossier pour lire ses documents et décider."} />
        <nav className="admin-pills" aria-label={ar ? "تصفية الملفات" : "Filtrer les dossiers"}>
          {pills.map(([id, label]) => (
            <Link key={id} href={link(id)} aria-current={active === id ? "page" : undefined}>
              {label} ({count(id)})
            </Link>
          ))}
        </nav>
        {hidden > 0 && !includeFixtures ? (
          <p role="status" className="client-access-note">
            {adminFixturesHiddenLabel(hidden, locale)}{" "}
            <Link className="client-text-link" href={link(active, true)}>
              {ar ? "إظهارها" : "Les afficher"}
            </Link>
          </p>
        ) : null}
        {rows.length ? (
          <PagedTable
            locale={locale}
            label={messages.title}
            className="client-space-table"
            head={
              <thead>
                <tr>
                  <th>{ar ? "العميل" : "Client"}</th>
                  <th>{ar ? "الحالة" : "État"}</th>
                  <th>{ar ? "الخطوة التالية" : "Prochaine étape"}</th>
                  <th>
                    <span className="sr-only">{ar ? "إجراء" : "Action"}</span>
                  </th>
                </tr>
              </thead>
            }
            rows={rows.map((item) => {
              const open = item.anomalies.filter((anomaly) => anomaly.status === "OPEN").length;
              return (
                <tr key={item.id}>
                  <td>
                    <strong>{actorOrganizationLabel(item.organizationName, locale)}</strong>
                    <small className="ws-cell-note">{documentsLine(item, messages, locale)}</small>
                    {open ? <small className="ws-cell-note">{plural(open, locale, { one: "{n} point à corriger", other: "{n} points à corriger" }, { one: "نقطة للتصحيح", two: "نقطتان للتصحيح", few: "{n} نقاط للتصحيح", other: "{n} نقطة للتصحيح" })}</small> : null}
                  </td>
                  <td>
                    <span className="client-status-chip" data-tone={statusTone(item.status)}>
                      {messages.statuses[item.status]}
                    </span>
                  </td>
                  <td>{nextStep(item, locale)}</td>
                  <td>
                    <Link href={`${base}/${item.id}${query}`} className="admin-soft-cta">
                      {ar ? "فتح" : "Ouvrir"}
                    </Link>
                  </td>
                </tr>
              );
            })}
          />
        ) : (
          <p className="client-access-note">{active === "all" ? messages.empty : ar ? "لا يوجد ملف في هذه الخانة." : "Aucun dossier dans cette catégorie."}</p>
        )}
      </section>
      <WorkspaceDisclosure Icon={Route} tone="mint" title={ar ? "كيف يتم ذلك" : "Comment ça se passe"} detail={ar ? "من إيداع الوثائق إلى القرار." : "Du dépôt des documents à la décision."}>
        <ol className="ws-steps">
          <li>{ar ? "يودع العميل وثائقه الثلاث: السجل التجاري وصلاحية الممثل والشهادة الجبائية." : "Le client dépose ses trois documents : immatriculation, pouvoir du représentant et document fiscal."}</li>
          <li>{ar ? "يقرأ شخص أول الوثائق ويتحقق من المعرفات." : "Une première personne lit les documents et vérifie les numéros officiels."}</li>
          <li>{ar ? "إذا نقص شيء، يرسل سؤال إلى العميل فيجيب عنه." : "S’il manque quelque chose, elle pose une question au client, qui y répond."}</li>
          <li>{ar ? "يقرر شخص ثان. بعد القبول يمكن للعميل أن يبدأ." : "Une deuxième personne décide. Une fois validé, le client peut commencer."}</li>
        </ol>
      </WorkspaceDisclosure>
    </div>
  );
}

/** One file: what is missing, what was answered, then the decision. */
export function ComplianceDecisionBoard({
  locale,
  query,
  item,
  form,
  evaluation,
  questionForms = {},
  responseForms = {},
}: {
  locale: Locale;
  query: string;
  item: SafeComplianceCase;
  form: ReactNode;
  evaluation?: ReactNode;
  /** One form per open anomaly, by anomaly id. */
  questionForms?: Record<string, ReactNode>;
  /** One form per answered question, by question id. */
  responseForms?: Record<string, ReactNode>;
}) {
  const ar = locale === "ar";
  const messages = getComplianceMessages(locale);
  const decidable = groups.review.includes(item.status);
  const decided = groups.decided.includes(item.status);
  const identity = `/${locale}/administration/conformite-clients/${item.id}/identite${query}`;
  const have = deposited(item);
  return (
    <div className="client-page client-stack">
      <section className="client-card" aria-labelledby="compliance-file">
        <WorkspaceHeading id="compliance-file" Icon={FileText} title={actorOrganizationLabel(item.organizationName, locale)} detail={`${ar ? "آخر تحديث" : "Mis à jour le"} ${formatDateTimeCasablanca(item.updatedAt, locale)}`}>
          <span className="client-status-chip" data-tone={statusTone(item.status)}>
            {messages.statuses[item.status]}
          </span>
        </WorkspaceHeading>
        <ul className="ws-lines ws-lines--list">
          {REQUIRED.map((type) => {
            const evidence = item.evidence.find((entry) => entry.type === type);
            return (
              <li key={type}>
                <span>{messages.evidenceTypes[type]}</span>
                <span className="client-status-chip" data-tone={!evidence ? "peach" : evidence.status === "VERIFIED" ? "mint" : evidence.status === "REJECTED" ? "coral" : "violet"}>
                  {evidence ? messages.evidenceStatuses[evidence.status] : ar ? "غير مودع" : "Non déposé"}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="ws-actions">
          <Link href={identity} className="admin-soft-cta">
            {ar ? "قراءة الوثائق والمعرفات" : "Lire les documents et les numéros officiels"}
          </Link>
        </div>
      </section>

      {item.anomalies.length ? (
        <section className="client-card" aria-labelledby="compliance-points">
          <WorkspaceHeading id="compliance-points" Icon={TriangleAlert} tone="coral" title={ar ? "نقاط للتصحيح" : "Points à corriger"} detail={ar ? "اطرحوا سؤالا على العميل لكل نقطة مفتوحة." : "Posez une question au client pour chaque point ouvert."} />
          <div className="ws-cards" data-wide="true">
            {item.anomalies.map((anomaly) => (
              <article key={anomaly.id}>
                <div className="ws-cards__head">
                  <h3>{ar ? anomaly.messageAr : anomaly.messageFr}</h3>
                  <span className="client-status-chip" data-tone={anomaly.status === "OPEN" ? "coral" : anomaly.status === "QUESTIONED" ? "peach" : "mint"}>
                    {messages.anomalyStatuses[anomaly.status]}
                  </span>
                </div>
                {anomaly.blocking && anomaly.status !== "RESOLVED" ? <p className="client-access-note">{ar ? "تمنع هذه النقطة القبول." : "Ce point empêche la validation."}</p> : null}
                {anomaly.status === "OPEN" && questionForms[anomaly.id] ? (
                  <details className="ws-more">
                    <summary>{ar ? "طرح سؤال على العميل" : "Poser une question au client"}</summary>
                    {questionForms[anomaly.id]}
                  </details>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {item.questions.length ? (
        <section className="client-card" aria-labelledby="compliance-questions">
          <WorkspaceHeading id="compliance-questions" Icon={MessageSquareWarning} tone="peach" title={ar ? "الأسئلة والأجوبة" : "Questions et réponses"} />
          <div className="ws-cards" data-wide="true">
            {item.questions.map((question) => (
              <article key={question.id}>
                <div className="ws-cards__head">
                  <h3>{ar ? question.textAr : question.textFr}</h3>
                  <span className="client-status-chip" data-tone={question.status === "ANSWERED" ? "coral" : question.status === "OPEN" ? "peach" : "mint"}>
                    {messages.questionStatuses[question.status]}
                  </span>
                </div>
                {question.latestResponse ? (
                  <blockquote className="ws-panel">
                    <p className="whitespace-pre-wrap">{question.latestResponse.text}</p>
                    <small>
                      {messages.responseSubmitted} {formatDateTimeCasablanca(question.latestResponse.submittedAt, locale)}
                    </small>
                  </blockquote>
                ) : (
                  <p className="client-access-note">
                    {messages.dueAt} : {formatDateTimeCasablanca(question.dueAt, locale)}
                  </p>
                )}
                {question.status === "ANSWERED" && question.latestResponse ? responseForms[question.id] : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {decidable ? (
        <section className="client-card" aria-labelledby="compliance-decision">
          <WorkspaceHeading
            id="compliance-decision"
            Icon={Gavel}
            tone="mint"
            title={ar ? "قراركم" : "Votre décision"}
            detail={ar ? "من تحقق من الوثائق لا يمكنه اتخاذ القرار: يلزم شخصان مختلفان." : "La personne qui a vérifié les documents ne peut pas décider : il faut deux personnes différentes."}
          />
          {form}
        </section>
      ) : (
        <WorkspaceEmpty
          Icon={decided ? CheckCircle2 : HelpCircle}
          title={decided ? (ar ? "تم البت في هذا الملف" : "Ce dossier est décidé") : ar ? "لا يمكن البت بعد" : "La décision n’est pas encore possible"}
          detail={
            decided
              ? (item.publicReason ?? undefined)
              : item.status === "QUESTION_REQUIRED"
                ? ar
                  ? "ينتظر الملف جواب العميل."
                  : "Le dossier attend la réponse du client."
                : ar
                  ? `أودع العميل ${have.length} من أصل ${REQUIRED.length} وثائق. يمكنكم البت عندما يرسل ملفه.`
                  : `Le client a déposé ${have.length} document${have.length > 1 ? "s" : ""} sur ${REQUIRED.length}. Vous pourrez décider quand il aura envoyé son dossier.`
          }
        />
      )}

      {evaluation && !decided ? (
        <WorkspaceDisclosure Icon={ClipboardCheck} title={messages.evaluateTitle} detail={messages.evaluateHint}>
          {evaluation}
        </WorkspaceDisclosure>
      ) : null}
    </div>
  );
}
