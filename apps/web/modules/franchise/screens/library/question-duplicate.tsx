"use client";

import Link from "@/modules/shared/ui/intent-link";
import { Copy } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { useActionState,useState } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { duplicateFranchiseQuestion,type QuestionDuplicateState } from "./question-editor-actions";
import { editorialFailureMessage } from "./command-errors";

export function FranchiseDuplicateQuestionForm({
  questionId,
  versionId,
  franchiseId,
  questionKey,
  dataKey,
  locale,
  unsaved = false,
}: {
  questionId: string;
  versionId: string;
  franchiseId: string;
  questionKey: string;
  dataKey: string;
  locale: Locale;
  unsaved?: boolean;
}) {
  const ar = locale === "ar";
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [state, action, pending] = useActionState(
    async (previous: QuestionDuplicateState, form: FormData) => {
      let result: QuestionDuplicateState;
      try {
        result = await duplicateFranchiseQuestion(previous, form);
      } catch {
        result = { status: "error", reason: "UNAVAILABLE" };
      }
      if (result.status === "success") setKey(crypto.randomUUID());
      return result;
    },
    { status: "idle" } as QuestionDuplicateState,
  );
  return (
    <form action={action} className="client-card client-stack" aria-labelledby="question-copy">
      <WorkspaceHeading
        id="question-copy"
        Icon={Copy}
        tone="peach"
        title={ar ? "استنساخ السؤال" : "Dupliquer la question"}
        detail={ar ? "تصبح النسخة سؤالاً مستقلاً في مكتبتكم." : "La copie devient une question à part dans votre bibliothèque."}
      />
      {unsaved ? <p role="status">{ar ? "احفظوا التعديلات قبل استنساخ الإصدار المسجل." : "Enregistrez vos modifications avant de dupliquer la version enregistrée."}</p> : null}
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="franchiseId" value={franchiseId} />
      <input type="hidden" name="questionId" value={questionId} />
      <input type="hidden" name="versionId" value={versionId} />
      <input type="hidden" name="idempotencyKey" value={key} />
      <fieldset disabled={pending || unsaved} className="ws-form">
        <legend className="sr-only">{ar ? "استنساخ السؤال" : "Dupliquer la question"}</legend>
        <label className="ws-field ws-form__wide">
          <span>{ar ? "سبب الاستنساخ" : "Motif de la duplication"}</span>
          <input name="reason" required minLength={3} maxLength={500} />
        </label>
        <details className="ws-more ws-form__wide">
          <summary>{ar ? "رموز النسخة (مملوءة تلقائياً)" : "Codes de la copie (remplis automatiquement)"}</summary>
          <div className="ws-form">
            <label className="ws-field">
              <span>{ar ? "رمز السؤال الجديد" : "Code de la nouvelle question"}</span>
              <input name="questionKey" defaultValue={`${questionKey.slice(0, 115)}_COPY`} required pattern="[A-Z][A-Z0-9_.-]{1,119}" maxLength={120} dir="ltr" />
            </label>
            <label className="ws-field">
              <span>{ar ? "مفتاح البيانات الجديد" : "Nouvelle clé de donnée"}</span>
              <input name="dataKey" defaultValue={`${dataKey.slice(0, 155)}.copy`} required pattern="[A-Za-z][A-Za-z0-9_.-]{1,159}" maxLength={160} dir="ltr" />
            </label>
          </div>
        </details>
        <div className="ws-form__foot">
          <button type="submit" className="client-cta">
            {pending ? (ar ? "جارٍ الاستنساخ…" : "Duplication…") : ar ? "إنشاء النسخة" : "Créer la copie"}
          </button>
        </div>
      </fieldset>
      <div role={state.status === "error" ? "alert" : "status"} aria-live="polite">
        {state.status === "error" ? (
          editorialFailureMessage(state.reason, locale)
        ) : state.status === "success" ? (
          <Link href={`/${locale}/franchise/questions/${state.questionId}?franchiseId=${franchiseId}`} className="client-ghost-link">
            {ar ? "فتح السؤال المستنسخ" : "Ouvrir la question dupliquée"}
          </Link>
        ) : null}
      </div>
    </form>
  );
}
