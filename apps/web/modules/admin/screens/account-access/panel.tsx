"use client";
import { useActionState,useEffect,useId,useRef,useState } from "react";
import { ProductionReference } from "@/modules/admin/screens/spaces/production-reference";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { manageAccountAccess } from "./actions";
import { accountAction,accountActionLabel,type AccountAccess,type AccountAccessState } from "./model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
const idle: AccountAccessState = { status: "idle" };
function Feedback({ state, ar }: { state: AccountAccessState; ar: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null),
    router = useRouter();
  useEffect(() => {
    if (state.status !== "idle") ref.current?.focus();
  }, [state]);
  if (state.status === "idle") return null;
  const errors = {
    INVALID: ar ? "تحقق من الحقول والتأكيد." : "Vérifiez les champs et la confirmation.",
    FORBIDDEN: ar ? "يلزم مسؤولان مختلفان مخولان مع تحقق متعدد العوامل." : "Deux administrateurs distincts et habilités avec MFA sont requis.",
    CONFLICT: ar ? "تغير الحساب. حدّث الملف مع الاحتفاظ بالسبب." : "Le compte a changé. Actualisez la fiche ; votre motif est conservé.",
    ENVIRONMENT: ar ? "بيئة غير مطابقة أو مرجع إنتاج مطلوب." : "Environnement incompatible ou référence de production requise.",
    LAST_ADMIN: ar ? "يجب الحفاظ على مشرف أعلى فعال آخر." : "Un autre Super Admin actif doit être conservé.",
    MEMBERSHIP: ar ? "أصبح للحساب عضوية. استخدم مراجعة المؤسسة." : "Ce compte a une adhésion. Utilisez la revue de l’organisation.",
    FAILED: ar ? "تعذر تنفيذ الطلب. تحقق من حالته قبل المحاولة." : "La commande a échoué. Vérifiez son état avant de réessayer.",
  };
  const success =
    state.outcome === "ACCOUNT_CHANGE_REQUESTED"
      ? ar
        ? "طلب محفوظ بانتظار مراجعة مستقلة."
        : "Demande enregistrée, en attente d’une revue indépendante."
      : state.outcome === "ACCOUNT_CHANGE_EXECUTED"
        ? ar
          ? "تم تنفيذ تغيير الحساب وتوثيقه."
          : "Le changement du compte a été exécuté et audité."
        : ar
          ? "رُفض الطلب دون تغيير صلاحيات الحساب."
          : "Demande refusée ; les accès du compte sont conservés.";
  return (
    <div>
      <p ref={ref} tabIndex={-1} role={state.status === "error" ? "alert" : "status"} className="admin-banner">
        {state.status === "success" ? success : errors[state.reason ?? "FAILED"]}
      </p>
      {state.reason === "CONFLICT" ? (
        <button type="button" className="admin-soft-cta" onClick={() => router.refresh()}>
          {ar ? "تحديث الملف" : "Actualiser la fiche"}
        </button>
      ) : null}
    </div>
  );
}
function RequestForm({ context, locale, requestKey }: { context: AccountAccess; locale: Locale; requestKey: string }) {
  const ar = locale === "ar",
    id = useId();
  const [state, action, pending] = useActionState(manageAccountAccess, idle);
  const [kind, setKind] = useState<(typeof accountAction.options)[number]>("REVOKE_SESSIONS"),
    [role, setRole] = useState(""),
    [reason, setReason] = useState(""),
    [productionReference, setProductionReference] = useState("");
  const needsRole = kind === "GRANT_PLATFORM_ROLE" || kind === "REVOKE_PLATFORM_ROLE";
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="intent" value="request" />
      <input type="hidden" name="userId" value={context.user_id} />
      <input type="hidden" name="sourceHash" value={context.source_hash} />
      <input type="hidden" name="idempotencyKey" value={requestKey} />
      <div className="ws-field"><label htmlFor={`${id}-action`}>{ar ? "الإجراء المطلوب" : "Action demandée"}</label>
      <select id={`${id}-action`} name="action" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
        {accountAction.options
          .filter((value) => context.orphan || !["SUSPEND_ACCOUNT", "UNBLOCK_ACCOUNT"].includes(value))
          .map((value) => (
            <option key={value} value={value}>
              {accountActionLabel(value, ar)}
            </option>
          ))}
      </select></div>
      {needsRole ? (
        <>
          <div className="ws-field"><label htmlFor={`${id}-role`}>{ar ? "دور المنصة" : "Rôle plateforme"}</label>
          <select id={`${id}-role`} name="roleCode" value={role} onChange={(e) => setRole(e.target.value)} required>
            <option value="">—</option>
            {context.available_roles.map((r) => (
              <option key={r.code} value={r.code}>
                {ar ? r.label_ar : r.label_fr}
              </option>
            ))}
          </select>
          <small>{ar ? "يجب أن يشارك مشرف أعلى في هذا التغيير." : "Un super administrateur doit participer à ce changement."}</small></div>
        </>
      ) : null}
      <div className="ws-field" data-span="full"><label htmlFor={`${id}-reason`}>{ar ? "السبب" : "Pourquoi"}</label>
      <textarea id={`${id}-reason`} name="reason" minLength={10} maxLength={2000} required value={reason} onChange={(e) => setReason(e.target.value)} /></div>
      <ProductionReference locale={locale} value={productionReference} onChange={setProductionReference} />
      <label className="ws-check" data-span="full"><input type="checkbox" name="confirmed" required /><span>{ar ? "تأكدت من أن هذا هو الحساب المقصود." : "J’ai vérifié que c’est le bon compte."}</span></label>
      <div className="ws-form__foot"><button type="submit" disabled={pending} className="admin-primary-cta">{pending ? "…" : ar ? "طلب هذا التغيير" : "Demander ce changement"}</button></div>
      <Feedback state={state} ar={ar} />
    </form>
  );
}
function roleLabel(context: AccountAccess, code: string, ar: boolean) {
  const role = context.available_roles.find((value) => value.code === code);
  return role ? (ar ? role.label_ar : role.label_fr) : code;
}
function Review({ request, context, locale }: { request: AccountAccess["requests"][number]; context: AccountAccess; locale: Locale }) {
  const ar = locale === "ar",
    id = useId();
  const [state, action, pending] = useActionState(manageAccountAccess, idle),
    [reason, setReason] = useState("");
  return (
    <article className="client-card client-stack" id={`account-request-${request.id}`}>
      <h3>
        {accountActionLabel(request.action, ar)}
        {request.role_code ? ` · ${roleLabel(context, request.role_code, ar)}` : ""}
      </h3>
      <p>{request.reason}</p>
      <p>
        {request.decision === null && request.expired
          ? ar
            ? "انتهت مهلة المراجعة"
            : "Délai de revue expiré"
          : request.decision === null
            ? ar
              ? "بانتظار المراجعة"
              : "En attente de revue"
            : request.decision === "REJECT"
              ? ar
                ? "مرفوض"
                : "Refusée"
              : ar
                ? "منفّذ"
                : "Exécutée"}
      </p>
      {request.result?.outcome === "ACCOUNT_CHANGE_EXECUTED" ? (
        <p>
          {ar ? "جلسات ملغاة" : "Sessions révoquées"} : {request.result.sessions_revoked} · {ar ? "أدوار معدلة" : "Rôles modifiés"} : {request.result.roles_changed}
        </p>
      ) : null}
      {request.decision === null && !request.expired && context.can_request && context.current_user_id !== request.created_by ? (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="userId" value={context.user_id} />
          <input type="hidden" name="requestId" value={request.id} />
          <input type="hidden" name="sourceHash" value={request.source_hash} />
          <div className="ws-field" data-span="full"><label htmlFor={`${id}-reason`}>{ar ? "سبب القرار" : "Pourquoi"}</label>
          <textarea id={`${id}-reason`} name="reason" minLength={10} maxLength={2000} required value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          <label className="ws-check" data-span="full"><input type="checkbox" name="confirmed" required /><span>{ar ? "راجعت الحساب وأثر هذا التغيير." : "J’ai vérifié le compte et l’effet du changement."}</span></label>
          <div className="ws-form__foot">
            <button type="submit" name="intent" value="approve" disabled={pending} className="admin-primary-cta">
              {ar ? "الموافقة والتنفيذ" : "Approuver et appliquer"}
            </button>
            <button type="submit" name="intent" value="reject" className="admin-soft-cta" disabled={pending}>
              {ar ? "رفض" : "Refuser"}
            </button>
          </div>
        </form>
      ) : null}
      <Feedback state={state} ar={ar} />
    </article>
  );
}
export function AccountAccessPanel({ context, locale, requestKey }: { context: AccountAccess; locale: Locale; requestKey: string }) {
  const ar = locale === "ar";
  return (
    <section className="client-stack" id="account-access">
      <article className="client-card client-stack" aria-labelledby="account-access-title">
        <WorkspaceHeading id="account-access-title" Icon={KeyRound} tone="peach" title={ar ? "الحساب كله" : "Le compte entier"} detail={ar ? "يشمل كل المؤسسات. يلزم شخصان مختلفان." : "Vaut pour toutes ses entreprises. Deux personnes différentes sont nécessaires."} />
        {context.roles.length ? <p>{ar ? "أدواره في ماتريسيا" : "Ses rôles chez Matricia"} : <strong>{context.roles.map((code) => roleLabel(context, code, ar)).join(" · ")}</strong></p> : null}
        {context.orphan ? <p>{ar ? "رفع التعليق لا يعيد الأدوار السابقة تلقائياً." : "Après déblocage, les rôles précédents doivent faire l’objet de nouvelles demandes approuvées."}</p> : null}
        {context.can_request && !context.deleted ? (
          <RequestForm context={context} locale={locale} requestKey={requestKey} />
        ) : (
          <p>{ar ? "تظهر هذه الصفحة للقراءة؛ التغيير يتطلب مسؤولاً آخر مخولاً." : "Lecture seule : un autre administrateur doit demander le changement."}</p>
        )}
      </article>
      {context.requests.map((request) => (
        <Review key={request.id} request={request} context={context} locale={locale} />
      ))}
    </section>
  );
}
