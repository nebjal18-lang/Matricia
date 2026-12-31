"use client";
import { CheckCircle2,ListChecks } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";

import { ShortReference } from "@/modules/shared/ui/short-reference";
import { useCallback,useEffect,useRef,useState,type FormEvent } from "react";
import type { z } from "zod";
import { presentOrgName } from "@/modules/admin/data/spaces/present-space-row";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseBrowserClient } from "@/modules/shared/lib/supabase/client";
import { restrictionConsoleSchema,restrictionProofSchema,restrictionScopeCommand,restrictionFulfilCommand,restrictionDocumentSchema } from "./model";
const control = "block min-h-11 w-full rounded border p-2",
  text = (f: FormData, k: string) => String(f.get(k) ?? "");
export function DsrRestrictionPanel({ locale, staff = false }: { locale: Locale; staff?: boolean }) {
  const tr = useCallback((fr: string, ar: string) => (locale === "ar" ? ar : fr), [locale]),
    [page, setPage] = useState(1),
    [data, setData] = useState<z.infer<typeof restrictionConsoleSchema> | null>(null),
    [proof, setProof] = useState<z.infer<typeof restrictionProofSchema> | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const generation = useRef(0),
    pending = useRef<{ fingerprint: string; key: string } | null>(null);
  const fetchConsole = useCallback(async () => {
    const r = await getSupabaseBrowserClient().rpc("get_dsr_processing_restriction_console_v1", { p_staff: staff, p_page: page });
    if (r.error) throw Error(r.error.message);
    return restrictionConsoleSchema.parse(r.data);
  }, [staff, page]);
  useEffect(() => {
    const current = ++generation.current;
    void fetchConsole()
      .then((v) => {
        if (generation.current === current) {
          setData(v);
          setError("");
        }
      })
      .catch(() => {
        if (generation.current === current) {
          setData(null);
          setError(tr("Accès indisponible. Vérifiez la MFA et vos habilitations.", "الوصول غير متاح. تحقق من المصادقة المعززة والصلاحيات."));
        }
      });
    return () => {
      generation.current += 1;
    };
  }, [fetchConsole, tr]);
  function failure(message: string) {
    if (message.includes("SCOPE_NOT_IMPLEMENTED"))
      return tr("Le périmètre demandé comporte un traitement sans consommateur pris en charge. Le dossier reste en revue.", "يتضمن النطاق معالجة دون مستهلك مدعوم. يبقى الملف قيد المراجعة.");
    if (message.includes("CONSUMER_GUARDS_REQUIRED"))
      return tr("Les contrôles effectifs des traitements marketing doivent être déployés et vérifiés avant l’application.", "يجب نشر ضوابط المعالجة التسويقية الفعلية والتحقق منها قبل التطبيق.");
    if (/STALE_|40001|PT409/u.test(message)) return tr("La portée ou la preuve a changé. Rechargez le dossier avant de continuer.", "تغير النطاق أو الدليل. حدّث الملف قبل المتابعة.");
    if (/INDEPENDENT|CURRENT_AUTHORITIES/u.test(message))
      return tr("Une revue indépendante et les habilitations actuelles des deux responsables sont requises.", "تلزم مراجعة مستقلة وصلاحيات المسؤولين الحالية.");
    if (/ACK|ACCESS_REQUIRED|DELIVERY_PROOF/u.test(message))
      return tr("Le titulaire doit ouvrir puis accuser la preuve exacte de l’effet avant toute clôture.", "على صاحب الطلب فتح الدليل الدقيق للأثر ثم تأكيده قبل الإغلاق.");
    return tr("Commande refusée. Vérifiez l’identité, la MFA, le périmètre et les références documentées.", "رفض الأمر. تحقق من الهوية والمصادقة والنطاق والمراجع الموثقة.");
  }
  async function run(name: string, args: Record<string, unknown>, idempotent = false) {
    if (busy) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const fingerprint = JSON.stringify({ name, args });
      if (idempotent && pending.current?.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
      const r = await getSupabaseBrowserClient().rpc(name, { ...args, ...(idempotent ? { p_idempotency_key: pending.current!.key } : {}) });
      if (r.error) throw Error(r.error.message);
      if (name === "transition_data_subject_request") {
        if (typeof r.data !== "number" || r.data < 1) throw Error("INVALID_COMPLETION_PROOF");
        setNotice(tr("Demande clôturée avec preuve d’effet et de remise.", "أغلق الطلب بدليل الأثر والتسليم."));
      } else {
        const result = r.data as Record<string, unknown> | null;
        const expected: Record<string, string> = {
          confirm_my_processing_restriction_scope_v1: "DSR_RESTRICTION_SCOPE_CONFIRMED",
          propose_dsr_processing_restriction_v1: "DSR_RESTRICTION_PROPOSED",
          review_dsr_processing_restriction_v1: "DSR_RESTRICTION_REVIEWED",
          apply_dsr_processing_restriction_v1: "DSR_RESTRICTION_APPLIED",
          acknowledge_my_dsr_restriction_v1: "DSR_RESTRICTION_ACKNOWLEDGED",
        };
        if (!result || result.outcome !== expected[name]) throw Error("INVALID_RESTRICTION_RESULT");
        setNotice(
          result.outcome === "DSR_RESTRICTION_APPLIED" && result.current === false
            ? tr("Preuve historique renvoyée. Aucun ancien effet n’est réactivé.", "أعيد دليل تاريخي دون إعادة تفعيل أثر سابق.")
            : result.outcome === "DSR_RESTRICTION_APPLIED"
              ? tr("Effet réellement appliqué. La preuve doit encore être remise et accusée.", "طبق الأثر فعليا. يجب تسليم الدليل وتأكيده بعد.")
              : result.outcome === "DSR_RESTRICTION_ACKNOWLEDGED"
                ? tr("Accusé de la preuve enregistré. Aucune clôture automatique.", "حفظ تأكيد الدليل دون إغلاق تلقائي.")
                : result.outcome === "DSR_RESTRICTION_REVIEWED"
                  ? tr("Décision de revue enregistrée. Elle n’applique aucune restriction à elle seule.", "حفظ قرار المراجعة دون تطبيق قيد بمجرده.")
                  : tr("Portée ou proposition enregistrée, sans effet automatique.", "حفظ النطاق أو المقترح دون أثر تلقائي."),
        );
      }
      pending.current = null;
      setData(await fetchConsole());
      return true;
    } catch (e) {
      setError(failure(e instanceof Error ? e.message : String(e)));
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function openProof(applicationId: string) {
    setError("");
    try {
      const r = await getSupabaseBrowserClient().rpc("get_private_dsr_restriction_proof_v1", { p_application_id: applicationId });
      if (r.error) throw Error(r.error.message);
      const value = restrictionProofSchema.parse(r.data),
        digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value.document_json)),
        sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== value.sha256) throw Error("STALE_PROOF_BYTES");
      restrictionDocumentSchema.parse(JSON.parse(value.document_json));
      setProof(value);
    } catch (e) {
      setError(failure(e instanceof Error ? e.message : String(e)));
    }
  }
  function downloadProof() {
    if (!proof) return;
    const url = URL.createObjectURL(new Blob([proof.document_json], { type: "application/json;charset=utf-8" })),
      a = document.createElement("a");
    a.href = url;
    a.download = `matricia-restriction-${proof.application_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="client-stack" aria-busy={busy}>
      {staff ? (
        <section className="client-card" aria-labelledby="restriction-steps">
        <WorkspaceHeading id="restriction-steps" Icon={ListChecks} tone="mint" title={tr("Comment ça se passe", "كيف يتم ذلك")} />
        <ol className="ws-steps">
          {(locale === "ar" ? ["يطلب الشخص إيقاف استعمال اختياري كالتسويق.","يقترح مسؤول التوقيف ويراجعه مسؤول ثانٍ.","يُطبق التوقيف على هذه المؤسسة فقط.","يتسلم الشخص الإثبات ويؤكده ثم يُغلق الملف."] : ["La personne demande d’arrêter un usage facultatif, comme le marketing.","Un responsable propose l’arrêt, un deuxième le relit.","L’arrêt est appliqué pour cette entreprise seulement.","La personne reçoit la preuve et confirme, puis le dossier se ferme."]).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      ) : null}
      {error ? <p role="alert" className="client-access-note">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {staff && data && data.items.length === 0 ? (
        <WorkspaceEmpty
          Icon={CheckCircle2}
          title={tr("Aucun usage à limiter", "لا يوجد استعمال للتقييد")}
          detail={tr("Les demandes « Limiter un usage » en cours s’affichent ici.", "تظهر هنا طلبات تقييد الاستعمال الجارية.")}
        />
      ) : null}
      {data?.items.map((r) => {
        const s = r.scope,
          p = r.proposal,
          a = r.application,
          scopeCurrent = p?.scope_version_id === s?.id,
          unimplemented = s?.purposes.some((x) => x !== "MARKETING");
        return (
          <article key={r.id} className="client-card client-stack">
            <h2>{presentOrgName(r.organization_name, locale)}</h2>
            <p>
              {localizeStatus(r.status, locale)} · {r.verified ? tr("Identité vérifiée", "هوية متحققة") : tr("Identité à vérifier", "يلزم التحقق من الهوية")} ·{" "}
              {r.marketing_restricted
                ? tr("Restriction marketing active dans ce périmètre", "قيد التسويق نشط في هذا النطاق")
                : tr("Aucune restriction marketing active dans ce périmètre", "لا قيد تسويق نشط في هذا النطاق")}
            </p>
            {!staff && r.verified && r.status === "IN_REVIEW" ? (
              <form
                className="grid gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  try {
                    void run("confirm_my_processing_restriction_scope_v1", restrictionScopeCommand(r.id, text(f, "action"), f.getAll("purpose")), true);
                  } catch {
                    setError(tr("Choisissez une action et au moins un traitement.", "اختر إجراء ومعالجة واحدة على الأقل."));
                  }
                }}
              >
                <label>
                  {tr("Action demandée", "الإجراء المطلوب")}
                  <select name="action" className={control} required defaultValue="">
                    <option value="" disabled>
                      {tr("Choisir explicitement", "اختر صراحة")}
                    </option>
                    <option value="APPLY">{tr("Appliquer une restriction", "تطبيق قيد")}</option>
                    <option value="LIFT">{tr("Lever une restriction dans ce périmètre", "رفع القيد في هذا النطاق")}</option>
                  </select>
                </label>
                <fieldset>
                  <legend>{tr("Portée exacte", "النطاق الدقيق")}</legend>
                  <label className="block">
                    <input type="checkbox" name="purpose" value="MARKETING" /> {tr("Marketing personnel de cette organisation", "التسويق الشخصي لهذه المؤسسة")}
                  </label>
                  <label className="block">
                    <input type="checkbox" name="purpose" value="OPTIONAL_AI" />{" "}
                    {tr("IA facultative : consommateur non déployé, ce périmètre restera en revue", "الذكاء الاصطناعي الاختياري: المستهلك غير منشور وسيبقى هذا النطاق قيد المراجعة")}
                  </label>
                </fieldset>
                <label>
                  <input type="checkbox" required />{" "}
                  {tr("Je confirme cette action et cette portée, sans les étendre à mes autres organisations.", "أؤكد هذا الإجراء والنطاق دون تعميمهما على مؤسساتي الأخرى.")}
                </label>
                <button disabled={busy} className="admin-primary-cta">
                  {tr("Confirmer ma portée", "تأكيد نطاقي")}
                </button>
              </form>
            ) : null}
            {s ? (
              <p>
                {tr("Portée confirmée", "النطاق المؤكد")} v{s.version} · {s.action === "APPLY" ? tr("Appliquer", "تطبيق") : tr("Lever", "رفع")} ·{" "}
                {s.purposes.map((x) => (x === "MARKETING" ? tr("Marketing", "التسويق") : tr("IA facultative non prise en charge", "ذكاء اصطناعي اختياري غير مدعوم"))).join(" · ")}
              </p>
            ) : null}
            {unimplemented ? (
              <p role="status">
                {tr("Cette portée ne peut pas être déclarée satisfaite tant que le consommateur IA réel manque.", "لا يمكن اعتبار هذا النطاق مستوفى ما دام مستهلك الذكاء الاصطناعي الفعلي غير متاح.")}
              </p>
            ) : null}
            {staff && data.can_manage && r.verified && r.status === "IN_REVIEW" && s ? (
              <form
                className="grid gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void run(
                    "propose_dsr_processing_restriction_v1",
                    { p_request_id: r.id, p_expected_request_row_version: r.row_version, p_expected_scope_version_id: s.id, p_legal_reference: text(f, "reference"), p_reason: text(f, "reason") },
                    true,
                  );
                }}
              >
                <label>
                  {tr("Référence juridique", "المرجع القانوني")}
                  <input name="reference" required minLength={8} maxLength={1000} className={control} />
                </label>
                <label>
                  {tr("Motif communiqué au titulaire", "السبب المبلغ لصاحب الطلب")}
                  <textarea name="reason" required minLength={10} maxLength={2000} className={control} />
                </label>
                <button disabled={busy} className="admin-primary-cta">
                  {tr("Proposer l’exécution à une autre personne habilitée", "اقتراح التنفيذ لشخص مخول آخر")}
                </button>
              </form>
            ) : null}
            {p ? (
              <>
                <p>
                  {p.reason} · {p.legal_reference}
                </p>
                {p.review_reason ? (
                  <p>
                    {p.review_reason} · {p.review_legal_reference}
                  </p>
                ) : null}
                {staff && p.can_review && scopeCurrent && r.status === "IN_REVIEW" ? (
                  <ReviewForm
                    locale={locale}
                    busy={busy}
                    submit={(f) =>
                      run("review_dsr_processing_restriction_v1", {
                        p_proposal_id: p.id,
                        p_expected_content_hash: p.content_hash,
                        p_approve: text(f, "decision") === "APPROVE",
                        p_scope_confirmed: text(f, "confirmed") === "yes",
                        p_legal_reference: text(f, "reference"),
                        p_reason: text(f, "reason"),
                      })
                    }
                  />
                ) : null}
                {staff && p.can_apply && scopeCurrent && !unimplemented && r.status === "IN_REVIEW" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run("apply_dsr_processing_restriction_v1", { p_proposal_id: p.id, p_expected_content_hash: p.content_hash, p_expected_review_proof_hash: p.review_proof_hash }, true);
                    }}
                    className="grid gap-2"
                  >
                    <label>
                      <input type="checkbox" required /> {tr("J’exécute cette portée revue et vérifie ses consommateurs effectifs.", "أنفذ هذا النطاق المراجع وأتحقق من مستهلكيه الفعليين.")}
                    </label>
                    <button disabled={busy} className="admin-primary-cta">
                      {tr("Appliquer l’effet revu", "تطبيق الأثر المراجع")}
                    </button>
                  </form>
                ) : null}
              </>
            ) : null}
            {a ? (
              <>
                <p>
                  {tr("Effet enregistré", "أثر مسجل")}: {formatDateTimeCasablanca(a.applied_at, locale)} · {a.current ? tr("preuve actuelle", "دليل حالي") : tr("preuve historique à réexaminer", "دليل تاريخي يحتاج مراجعة")}
                </p>
                <button type="button" disabled={busy} className="admin-soft-cta" onClick={() => void openProof(a.id)}>
                  {tr("Ouvrir la preuve privée", "فتح الدليل الخاص")}
                </button>
                {proof?.application_id === a.id ? (
                  <>
                    <ProofDetails document={proof.document_json} locale={locale} />
                    <p className="break-all">
                      <bdi>
                        <ShortReference value={proof.sha256} />
                      </bdi>
                    </p>
                    <button type="button" className="admin-soft-cta" onClick={downloadProof}>
                      {tr("Télécharger la preuve JSON vérifiée", "تنزيل دليل JSON المتحقق")}
                    </button>
                    {!staff && !a.acknowledged && a.current && proof.current ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void run("acknowledge_my_dsr_restriction_v1", { p_application_id: a.id, p_scope_version_id: a.scope_version_id, p_sha256: proof.sha256 });
                        }}
                        className="grid gap-2"
                      >
                        <label>
                          <input type="checkbox" required /> {tr("J’ai reçu cette preuve et compris sa portée ainsi que ses limites.", "استلمت هذا الدليل وفهمت نطاقه وحدوده.")}
                        </label>
                        <button disabled={busy} className="admin-primary-cta">
                          {tr("Accuser la preuve exacte", "تأكيد الدليل الدقيق")}
                        </button>
                      </form>
                    ) : null}
                  </>
                ) : null}
                {a.acknowledged ? <p>{tr("Preuve accusée par son titulaire", "أكد صاحب الطلب الدليل")}</p> : null}
                {staff && data.can_manage && a.current && a.acknowledged && s?.id === a.scope_version_id && r.status === "IN_REVIEW" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      try {
                        void run("transition_data_subject_request", { ...restrictionFulfilCommand(r), p_correlation_id: crypto.randomUUID() });
                      } catch {
                        setError(tr("Preuve d’effet et de remise requise.", "يلزم دليل الأثر والتسليم."));
                      }
                    }}
                    className="grid gap-2"
                  >
                    <label>
                      <input type="checkbox" required /> {tr("Je confirme l’effet exact et l’accusé avant clôture de cette demande.", "أؤكد الأثر الدقيق والتسلم قبل إغلاق هذا الطلب.")}
                    </label>
                    <button disabled={busy} className="admin-primary-cta">
                      {tr("Clôturer avec les preuves contrôlées", "الإغلاق بالأدلة المتحقق منها")}
                    </button>
                  </form>
                ) : null}
              </>
            ) : null}
          </article>
        );
      })}
      {page > 1 || Boolean(data?.has_next) ? (
        <nav className="workspace-pager" aria-label={tr("Pagination des restrictions", "صفحات القيود")}>
          <button type="button" className="admin-soft-cta" disabled={page === 1 || busy} onClick={() => setPage((p) => p - 1)}>
            {tr("Précédente", "السابق")}
          </button>
          <p>
            {tr("Page", "صفحة")} <bdi>{page}</bdi>
          </p>
          <button type="button" className="admin-soft-cta" disabled={!data?.has_next || busy} onClick={() => setPage((p) => p + 1)}>
            {tr("Suivante", "التالي")}
          </button>
        </nav>
      ) : null}
    </div>
  );
}
function ReviewForm({ locale, busy, submit }: { locale: Locale; busy: boolean; submit: (f: FormData) => Promise<boolean> }) {
  const [decision, setDecision] = useState(""),
    tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return (
    <form
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        void submit(new FormData(e.currentTarget));
      }}
      className="grid gap-3"
    >
      <label>
        {tr("Décision indépendante", "قرار مستقل")}
        <select name="decision" value={decision} onChange={(e) => setDecision(e.target.value)} required className={control}>
          <option value="" disabled>
            {tr("Choisir", "اختر")}
          </option>
          <option value="APPROVE">{tr("Approuver sans appliquer automatiquement", "اعتماد دون تطبيق تلقائي")}</option>
          <option value="REJECT">{tr("Refuser avec motif", "رفض مع التعليل")}</option>
        </select>
      </label>
      <label>
        <input name="confirmed" value="yes" type="checkbox" required={decision === "APPROVE"} />{" "}
        {tr(
          "J’ai vérifié le sujet, l’organisation, l’action demandée, les finalités et les bases des traitements préservés.",
          "تحققت من الشخص والمؤسسة والإجراء المطلوب والأغراض وأسس المعالجات المحفوظة.",
        )}
      </label>
      <label>
        {tr("Référence juridique", "المرجع القانوني")}
        <input name="reference" required minLength={8} maxLength={1000} className={control} />
      </label>
      <label>
        {tr("Motif communiqué au titulaire", "السبب المبلغ لصاحب الطلب")}
        <textarea name="reason" required minLength={10} maxLength={2000} className={control} />
      </label>
      <button disabled={busy} className="admin-primary-cta">
        {tr("Enregistrer la revue indépendante", "حفظ المراجعة المستقلة")}
      </button>
    </form>
  );
}

function ProofDetails({ document, locale }: { document: string; locale: Locale }) {
  const d = restrictionDocumentSchema.parse(JSON.parse(document)),
    tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return (
    <section className="ws-panel">
      <h4>{tr("Contenu de la preuve reçue", "محتوى الدليل المستلم")}</h4>
      <p>
        {d.action === "APPLY" ? tr("Restriction appliquée", "طبق القيد") : tr("Restriction levée", "رفع القيد")} · {humanizeIsoDatesInText(d.applied_at ?? "", locale)}
      </p>
      <p>
        {d.reason} · {d.legal_reference}
      </p>
      <p>
        {d.review_reason} · {d.review_legal_reference}
      </p>
      <p>
        {tr(
          "Les données métier et historiques sont conservées. La preuve couvre le marketing personnel dans l’organisation indiquée, avec les portées campagne/source/message décrites ci-dessus ; elle ne couvre ni effacement ni IA facultative.",
          "تحفظ البيانات التجارية والتاريخية. يغطي الدليل التسويق الشخصي في المؤسسة المحددة بالنطاقات الموصوفة للحملة والمصدر والرسالة، ولا يغطي الحذف أو الذكاء الاصطناعي الاختياري.",
        )}
      </p>
    </section>
  );
}
