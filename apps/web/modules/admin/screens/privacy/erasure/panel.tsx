"use client";
import { CheckCircle2,ListChecks } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";

import { ShortReference } from "@/modules/shared/ui/short-reference";
import { useCallback,useEffect,useRef,useState,type FormEvent } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { shortReference } from "@/modules/shared/lib/format/display";
import { getSupabaseBrowserClient } from "@/modules/shared/lib/supabase/client";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { actorOrganizationLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { erasureConsoleSchema,erasureReportSchema,erasureDocumentSchema,erasureRuleCommand,erasureFulfilCommand,type ErasureConsole } from "./model";
const control = "block min-h-11 w-full rounded border p-2",
  text = (f: FormData, k: string) => String(f.get(k) ?? "");
export function DsrErasurePanel({ locale, staff = false }: { locale: Locale; staff?: boolean }) {
  const tr = useCallback((fr: string, ar: string) => (locale === "ar" ? ar : fr), [locale]);
  const [requestId, setRequestId] = useState(""),
    [draftId, setDraftId] = useState(""),
    [planId, setPlanId] = useState(""),
    [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [revision, setRevision] = useState(0),
    [data, setData] = useState<ErasureConsole | null>(null),
    [report, setReport] = useState<ReturnType<typeof erasureReportSchema.parse> | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [orgNames, setOrgNames] = useState<Record<string, string>>({});
  const pending = useRef<{ fingerprint: string; key: string } | null>(null);
  const fetchConsole = useCallback(async () => {
    const r = await getSupabaseBrowserClient().rpc("get_dsr_erasure_console_v1", {
      p_staff: staff,
      p_request_id: requestId || null,
      p_draft_id: draftId || null,
      p_plan_id: planId || null,
      p_page: page,
      p_search: search,
    });
    if (r.error) throw Error(r.error.message);
    return erasureConsoleSchema.parse(r.data);
  }, [staff, requestId, draftId, planId, page, search]);
  useEffect(() => {
    let active = true;
    void fetchConsole()
      .then(async (v) => {
        if (!active) return;
        setData(v);
        setError("");
        const ids = [...new Set(v.requests.map((r) => r.organization_id))];
        if (!ids.length) {
          setOrgNames({});
          return;
        }
        const loaded = await getSupabaseBrowserClient().from("organizations").select("id,display_name").in("id", ids);
        if (!active) return;
        const map: Record<string, string> = {};
        for (const row of loaded.data ?? []) {
          if (typeof row.id === "string" && typeof row.display_name === "string") map[row.id] = row.display_name;
        }
        setOrgNames(map);
      })
      .catch(() => {
        if (active) {
          setData(null);
          setOrgNames({});
          setError(tr("Accès indisponible : vérifiez la MFA, l’identité et vos habilitations.", "الوصول غير متاح: تحقق من المصادقة المعززة والهوية والصلاحيات."));
        }
      });
    return () => {
      active = false;
    };
  }, [fetchConsole, tr, revision]);
  const requestLabel = (r: ErasureConsole["requests"][number]) => {
    const org = orgNames[r.organization_id];
    const name = org ? actorOrganizationLabel(org, locale) : tr("Organisation", "المؤسسة");
    return `${localizeStatus(r.status, locale)} · ${name} · ${shortReference(r.id)}`;
  };
  function failure(message: string) {
    if (/STALE_|40001|PT409/u.test(message))
      return tr("La source, la portée ou le code a changé. Repréparez la disposition et sa revue.", "تغير المصدر أو النطاق أو الكود. أعد إعداد التصرف ومراجعته.");
    if (message.includes("LEGAL_HOLD")) return tr("Un gel juridique actif interdit l’effacement.", "يمنع التجميد القانوني النشط الحذف.");
    if (/INDEPENDENT|REVOKED|AUTHOR/u.test(message)) return tr("Une revue indépendante et les habilitations actuelles sont requises.", "تلزم مراجعة مستقلة وصلاحيات حالية.");
    if (/UNCLASSIFIED|POLICY|RETENTION|SHARED/u.test(message))
      return tr(
        "Toutes les sources exigent une politique explicite, actuelle et applicable ; les données partagées et conservées restent protégées.",
        "تتطلب جميع المصادر سياسة صريحة وسارية وقابلة للتطبيق، وتبقى البيانات المشتركة والمحتفظ بها محمية.",
      );
    return tr("Commande refusée. Aucune clôture ni suppression complète n’est déduite de cette erreur.", "رفض الأمر. لا يستنتج من هذا الخطأ إغلاق أو حذف كامل.");
  }
  async function run(name: string, args: Record<string, unknown>, keyed = false) {
    if (busy) return null;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const fingerprint = JSON.stringify({ name, args });
      if (keyed && pending.current?.fingerprint !== fingerprint) pending.current = { fingerprint, key: crypto.randomUUID() };
      const r = await getSupabaseBrowserClient().rpc(name, { ...args, ...(keyed ? { p_idempotency_key: pending.current!.key } : {}) });
      if (r.error) throw Error(r.error.message);
      pending.current = null;
      setNotice(tr("Commande enregistrée ; consultez l’état réel et les preuves du dossier.", "سجل الأمر؛ راجع الحالة الفعلية وأدلة الملف."));
      setRevision((v) => v + 1);
      return r.data as Record<string, unknown>;
    } catch (e) {
      setError(failure(e instanceof Error ? e.message : String(e)));
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function openReport(id: string) {
    setBusy(true);
    setError("");
    try {
      const r = await getSupabaseBrowserClient().rpc("get_private_dsr_erasure_report_v1", { p_execution_id: id });
      if (r.error) throw Error(r.error.message);
      const value = erasureReportSchema.parse(r.data),
        bytes = new TextEncoder().encode(value.document_json),
        sha = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)))
          .map((v) => v.toString(16).padStart(2, "0"))
          .join("");
      if (sha !== value.sha256) throw Error("STALE_ERASURE_HASH");
      erasureDocumentSchema.parse(JSON.parse(value.document_json));
      setReport(value);
    } catch (e) {
      setReport(null);
      setError(failure(String(e)));
    } finally {
      setBusy(false);
    }
  }
  function download() {
    if (!report) return;
    const url = URL.createObjectURL(new Blob([report.document_json], { type: "application/json;charset=utf-8" })),
      a = document.createElement("a");
    a.href = url;
    a.download = `privacy-erasure-${report.execution_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
  const draft = data?.selected_draft,
    plan = data?.selected_plan,
    selected = data?.requests.find((r) => r.id === requestId),
    doc = report ? erasureDocumentSchema.parse(JSON.parse(report.document_json)) : null;
  return (
    <div className="client-stack">
      {staff ? (
        <section className="client-card" aria-labelledby="erasure-steps">
        <WorkspaceHeading id="erasure-steps" Icon={ListChecks} tone="mint" title={tr("Comment ça se passe", "كيف يتم ذلك")} />
        <ol className="ws-steps">
          {(locale === "ar" ? ["يؤكد الشخص الحساب والمؤسسة المعنيين.","يعد مسؤول قائمة ما سيُحذف وما سيُحفظ.","يراجع مسؤول ثانٍ القائمة.","يُنفذ الحذف ثم يتسلم الشخص الإثبات."] : ["La personne confirme le compte et l’entreprise concernés.","Un responsable prépare la liste de ce qui sera effacé ou gardé.","Un deuxième responsable relit la liste.","L’effacement est exécuté, puis la personne reçoit la preuve."]).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      ) : null}
      {error ? <p role="alert" className="client-access-note">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {staff && data && !data.requests.length ? (
        <WorkspaceEmpty
          Icon={CheckCircle2}
          title={tr("Aucun effacement à traiter", "لا يوجد حذف للمعالجة")}
          detail={tr("Les demandes d’effacement en cours s’affichent ici. Les factures et les contrats sont toujours gardés.", "تظهر هنا طلبات الحذف الجارية. تُحفظ الفواتير والعقود دائماً.")}
        />
      ) : null}
      {data?.requests.length ? <section className="client-card"><label>
        {tr("Demande d’effacement", "طلب الحذف")}
        <select
          className={control}
          value={requestId}
          onChange={(e) => {
            setRequestId(e.target.value);
            setDraftId("");
            setPlanId("");
            setPage(1);
            setReport(null);
          }}
        >
          <option value="">{tr("Choisir un dossier dans cette page", "اختر ملفا في هذه الصفحة")}</option>
          {data?.requests.map((r) => (
            <option key={r.id} value={r.id}>
              {requestLabel(r)}
            </option>
          ))}
        </select>
      </label></section> : null}
      {data?.requests.map((r) => (
        <article key={r.id} className="client-card client-stack">
          <p>{requestLabel(r)}</p>
          {!staff && r.verified && r.status === "IN_REVIEW" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run("confirm_my_dsr_erasure_scope_v1", { p_request_id: r.id, p_scope_confirmed: true }, true);
              }}
            >
              <label>
                <input type="checkbox" required />{" "}
                {tr("Je confirme le compte et cette seule organisation ; les autres organisations restent hors périmètre.", "أؤكد الحساب وهذه المؤسسة وحدها؛ وتبقى المؤسسات الأخرى خارج النطاق.")}
              </label>
              <button disabled={busy} className="admin-primary-cta">
                {tr("Confirmer une version de portée", "تأكيد نسخة النطاق")}
              </button>
            </form>
          ) : null}
          {r.reports.map((v) => (
            <section key={v.id} className="ws-panel">
              <p>
                {v.complete
                  ? tr("Couverture attestée de toutes les dispositions", "تغطية مثبتة لجميع التصرفات")
                  : tr("Rapport partiel : actions ou preuves encore requises", "تقرير جزئي: ما زالت إجراءات أو أدلة مطلوبة")}{" "}
                · {v.published ? tr("revu", "مراجع") : tr("en attente de revue", "بانتظار المراجعة")}
              </p>
              <button type="button" className="admin-soft-cta" disabled={busy} onClick={() => void openReport(v.id)}>
                {tr("Ouvrir la preuve privée exacte", "فتح الدليل الخاص الدقيق")}
              </button>
              {staff && data.can_manage && !v.published ? (
                <ReviewForm
                  locale={locale}
                  busy={busy}
                  legal={false}
                  submit={(f) =>
                    run("review_dsr_erasure_report_v1", { p_execution_id: v.id, p_expected_sha256: v.sha256, p_review_confirmed: text(f, "confirmed") === "yes", p_reason: text(f, "reason") })
                  }
                />
              ) : null}
              {!staff && v.published && !v.acknowledged && report?.execution_id === v.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run("acknowledge_my_dsr_erasure_report_v1", { p_execution_id: v.id, p_expected_scope_version_id: v.scope_version_id, p_sha256: v.sha256 });
                  }}
                >
                  <label>
                    <input type="checkbox" required /> {tr("J’ai reçu ce rapport et compris ses effets, conservations et limites.", "استلمت هذا التقرير وفهمت آثاره وما يحتفظ به وحدوده.")}
                  </label>
                  <button disabled={busy} className="admin-primary-cta">
                    {tr("Accuser ce rapport précis", "تأكيد هذا التقرير الدقيق")}
                  </button>
                </form>
              ) : null}
              {staff && v.policy_v2 && v.complete && v.published && v.acknowledged && r.status === "IN_REVIEW" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    try {
                      void run("transition_data_subject_request", { ...erasureFulfilCommand(r, v, true), p_correlation_id: crypto.randomUUID() });
                    } catch {
                      setError(tr("La preuve actuelle et la remise complète sont requises.", "يلزم الدليل الحالي والتسليم الكامل."));
                    }
                  }}
                >
                  <label>
                    <input required type="checkbox" /> {tr("Je confirme la couverture et l’accusé avant clôture.", "أؤكد التغطية والتسلم قبل الإغلاق.")}
                  </label>
                  <button disabled={busy} className="admin-primary-cta">
                    {tr("Clôturer avec les preuves actuelles", "الإغلاق بالأدلة الحالية")}
                  </button>
                </form>
              ) : null}
            </section>
          ))}
        </article>
      ))}
      {staff && data?.can_manage && selected?.scope && selected.verified && selected.status === "IN_REVIEW" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run("create_dsr_erasure_draft_v1", { p_request_id: selected.id, p_scope_version_id: selected.scope!.id, p_reason: text(f, "reason") }, true).then((r) => {
              if (r) {
                setDraftId(String(r.draft_id));
                setPlanId("");
                setPage(1);
              }
            });
          }}
        >
          <label>
            {tr("Motif de la préparation des dispositions", "سبب إعداد التصرفات")}
            <textarea className={control} name="reason" required minLength={10} maxLength={2000} />
          </label>
          <button disabled={busy} className="admin-primary-cta">
            {tr("Préparer l’inventaire sans effacer", "إعداد الجرد دون حذف")}
          </button>
        </form>
      ) : null}
      {staff && requestId ? (
        <>
          <label>
            {tr("Brouillon de dispositions", "مسودة التصرفات")}
            <select
              className={control}
              value={draftId}
              onChange={(e) => {
                setDraftId(e.target.value);
                setPlanId("");
                setPage(1);
              }}
            >
              <option value="">{tr("Choisir", "اختر")}</option>
              {data?.drafts.map((d) => (
                <option key={d.id} value={d.id}>
                  {(d.reason || tr("Brouillon", "مسودة")).slice(0, 80)} · {d.id.slice(0, 8)}…
                </option>
              ))}
            </select>
          </label>
          <label>
            {tr("Plan scellé à revoir", "خطة مختومة للمراجعة")}
            <select
              className={control}
              value={planId}
              onChange={(e) => {
                setPlanId(e.target.value);
                setDraftId("");
                setPage(1);
              }}
            >
              <option value="">{tr("Choisir", "اختر")}</option>
              {data?.plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.decision ?? tr("en attente", "قيد الانتظار")} · {p.id.slice(0, 8)}…
                </option>
              ))}
            </select>
          </label>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(text(new FormData(e.currentTarget), "search"));
              setPage(1);
            }}
          >
            <label>
              {tr("Rechercher une source", "البحث عن مصدر")}
              <input className={control} name="search" maxLength={200} />
            </label>
            <button className="admin-primary-cta">{tr("Filtrer", "تصفية")}</button>
          </form>
        </>
      ) : null}
      {draft ? (
        <>
          <p>
            {tr("Sources sans disposition", "المصادر دون تصرف")}: {draft.unclassified} ·{" "}
            {draft.catalog_current ? tr("catalogue actuel", "جرد حالي") : tr("catalogue changé : nouvelle préparation requise", "تغير الجرد: يلزم إعداد جديد")}
          </p>
          {draft.sources.map((s) => (
            <SourceRule
              key={`${draft.id}:${s.source.key}:${s.row_version}`}
              locale={locale}
              item={s}
              busy={busy}
              editable={data?.can_manage && draft.created_by === data.actor_id && !draft.sealed && draft.catalog_current}
              submit={(config) => run("configure_dsr_erasure_source_v1", { p_draft_id: draft.id, p_source_key: s.source.key, p_expected_row_version: s.row_version, p_config: config })}
            />
          ))}
          {!draft.sealed && draft.unclassified === 0 && draft.created_by === data?.actor_id ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run("submit_dsr_erasure_plan_v1", { p_draft_id: draft.id, p_expected_catalog_hash: draft.catalog_hash }).then((r) => {
                  if (r) {
                    setPlanId(String(r.plan_id));
                    setDraftId("");
                    setPage(1);
                  }
                });
              }}
            >
              <label>
                <input type="checkbox" required />{" "}
                {tr("J’ai défini chaque source, ses données conservées, ses délais et ses références juridiques.", "حددت كل مصدر وبياناته المحفوظة وآجاله ومراجعه القانونية.")}
              </label>
              <button disabled={busy} className="admin-primary-cta">
                {tr("Sceller le plan pour revue indépendante", "ختم الخطة للمراجعة المستقلة")}
              </button>
            </form>
          ) : null}
        </>
      ) : null}
      {plan ? (
        <>
          <p className="break-all">
            <bdi>
              <ShortReference value={plan.content_hash} />
            </bdi>{" "}
            · {plan.policy.environment}
          </p>
          {plan.revoked ? (
            <p role="status">{tr("Plan révoqué : aucun nouvel effet autorisé. Les effets déjà réalisés restent tracés.", "ألغيت الخطة: لا يسمح بأثر جديد. تبقى الآثار المنفذة موثقة.")}</p>
          ) : null}
          {plan.policy.sources.some((x) => !x.config) ? (
            <p role="alert" className="client-access-note">{tr("Un ancien schéma de dates ambigu doit être préparé et revu à nouveau ; il ne sera pas exécuté.", "يجب إعداد مخطط التواريخ القديم الغامض ومراجعته مجددا؛ لن ينفذ.")}</p>
          ) : null}
          {plan.policy.sources.map((x) => (
            <article key={x.source_key} className="ws-panel">
              <h3>{x.source_key}</h3>
              <p>{x.source.native_scope}</p>
              <p>
                {x.config?.action} · {x.config?.reason} · {x.config?.legal_reference}
              </p>
              <p>
                {tr("Aucun effacement avant", "يمنع الحذف قبل")}: {x.config?.retention_until} · {tr("Exécution au plus tôt", "أقرب تنفيذ")}: {x.config?.not_before} ·{" "}
                {tr("Autorisation expire le", "تنتهي صلاحية الإذن في")}: {x.config?.authorization_valid_until} · {tr("Données préservées conservées jusqu’au", "البيانات المحفوظة محتفظ بها حتى")}:{" "}
                {x.config?.retained_fields_until} · {tr("Âge minimal (jours)", "الحد الأدنى للعمر (أيام)")}: {x.config?.minimum_age_days}
              </p>
              <p>{tr("Les champs hors de la commande précise restent soumis à la conservation revue.", "تظل الحقول خارج الأمر الدقيق خاضعة للاحتفاظ المراجع.")}</p>
              <details className="ws-more">
                <summary>{tr("Champs et empreinte de la cible", "حقول الهدف وبصمته")}</summary>
                <p>{x.source.columns.map((c) => c.name).join(", ")}</p>
                <p className="break-all">{x.target_hash}</p>
              </details>
            </article>
          ))}
          {data?.can_manage && !plan.revoked ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run("revoke_dsr_erasure_plan_v1", { p_plan_id: plan.id, p_expected_content_hash: plan.content_hash, p_reason: text(new FormData(e.currentTarget), "reason") });
              }}
            >
              <label>
                {tr("Motif de révocation des prochaines opérations", "سبب إلغاء العمليات القادمة")}
                <textarea className={control} name="reason" required minLength={10} maxLength={2000} />
              </label>
              <button disabled={busy} className="admin-primary-cta">
                {tr("Révoquer le plan sans prétendre annuler les effets passés", "إلغاء الخطة دون ادعاء عكس الآثار السابقة")}
              </button>
            </form>
          ) : null}
          {data?.can_manage && plan.created_by !== data.actor_id && !plan.decision && plan.catalog_current ? (
            <ReviewForm
              locale={locale}
              busy={busy}
              legal
              submit={(f) =>
                run("review_dsr_erasure_plan_v1", {
                  p_plan_id: plan.id,
                  p_expected_content_hash: plan.content_hash,
                  p_approve: text(f, "decision") === "APPROVE",
                  p_policy_review_confirmed: text(f, "confirmed") === "yes",
                  p_legal_reference: text(f, "reference"),
                  p_reason: text(f, "reason"),
                })
              }
            />
          ) : null}
          {data?.can_manage && plan.decision === "APPROVE" && !plan.revoked && plan.catalog_current ? (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run("execute_dsr_erasure_sources_v1", { p_plan_id: plan.id, p_expected_content_hash: plan.content_hash, p_expected_review_proof_hash: plan.review_proof_hash });
                }}
              >
                <label>
                  <input required type="checkbox" />{" "}
                  {tr(
                    "J’autorise uniquement les commandes natives explicitement revues. Cette action peut être irréversible.",
                    "أجيز الأوامر الأصلية المراجعة صراحة فقط. قد يكون هذا الإجراء غير قابل للعكس.",
                  )}
                </label>
                <button disabled={busy} className="admin-primary-cta">
                  {tr("Exécuter les sources natives autorisées", "تنفيذ المصادر الأصلية المصرح بها")}
                </button>
              </form>
              <button type="button" disabled={busy} className="admin-soft-cta" onClick={() => void run("prepare_dsr_erasure_report_v1", { p_plan_id: plan.id, p_expected_content_hash: plan.content_hash })}>
                {tr("Préparer le rapport réel de couverture", "إعداد تقرير التغطية الفعلي")}
              </button>
            </>
          ) : null}
        </>
      ) : null}
      {doc ? (
        <section className="ws-panel">
          <h3>
            {doc.format === "MATRICIA_ERASURE_COVERAGE_V1"
              ? tr("Rapport historique : ancien schéma de dates à reprendre", "تقرير تاريخي: يجب إعادة مخطط التواريخ القديم")
              : doc.complete
                ? tr("Rapport complet avec conservations explicites", "تقرير كامل مع احتفاظ صريح")
                : tr("Rapport partiel", "تقرير جزئي")}
          </h3>
          <p>{doc.pending_sources.join(", ")}</p>
          <ul>
            {doc.sources.map((x) => (
              <li key={x.source_key} className="py-1">
                {x.source_key} · {x.disposition} · {x.native_scope} · {x.reason} · {x.legal_reference} · {tr("Autorisation expire le", "تنتهي صلاحية الإذن في")}:{" "}
                {x.authorization_valid_until ?? tr("ancien schéma ambigu", "مخطط قديم غامض")} · {tr("Conservation minimale des cibles", "الحد الأدنى للاحتفاظ بالأهداف")}: {x.retention_until} ·{" "}
                {tr("Données préservées jusqu’au", "البيانات المحفوظة حتى")}: {x.retained_fields_until}
                {x.native_receipt ? (
                  <p>
                    {tr("Lignes affectées", "الأسطر المتأثرة")}: {x.native_receipt.affected_rows} · {tr("Champs conservés", "الحقول المحفوظة")}: {x.native_receipt.retained_fields.join(", ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          <button type="button" className="admin-soft-cta" onClick={download}>
            {tr("Télécharger le rapport JSON vérifié", "تنزيل تقرير JSON المتحقق")}
          </button>
        </section>
      ) : null}
      {page > 1 ||
      !(
        !draft?.has_next &&
        !plan?.policy.has_next &&
        !data?.requests_has_next &&
        !data?.requests.some((r) => r.reports.length === 10) &&
        !(data?.drafts.length === 25 || data?.plans.length === 25)
      ) ? (
        <nav className="workspace-pager" aria-label={tr("Pages des sources et rapports", "صفحات المصادر والتقارير")}>
          <button type="button" disabled={page === 1 || busy} className="admin-soft-cta" onClick={() => setPage((v) => v - 1)}>
            {tr("Précédente", "السابق")}
          </button>
          <p>
            {tr("Page", "صفحة")} <bdi>{page}</bdi>
          </p>
          <button
            type="button"
            disabled={
              busy ||
              (!draft?.has_next &&
                !plan?.policy.has_next &&
                !data?.requests_has_next &&
                !data?.requests.some((r) => r.reports.length === 10) &&
                !(data?.drafts.length === 25 || data?.plans.length === 25))
            }
            className={control}
            onClick={() => setPage((v) => v + 1)}
          >
            {tr("Suivante", "التالي")}
          </button>
        </nav>
      ) : null}
    </div>
  );
}
function ReviewForm({ locale, busy, legal, submit }: { locale: Locale; busy: boolean; legal: boolean; submit: (f: FormData) => Promise<unknown> }) {
  const [decision, setDecision] = useState(""),
    tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return (
    <form
      className="grid gap-3"
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        void submit(new FormData(e.currentTarget));
      }}
    >
      {legal ? (
        <label>
          {tr("Décision indépendante", "القرار المستقل")}
          <select className={control} name="decision" value={decision} required onChange={(e) => setDecision(e.target.value)}>
            <option value="" disabled>
              {tr("Choisir", "اختر")}
            </option>
            <option value="APPROVE">{tr("Approuver le plan précis", "اعتماد الخطة الدقيقة")}</option>
            <option value="REJECT">{tr("Refuser avec motif", "رفض مع التعليل")}</option>
          </select>
        </label>
      ) : null}
      <label>
        <input type="checkbox" name="confirmed" value="yes" required={!legal || decision === "APPROVE"} />{" "}
        {tr(
          "J’ai vérifié toutes les pages, les sources, les données conservées, les délais, les tiers, les gels et les preuves réelles.",
          "تحققت من جميع الصفحات والمصادر والبيانات المحفوظة والآجال والأطراف الأخرى والتجميد والأدلة الفعلية.",
        )}
      </label>
      {legal ? (
        <label>
          {tr("Référence juridique applicable", "المرجع القانوني المطبق")}
          <input className={control} name="reference" required minLength={8} maxLength={1000} />
        </label>
      ) : null}
      <label>
        {tr("Motif documenté", "السبب الموثق")}
        <textarea className={control} name="reason" required minLength={10} maxLength={2000} />
      </label>
      <button disabled={busy} className="admin-primary-cta">
        {tr("Enregistrer la revue indépendante", "حفظ المراجعة المستقلة")}
      </button>
    </form>
  );
}
function SourceRule({
  locale,
  item,
  busy,
  editable,
  submit,
}: {
  locale: Locale;
  item: NonNullable<ErasureConsole["selected_draft"]>["sources"][number];
  busy: boolean;
  editable: boolean | undefined;
  submit: (value: unknown) => Promise<unknown>;
}) {
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr),
    [error, setError] = useState(""),
    [action, setAction] = useState(item.config?.action ?? "");
  return (
    <article className="ws-panel">
      <h3>{item.source.key}</h3>
      {item.source.native_scope ? <p>{item.source.native_scope}</p> : null}
      <details className="ws-more">
        <summary>{tr("Champs de la source", "حقول المصدر")}</summary>
        {item.source.columns.map((c) => c.name).join(", ")}
      </details>
      {!editable ? (
        <p>
          {item.config?.action} · {item.config?.reason} · {item.config?.legal_reference}
        </p>
      ) : (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              const v = erasureRuleCommand(item.source, {
                schema_version: 2,
                action: text(f, "action"),
                minimum_age_days: /^[0-9]{1,6}$/u.test(text(f, "age")) ? Number(text(f, "age")) : Number.NaN,
                not_before: new Date(text(f, "notBefore")).toISOString(),
                retention_until: text(f, "retentionUntil") ? new Date(text(f, "retentionUntil")).toISOString() : null,
                authorization_valid_until: new Date(text(f, "validUntil")).toISOString(),
                retained_fields_until: text(f, "retainedUntil") ? new Date(text(f, "retainedUntil")).toISOString() : null,
                legal_reference: text(f, "reference"),
                reason: text(f, "reason"),
              });
              setError("");
              void submit(v);
            } catch {
              setError(tr("Renseignez explicitement la commande, ses dates, la durée et la justification applicables.", "أدخل صراحة الأمر وتواريخه والمدة والتعليل المطبق."));
            }
          }}
        >
          <label>
            {tr("Disposition de cette source", "التصرف في هذا المصدر")}
            <select name="action" required className={control} value={action} onChange={(e) => setAction(e.target.value as typeof action)}>
              <option value="" disabled>
                {tr("Choisir sans politique par défaut", "اختر دون سياسة افتراضية")}
              </option>
              <option value="RETAIN_LEGAL">{tr("Conserver selon une base juridique revue", "الاحتفاظ وفق أساس قانوني مراجع")}</option>
              <option value="ACTION_REQUIRED">{tr("Action ou adaptateur encore requis", "ما زال إجراء أو موصل مطلوبا")}</option>
              {item.source.native_action ? <option value={item.source.native_action}>{item.source.native_action}</option> : null}
            </select>
          </label>
          <label>
            {tr("Âge minimal en jours avant exécution", "الحد الأدنى للعمر بالأيام قبل التنفيذ")}
            <input className={control} type="number" name="age" required min={0} max={365000} step={1} defaultValue={item.config?.minimum_age_days} />
          </label>
          <label>
            {tr("Exécution au plus tôt (heure locale)", "أقرب موعد للتنفيذ (التوقيت المحلي)")}
            <input className={control} name="notBefore" type="datetime-local" required />
          </label>
          <label>
            {tr("Conservation minimale des données visées : aucun effacement avant cette date", "الحد الأدنى للاحتفاظ بالبيانات المستهدفة: يمنع الحذف قبل هذا التاريخ")}
            <input className={control} name="retentionUntil" type="datetime-local" required={action !== "ACTION_REQUIRED"} />
          </label>
          <label>
            {tr("Expiration de l’autorisation d’exécuter", "انتهاء صلاحية الإذن بالتنفيذ")}
            <input className={control} name="validUntil" type="datetime-local" required />
          </label>
          <label>
            {tr("Conservation des champs préservés après la commande", "الاحتفاظ بالحقول المحفوظة بعد الأمر")}
            <input className={control} name="retainedUntil" type="datetime-local" required={!["ERASE_PHYSICAL_STORAGE", "ACTION_REQUIRED"].includes(action)} />
          </label>
          {item.config ? (
            <p>
              {item.config.not_before} →{" "}
              {[item.config.retention_until, item.config.authorization_valid_until, item.config.retained_fields_until]
                .filter(Boolean)
                .map((value) => humanizeIsoDatesInText(String(value), locale))
                .join(" · ")}
            </p>
          ) : null}
          <label>
            {tr("Référence de politique et version approuvées", "مرجع السياسة ونسختها المعتمدتان")}
            <input className={control} name="reference" required minLength={8} maxLength={1000} defaultValue={item.config?.legal_reference} />
          </label>
          <label>
            {tr("Motif et champs conservés", "السبب والحقول المحفوظة")}
            <textarea className={control} name="reason" required minLength={10} maxLength={2000} defaultValue={item.config?.reason} />
          </label>
          {error ? <p role="alert" className="client-access-note">{error}</p> : null}
          <button className="admin-primary-cta" disabled={busy}>
            {tr("Enregistrer cette disposition sans exécuter", "حفظ هذا التصرف دون تنفيذ")}
          </button>
        </form>
      )}
    </article>
  );
}
