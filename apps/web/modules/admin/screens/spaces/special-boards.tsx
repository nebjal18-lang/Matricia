"use client";
import { formatScoreBasisPoints } from "@/modules/admin/data/spaces/parcours-ariadne";
import { auditActionLabel } from "@/modules/admin/data/audit/model";
import { statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import { cellText,localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { errorReasonLabel } from "@/modules/shared/lib/format/readable";

import { ProductionReference } from "./production-reference";
import Link from "@/modules/shared/ui/intent-link";
import { useActionState,useState,type ReactNode } from "react";
import { FileText,Send,ShieldCheck,Users,Mail,PencilLine } from "lucide-react";
import { requestSpaceMutation,type AdminActionState } from "./space-actions";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { DocumentTarget,DocumentTargetGroup } from "@/modules/admin/data/spaces/document-targets";
import type { SpaceRow } from "@/modules/admin/data/spaces/space-data";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const idle: AdminActionState = { status: "idle" };

function t(locale: Locale, fr: string, ar: string) {
  return locale === "ar" ? ar : fr;
}

function Feedback({ state, locale }: { state: { status: string; reason?: string }; locale: Locale }) {
  if (state.status === "success") return <p className="admin-banner" data-tone="ok" role="status">{t(locale, "Action enregistrée.", "تم تسجيل الإجراء.")}</p>;
  if (state.status !== "error") return null;
  return <p className="admin-banner" data-tone="danger" role="alert">{state.reason?errorReasonLabel(state.reason,locale):t(locale, "Exécution refusée.", "تعذر التنفيذ.")}</p>;
}

function HiddenIdentity({
  locale, space, itemId, organizationId, view, resourceType,
}: {
  locale: Locale; space: string; itemId: string; organizationId?: string; view: string; resourceType: string;
}) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} /><ProductionReference locale={locale}/>
      <input type="hidden" name="space" value={space} />
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="organizationId" value={organizationId ?? ""} />
      <input type="hidden" name="resourceId" value={itemId} />
      <input type="hidden" name="resourceType" value={resourceType} />
      <input type="hidden" name="view" value={view} />
    </>
  );
}

export type NotificationTemplateRow = {
  id: string;
  template_code: string;
  event_type: string;
  category_code: string;
  locale: string;
  version: number;
  status: string;
  mandatory: boolean;
  channels: string[];
};

type Candidate = { provider_organization_id: string; provider_name: string; eligible: boolean; score_basis_points: number; exclusion_reasons: string[] };

function readCandidates(raw: string | undefined): Candidate[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(parsed) ? (parsed as Candidate[]) : [];
  } catch {
    return [];
  }
}

/** Choose who receives the request, say what is expected, then hand it to a colleague for approval. */
export function ConsultationSendBoard({ locale, query, row }: { locale: Locale; query: string; row: SpaceRow }) {
  const [state, action, pending] = useActionState(requestSpaceMutation, idle);
  const candidates = readCandidates(row.extras?.candidates);
  const eligible = candidates.filter((item) => item.eligible);
  const excluded = candidates.filter((item) => !item.eligible);
  const back = <Link href={row.href} className="client-ghost-link">{t(locale, "Retour au dossier", "العودة إلى الملف")}</Link>;
  const next = [
    t(locale, "Un collègue relit et approuve votre proposition.", "يراجع زميل اقتراحكم ويوافق عليه."),
    t(locale, "La consultation s’ouvre et les sous-traitants cochés sont invités.", "تُفتح الاستشارة وتُدعى المقاولات المحددة."),
    t(locale, "Chacun répond avant la date limite, sans voir les autres offres.", "يجيب كل واحد قبل الأجل دون رؤية عروض الآخرين."),
    t(locale, "Le client compare les offres et choisit.", "يقارن العميل العروض ويختار."),
  ];
  return (
    <div className="client-page" data-admin-layout="consultation" data-admin-space="matching">
      <section className="admin-form-layout">
        <div className="client-stack">
          <section className="client-card client-stack" aria-labelledby="consultation-form">
            <WorkspaceHeading id="consultation-form" Icon={Users} title={t(locale, "À qui envoyer la demande ?", "لمن يُرسل الطلب؟")} detail={eligible.length ? t(locale, "Décochez ceux que vous ne voulez pas inviter.", "ألغوا تحديد من لا تريدون دعوته.") : undefined} />
            {eligible.length === 0 ? (
              <>
                <p className="client-access-note" role="status">{t(locale, "Aucun sous-traitant ne peut recevoir cette demande pour le moment.", "لا يمكن لأي مقاول استلام هذا الطلب حالياً.")}</p>
                <div className="client-actions">
                  <Link href={`/${locale}/administration/qualification${query}`} className="admin-soft-cta">{t(locale, "Voir les qualifications", "عرض التأهيلات")}</Link>
                  <Link href={`/${locale}/administration/capacite${query}`} className="admin-soft-cta">{t(locale, "Voir les disponibilités", "عرض التوفر")}</Link>
                  {back}
                </div>
              </>
            ) : (
              <form action={action} className="ws-form">
                <HiddenIdentity locale={locale} space="matching" itemId={row.id} organizationId={row.organizationId} view="consultation" resourceType="MATCHING" />
                <input type="hidden" name="channel" value="platform" />
                <input type="hidden" name="decision" value="SEND" />
                <fieldset className="ws-form__wide">
                  <legend>{t(locale, "Sous-traitants retenus", "المقاولات المختارة")}</legend>
                  <div className="ws-check-grid">
                    {eligible.map((item) => (
                      <label key={item.provider_organization_id} className="ws-check">
                        <input type="checkbox" name="providerIds" value={item.provider_organization_id} defaultChecked />
                        <span><strong>{item.provider_name}</strong><small>{t(locale, "Correspondance : ", "درجة الملاءمة: ")}{formatScoreBasisPoints(item.score_basis_points, locale)}</small></span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <WorkspaceField id="consult-object" label={t(locale, "Ce que le client attend", "ما ينتظره العميل")} hint={t(locale, "Les sous-traitants lisent ce texte.", "تقرأ المقاولات هذا النص.")} wide>
                  <textarea id="consult-object" name="note" rows={3} required minLength={3} maxLength={2000} defaultValue={row.title} aria-describedby="consult-object-hint" />
                </WorkspaceField>
                <WorkspaceField id="consult-constraints" label={t(locale, "Contraintes (facultatif)", "القيود (اختياري)")} hint={t(locale, "Accès, horaires, matériel imposé…", "الولوج، الأوقات، المعدات المفروضة…")} wide>
                  <textarea id="consult-constraints" name="context" rows={3} maxLength={10000} aria-describedby="consult-constraints-hint" />
                </WorkspaceField>
                <WorkspaceField id="consult-due" label={t(locale, "Date limite de réponse", "آخر أجل للرد")}>
                  <input id="consult-due" name="dueAt" type="date" required />
                </WorkspaceField>
                <div className="ws-form__foot">
                  <button type="submit" className="admin-primary-cta" disabled={pending}><Send className="size-4 rtl:-scale-x-100" aria-hidden />{pending ? "…" : t(locale, "Envoyer à l’approbation", "إرسال للموافقة")}</button>
                  {back}
                </div>
                <Feedback state={state} locale={locale} />
              </form>
            )}
          </section>
          {excluded.length ? (
            <WorkspaceDisclosure Icon={ShieldCheck} tone="peach" title={t(locale, `Sous-traitants écartés (${excluded.length})`, `مقاولات مستبعدة (${excluded.length})`)} detail={t(locale, "Ils ne remplissent pas toutes les conditions.", "لا تستوفي كل الشروط.")}>
              <ul className="ws-lines ws-lines--list">
                {excluded.map((item) => <li key={item.provider_organization_id}><strong>{item.provider_name}</strong><span>{item.exclusion_reasons.map((reason) => localizeStatus(reason, locale)).join(" · ") || t(locale, "Condition non remplie", "شرط غير مستوفى")}</span></li>)}
              </ul>
            </WorkspaceDisclosure>
          ) : null}
        </div>
        <aside className="client-stack">
          <article className="client-card">
            <WorkspaceHeading id="consultation-next" Icon={ShieldCheck} tone="mint" title={t(locale, "Ce qui se passe ensuite", "ما الذي يحدث بعد ذلك")} />
            <ol className="ws-steps">{next.map((step) => <li key={step}>{step}</li>)}</ol>
          </article>
        </aside>
      </section>
    </div>
  );
}

const targetGroups = (locale: Locale): ReadonlyArray<{ group: DocumentTargetGroup; label: string }> => [
  { group: "COMPLIANCE_CASE", label: t(locale, "Conformité", "الامتثال") },
  { group: "SERVICE_REQUEST", label: t(locale, "Demandes", "الطلبات") },
  { group: "CONTRACT_VERSION", label: t(locale, "Contrats", "العقود") },
  { group: "MISSION", label: t(locale, "Missions", "المهمات") },
];

export function DocumentReuseBoard({
  locale, query, row, facts = [], targets = [],
}: {
  locale: Locale; query: string; row: SpaceRow;
  /** The columns of the list the document comes from, with their values. */
  facts?: Array<{ label: string; value: string }>;
  /** Records of the same company the document can be attached to. */
  targets?: ReadonlyArray<DocumentTarget>;
}) {
  const [state, action, pending] = useActionState(requestSpaceMutation, idle);
  const [chosen, setChosen] = useState("");
  const target = targets.find((item) => item.id === chosen);
  const shown = facts.map((fact) => ({ label: fact.label, value: cellText(fact.value, locale) })).filter((fact) => fact.value !== "—");
  return (
    <div className="client-page" data-admin-layout="document-reuse" data-admin-space="documents">
      <section className="client-card client-stack" aria-labelledby="reuse-document">
        <WorkspaceHeading id="reuse-document" Icon={FileText} title={row.title} detail={t(locale, "Le fichier n’est pas copié : seul un lien est créé.", "لا يُنسخ الملف: يُنشأ رابط فقط.")}>
          <Link href={`/${locale}/administration/documents${query}`} className="admin-soft-cta">{t(locale, "Choisir un autre document", "اختيار وثيقة أخرى")}</Link>
        </WorkspaceHeading>
        <dl className="admin-facts">{shown.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
      </section>
      <section className="client-card client-stack" aria-labelledby="reuse-target-title">
        <WorkspaceHeading id="reuse-target-title" Icon={Send} tone="coral" title={t(locale, "Où l’utiliser ?", "أين تُستخدم؟")} detail={t(locale, "Le propriétaire du document doit ensuite donner son accord.", "يجب بعد ذلك أن يوافق مالك الوثيقة.")} />
        {targets.length === 0 ? (
          <p className="client-access-note" role="status">{t(locale, "Cette entreprise n’a encore ni demande, ni contrat, ni mission où rattacher ce document.", "ليس لهذه المؤسسة بعد طلب أو عقد أو مهمة تُربط بها هذه الوثيقة.")}</p>
        ) : (
          <form action={action} className="ws-form">
            <HiddenIdentity locale={locale} space="documents" itemId={row.id} organizationId={row.organizationId} view="reutilisation" resourceType="DOCUMENT" />
            <input type="hidden" name="documentId" value={row.id} />
            <input type="hidden" name="destination" value={target?.group ?? ""} />
            <WorkspaceField id="reuse-target" label={t(locale, "Dossier de l’entreprise", "ملف المؤسسة")}>
              <select id="reuse-target" name="targetId" required value={chosen} onChange={(event) => setChosen(event.target.value)}>
                <option value="">{t(locale, "Choisir un dossier", "اختاروا ملفاً")}</option>
                {targetGroups(locale).map(({ group, label }) => {
                  const items = targets.filter((item) => item.group === group);
                  return items.length ? <optgroup key={group} label={label}>{items.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</optgroup> : null;
                })}
              </select>
            </WorkspaceField>
            <WorkspaceField id="reuse-purpose" label={t(locale, "Pourquoi", "السبب")} wide>
              <textarea id="reuse-purpose" name="purpose" required minLength={3} maxLength={500} rows={3} />
            </WorkspaceField>
            <div className="ws-form__foot">
              <button type="submit" name="decision" value="LINK" className="admin-primary-cta" disabled={pending}>{pending ? "…" : t(locale, "Demander l’accord du propriétaire", "طلب موافقة المالك")}</button>
              <Link href={row.href} className="client-ghost-link">{t(locale, "Annuler", "إلغاء")}</Link>
            </div>
            <Feedback state={state} locale={locale} />
          </form>
        )}
      </section>
    </div>
  );
}

export function NotificationPreferencesBoard({
  locale, query, templates = [],
}: {
  locale: Locale; query: string; templates?: NotificationTemplateRow[];
}) {
  const [state, action, pending] = useActionState(requestSpaceMutation, idle);
  return (
    <div className="client-page" data-admin-layout="notification-preferences" data-admin-space="messagerie">
      <section className="client-card client-stack" id="regles" aria-labelledby="published-templates">
        <WorkspaceHeading id="published-templates" Icon={Mail} title={t(locale, "Messages envoyés automatiquement", "الرسائل المرسلة تلقائياً")} detail={t(locale, "Pour changer un texte, ouvrez l’éditeur.", "لتغيير نص، افتحوا المحرر.")}>
          <Link href={`/${locale}/administration/notifications/modeles`} className="admin-soft-cta">{t(locale, "Modifier les textes", "تعديل النصوص")}</Link>
        </WorkspaceHeading>
        {templates.length === 0 ? (
          <WorkspaceEmpty Icon={Mail} title={t(locale, "Aucun modèle actif", "لا يوجد قالب نشط")} detail={t(locale, "Aucun modèle actif n’est visible avec vos droits actuels.", "لا يظهر أي قالب نشط بصلاحياتكم الحالية.")} />
        ) : (
          <div className="client-table-wrap" role="region" tabIndex={0} aria-label={t(locale, "Messages envoyés automatiquement", "الرسائل المرسلة تلقائياً")}>
            <table className="client-space-table">
              <thead>
                <tr>
                  <th>{t(locale, "Message", "الرسالة")}</th>
                  <th>{t(locale, "Envoyé quand", "يُرسل عند")}</th>
                  <th>{t(locale, "Langue", "اللغة")}</th>
                  <th>{t(locale, "Par", "عبر")}</th>
                  <th>{t(locale, "État", "الحالة")}</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{localizeStatus(item.template_code, locale)}</strong><small className="block">{localizeStatus(item.category_code, locale)} · {t(locale, "version", "النسخة")} {item.version}</small></td>
                    <td>{auditActionLabel(item.event_type, locale)}</td>
                    <td>{languageName(item.locale, locale)}</td>
                    <td>{item.channels.map((channel) => localizeStatus(channel, locale)).join(" · ")}</td>
                    <td><span className="client-status-chip" data-tone={statusTone(item.status)}>{localizeStatus(item.status, locale)}</span>{item.mandatory ? <small className="mt-1 block">{t(locale, "Obligatoire", "إلزامي")}</small> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {templates.length ? (
        <section className="client-card client-stack" aria-labelledby="template-review">
          <WorkspaceHeading id="template-review" Icon={PencilLine} tone="peach" title={t(locale, "Signaler un texte à revoir", "الإبلاغ عن نص يحتاج مراجعة")} detail={t(locale, "Un collègue lit votre demande et décide.", "يقرأ زميل طلبكم ويقرر.")} />
          <form action={action} className="ws-form">
            <HiddenIdentity locale={locale} space="messagerie" itemId="preferences" view="preferences" resourceType="NOTIFICATION_TEMPLATE" />
            <WorkspaceField id="rule-event" label={t(locale, "Message concerné", "الرسالة المعنية")} wide>
              <select id="rule-event" name="note" required defaultValue={templates[0]!.id}>
                {templates.map((item) => <option key={item.id} value={item.id}>{localizeStatus(item.template_code, locale)} · {languageName(item.locale, locale)}</option>)}
              </select>
            </WorkspaceField>
            <WorkspaceField id="rule-reason" label={t(locale, "Ce qui ne va pas", "ما الخطأ")} hint={t(locale, "10 caractères minimum.", "10 أحرف على الأقل.")} wide>
              <textarea id="rule-reason" name="justification" rows={3} required minLength={10} maxLength={1000} aria-describedby="rule-reason-hint" />
            </WorkspaceField>
            <div className="ws-form__foot">
              <button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? "…" : t(locale, "Envoyer la demande", "إرسال الطلب")}</button>
              <Link href={`/${locale}/administration/messagerie${query}`} className="client-ghost-link">{t(locale, "Retour à la messagerie", "العودة إلى المراسلة")}</Link>
            </div>
            <Feedback state={state} locale={locale} />
          </form>
        </section>
      ) : null}
    </div>
  );
}
function languageName(code: string, locale: Locale) {
  return code.startsWith("ar") ? t(locale, "Arabe", "العربية") : t(locale, "Français", "الفرنسية");
}
export function SpecialBoardActions({ locale, kind }: { locale: Locale; kind: "consultation" | "reuse" | "preferences" }): ReactNode {
  if (kind !== "preferences") return null;
  return <Link href={`/${locale}/administration/messagerie`} className="admin-soft-cta">{t(locale, "Retour à la messagerie", "العودة إلى المراسلة")}</Link>;
}
