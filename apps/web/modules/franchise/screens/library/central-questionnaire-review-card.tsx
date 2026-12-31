"use client";
import { useActionState,useState,useTransition } from "react";
import { ClipboardList } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { presentDateTime } from "@/modules/admin/data/spaces/present-space-row";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { shortReference } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { isVisibleReviewField,reviewFieldLabel,reviewFieldValue } from "./questionnaire-review-fields";
import { decideCentralQuestionnaireReview,loadCentralQuestionnaireReviewBundle,publishCentralReviewedQuestionnaire,type QuestionnaireReviewState } from "./central-review-actions";
type Bundle = Extract<Awaited<ReturnType<typeof loadCentralQuestionnaireReviewBundle>>, { status: "success" }>["bundle"];
export type QuestionnaireReviewQueueItem = { id: string; libraryId: string; code: string; titleFr: string; titleAr: string; rowVersion: number; requestedAt: string; requestedBy: string };
function BusinessRow({ value, locale }: { value: Record<string, unknown>; locale: Locale }) {
  const fields = Object.entries(value).filter(([key]) => isVisibleReviewField(key));
  if (!fields.length) return null;
  return (
    <dl className="grid gap-2 border-b py-3 sm:grid-cols-2">
      {fields.map(([key, v]) => (
        <div key={key}>
          <dt className="font-medium">{reviewFieldLabel(key, locale)}</dt>
          <dd className="whitespace-pre-wrap break-words" dir={key.endsWith("_ar") ? "rtl" : key.endsWith("_fr") ? "ltr" : undefined}>
            {key === "status" && typeof v === "string" ? localizeStatus(v, locale) : reviewFieldValue(v, locale)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function CentralQuestionnaireReviewCard({ item, locale, requestKey, actorId }: { item: QuestionnaireReviewQueueItem; locale: Locale; requestKey: string; actorId: string }) {
  const [bundle, setBundle] = useState<Bundle | null>(null),
    [loadError, setLoadError] = useState(false),
    [loading, start] = useTransition(),
    [state, action, pending] = useActionState(decideCentralQuestionnaireReview, { status: "idle" } as QuestionnaireReviewState),
    [publishState, publishAction, publishing] = useActionState(publishCentralReviewedQuestionnaire, { status: "idle" } as QuestionnaireReviewState),
    ar = locale === "ar";
  const load = () =>
    start(async () => {
      const r = await loadCentralQuestionnaireReviewBundle(item.id);
      if (r.status === "error") {
        setLoadError(true);
        return;
      }
      setBundle(r.bundle);
      setLoadError(false);
    });
  return (
    <article className="client-card client-stack">
      <WorkspaceHeading id={`review-${item.id}`} Icon={ClipboardList} title={ar ? item.titleAr : item.titleFr} detail={`${ar ? "طلب بتاريخ" : "Demandée le"} ${presentDateTime(item.requestedAt, locale)}`} />
      {!bundle ? (
        <button type="button" className="admin-primary-cta" onClick={load} disabled={loading}>
          {ar ? "فتح ملف المراجعة" : "Ouvrir le dossier de revue"}
        </button>
      ) : null}
      {loadError ? (
        <p role="alert">
          {ar
            ? "تعذر فتح الملف: صلاحيات المراجعة ناقصة أو النسخة عولجت. أعيدوا المحاولة أو حمّلوا الصفحة."
            : "Le dossier n’a pas pu être ouvert : droits de revue manquants ou version déjà traitée. Réessayez ou rechargez la page."}
        </p>
      ) : null}
      {bundle ? (
        <>
          <section>
            <h3>{ar ? "الاستبيان" : "Questionnaire"}</h3>
            <BusinessRow value={bundle.questionnaire} locale={locale} />
          </section>
          {(
            [
              ["Sections", "الأقسام", bundle.sections],
              ["Questions", "الأسئلة", bundle.questions],
              ["Règles", "القواعد", bundle.rules],
            ] as const
          ).map(([fr, arabic, rows]) => (
            <section key={fr}>
              <h3>
                {ar ? arabic : fr} ({rows.length})
              </h3>
              {rows.map((r, i) => (
                <BusinessRow key={String(r.id ?? i)} value={r} locale={locale} />
              ))}
            </section>
          ))}
          {actorId === bundle.request.requestedBy ? (
            <p role="alert">{ar ? "يلزم مسؤول مختلف للموافقة على هذا الطلب." : "Un autre responsable doit décider de cette demande."}</p>
          ) : (
            <form action={action} className="client-stack">
              <input type="hidden" name="requestId" value={item.id} />
              <input type="hidden" name="rowVersion" value={bundle.request.rowVersion} />
              <input type="hidden" name="idempotencyKey" value={requestKey} />
              <input type="hidden" name="locale" value={locale} />
              <label>
                <input type="checkbox" name="translationConfirmed" value="yes" />
                {ar
                  ? "راجعت النصوص الفرنسية والعربية وجميع الأقسام والأسئلة والقواعد المعروضة وأؤكد صحتها."
                  : "J’ai examiné les textes FR/AR, toutes les sections, questions et règles affichées et confirmé leur exactitude."}
              </label>
              <label>
                {ar ? "تعليل القرار" : "Motif de décision"}
                <textarea name="reason" required minLength={10} maxLength={2000} />
              </label>
              <div className="flex gap-3">
                <button className="admin-primary-cta" name="decision" value="APPROVE" disabled={pending || state.status === "success"}>
                  {ar ? "اعتماد النسخة ومحتوياتها" : "Approuver la version et ses contenus"}
                </button>
                <button className="admin-secondary-cta" name="decision" value="REJECT" disabled={pending || state.status === "success"}>
                  {ar ? "رفض الطلب" : "Refuser la demande"}
                </button>
              </div>
              <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">
                {state.status === "success"
                  ? ar
                    ? "حفظ القرار ودليل المراجعة."
                    : "Décision et preuve de revue conservées."
                  : state.status === "error"
                    ? state.reason === "VALIDATION"
                      ? ar
                        ? "أكملوا التعليل وتأكيد المراجعة عند الموافقة."
                        : "Complétez le motif et confirmez la revue pour approuver."
                      : ar
                        ? "رفضت العملية. أعيدوا تحميل النسخة وتحققوا من الصلاحيات والمصادقة."
                        : "Opération refusée. Rechargez la version, puis vérifiez vos droits et l’authentification renforcée."
                    : ""}
              </p>
              {state.status === "success" && state.proofHash ? <code dir="ltr">{shortReference(state.proofHash, 12)}</code> : null}
            </form>
          )}
          {state.status === "success" && state.approved && state.questionnaireVersionId && state.questionnaireRowVersion ? (
            <form action={publishAction} className="client-stack border-t pt-4">
              <h3>{ar ? "نشر النسخة المراجعة" : "Publication de la version revue"}</h3>
              <p>{ar ? "اعتمدت المراجعة. لا تنشر النسخة إلا بأمر صريح." : "Revue approuvée. La publication nécessite cette commande explicite."}</p>
              <input type="hidden" name="questionnaireVersionId" value={state.questionnaireVersionId} />
              <input type="hidden" name="questionnaireRowVersion" value={state.questionnaireRowVersion} />
              <input type="hidden" name="idempotencyKey" value={`${requestKey}:publish`} />
              <input type="hidden" name="locale" value={locale} />
              <label>
                <input type="checkbox" name="confirmed" value="yes" required />
                {ar ? "أؤكد نشر هذه النسخة المراجعة." : "Je confirme la publication de cette version revue."}
              </label>
              <button className="admin-primary-cta" disabled={publishing || publishState.status === "success"}>
                {ar ? "نشر هذه النسخة" : "Publier cette version revue"}
              </button>
              <p role={publishState.status === "error" ? "alert" : "status"} aria-live="polite">
                {publishState.status === "success"
                  ? ar
                    ? "نشرت النسخة وحفظت بصمتها."
                    : "Version publiée ; empreinte conservée."
                  : publishState.status === "error"
                    ? ar
                      ? "رفض النشر. تحققوا من النسخة والمصادقة والصلاحيات."
                      : "Publication refusée. Vérifiez la version, vos droits et l’authentification renforcée."
                    : ""}
              </p>
            </form>
          ) : null}
        </>
      ) : null}
    </article>
  );
}
