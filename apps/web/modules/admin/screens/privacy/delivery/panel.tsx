"use client";
import type { PrivacyRequestName } from "@/modules/admin/data/privacy-request-names";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { CheckCircle2,FileSearch,Inbox,Mail,Send } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { useActionState,useEffect } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { useRouter } from "next/navigation";
import { SubjectDsrResponseFiles } from "@/modules/shared/ui/privacy-files";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { manageDsrDelivery } from "./actions";
import { dsrScopes,type DsrDeliveryConsole,type DsrDeliveryState } from "./model";

const requestTypes: Record<string, [string, string]> = {
  ACCESS: ["Accès", "الاطلاع"],
  PORTABILITY: ["Portabilité", "قابلية النقل"],
  ERASURE: ["Effacement", "المحو"],
  RECTIFICATION: ["Rectification", "التصحيح"],
  RESTRICTION: ["Restriction", "التقييد"],
  OPPOSITION: ["Opposition", "الاعتراض"],
  CONSENT_WITHDRAWAL: ["Retrait du consentement", "سحب الموافقة"],
  OTHER: ["Autre droit", "حق آخر"],
};
const requestStatuses: Record<string, [string, string]> = {
  IDENTITY_PENDING: ["Identité en attente", "الهوية معلّقة"],
  OPEN: ["Ouverte", "مفتوحة"],
  IN_REVIEW: ["En revue", "قيد المراجعة"],
  FULFILLED: ["Satisfaite", "مستوفاة"],
  REJECTED: ["Refusée", "مرفوضة"],
  CLOSED: ["Clôturée", "مغلقة"],
};

export function DsrDeliveryPanel({ locale, data, staff, actorId, keys, names }: { locale: Locale; data: DsrDeliveryConsole; staff: boolean; actorId: string; keys: Record<string, string>; names: Record<string, PrivacyRequestName> }) {
  const [state, action, pending] = useActionState(manageDsrDelivery, { status: "idle" } as DsrDeliveryState);
  const router = useRouter(),
    ar = locale === "ar",
    t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const labelOf = (map: Record<string, [string, string]>, code: string) => map[code]?.[ar ? 1 : 0] ?? localizeStatus(code, locale);
  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);
  const labels: Record<string, string> = {
    ACCOUNT: t("Compte actuel : identité d’affichage, coordonnées et langue", "الحساب الحالي: اسم العرض وبيانات الاتصال واللغة"),
    MEMBERSHIP: t("Adhésion et rôles dans l’organisation concernée", "العضوية والأدوار في المؤسسة المعنية"),
    CONSENTS: t("Consentements enregistrés pour cette organisation", "الموافقات المسجلة لهذه المؤسسة"),
    ASSISTANCE: t("Mes dossiers et échanges d’assistance de cette organisation", "ملفاتي ومراسلات المساعدة في هذه المؤسسة"),
    OWN_MESSAGES: t("Messages que j’ai rédigés dans cette organisation", "الرسائل التي كتبتها في هذه المؤسسة"),
    FINANCIAL_CONTRACT_RECORDS: t("Éléments financiers et contractuels que j’ai créés ou signés dans cette organisation", "السجلات المالية والتعاقدية التي أنشأتها أو وقعتها في هذه المؤسسة"),
    ALL: t("Toutes mes données : conserver une revue complète, sans limiter la demande", "جميع بياناتي: إبقاء المراجعة كاملة دون حصر الطلب"),
  };
  const hidden = (intent: string, requestId: string) => (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="idempotencyKey" value={keys[requestId]} />
    </>
  );
  const path = staff ? "administration/confidentialite/remise" : "confidentialite/demandes";
  return (
    <div className="client-stack">
      {state.status === "idle" ? null : (
        <p role={state.status === "error" ? "alert" : "status"} className="client-access-note">
          {state.status === "success"
            ? t("Enregistré. Le dossier reste ouvert jusqu’à la décision finale.", "تم التسجيل. يبقى الملف مفتوحاً حتى القرار النهائي.")
            : t("L’action n’a pas été enregistrée. Rechargez la page, vérifiez les cases, puis réessayez.", "لم يُسجل الإجراء. أعيدوا تحميل الصفحة وتحققوا من الخانات ثم حاولوا مجدداً.")}
        </p>
      )}
      {staff && data.requests.length ? (
        <WorkspaceFigures title={t("Chiffres clés", "الأرقام الأساسية")} items={[
          { id: "open", label: t("Réponses à remettre", "ردود للتسليم"), value: data.requests.filter((item) => item.status === "IN_REVIEW" || item.status === "OPEN").length, tone: "peach", Icon: Inbox },
          { id: "review", label: t("À relire par une deuxième personne", "تنتظر مراجعة شخص ثانٍ"), value: data.requests.filter((item) => item.response && !item.response.decision).length, tone: "coral", Icon: FileSearch },
          { id: "sent", label: t("Remises à la personne", "سُلمت للشخص"), value: data.requests.filter((item) => item.response?.decision === "APPROVE").length, tone: "mint", Icon: Send },
        ]} />
      ) : null}
      {!data.requests.length ? (
        <WorkspaceEmpty Icon={CheckCircle2} title={t("Aucune réponse à remettre", "لا يوجد رد للتسليم")} detail={staff ? t("Une demande arrive ici quand l’identité de la personne est vérifiée.", "يصل الطلب إلى هنا بعد التحقق من هوية الشخص.") : t("Votre copie s’affichera ici quand elle sera prête.", "ستظهر نسختكم هنا عندما تصبح جاهزة.")} />
      ) : (
        data.requests.map((request) => {
          const response = request.response;
          return (
            <article key={request.id} className="client-card client-stack">
              <WorkspaceHeading id={`delivery-${request.id}`} Icon={Mail} title={labelOf(requestTypes, request.request_type)}><span className="client-status-chip" data-tone="violet">{labelOf(requestStatuses, request.status)}</span></WorkspaceHeading>
              {names[request.id] ? (
                <dl className="ws-lines">
                  <div>
                    <dt>{t("Entreprise", "المؤسسة")}</dt>
                    <dd>{names[request.id]!.name}</dd>
                  </div>
                  <div>
                    <dt>{t("À traiter avant le", "المعالجة قبل")}</dt>
                    <dd>{formatDateTimeCasablanca(names[request.id]!.dueAt, locale)}</dd>
                  </div>
                </dl>
              ) : null}
              {request.scope ? (
                <>
                  <h3>
                    {t("Données demandées", "البيانات المطلوبة")}
                  </h3>
                  <ul>
                    {request.scope.requested_scopes.map((scope) => (
                      <li key={scope}>{labels[scope]}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="client-access-note">{staff ? t("La personne n’a pas encore choisi les données qu’elle veut recevoir. Elle le fait depuis son compte, page « Mes demandes ».", "لم يختر الشخص بعد البيانات التي يريدها. يقوم بذلك من حسابه في صفحة «طلباتي».") : t("Choisissez les données que vous voulez recevoir, puis confirmez.", "اختاروا البيانات التي تريدونها ثم أكدوا.")}</p>
              )}
              {!staff && request.status === "IN_REVIEW" && request.verified ? (
                <details className="ws-more">
                  <summary>
                    {request.scope
                      ? t("Confirmer une nouvelle version du périmètre demandé", "تأكيد نسخة جديدة من النطاق المطلوب")
                      : t("Préciser ou confirmer le périmètre demandé", "تحديد أو تأكيد النطاق المطلوب")}
                  </summary>
                  <form action={action}>
                    {hidden("scope", request.id)}
                    <fieldset>
                      <legend>{t("Données demandées", "البيانات المطلوبة")}</legend>
                      {dsrScopes.map((scope) => (
                        <label key={scope} className="block">
                          <input type="checkbox" name="scopes" value={scope} />
                          {labels[scope]}
                        </label>
                      ))}
                    </fieldset>
                    <p>
                      {t(
                        "Pour conserver la demande complète, cochez seulement « Toutes mes données ». Les autres choix limitent explicitement cette version aux catégories cochées ; les réponses antérieures ne suffisent plus.",
                        "لإبقاء الطلب كاملاً، اختاروا «جميع بياناتي» وحدها. تحصر الاختيارات الأخرى هذه النسخة صراحةً في الفئات المحددة؛ ولا تعود الردود السابقة كافية.",
                      )}
                    </p>
                    <label>
                      <input type="checkbox" name="scopeConfirmed" required />
                      {t("Je confirme le périmètre de cette version de ma demande.", "أؤكد نطاق هذه النسخة من طلبي.")}
                    </label>
                    <button disabled={pending} className="admin-primary-cta">{t("Confirmer le périmètre", "تأكيد النطاق")}</button>
                  </form>
                </details>
              ) : null}
              {staff && request.status === "IN_REVIEW" && request.scope?.requested_scopes.includes("ALL") ? (
                <Link className="admin-soft-cta" href={`/${locale}/administration/confidentialite/inventaire?requestId=${encodeURIComponent(request.id)}`}>
                  {t("Préparer et revoir l’inventaire complet, ses sources et ses fichiers", "إعداد ومراجعة الجرد الكامل ومصادره وملفاته")}
                </Link>
              ) : staff && request.status === "IN_REVIEW" && request.scope ? (
                <form action={action}>
                  {hidden("prepare", request.id)}
                  <input type="hidden" name="scopeVersionId" value={request.scope.id} />
                  <button disabled={pending} className="admin-primary-cta">{t("Préparer une réponse privée pour revue", "تحضير رد خاص للمراجعة")}</button>
                </form>
              ) : null}
              {response ? (
                <section>
                  <h3>
                    {response.complete ? t("Réponse couvrant les catégories demandées", "رد يغطي الفئات المطلوبة") : t("Réponse partielle : demande non satisfaite", "رد جزئي: الطلب غير مستوفى")}
                  </h3>
                  {response.uncovered_scopes.length ? (
                    <p>
                      {t("Périmètre restant à assembler et examiner", "النطاق المتبقي للتجميع والمراجعة")} : {response.uncovered_scopes.map((scope) => labels[scope] ?? scope).join(" ; ")}
                    </p>
                  ) : null}
                  {staff || response.decision === "APPROVE" ? (
                    <a className="admin-soft-cta" href={`/api/privacy/responses/${response.id}`}>
                      {staff ? t("Ouvrir le contenu exact pour revue", "فتح المحتوى الدقيق للمراجعة") : t("Télécharger ma réponse privée", "تنزيل ردي الخاص")}
                    </a>
                  ) : (
                    <p>{t("Réponse en attente de revue indépendante.", "الرد بانتظار مراجعة مستقلة.")}</p>
                  )}
                  {staff && !response.decision ? (
                    response.created_by === actorId ? (
                      <p>{t("Un autre responsable habilité doit examiner et publier cette réponse.", "يجب أن يراجع وينشر الرد مسؤول مخول آخر.")}</p>
                    ) : (
                      <form action={action}>
                        {hidden("review", request.id)}
                        <input type="hidden" name="responseId" value={response.id} />
                        <input type="hidden" name="sha256" value={response.sha256} />
                        <label>
                          {t("Motif de revue", "سبب المراجعة")}
                          <textarea name="reason" required minLength={10} maxLength={2000} />
                        </label>
                        <label>
                          <input type="checkbox" name="reviewConfirmed" />
                          {t(
                            "J’ai ouvert cette version, vérifié sa couverture, ses limites et l’absence de données de tiers à protéger. Une coupure ou une restriction requiert une revue motivée ; je refuse la publication si ce contenu doit être corrigé.",
                            "فتحت هذه النسخة وتحققت من تغطيتها وحدودها وعدم احتوائها على بيانات أطراف ثالثة محمية. أي حذف أو قيد يتطلب مراجعة مبررة؛ أرفض النشر إذا لزم تصحيح المحتوى.",
                          )}
                        </label>
                        <button name="intent" value="approve" disabled={pending} className="admin-primary-cta">
                          {t("Publier cette réponse au titulaire", "نشر هذا الرد لصاحب الطلب")}
                        </button>
                        <button name="intent" value="reject" disabled={pending} className="admin-soft-cta">
                          {t("Refuser cette réponse", "رفض هذا الرد")}
                        </button>
                      </form>
                    )
                  ) : response.decision ? (
                    <p>{response.decision === "APPROVE" ? t("Approuvée", "معتمدة") : t("Refusée", "مرفوضة")}</p>
                  ) : null}
                  {!staff && response.decision === "APPROVE" && response.all_package ? <SubjectDsrResponseFiles responseId={response.id} locale={locale} /> : null}
                  {!staff && response.decision === "APPROVE" && !response.acknowledged && request.status === "IN_REVIEW" ? (
                    <form action={action}>
                      {hidden("ack", request.id)}
                      <input type="hidden" name="responseId" value={response.id} />
                      <input type="hidden" name="scopeVersionId" value={response.scope_version_id} />
                      <input type="hidden" name="sha256" value={response.sha256} />
                      <label>
                        <input type="checkbox" name="receiptConfirmed" required />
                        {t(
                          "J’ai téléchargé cette version et j’en accuse réception. Cet accusé ne confirme pas qu’une réponse partielle satisfait toute ma demande.",
                          "نزّلت هذه النسخة وأقر باستلامها. لا يعني هذا الإقرار أن الرد الجزئي يستوفي طلبي كله.",
                        )}
                      </label>
                      <button disabled={pending} className="admin-primary-cta">{t("Accuser réception de cette version", "إقرار استلام هذه النسخة")}</button>
                    </form>
                  ) : null}
                  {response.acknowledged ? <p>{t("Réception de cette version confirmée par le titulaire.", "أكد صاحب الطلب استلام هذه النسخة.")}</p> : null}
                  {staff && response.complete && response.decision === "APPROVE" && response.acknowledged && request.status === "IN_REVIEW" ? (
                    <form action={action}>
                      {hidden("fulfil", request.id)}
                      <input type="hidden" name="responseId" value={response.id} />
                      <input type="hidden" name="rowVersion" value={request.row_version} />
                      <label>
                        <input type="checkbox" name="completionConfirmed" required />
                        {t("Je confirme que le périmètre actuellement demandé est couvert par cette réponse revue et reçue.", "أؤكد أن الرد المراجع والمستلم يغطي النطاق المطلوب حالياً.")}
                      </label>
                      <button disabled={pending} className="admin-primary-cta">{t("Marquer la demande satisfaite", "تسجيل استيفاء الطلب")}</button>
                    </form>
                  ) : null}
                </section>
              ) : null}
            </article>
          );
        })
      )}
      <nav className="workspace-pager">
        {data.page > 1 ? <Link href={`/${locale}/${path}?page=${data.page - 1}`}>{t("Précédent", "السابق")}</Link> : null}
        {data.page > 1 || data.has_next ? (
          <p>
            {t("Page", "صفحة")} <bdi>{data.page}</bdi>
          </p>
        ) : null}
        {data.has_next ? <Link href={`/${locale}/${path}?page=${data.page + 1}`}>{t("Suivant", "التالي")}</Link> : null}
      </nav>
    </div>
  );
}
