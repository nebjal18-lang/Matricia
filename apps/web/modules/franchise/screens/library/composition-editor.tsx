"use client";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { ArrowDown,ArrowUp,ListOrdered,X } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { StatusChip } from "./library-chips";
import { editorialFailureMessage } from "./command-errors";
import { useDraftAutosave,DraftAutosaveControl } from "./use-draft-autosave";
import { CatalogBankSearch } from "./bank-search";
import { useActionState,useRef,useState,type SetStateAction } from "react";
import { catalogStatusLabel } from "@/modules/franchise/data/library/workspace-model";
import type { FranchiseCatalogRow,FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import { useUnsavedChanges } from "./use-unsaved-changes";
import { saveFranchiseCompositionAction,type CompositionState } from "./composition-actions";

type Section = { key: string; labelFr: string; labelAr: string; helpFr?: string; helpAr?: string };
type Question = { versionId: string; sectionKey: string; required: boolean };
/** Clé technique de section : générée, unique dans la version, jamais saisie ni affichée. */
function nextSectionKey(rows: ReadonlyArray<{ key: string }>): string {
  let rank = rows.length + 1;
  while (rows.some((row) => row.key === `SECTION_${rank}`)) rank += 1;
  return `SECTION_${rank}`;
}

export function QuestionnaireCompositionEditor({
  workspace,
  selected,
  locale,
  organizationId,
}: {
  workspace: FranchiseLibraryWorkspace;
  selected: FranchiseCatalogRow;
  locale: "fr" | "ar";
  organizationId: string | null;
}) {
  const ar = locale === "ar";
  const versionId = selected.draftVersionId ?? selected.questionnaireVersionId ?? "";
  const initialSections = (workspace.compositionSections ?? []).filter((s) => s.versionId === versionId);
  const [sections, updateSections] = useState<Section[]>(initialSections.length ? initialSections : [{ key: "GENERAL", labelFr: "Questions générales", labelAr: "أسئلة عامة" }]);
  const [questions, updateQuestions] = useState<Question[]>(
    (workspace.compositionQuestions ?? [])
      .filter((q) => q.versionId === versionId)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((q) => ({ versionId: q.questionVersionId, sectionKey: q.sectionKey, required: q.required })),
  );
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  useUnsavedChanges(dirty, locale);
  const [rules, setRules] = useState<string[]>(
    (workspace.compositionRules ?? [])
      .filter((r) => r.versionId === versionId)
      .sort((a, b) => a.order - b.order)
      .map((r) => r.ruleVersionId),
  );
  function setSections(value: SetStateAction<Section[]>) {
    setDirty(true);
    updateSections(value);
  }
  function setQuestions(value: SetStateAction<Question[]>) {
    setDirty(true);
    updateQuestions(value);
  }
  const [found, setFound] = useState<string[] | null>(null);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [rowVersion, setRowVersion] = useState(selected.versionRowVersion ?? 1);
  const [state, action, pending] = useActionState(
    async (previous: CompositionState, data: FormData) => {
      let result: CompositionState;
      try {
        result = await saveFranchiseCompositionAction(previous, data);
      } catch {
        result = { status: "error", reason: "UNAVAILABLE" };
      }
      if (result.status === "success") {
        setRowVersion(result.rowVersion);
        setKey(crypto.randomUUID());
        setDirty(false);
        setSavedAt(new Date().toISOString());
      }
      return result;
    },
    { status: "idle" } as CompositionState,
  );
  const [bank, setBank] = useState((workspace.questionVersionBank ?? []).filter((q) => ["DRAFT", "APPROVED", "PUBLISHED"].includes(q.status)));
  const [ruleBank, setRuleBank] = useState(workspace.ruleVersionBank ?? []);
  const label = (id: string) => {
    const q = bank.find((q) => q.id === id);
    return q ? (ar ? q.labelAr : q.labelFr) : ar ? "نسخة محفوظة غير متاحة" : "Question conservée indisponible";
  };
  const editable = selected.status === "DRAFT";
  const formRef = useRef<HTMLFormElement>(null);
  const autosave = useDraftAutosave({ formRef, dirty, pending, signature: JSON.stringify({ sections, questions, rules }), allowed: editable, failed: state.status === "error" });
  function move(index: number, delta: number) {
    setQuestions((rows) => {
      const next = [...rows];
      const to = index + delta;
      if (to < 0 || to >= next.length) return rows;
      [next[index], next[to]] = [next[to]!, next[index]!];
      return next;
    });
  }
  return (
    <form ref={formRef} action={action} className="client-card client-stack" aria-labelledby="questionnaire-composition">
      <WorkspaceHeading
        id="questionnaire-composition"
        Icon={ListOrdered}
        title={selected.title}
        detail={ar ? "رتبوا الأسئلة حسب الأقسام. لا يتغير إصدار منشور أبداً." : "Rangez les questions par section. Une version publiée ne change jamais."}
      >
        <StatusChip status={selected.status} locale={locale} />
      </WorkspaceHeading>
      <DraftAutosaveControl autosave={autosave} locale={locale} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="organizationId" value={organizationId ?? ""} />
      <input type="hidden" name="libraryId" value={workspace.mandate.libraryId} />
      <input type="hidden" name="franchiseId" value={workspace.mandate.franchiseId} />
      <input type="hidden" name="versionId" value={versionId} />
      <input type="hidden" name="expectedRowVersion" value={rowVersion} />
      <input type="hidden" name="idempotencyKey" value={key} />
      <input type="hidden" name="sections" value={JSON.stringify(sections)} />
      <input type="hidden" name="questions" value={JSON.stringify(questions)} />
      <input type="hidden" name="rules" value={JSON.stringify(rules)} />
      <fieldset disabled={!editable || pending} className="client-stack">
        <legend className="sr-only">{ar ? "الأقسام والأسئلة" : "Sections et questions"}</legend>
        {/* Questions grouped by section, each section folded but the first, one compact line per question:
      a 60-question questionnaire no longer stretches over ~10 000 px of repeated buttons. */}
        {sections.map((section, sectionIndex) => {
          const rows = questions.map((q, index) => ({ q, index })).filter(({ q }) => q.sectionKey === section.key || (sectionIndex === 0 && !sections.some((other) => other.key === q.sectionKey)));
          return (
            <details key={section.key} open={sectionIndex === 0} className="franchise-composition-section">
              <summary>
                {ar ? section.labelAr : section.labelFr} <small>({rows.length})</small>
              </summary>
              <ol className="franchise-composition-list">
                {rows.map(({ q, index }) => {
                  const name = label(q.versionId);
                  return (
                    <li key={q.versionId}>
                      <span className="franchise-composition-label">
                        <bdi dir="ltr">{index + 1}.</bdi> {name}
                      </span>
                      <label className="sr-only" htmlFor={`section-${q.versionId}`}>
                        {ar ? "القسم" : "Section"}
                      </label>
                      <select
                        id={`section-${q.versionId}`}
                        value={q.sectionKey}
                        onChange={(e) => setQuestions((rows) => rows.map((item, i) => (i === index ? { ...item, sectionKey: e.target.value } : item)))}
                        className="ws-inline-select"
                      >
                        {sections.map((s) => (
                          <option key={s.key} value={s.key}>
                            {ar ? s.labelAr : s.labelFr}
                          </option>
                        ))}
                      </select>
                      <label className="flex min-h-11 items-center gap-2">
                        <input type="checkbox" checked={q.required} onChange={(e) => setQuestions((rows) => rows.map((item, i) => (i === index ? { ...item, required: e.target.checked } : item)))} />
                        {ar ? "إلزامي" : "Obligatoire"}
                      </label>
                      <span className="franchise-composition-moves">
                        <button
                          type="button"
                          className="franchise-icon-btn"
                          disabled={index === 0}
                          onClick={() => move(index, -1)}
                          aria-label={`${ar ? "رفع" : "Monter"} : ${name}`}
                          title={ar ? "رفع" : "Monter"}
                        >
                          <ArrowUp className="size-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="franchise-icon-btn"
                          disabled={index === questions.length - 1}
                          onClick={() => move(index, 1)}
                          aria-label={`${ar ? "خفض" : "Descendre"} : ${name}`}
                          title={ar ? "خفض" : "Descendre"}
                        >
                          <ArrowDown className="size-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="franchise-icon-btn"
                          onClick={() => setQuestions((rows) => rows.filter((item) => item.versionId !== q.versionId))}
                          aria-label={`${ar ? "إزالة من هذا الإصدار" : "Retirer de cette version"} : ${name}`}
                          title={ar ? "إزالة من هذا الإصدار" : "Retirer de cette version"}
                        >
                          <X className="size-4" aria-hidden />
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </details>
          );
        })}
        <details className="ws-more">
          <summary>{ar ? "إضافة أسئلة من البنك" : "Ajouter des questions de la banque"}</summary>
          <CatalogBankSearch
            franchiseId={workspace.mandate.franchiseId}
            kind="QUESTION"
            ar={ar}
            onResults={(items) => {
              setFound(items.map((i) => i.id));
              setBank((previous) => [
                ...previous.filter((q) => !items.some((i) => i.id === q.id)),
                ...items.map((i) => ({ id: i.id, questionId: i.objectId, labelFr: i.labelFr, labelAr: i.labelAr, answerType: i.answerType ?? "SHORT_TEXT", status: i.status })),
              ]);
            }}
          />
          <ul className="client-feed">
            {bank
              .filter((q) => (found === null || found.includes(q.id)) && !questions.some((item) => bank.find((b) => b.id === item.versionId)?.questionId === q.questionId))
              .slice(0, 25)
              .map((q) => (
                <li key={q.id}>
                  <span>
                    <strong>{ar ? q.labelAr : q.labelFr}</strong>
                    <small>{catalogStatusLabel(q.status, locale)}</small>
                  </span>
                  <button
                    type="button"
                    className="client-ghost-link"
                    aria-label={`${ar ? "إضافة" : "Ajouter"} — ${ar ? q.labelAr : q.labelFr}`}
                    onClick={() => setQuestions((rows) => [...rows, { versionId: q.id, sectionKey: sections[0]!.key, required: true }])}
                  >
                    {ar ? "إضافة" : "Ajouter"}
                  </button>
                </li>
              ))}
          </ul>
        </details>
        <details className="ws-more">
          <summary>
            {ar ? "أسماء الأقسام" : "Noms des sections"} ({sections.length})
          </summary>
          <div className="client-stack">
            {sections.map((section, index) => (
              <div key={section.key} className="ws-form">
                <label className="ws-field">
                  <span>{ar ? "الاسم بالفرنسية" : "Nom en français"}</span>
                  <input
                    required
                    maxLength={240}
                    lang="fr"
                    dir="ltr"
                    value={section.labelFr}
                    onChange={(e) => setSections((rows) => rows.map((s, i) => (i === index ? { ...s, labelFr: e.target.value } : s)))}
                  />
                </label>
                <label className="ws-field">
                  <span>{ar ? "الاسم بالعربية" : "Nom en arabe"}</span>
                  <input
                    required
                    lang="ar"
                    dir="rtl"
                    maxLength={240}
                    value={section.labelAr}
                    onChange={(e) => setSections((rows) => rows.map((s, i) => (i === index ? { ...s, labelAr: e.target.value } : s)))}
                  />
                </label>
              </div>
            ))}
            <div className="ws-actions">
              <button
                type="button"
                className="client-ghost-link"
                onClick={() => setSections((rows) => [...rows, { key: nextSectionKey(rows), labelFr: "Nouvelle section", labelAr: "قسم جديد" }])}
              >
                {ar ? "إضافة قسم" : "Ajouter une section"}
              </button>
            </div>
          </div>
        </details>
        <details className="ws-more" open={rules.length > 0}>
          <summary>
            {ar ? "قواعد هذا الاستبيان" : "Règles de ce questionnaire"} ({rules.length})
          </summary>
          {rules.length > 0 ? (
            <ol className="ws-steps">
              {rules.map((id, index) => {
                const name = ruleBank.find((r) => r.id === id)?.title ?? (ar ? "قاعدة محفوظة غير متاحة" : "Règle conservée indisponible");
                return (
                  <li key={id}>
                    <strong>{name}</strong>
                    <span className="ws-actions">
                      <button
                        type="button"
                        disabled={index === 0}
                        className="client-text-link"
                        aria-label={`${ar ? "رفع" : "Monter"} : ${name}`}
                        onClick={() => {
                          const next = [...rules];
                          [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                          setRules(next);
                          setDirty(true);
                        }}
                      >
                        {ar ? "رفع" : "Monter"}
                      </button>
                      <button
                        type="button"
                        className="client-text-link"
                        aria-label={`${ar ? "إزالة" : "Retirer"} : ${name}`}
                        onClick={() => {
                          setRules(rules.filter((r) => r !== id));
                          setDirty(true);
                        }}
                      >
                        {ar ? "إزالة" : "Retirer"}
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="client-access-note">{ar ? "لا قاعدة: تُطرح كل الأسئلة بالترتيب." : "Aucune règle : toutes les questions sont posées dans l’ordre."}</p>
          )}
          <CatalogBankSearch
            franchiseId={workspace.mandate.franchiseId}
            kind="RULE"
            ar={ar}
            onResults={(items) =>
              setRuleBank((previous) => [
                ...previous.filter((q) => !items.some((i) => i.id === q.id)),
                ...items.map((i) => ({ id: i.id, title: ar ? i.labelAr : i.labelFr, status: i.status, version: i.version })),
              ])
            }
          />
          <ul className="client-feed">
            {ruleBank
              .filter((r) => ["DRAFT", "APPROVED", "PUBLISHED"].includes(r.status) && !rules.includes(r.id))
              .map((r) => (
                <li key={r.id}>
                  <span>
                    <strong>{r.title}</strong>
                    <small>{catalogStatusLabel(r.status, locale)}</small>
                  </span>
                  <button
                    type="button"
                    className="client-ghost-link"
                    aria-label={`${ar ? "إضافة" : "Ajouter"} — ${r.title}`}
                    onClick={() => {
                      setRules([...rules, r.id]);
                      setDirty(true);
                    }}
                  >
                    {ar ? "إضافة" : "Ajouter"}
                  </button>
                </li>
              ))}
          </ul>
        </details>
        <button type="submit" className="client-cta justify-self-start" disabled={pending}>
          {pending ? (ar ? "جارٍ الحفظ…" : "Enregistrement…") : ar ? "حفظ التركيب" : "Enregistrer la composition"}
        </button>
      </fieldset>
      {!editable ? (
        <p role="status">{ar ? "هذه نسخة ثابتة. أنشئوا مسودة جديدة قبل التعديل." : "Cette version est figée. Créez une nouvelle version brouillon avant de modifier sa composition."}</p>
      ) : null}
      {state.status === "error" ? <p role="alert">{editorialFailureMessage(state.reason, locale)}</p> : null}
      {pending ? (
        <p role="status">{ar ? "جارٍ الحفظ…" : "Enregistrement…"}</p>
      ) : dirty ? (
        <p role="status">{ar ? "تعديلات غير محفوظة" : "Modifications non enregistrées"}</p>
      ) : state.status === "success" ? (
        <p role="status">
          {ar ? "تم الحفظ" : "Composition enregistrée"}{" "}
          {savedAt ? <time dateTime={savedAt}>{casablancaDateFormat(ar ? "ar-MA" : "fr-MA", { timeStyle: "medium" }).format(new Date(savedAt))}</time> : null}
        </p>
      ) : null}
    </form>
  );
}
