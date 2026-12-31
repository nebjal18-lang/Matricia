"use client";

import Link from "@/modules/shared/ui/intent-link";
import { useActionState,useState } from "react";
import { Archive,CheckCircle2,ClipboardList,Eraser,FileLock2,Hourglass,Inbox,PauseCircle,PencilLine,Send,ShieldCheck,TimerOff } from "lucide-react";
import { actorOrganizationLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { selectAdminOrganizations } from "@/modules/admin/data/spaces/selectable-organizations";
import { casablancaDayKey,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { TestAccounts } from "@/modules/shared/lib/test-accounts";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { managePrivacy,type PrivacyState } from "./actions";
import { PrivacyExportDownload } from "./export-download";

export type PrivacyRequest = { id: string; organization_id: string; request_type: string; status: string; due_at: string; row_version: number; export_reference?: string | null };
export type RetentionPolicy = { id: string; organization_id: string; disposition: string; retention_days: number };
type RetentionAction = { id: string; actionType: string; status: string; requestedAt: string; responsibleRole: string; workItemId: string | null };
type Words = Record<string, readonly [string, string]>;

const next: Record<string, string[]> = { RECEIVED: ["IDENTITY_PENDING", "IDENTITY_VERIFIED", "CANCELLED"], IDENTITY_PENDING: ["IDENTITY_VERIFIED", "REJECTED", "CANCELLED"], IDENTITY_VERIFIED: ["IN_REVIEW"], IN_REVIEW: ["FULFILLED", "REJECTED"], FULFILLED: ["COMPLETED"], REJECTED: ["COMPLETED"] };
/** Only a correction may be declared done from here: every other right is closed by its own page, with its proof. */
const closedElsewhere = ["ACCESS", "PORTABILITY", "RESTRICTION", "ERASURE", "OPPOSITION", "CONSENT_WITHDRAWAL", "OTHER"];
const requestTypes: Words = { ACCESS: ["Voir ses données", "الاطلاع على البيانات"], RECTIFICATION: ["Corriger ses données", "تصحيح البيانات"], OPPOSITION: ["S’opposer à un usage", "الاعتراض على استعمال"], ERASURE: ["Effacer ses données", "حذف البيانات"], RESTRICTION: ["Limiter un usage", "تقييد استعمال"], PORTABILITY: ["Récupérer ses données", "استرجاع البيانات"], CONSENT_WITHDRAWAL: ["Retirer son accord", "سحب الموافقة"], OTHER: ["Autre demande", "طلب آخر"] };
const requestStatuses: Words = { RECEIVED: ["Reçue", "مستلم"], IDENTITY_PENDING: ["Identité à vérifier", "الهوية قيد التحقق"], IDENTITY_VERIFIED: ["Identité vérifiée", "تم التحقق من الهوية"], IN_REVIEW: ["En cours d’examen", "قيد الدراسة"], FULFILLED: ["Réponse prête", "الرد جاهز"], COMPLETED: ["Terminée", "منتهٍ"], REJECTED: ["Refusée", "مرفوض"], CANCELLED: ["Annulée", "ملغى"] };
const decisions: Words = { IDENTITY_PENDING: ["Demander une preuve d’identité", "طلب إثبات الهوية"], IDENTITY_VERIFIED: ["Confirmer son identité", "تأكيد الهوية"], IN_REVIEW: ["Commencer l’examen", "بدء الدراسة"], FULFILLED: ["Déclarer la correction faite", "تأكيد إنجاز التصحيح"], REJECTED: ["Refuser la demande", "رفض الطلب"], COMPLETED: ["Terminer le dossier", "إنهاء الملف"], CANCELLED: ["Annuler la demande", "إلغاء الطلب"] };
const tones: Record<string, string> = { RECEIVED: "sky", IDENTITY_PENDING: "peach", IDENTITY_VERIFIED: "sky", IN_REVIEW: "violet", FULFILLED: "mint", COMPLETED: "mint", REJECTED: "coral", CANCELLED: "coral" };
const dispositions: Words = { ANONYMIZE: ["Retirer le nom", "حذف الاسم"], PURGE: ["Supprimer", "حذف"], LEGAL_ARCHIVE: ["Archiver selon la loi", "أرشفة قانونية"] };
const actionTypes: Words = { ...dispositions, RETENTION_EXECUTE: ["Suppression lancée", "حذف منطلق"], RETENTION_REQUESTED: ["Suppression demandée", "حذف مطلوب"] };
const actionStatuses: Words = { ...requestStatuses, REQUESTED: ["Demandée", "مطلوب"], PENDING: ["En attente", "معلق"], EXECUTED: ["Faite", "منجز"], BLOCKED: ["Bloquée", "محظور"], FAILED: ["Échouée", "فاشل"] };
const verificationLevels: Words = { STANDARD: ["Pièce d’identité", "وثيقة هوية"], ENHANCED: ["Pièce d’identité et appel", "وثيقة هوية ومكالمة"], IN_PERSON: ["En personne", "حضورياً"] };
const refusals: Words = { VALIDATION: ["Vérifiez les champs du formulaire.", "تحققوا من خانات النموذج."], UNAUTHENTICATED: ["Votre session a expiré. Reconnectez-vous.", "انتهت الجلسة. أعيدوا تسجيل الدخول."], MFA_REQUIRED: ["Confirmez d’abord votre code de sécurité.", "أكدوا أولاً رمز الأمان."], FORBIDDEN: ["Votre rôle ne permet pas cette action.", "دوركم لا يسمح بهذا الإجراء."], CONFLICT: ["Le dossier a changé. Rechargez la page.", "تغير الملف. أعيدوا تحميل الصفحة."] };
const labelOf = (words: Words, code: string, locale: Locale, fallback: readonly [string, string]) => (words[code] ?? fallback)[locale === "ar" ? 1 : 0];

export function PrivacyPanel({ locale, requests, policies, organizations, keys, retentionActions, testAccounts, today }: {
  testAccounts?: TestAccounts | undefined; locale: Locale; requests: PrivacyRequest[]; policies: RetentionPolicy[]; organizations: { id: string; display_name: string }[]; keys: string[]; retentionActions: RetentionAction[];
  /** Day in Morocco, to tell a late request from one still on time. */ today: string;
}) {
  const [state, action, pending] = useActionState(managePrivacy, { status: "idle" } as PrivacyState), [policyId, setPolicyId] = useState("");
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr), base = `/${locale}/administration/confidentialite`;
  const names = new Map(organizations.map((item) => [item.id, actorOrganizationLabel(item.display_name, locale)]));
  const visible = selectAdminOrganizations(organizations, { id: (item) => item.id, testAccounts }).visible, visibleIds = new Set(visible.map((item) => item.id));
  const usablePolicies = policies.filter((item) => visibleIds.has(item.organization_id)), policy = usablePolicies.find((item) => item.id === policyId);
  const open = requests.map((request, index) => ({ request, key: keys[index + 3] })).sort((a, b) => a.request.due_at.localeCompare(b.request.due_at));
  const late = requests.filter((item) => next[item.status] && casablancaDayKey(new Date(item.due_at)) < today).length;
  const hidden = (intent: string, key: string | undefined) => <><input type="hidden" name="locale" value={locale} /><input type="hidden" name="intent" value={intent} /><input type="hidden" name="idempotencyKey" value={key} /></>;
  const organizationField = (id: string) => (
    <WorkspaceField id={id} label={t("Entreprise", "المؤسسة")}>
      <select id={id} name="organizationId" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{visible.map((item) => <option key={item.id} value={item.id}>{actorOrganizationLabel(item.display_name, locale)}</option>)}</select>
    </WorkspaceField>
  );
  const guide: Record<string, { text: string; href: string; label: string }> = {
    ACCESS: { text: t("Téléchargez sa copie, contrôlez-la, puis remettez-la depuis la page de remise.", "حملوا النسخة وراجعوها ثم سلموها من صفحة التسليم."), href: `${base}/remise`, label: t("Remettre la réponse", "تسليم الرد") },
    PORTABILITY: { text: t("Téléchargez sa copie, contrôlez-la, puis remettez-la depuis la page de remise.", "حملوا النسخة وراجعوها ثم سلموها من صفحة التسليم."), href: `${base}/remise`, label: t("Remettre la réponse", "تسليم الرد") },
    ERASURE: { text: t("L’effacement se prépare, se relit et se prouve sur sa propre page.", "يتم إعداد الحذف ومراجعته وإثباته في صفحته الخاصة."), href: `${base}/effacement`, label: t("Préparer l’effacement", "إعداد الحذف") },
    RECTIFICATION: { text: t("Corrigez le nom ou la langue, puis déclarez la correction faite.", "صححوا الاسم أو اللغة ثم أكدوا إنجاز التصحيح."), href: "#correction", label: t("Faire la correction", "إجراء التصحيح") },
  };
  const limit = { text: t("Arrêtez d’abord l’usage concerné : le dossier se ferme avec la preuve de cet arrêt.", "أوقفوا أولاً الاستعمال المعني: يُغلق الملف بإثبات هذا التوقيف."), href: `${base}/restrictions`, label: t("Limiter l’usage", "تقييد الاستعمال") };
  const tools = [
    { href: `${base}/inventaire`, Icon: ClipboardList, title: t("Inventaire des données", "جرد البيانات"), detail: t("Où se trouvent les données de chaque personne.", "أين توجد بيانات كل شخص.") },
    { href: `${base}/remise`, Icon: Send, title: t("Remise des réponses", "تسليم الردود"), detail: t("Relire et remettre une copie à son titulaire.", "مراجعة النسخة وتسليمها لصاحبها.") },
    { href: `${base}/restrictions`, Icon: PauseCircle, title: t("Usages limités", "الاستعمالات المقيدة"), detail: t("Arrêter un usage facultatif, comme le marketing.", "إيقاف استعمال اختياري كالتسويق.") },
    { href: `${base}/effacement`, Icon: Eraser, title: t("Effacements", "عمليات الحذف"), detail: t("Préparer et prouver un effacement.", "إعداد الحذف وإثباته.") },
  ];
  return (
    <>
      <WorkspaceFigures title={t("Chiffres clés", "الأرقام الأساسية")} items={[
        { id: "open", label: t("Demandes à traiter", "طلبات للمعالجة"), value: requests.filter((item) => next[item.status]).length, tone: "peach", Icon: Inbox },
        { id: "late", label: t("En retard", "متأخرة"), value: late, tone: late ? "coral" : "mint", Icon: TimerOff },
        { id: "identity", label: t("Identités à vérifier", "هويات للتحقق"), value: requests.filter((item) => ["RECEIVED", "IDENTITY_PENDING"].includes(item.status)).length, tone: "violet", Icon: ShieldCheck },
        { id: "retention", label: t("Suppressions suivies", "عمليات حذف متتبعة"), value: retentionActions.length, tone: "mint", Icon: Archive },
      ]} />
      {state.status === "idle" ? null : (
        <p role={state.status === "error" ? "alert" : "status"} className="client-access-note">
          {state.status === "error" ? labelOf(refusals, state.message ?? "", locale, ["L’action n’a pas été enregistrée. Rechargez la page, puis réessayez.", "لم يُسجل الإجراء. أعيدوا تحميل الصفحة ثم حاولوا مجدداً."])
            : state.message === "RETENTION_REQUESTED" ? t("Suppression demandée. Rien n’est encore supprimé.", "تم طلب الحذف. لم يُحذف شيء بعد.")
            : state.message === "GATE_CHECKED" ? t("Le registre est complet pour cette entreprise. L’avis de votre juriste reste nécessaire.", "السجل مكتمل لهذه المؤسسة. يبقى رأي المستشار القانوني ضرورياً.")
            : t("Enregistré.", "تم التسجيل.")}
        </p>
      )}
      {open.length === 0 ? <WorkspaceEmpty Icon={CheckCircle2} title={t("Aucune demande à traiter", "لا يوجد طلب للمعالجة")} detail={t("Les demandes envoyées depuis la page Sécurité d’un compte s’affichent ici.", "تظهر هنا الطلبات المرسلة من صفحة الأمان لأي حساب.")} /> : (
        <section className="client-card" aria-labelledby="privacy-requests">
          <WorkspaceHeading id="privacy-requests" Icon={Hourglass} tone="peach" title={t("Demandes à traiter", "طلبات للمعالجة")} detail={t("La plus urgente d’abord.", "الأكثر استعجالاً أولاً.")} />
          <ul className="ws-cards">
            {open.map(({ request, key }) => {
              const id = `privacy-${request.id}`, choices = (next[request.status] ?? []).filter((status) => status !== "FULFILLED" || !closedElsewhere.includes(request.request_type)), help = request.status === "IN_REVIEW" ? guide[request.request_type] ?? limit : null, copy = ["ACCESS", "PORTABILITY"].includes(request.request_type);
              return (
                <li key={request.id}>
                  <div className="ws-cards__head"><h3>{labelOf(requestTypes, request.request_type, locale, requestTypes.OTHER!)}</h3><span className="client-status-chip" data-tone={tones[request.status] ?? "sky"}>{labelOf(requestStatuses, request.status, locale, ["À vérifier", "للتحقق"])}</span></div>
                  <dl className="ws-lines">
                    <div><dt>{t("Entreprise", "المؤسسة")}</dt><dd>{names.get(request.organization_id) ?? "—"}</dd></div>
                    <div><dt>{t("À traiter avant le", "المعالجة قبل")}</dt><dd><time dateTime={request.due_at}>{formatDateTimeCasablanca(request.due_at, locale)}</time></dd></div>
                    {request.export_reference ? <div><dt>{t("Référence saisie, sans preuve d’envoi", "مرجع مدخل دون إثبات إرسال")}</dt><dd><bdi>{request.export_reference}</bdi></dd></div> : null}
                  </dl>
                  {help ? <div className="client-access-note"><p>{help.text}</p><Link className="admin-soft-cta" href={help.href}>{help.label}</Link></div> : null}
                  {copy && request.status === "IN_REVIEW" ? <PrivacyExportDownload locale={locale} requestId={request.id} /> : null}
                  {choices.length ? (
                    <form action={action} className="ws-form">
                      {hidden("transition", key)}<input type="hidden" name="requestId" value={request.id} /><input type="hidden" name="rowVersion" value={request.row_version} />
                      <WorkspaceField id={`${id}-decision`} label={t("Votre décision", "قراركم")}>
                        <select id={`${id}-decision`} name="newStatus" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{choices.map((status) => <option key={status} value={status}>{labelOf(decisions, status, locale, ["Continuer", "متابعة"])}</option>)}</select>
                      </WorkspaceField>
                      <WorkspaceField id={`${id}-reason`} label={t("Motif", "السبب")}><input id={`${id}-reason`} name="reason" type="text" required minLength={3} maxLength={100} /></WorkspaceField>
                      {copy && request.status === "IN_REVIEW" ? <WorkspaceField wide id={`${id}-reference`} label={t("Référence de la copie (facultatif)", "مرجع النسخة (اختياري)")}><input id={`${id}-reference`} name="exportReference" type="text" maxLength={500} defaultValue={request.export_reference ?? ""} /></WorkspaceField> : null}
                      <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? t("Enregistrement…", "جارٍ التسجيل…") : t("Enregistrer la décision", "تسجيل القرار")}</button></div>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="client-card" aria-labelledby="privacy-tools">
        <WorkspaceHeading id="privacy-tools" Icon={FileLock2} tone="mint" title={t("Traiter une demande étape par étape", "معالجة الطلب خطوة بخطوة")} detail={t("Chaque page garde la preuve de ce qui a été fait.", "تحتفظ كل صفحة بإثبات ما أُنجز.")} />
        <ul className="ws-cards">{tools.map(({ href, Icon, title, detail }) => <li key={href}><div className="ws-cards__head"><h3>{title}</h3><span className="ws-icon" data-tone="violet" aria-hidden><Icon className="size-5" /></span></div><p>{detail}</p><Link className="admin-soft-cta" href={href} aria-label={t(`Ouvrir : ${title}`, `فتح: ${title}`)}>{t("Ouvrir", "فتح")}</Link></li>)}</ul>
      </section>
      <WorkspaceDisclosure Icon={PencilLine} title={t("Enregistrer une demande reçue par courrier ou téléphone", "تسجيل طلب ورد بالبريد أو الهاتف")} detail={t("Les demandes faites en ligne arrivent toutes seules.", "تصل الطلبات عبر الموقع تلقائياً.")}>
        <form action={action} className="ws-form">
          {hidden("register", keys[0])}{organizationField("privacy-register-organization")}
          <WorkspaceField id="privacy-type" label={t("Ce que la personne demande", "ما يطلبه الشخص")}><select id="privacy-type" name="requestType" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{Object.keys(requestTypes).map((code) => <option key={code} value={code}>{labelOf(requestTypes, code, locale, requestTypes.OTHER!)}</option>)}</select></WorkspaceField>
          <WorkspaceField id="privacy-subject" label={t("Référence de la personne", "مرجع الشخص")} hint={t("Le numéro que vous utilisez en interne. Il est masqué avant d’être gardé.", "الرقم المستعمل داخلياً. يتم إخفاؤه قبل حفظه.")}><input id="privacy-subject" name="subjectReference" type="text" required minLength={3} autoComplete="off" aria-describedby="privacy-subject-hint" /></WorkspaceField>
          <WorkspaceField id="privacy-level" label={t("Comment vérifier son identité", "طريقة التحقق من الهوية")}><select id="privacy-level" name="verificationLevel" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{Object.keys(verificationLevels).map((code) => <option key={code} value={code}>{labelOf(verificationLevels, code, locale, verificationLevels.STANDARD!)}</option>)}</select></WorkspaceField>
          <WorkspaceField id="privacy-days" label={t("Jours pour répondre", "أيام الرد")}><input id="privacy-days" name="slaDays" type="number" required min={1} max={365} defaultValue={30} /></WorkspaceField>
          <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={pending}>{t("Enregistrer la demande", "تسجيل الطلب")}</button></div>
        </form>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure Icon={Archive} tone="peach" title={t("Demander la suppression d’anciennes données", "طلب حذف بيانات قديمة")} detail={retentionActions.length ? t(`${retentionActions.length} déjà demandée${retentionActions.length > 1 ? "s" : ""}.`, `المطلوبة سابقاً: ${retentionActions.length}.`) : t("Selon la durée de conservation de chaque entreprise.", "وفق مدة الحفظ لكل مؤسسة.")}>
        {retentionActions.length ? (
          <ul className="ws-cards">{retentionActions.map((item) => (
            <li key={item.id}>
              <div className="ws-cards__head"><h3>{labelOf(actionTypes, item.actionType, locale, ["Suppression", "حذف"])}</h3><span className="client-status-chip" data-tone="sky">{labelOf(actionStatuses, item.status, locale, ["En cours", "قيد المعالجة"])}</span></div>
              <dl className="ws-lines"><div><dt>{t("Demandée le", "طُلبت في")}</dt><dd>{formatDateTimeCasablanca(item.requestedAt, locale)}</dd></div></dl>
              {item.workItemId ? <Link className="admin-soft-cta" href={`/${locale}/administration/command-center#work-${item.workItemId}`}>{t("Voir la tâche", "عرض المهمة")}</Link> : null}
            </li>
          ))}</ul>
        ) : null}
        {usablePolicies.length ? (
          <form action={action} className="ws-form">
            {hidden("retention", keys[1])}<input type="hidden" name="organizationId" value={policy?.organization_id ?? ""} /><input type="hidden" name="disposition" value={policy?.disposition ?? ""} />
            <WorkspaceField id="privacy-policy" label={t("Règle de conservation", "قاعدة الحفظ")}><select id="privacy-policy" name="policyId" required value={policyId} onChange={(event) => setPolicyId(event.target.value)}><option value="" disabled>{t("Choisir", "اختاروا")}</option>{usablePolicies.map((item) => <option key={item.id} value={item.id}>{names.get(item.organization_id)} · {labelOf(dispositions, item.disposition, locale, ["Supprimer", "حذف"])} · {t(`après ${item.retention_days} jours`, `بعد ${item.retention_days} يوماً`)}</option>)}</select></WorkspaceField>
            <WorkspaceField id="privacy-retention-subject" label={t("Référence de la personne", "مرجع الشخص")}><input id="privacy-retention-subject" name="subjectReference" type="text" required minLength={3} autoComplete="off" /></WorkspaceField>
            <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={pending}>{t("Demander la suppression", "طلب الحذف")}</button><small>{t("Rien n’est supprimé tout de suite. Un dossier gelé par la justice bloque la demande.", "لا يُحذف شيء فوراً. الملف المجمد قانونياً يمنع الطلب.")}</small></div>
          </form>
        ) : <p>{t("Aucune règle de conservation active. Un responsable conformité doit d’abord en approuver une.", "لا توجد قاعدة حفظ مفعلة. يجب أن يعتمد مسؤول الامتثال واحدة أولاً.")}</p>}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure Icon={ShieldCheck} tone="mint" title={t("Vérifier le registre d’une entreprise", "فحص سجل مؤسسة")} detail={t("À faire avant de la mettre en ligne.", "قبل تشغيلها على الموقع المباشر.")}>
        <form action={action} className="ws-form">{hidden("gate", keys[2])}{organizationField("privacy-gate-organization")}<div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={pending}>{t("Vérifier", "فحص")}</button></div></form>
      </WorkspaceDisclosure>
    </>
  );
}
