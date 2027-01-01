"use client";
import { scoredChoices,type ScoredChoice } from "@/modules/shared/lib/questionnaire-sessions/question-scoring";

export function QuestionScoreFields({ payload, locale, onChange }: { payload: Record<string, unknown>; locale: "fr" | "ar"; onChange: (name: string, value: unknown) => void }) {
  const ar = locale === "ar";
  const choice = ["SINGLE_CHOICE", "MULTIPLE_CHOICE"].includes(String(payload.answer_type));
  const choices = choice ? scoredChoices(payload.options) : [];
  function setChoices(next: ScoredChoice[]) {
    onChange(
      "options",
      next.map((item, index) => ({ value: item.value || `OPT_${index + 1}`, label_fr: item.labelFr, label_ar: item.labelAr, score: item.score })),
    );
  }
  return (
    <>
      {choice ? (
        <fieldset className="ws-form__wide client-stack">
          <legend>{ar ? "الخيارات ودرجة كل خيار" : "Choix proposés et note de chacun"}</legend>
          {choices.map((choiceRow, index) => (
            <div key={choiceRow.value || index} className="ws-form" data-inline="true">
              <label className="ws-field">
                <span>{ar ? "الخيار بالفرنسية" : "Choix en français"}</span>
                <input
                  value={choiceRow.labelFr}
                  onChange={(event) => setChoices(choices.map((item, itemIndex) => (itemIndex === index ? { ...item, labelFr: event.target.value } : item)))}
                  required
                  maxLength={500}
                  lang="fr"
                  dir="ltr"
                />
              </label>
              <label className="ws-field">
                <span>{ar ? "الخيار بالعربية" : "Choix en arabe"}</span>
                <input
                  value={choiceRow.labelAr}
                  onChange={(event) => setChoices(choices.map((item, itemIndex) => (itemIndex === index ? { ...item, labelAr: event.target.value } : item)))}
                  required
                  maxLength={500}
                  lang="ar"
                  dir="rtl"
                />
              </label>
              <label className="ws-field" data-size="short">
                <span>{ar ? "الدرجة" : "Note"}</span>
                <input
                  value={choiceRow.score}
                  onChange={(event) => setChoices(choices.map((item, itemIndex) => (itemIndex === index ? { ...item, score: event.target.value } : item)))}
                  inputMode="decimal"
                  required
                  dir="ltr"
                />
              </label>
              <div className="ws-form__foot">
                <button
                  type="button"
                  className="client-text-link"
                  aria-label={`${ar ? "حذف" : "Retirer"} — ${(ar ? choiceRow.labelAr : choiceRow.labelFr) || index + 1}`}
                  onClick={() => setChoices(choices.filter((_, itemIndex) => itemIndex !== index))}
                >
                  {ar ? "حذف" : "Retirer"}
                </button>
              </div>
            </div>
          ))}
          <div className="ws-actions">
            <button
              type="button"
              className="client-ghost-link"
              onClick={() =>
                setChoices([...choices, { value: `OPT_${choices.reduce((max, item) => Math.max(max, Number(item.value.replace("OPT_", "")) || 0), 0) + 1}`, labelFr: "", labelAr: "", score: "0" }])
              }
            >
              {ar ? "إضافة خيار" : "Ajouter un choix"}
            </button>
          </div>
        </fieldset>
      ) : null}
      <label className="ws-field">
        <span>{ar ? "أهمية السؤال في النتيجة" : "Importance dans la note"}</span>
        <input
          value={scoreText(payload.weight)}
          onChange={(event) => onChange("weight", event.target.value)}
          inputMode="decimal"
          pattern="(0|[1-9][0-9]{0,13})(\.[0-9]{1,6})?"
          required
          dir="ltr"
        />
        <small>{ar ? "0: لا يُحتسب السؤال." : "0 : la question ne compte pas."}</small>
      </label>
      <label className="ws-field">
        <span>{ar ? "أعلى درجة ممكنة" : "Note maximale"}</span>
        <input
          value={scoreText(payload.maximum_score)}
          onChange={(event) => onChange("maximum_score", event.target.value)}
          inputMode="decimal"
          pattern="(0|[1-9][0-9]{0,13})(\.[0-9]{1,6})?"
          required
          dir="ltr"
        />
        <small>{ar ? "درجة أفضل إجابة." : "Celle de la meilleure réponse."}</small>
      </label>
    </>
  );
}

function scoreText(value: unknown): string {
  return typeof value === "number" || typeof value === "string" ? String(value) : "0";
}
