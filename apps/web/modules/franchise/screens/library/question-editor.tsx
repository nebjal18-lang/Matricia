"use client";
import { humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";
import { ClipboardList } from "lucide-react";
import { franchiseAnswerTypeLabel } from "@/modules/franchise/data/labels/codes";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

import { FranchiseDuplicateQuestionForm } from "./question-duplicate";
import { arabicInputHint,isArabicTranslation } from "@/modules/shared/lib/i18n/arabic-text";
import { editorialFailureMessage } from "./command-errors";
import { useActionState,useState,useRef } from "react";
import { getFranchiseBuilderMessages } from "@/modules/franchise/data/library/builder-messages";
import { getRuleValidationMessages } from "@/modules/admin/screens/catalogue/validation/messages";
import type { FranchiseQuestionDetail } from "@/modules/franchise/data/library/question-detail";
import { saveFranchiseQuestion,type QuestionEditorState } from "./question-editor-actions";
import { QuestionScoreFields } from "./question-score-fields";
import { useUnsavedChanges } from "./use-unsaved-changes";
import { useDraftAutosave,DraftAutosaveControl } from "./use-draft-autosave";
const answerTypes = [
  "YES_NO",
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "SHORT_TEXT",
  "LONG_TEXT",
  "INTEGER",
  "DECIMAL",
  "PERCENTAGE",
  "MONEY",
  "CURRENCY",
  "DATE",
  "DATE_RANGE",
  "TIME",
  "EMAIL",
  "PHONE",
  "URL",
  "ADDRESS",
  "GEO_AREA",
  "RATING_5",
  "RATING_10",
  "QUANTITY",
  "UNIT_VALUE",
  "FILE",
  "MULTI_FILE",
  "IMAGE",
  "TABLE",
  "REPEATER",
  "CONTACT",
  "ORGANIZATION",
  "PRODUCT_LIST",
  "SITE_LIST",
  "MILESTONE_LIST",
  "BUDGET_BREAKDOWN",
];
export function FranchiseQuestionEditor({ detail, franchiseId, locale }: { detail: FranchiseQuestionDetail; franchiseId: string; locale: "fr" | "ar" }) {
  const ar = locale === "ar";
  const messages = getRuleValidationMessages(locale);
  const builderMessages = getFranchiseBuilderMessages(locale);
  const [payload, setPayload] = useState(detail.payload);
  const [raw, setRaw] = useState(JSON.stringify(detail.payload, null, 2));
  const [reason, setReason] = useState("");
  const [dirty, setDirty] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [operation, setOperation] = useState("SAVE");
  useUnsavedChanges(dirty, locale);
  const [revision, setRevision] = useState({
    versionId: detail.versionId,
    identityRowVersion: detail.identityRowVersion,
    versionRowVersion: detail.versionRowVersion,
    versionNumber: detail.version,
    archived: detail.identityStatus === "ARCHIVED",
  });
  const [state, action, pending] = useActionState(
    async (previous: QuestionEditorState, form: FormData) => {
      let result: QuestionEditorState;
      try {
        result = await saveFranchiseQuestion(previous, form);
      } catch {
        result = { status: "error", reason: "UNAVAILABLE" };
      }
      if (result.status === "success") {
        setRevision((previous) => ({ ...result, versionNumber: result.versionNumber ?? previous.versionNumber }));
        setDirty(false);
        setKey(crypto.randomUUID());
        setSavedAt(new Date().toISOString());
      }
      return result;
    },
    { status: "idle" } as QuestionEditorState,
  );
  const archived = revision.archived;
  const formRef = useRef<HTMLFormElement>(null);
  const autosave = useDraftAutosave({
    formRef,
    dirty,
    pending,
    signature: JSON.stringify({ raw, reason }),
    allowed: !archived && operation === "SAVE" && (detail.versionStatus === "DRAFT" || state.status === "success"),
    failed: state.status === "error",
  });
  function update(name: string, value: unknown) {
    const next = {
      ...payload,
      [name]: value,
      ...(name === "answer_type" && !["SINGLE_CHOICE", "MULTIPLE_CHOICE"].includes(String(value)) ? { options: [] } : {}),
      ...(name === "answer_type" && !["TABLE", "REPEATER"].includes(String(value)) ? { structured_schema: null } : {}),
    };
    setPayload(next);
    setRaw(JSON.stringify(next, null, 2));
    setDirty(true);
    setOperation("SAVE");
  }
  const missingArabic =
    typeof payload.label_ar === "string" && payload.label_ar.trim() !== "" && !isArabicTranslation(payload.label_ar, typeof payload.label_fr === "string" ? payload.label_fr : null);
  const field = (name: string) => ({
    value: typeof payload[name] === "string" ? (payload[name] as string) : "",
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(name, event.target.value),
  });
  return (
    <>
      <form ref={formRef} action={action} className="client-card client-stack" aria-labelledby="question-text">
        <WorkspaceHeading
          id="question-text"
          Icon={ClipboardList}
          title={String((ar ? payload.label_ar : payload.label_fr) ?? "") || (ar ? "السؤال" : "Question")}
          detail={
            archived
              ? ar
                ? "السؤال مؤرشف. استعيدوه قبل تعديله."
                : "Question archivée. Restaurez-la avant de la modifier."
              : ar
                ? "كل حفظ ينشئ مسودة جديدة. لا تتغير الاستبيانات الحالية."
                : "Chaque enregistrement crée un nouveau brouillon. Les questionnaires existants ne changent pas."
          }
        >
          <em className="client-status-chip" data-tone={archived ? "coral" : "sky"}>
            {ar ? "الإصدار" : "Version"} <bdi>{revision.versionNumber}</bdi>
          </em>
        </WorkspaceHeading>
        <DraftAutosaveControl autosave={autosave} locale={locale} />
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="franchiseId" value={franchiseId} />
        <input type="hidden" name="questionId" value={detail.id} />
        <input type="hidden" name="scope" value={detail.scope} />
        <input type="hidden" name="versionId" value={revision.versionId} />
        <input type="hidden" name="identityRowVersion" value={revision.identityRowVersion} />
        <input type="hidden" name="versionRowVersion" value={revision.versionRowVersion} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <input type="hidden" name="payload" value={raw} />
        <input type="hidden" name="operation" value={operation} />
        <fieldset disabled={pending || archived} className="ws-form" data-pairs="true">
          <legend className="sr-only">{ar ? "محتوى السؤال" : "Contenu de la question"}</legend>
          {(
            [
              ["label_fr", "Question en français", "السؤال بالفرنسية"],
              ["label_ar", "Question en arabe", "السؤال بالعربية"],
              ["help_fr", "Aide en français", "المساعدة بالفرنسية"],
              ["help_ar", "Aide en arabe", "المساعدة بالعربية"],
              ["why_we_ask_fr", "Pourquoi on la pose (français)", "سبب طرحه (بالفرنسية)"],
              ["why_we_ask_ar", "Pourquoi on la pose (arabe)", "سبب طرحه (بالعربية)"],
            ] as const
          ).map(([name, fr, arabic]) => (
            <label key={name} className="ws-field">
              <span>{ar ? arabic : fr}</span>
              <textarea
                {...field(name)}
                rows={3}
                required={name.startsWith("label_")}
                maxLength={name.startsWith("label_") ? 1000 : 2000}
                lang={name.endsWith("_ar") ? "ar" : "fr"}
                dir={name.endsWith("_ar") ? "rtl" : "ltr"}
                aria-describedby={name === "label_ar" && missingArabic ? "question-label-ar-hint" : undefined}
              />
              {name === "label_ar" && missingArabic ? (
                <small id="question-label-ar-hint" role="status">
                  {arabicInputHint[ar ? "ar" : "fr"]}
                </small>
              ) : null}
            </label>
          ))}
          <label className="ws-field">
            <span>{ar ? "نوع الإجابة" : "Type de réponse"}</span>
            <select value={String(payload.answer_type)} onChange={(event) => update("answer_type", event.target.value)}>
              {answerTypes.map((type) => (
                <option key={type} value={type}>
                  {messages.answerTypes[type] ?? franchiseAnswerTypeLabel(type, locale)}
                </option>
              ))}
            </select>
          </label>
          <label className="ws-field">
            <span>{ar ? "من يمكنه قراءة الإجابة" : "Confidentialité de la réponse"}</span>
            <select value={String(payload.sensitivity)} onChange={(event) => update("sensitivity", event.target.value)}>
              {["PUBLIC", "BUSINESS", "CONFIDENTIAL", "RESTRICTED"].map((value) => (
                <option key={value} value={value}>
                  {builderMessages.sensitivities[value as keyof typeof builderMessages.sensitivities]}
                </option>
              ))}
            </select>
          </label>
          <QuestionScoreFields payload={payload} locale={locale} onChange={update} />
          <div className="ws-form__wide ws-checks">
            {(
              [
                ["required_by_default", "Réponse obligatoire", "إجابة إلزامية"],
                ["required_for_quote", "Obligatoire pour demander un devis", "إلزامية لطلب عرض سعر"],
                ["required_for_publication", "Obligatoire pour publier", "إلزامية للنشر"],
                ["nullable", "Réponse vide acceptée", "قبول إجابة فارغة"],
              ] as const
            ).map(([name, fr, arabic]) => (
              <label key={name} className="ws-check">
                <input type="checkbox" checked={payload[name] === true} onChange={(event) => update(name, event.target.checked)} />
                <span>{ar ? arabic : fr}</span>
              </label>
            ))}
          </div>
          <details className="ws-more ws-form__wide">
            <summary>{ar ? "إعدادات تقنية" : "Réglages techniques"}</summary>
            <div className="client-stack">
              <p className="client-access-note">{ar ? "لا تعدّلوا هذه الحقول إلا بطلب من Matricia." : "À modifier seulement à la demande de Matricia."}</p>
              <dl className="ws-lines">
                <div>
                  <dt>{ar ? "رمز السؤال" : "Code de la question"}</dt>
                  <dd dir="ltr">{detail.key}</dd>
                </div>
              </dl>
              <label className="ws-field">
                <span>{ar ? "مفتاح البيانات" : "Clé de donnée"}</span>
                <input {...field("data_key")} required pattern="[A-Za-z][A-Za-z0-9_.-]{1,159}" dir="ltr" />
              </label>
              <label className="ws-field">
                <span>{ar ? "التحقق والدرجة والظهور والتعبئة المسبقة" : "Validation, score, visibilité et préremplissage"}</span>
                <textarea
                  value={raw}
                  onChange={(event) => {
                    const value = event.target.value;
                    setRaw(value);
                    try {
                      const next: unknown = JSON.parse(value);
                      if (next && typeof next === "object" && !Array.isArray(next)) setPayload(next as Record<string, unknown>);
                    } catch {
                      /* Keep invalid input available for correction. */
                    }
                    setDirty(true);
                    setOperation("SAVE");
                  }}
                  rows={16}
                  maxLength={262144}
                  dir="ltr"
                  className="font-mono"
                />
              </label>
            </div>
          </details>
        </fieldset>
        <label className="ws-field">
          <span>{ar ? "سبب التغيير" : "Motif du changement"}</span>
          <input
            value={reason}
            name="reason"
            onChange={(event) => {
              setReason(event.target.value);
            }}
            required
            minLength={3}
            maxLength={500}
          />
        </label>
        <div className="ws-actions">
          {!archived ? (
            <button type="submit" disabled={pending} name="operation" value="SAVE" onClick={() => setOperation("SAVE")} className="client-cta">
              {ar ? "حفظ مسودة" : "Enregistrer un brouillon"}
            </button>
          ) : null}
          <button
            type="submit"
            disabled={pending || (dirty && operation === "SAVE")}
            name="operation"
            value={archived ? "RESTORE" : "ARCHIVE"}
            onClick={() => setOperation(archived ? "RESTORE" : "ARCHIVE")}
            className="client-ghost-link"
          >
            {archived ? (ar ? "استعادة" : "Restaurer") : ar ? "أرشفة" : "Archiver"}
          </button>
        </div>
        <p role={state.status === "error" ? "alert" : "status"}>
          {pending
            ? ar
              ? "جارٍ الحفظ…"
              : "Enregistrement…"
            : state.status === "error"
              ? editorialFailureMessage(state.reason, locale)
              : dirty
                ? ar
                  ? "تعديلات غير محفوظة"
                  : "Modifications non enregistrées"
                : savedAt
                  ? ar
                    ? "تم الحفظ"
                    : "Enregistré"
                  : null}
          {savedAt && !dirty ? <time dateTime={savedAt}> · {humanizeIsoDatesInText(savedAt, locale)}</time> : null}
        </p>
      </form>
      <FranchiseDuplicateQuestionForm
        questionId={detail.id}
        versionId={revision.versionId}
        franchiseId={franchiseId}
        questionKey={detail.key}
        dataKey={String(payload.data_key ?? "")}
        locale={locale}
        unsaved={dirty || pending}
      />
    </>
  );
}
