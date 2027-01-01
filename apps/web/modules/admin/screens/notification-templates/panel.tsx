"use client";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { useActionState,useEffect,useState } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { useRouter } from "next/navigation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { manageNotificationTemplate } from "./actions";
import { decisionLabel,notificationTemplateLabel } from "@/modules/admin/data/spaces/technical-labels";
import { BellRing,ClipboardCheck,MessageSquareText,PencilLine } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { NotificationEditor,NotificationEditorState,NotificationReviewRequests } from "./model";
const channelNames: Record<string, readonly [string, string]> = { IN_APP: ["Dans l’application", "داخل التطبيق"], EMAIL: ["E-mail", "البريد الإلكتروني"], SMS: ["SMS", "رسالة قصيرة"], WHATSAPP: ["WhatsApp", "واتساب"] };
const channelsLabel = (channels: readonly string[], ar: boolean) => channels.map((channel) => channelNames[channel]?.[ar ? 1 : 0] ?? channel).join(ar ? "، " : ", ");
/** « contract_reference » becomes « contract reference » : the word to fill in for a preview. */
const variableName = (key: string) => key.replaceAll(/[_.]+/gu, " ");

function TemplatePairEditor({ locale, pair, keyValue }: { locale: Locale; pair: NotificationEditor["pairs"][number]; keyValue: string }) {
  const [state, action, pending] = useActionState(manageNotificationTemplate, { status: "idle" } as NotificationEditorState),
    router = useRouter();
  const ar = locale === "ar",
    t = (fr: string, arabic: string) => (ar ? arabic : fr);
  useEffect(() => {
    if (state.status === "success" && !state.rendered) router.refresh();
  }, [state.status, state.rendered, router]);
  const fr = pair.templates.find((row) => row.locale === "fr-MA"),
    arabic = pair.templates.find((row) => row.locale === "ar-MA"),
    variables = [...new Set(pair.templates.flatMap((row) => row.variable_keys))];
  const [draft, setDraft] = useState({ frSubject: fr?.subject_template ?? "", frBody: fr?.body_template ?? "", arSubject: arabic?.subject_template ?? "", arBody: arabic?.body_template ?? "" });
  if (!fr || !arabic) return <p role="alert">{t("Paire bilingue active incomplète : édition bloquée.", "زوج اللغات النشط غير مكتمل: التحرير متوقف.")}</p>;
  return (
    <details className="ws-more">
      <summary>
        <strong>{notificationTemplateLabel(pair.code, locale, (ar ? arabic : fr).subject_template)}</strong> <small>{channelsLabel(fr.channels, ar)} · {fr.mandatory ? t("toujours envoyé", "يُرسل دائماً") : t("selon les préférences", "حسب التفضيلات")}</small>
      </summary>
      <form action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="idempotencyKey" value={keyValue} />
        <input type="hidden" name="templateCode" value={pair.code} />
        <input type="hidden" name="sourcePairHash" value={pair.source_pair_hash} />
        <section lang="fr" dir="ltr" className="client-stack">
          <h3>Français</h3>
          <WorkspaceField id={`fr-subject-${pair.code}`} label="Sujet"><input id={`fr-subject-${pair.code}`} name="frSubject" required maxLength={240} value={draft.frSubject} onChange={(event) => setDraft({ ...draft, frSubject: event.target.value })} /></WorkspaceField>
          <WorkspaceField id={`fr-body-${pair.code}`} label="Message"><textarea id={`fr-body-${pair.code}`} name="frBody" required maxLength={4000} rows={7} value={draft.frBody} onChange={(event) => setDraft({ ...draft, frBody: event.target.value })} /></WorkspaceField>
        </section>
        <section lang="ar" dir="rtl" className="client-stack">
          <h3>العربية</h3>
          <WorkspaceField id={`ar-subject-${pair.code}`} label="الموضوع"><input id={`ar-subject-${pair.code}`} name="arSubject" required maxLength={240} value={draft.arSubject} onChange={(event) => setDraft({ ...draft, arSubject: event.target.value })} /></WorkspaceField>
          <WorkspaceField id={`ar-body-${pair.code}`} label="الرسالة"><textarea id={`ar-body-${pair.code}`} name="arBody" required maxLength={4000} rows={7} value={draft.arBody} onChange={(event) => setDraft({ ...draft, arBody: event.target.value })} /></WorkspaceField>
        </section>
        <details className="ws-more" data-span="full">
          <summary>{t("Voir le résultat avant de proposer", "معاينة النتيجة قبل الاقتراح")}</summary>
          {variables.length ? <p>{t("Donnez des valeurs d’exemple. Rien n’est envoyé.", "أدخلوا قيماً للتجربة. لا يُرسل شيء.")}</p> : null}
          <div className="ws-form">
            {variables.map((key) => <WorkspaceField key={key} id={`value-${pair.code}-${key}`} label={variableName(key)}><input id={`value-${pair.code}-${key}`} name={`variable:${key}`} maxLength={1000} /></WorkspaceField>)}
            <div className="ws-form__foot"><button name="intent" value="preview" className="admin-soft-cta" formNoValidate disabled={pending}>{t("Voir le résultat", "عرض النتيجة")}</button></div>
          </div>
          {state.rendered ? <div className="ws-form">{state.rendered.map((row) => (
            <article key={row.locale} className="ws-panel" lang={row.locale.slice(0, 2)} dir={row.locale === "ar-MA" ? "rtl" : "ltr"}><h4>{row.subject}</h4><p className="whitespace-pre-wrap">{row.body}</p></article>
          ))}</div> : null}
        </details>
        <WorkspaceField id={`reason-${pair.code}`} label={t("Pourquoi ce changement", "سبب هذا التغيير")} wide><textarea id={`reason-${pair.code}`} name="reason" minLength={10} maxLength={2000} rows={2} /></WorkspaceField>
        <label className="ws-check" data-span="full"><input type="checkbox" name="authorConfirmed" /><span>{t("J’ai relu les deux langues.", "راجعت اللغتين.")}</span></label>
        <details className="ws-more" data-span="full">
          <summary>{t("Référence d’autorisation (site en ligne)", "مرجع التصريح (الموقع المباشر)")}</summary>
          <WorkspaceField id={`production-${pair.code}`} label={t("Référence", "المرجع")}><input id={`production-${pair.code}`} name="productionReference" maxLength={500} /></WorkspaceField>
        </details>
        <div className="ws-form__foot">
          <button name="intent" value="propose" className="admin-primary-cta" disabled={pending}>{t("Proposer ces textes", "اقتراح هذين النصين")}</button>
          <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">
            {state.status === "error"
              ? t("Refusé. Vérifiez votre code de sécurité, le motif et la case de relecture.", "رُفض. تحققوا من رمز الأمان والسبب وخانة المراجعة.")
              : state.status === "success" && !state.rendered
                ? t("Proposé. Une autre personne doit l’approuver.", "تم الاقتراح. يجب أن يوافق عليه شخص آخر.")
                : ""}
          </p>
        </div>
      </form>
    </details>
  );
}
function TemplatePairReview({
  locale,
  proposal,
  actorId,
  keyValue,
  canEdit,
}: {
  locale: Locale;
  proposal: NotificationEditor["proposals"][number];
  actorId: string;
  keyValue: string;
  canEdit: boolean;
}) {
  const [state, action, pending] = useActionState(manageNotificationTemplate, { status: "idle" } as NotificationEditorState),
    router = useRouter();
  const ar = locale === "ar",
    t = (fr: string, arabic: string) => (ar ? arabic : fr);
  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);
  const rejected = proposal.decisions.some((row) => row.decision === "REJECT"),
    alreadyReviewed = proposal.decisions.some((row) => row.decided_by === actorId);
  return (
    <article className="ws-panel client-stack">
      <h3>{notificationTemplateLabel(proposal.template_code, locale, proposal.templates.find((row) => row.locale === (ar ? "ar-MA" : "fr-MA"))?.subject_template)} <span className="client-status-chip" data-tone={proposal.activated ? "mint" : rejected || proposal.stale ? "coral" : "peach"}>{proposal.activated ? t("En service", "قيد الخدمة") : rejected ? t("Refusé", "مرفوض") : proposal.stale ? t("Dépassé", "متجاوز") : t("À approuver", "للموافقة")}</span></h3>
      <p>{proposal.reason}</p>
      <div className="ws-form">
        {proposal.templates.map((row) => (
          <section key={row.id} lang={row.locale.slice(0, 2)} dir={row.locale === "ar-MA" ? "rtl" : "ltr"}>
            <h4>{row.subject_template}</h4>
            <p className="whitespace-pre-wrap">{row.body_template}</p>
          </section>
        ))}
      </div>
      {proposal.decisions.length ? <ul>{proposal.decisions.map((row) => <li key={row.decided_by}>{decisionLabel(row.decision, locale)} · {row.reason}</li>)}</ul> : null}
      {proposal.stale && !proposal.activated ? <p>{t("Le texte en service a changé depuis : préparez une nouvelle proposition.", "تغيّر النص المستخدم منذ ذلك: أعدّوا اقتراحاً جديداً.")}</p> : null}
      {!proposal.activated && !proposal.stale && !rejected && proposal.created_by === actorId ? <p>{t("Vous l’avez proposé : une autre personne doit décider.", "أنتم من اقترحه: يجب أن يقرر شخص آخر.")}</p> : null}
      <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">
        {state.status === "error"
          ? t("Refusé. Le texte a peut-être changé entre-temps : actualisez la page.", "رُفض. ربما تغيّر النص في هذه الأثناء: حدّثوا الصفحة.")
          : state.status === "success"
            ? t("Décision enregistrée.", "سُجل القرار.")
            : ""}
      </p>
      {canEdit && !proposal.activated && !proposal.stale && !rejected && !alreadyReviewed && proposal.created_by !== actorId ? (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="idempotencyKey" value={keyValue} />
          <input type="hidden" name="proposalId" value={proposal.id} />
          <input type="hidden" name="contentHash" value={proposal.content_hash} />
          <WorkspaceField id={`decision-${proposal.id}`} label={t("Pourquoi", "السبب")} wide><textarea id={`decision-${proposal.id}`} name="reason" required minLength={10} maxLength={2000} rows={2} /></WorkspaceField>
          <label className="ws-check" data-span="full"><input type="checkbox" name="reviewConfirmed" /><span>{t("J’ai relu les deux langues.", "راجعت اللغتين.")}</span></label>
          <div className="ws-form__foot">
            <button name="intent" value="approve" className="admin-primary-cta" disabled={pending}>{t("Approuver", "موافقة")}</button>
            <button name="intent" value="reject" className="admin-soft-cta" disabled={pending}>{t("Refuser", "رفض")}</button>
          </div>
        </form>
      ) : null}
    </article>
  );
}
function TrackedTemplateReview({
  locale,
  request,
  proposals,
  keyValue,
}: {
  locale: Locale;
  request: NotificationReviewRequests["requests"][number];
  proposals: NotificationEditor["proposals"];
  keyValue: string;
}) {
  const [state, action, pending] = useActionState(manageNotificationTemplate, { status: "idle" } as NotificationEditorState),
    router = useRouter(),
    ar = locale === "ar",
    t = (fr: string, arabic: string) => (ar ? arabic : fr);
  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);
  const eligible = proposals
    .filter((proposal) => proposal.activated && proposal.template_code === request.templateCode && Date.parse(proposal.created_at) >= Date.parse(request.requestedAt))
    .map((proposal) => ({ id: proposal.id, version: proposal.version, created_at: proposal.created_at }));
  if (request.latestActivatedProposal && !eligible.some((proposal) => proposal.id === request.latestActivatedProposal?.id))
    eligible.push({ id: request.latestActivatedProposal.id, version: request.latestActivatedProposal.version, created_at: request.latestActivatedProposal.createdAt });
  return (
    <article className="ws-panel client-stack">
      <h3>{notificationTemplateLabel(request.templateCode, locale)}</h3>
      <p>{request.reason} · {formatDateTimeCasablanca(request.requestedAt, locale)}</p>
      {state.status === "error" ? <p role="alert">{t("Refusé : un nouveau texte doit d’abord être en service.", "رُفض: يجب أولاً أن يصبح نص جديد قيد الخدمة.")}</p> : null}
      {!eligible.length ? (
        <p>{t("Proposez d’abord un nouveau texte pour ce message, puis faites-le approuver.", "اقترحوا أولاً نصاً جديداً لهذه الرسالة ثم اطلبوا الموافقة عليه.")}</p>
      ) : (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="idempotencyKey" value={keyValue} />
          <input type="hidden" name="intent" value="fulfil" />
          <input type="hidden" name="actionId" value={request.actionId} />
          <WorkspaceField id={`version-${request.actionId}`} label={t("Texte qui répond à la demande", "النص الذي يلبي الطلب")}>
            <select id={`version-${request.actionId}`} name="proposalId" required>
              <option value="">{t("Choisir", "اختيار")}</option>
              {eligible.map((proposal) => <option key={proposal.id} value={proposal.id}>{formatDateTimeCasablanca(proposal.created_at, locale)}</option>)}
            </select>
          </WorkspaceField>
          <WorkspaceField id={`answer-${request.actionId}`} label={t("Votre réponse", "جوابكم")} wide><textarea id={`answer-${request.actionId}`} name="reason" required minLength={10} maxLength={2000} rows={2} /></WorkspaceField>
          <label className="ws-check" data-span="full"><input type="checkbox" name="fulfilConfirmed" required /><span>{t("Ce texte répond bien à la demande.", "هذا النص يلبي الطلب.")}</span></label>
          <div className="ws-form__foot"><button className="admin-primary-cta" disabled={pending}>{t("Clore la demande", "إغلاق الطلب")}</button></div>
        </form>
      )}
    </article>
  );
}
export function NotificationTemplateEditor({
  locale,
  data,
  actorId,
  keys,
  reviews,
}: {
  locale: Locale;
  data: NotificationEditor;
  actorId: string;
  keys: Record<string, string>;
  reviews: NotificationReviewRequests | null;
}) {
  const ar = locale === "ar";
  const open = data.proposals.filter((proposal) => !proposal.activated && !proposal.stale && !proposal.decisions.some((row) => row.decision === "REJECT"));
  return (
    <div className="client-page">
      <WorkspaceFigures
        title={ar ? "ملخص" : "En bref"}
        items={[
          { id: "models", label: ar ? "رسائل في هذه الصفحة" : "Messages sur cette page", value: data.pairs.length, tone: "violet", Icon: BellRing },
          { id: "proposals", label: ar ? "نصوص للموافقة" : "Textes à approuver", value: open.length, tone: "peach", Icon: ClipboardCheck },
          { id: "requests", label: ar ? "طلبات تصحيح" : "Corrections demandées", value: reviews?.requests.length ?? 0, tone: "coral", Icon: PencilLine },
        ]}
      />
      {reviews ? null : <p role="alert">{ar ? "تعذرت قراءة طلبات التصحيح." : "Les demandes de correction n’ont pas pu être lues."}</p>}
      {data.proposals.length ? (
        <section className="client-card client-stack" aria-labelledby="template-proposals">
          <WorkspaceHeading id="template-proposals" Icon={ClipboardCheck} tone="peach" title={ar ? "النصوص المقترحة" : "Textes proposés"} />
          {[...open, ...data.proposals.filter((proposal) => !open.includes(proposal))].map((proposal) => (
            <TemplatePairReview key={proposal.id} locale={locale} proposal={proposal} actorId={actorId} keyValue={keys[proposal.id]!} canEdit={data.can_edit} />
          ))}
        </section>
      ) : null}
      {reviews?.requests.length ? (
        <section className="client-card client-stack" aria-labelledby="template-requests">
          <WorkspaceHeading id="template-requests" Icon={PencilLine} tone="coral" title={ar ? "التصحيحات المطلوبة" : "Corrections demandées"} />
          {reviews.requests.map((request) => <TrackedTemplateReview key={request.actionId} locale={locale} request={request} proposals={data.proposals} keyValue={keys[request.actionId]!} />)}
        </section>
      ) : null}
      <section className="client-card client-stack" aria-labelledby="template-list">
        <WorkspaceHeading id="template-list" Icon={MessageSquareText} title={ar ? "الرسائل قيد الخدمة" : "Messages en service"} detail={data.can_edit ? (ar ? "افتحوا رسالة لاقتراح نص جديد." : "Ouvrez un message pour proposer un nouveau texte.") : (ar ? "للقراءة فقط" : "Lecture seule")} />
        {data.pairs.length === 0 ? <WorkspaceEmpty Icon={MessageSquareText} title={ar ? "لا رسالة في هذه الصفحة" : "Aucun message sur cette page"} /> : data.can_edit ? <div className="ws-more-list">{data.pairs.map((pair) => <TemplatePairEditor key={`${pair.code}:${pair.source_pair_hash}`} locale={locale} pair={pair} keyValue={keys[pair.code]!} />)}</div>: (
          <ul className="ws-cards">{data.pairs.map((pair) => {
            const text = pair.templates.find((row) => row.locale === (ar ? "ar-MA" : "fr-MA"));
            return <li key={pair.code}><h3>{notificationTemplateLabel(pair.code, locale, text?.subject_template)}</h3><p className="whitespace-pre-wrap">{text?.body_template}</p></li>;
          })}</ul>
        )}
      </section>
      <nav className="workspace-pager">
        {data.page > 1 ? <Link href={`/${locale}/administration/notifications/modeles?page=${data.page - 1}`}>{ar ? "السابق" : "Précédent"}</Link> : null}
        <p>
          {ar ? "صفحة" : "Page"} <bdi>{data.page}</bdi>
        </p>
        {data.has_next || reviews?.has_next ? <Link href={`/${locale}/administration/notifications/modeles?page=${data.page + 1}`}>{ar ? "التالي" : "Suivant"}</Link> : null}
      </nav>
    </div>
  );
}
