"use client";
import { readableValue } from "@/modules/shared/lib/format/readable";
import { ShortReference } from "@/modules/shared/ui/short-reference";
import { useCallback,useEffect,useRef,useState,type FormEvent } from "react";
import { ClipboardList,ClipboardPlus,FileCheck2,FolderSearch,ListChecks,PackageCheck } from "lucide-react";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { DsrAllFilesPanel } from "@/modules/shared/ui/privacy-files";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseBrowserClient } from "@/modules/shared/lib/supabase/client";
import {
caseConsoleSchema,
inventoryConsoleSchema,
inventoryVersionSchema,
exclusionBases,
disclosureFieldChoices,
type CaseConsole,
type Config,
type InventoryConsole,
type InventoryVersion,
type Source,
} from "./model";
const control = "block min-h-11 w-full rounded border bg-background p-2";
type Run = (name: string, args: Record<string, unknown>, idempotent?: boolean) => Promise<boolean>;
const text = (f: FormData, k: string) => String(f.get(k) ?? "");
function SourceEditor({
  source,
  config,
  rowVersion,
  draftId,
  canEdit,
  locale,
  run,
}: {
  source: Source;
  config: Config | null;
  rowVersion: number;
  draftId: string;
  canEdit: boolean;
  locale: Locale;
  run: Run;
}) {
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const [mode, setMode] = useState<string>(config?.mode ?? ""),
    [fields, setFields] = useState(config?.fields ?? []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      included = mode === "EXTRACT" ? fields : [];
    const reference = text(f, "reference"),
      reason = text(f, "reason"),
      basis = text(f, "basis");
    const excluded = Object.fromEntries(
      source.columns.filter((c) => !included.includes(c.name)).map((c) => [c.name, { basis_code: c.security_secret ? "SECURITY_SECRET" : basis, legal_reference: reference, reason }]),
    );
    await run(
      "configure_dsr_all_inventory_source_v1",
      {
        p_draft_id: draftId,
        p_source_key: source.key,
        p_expected_row_version: rowVersion,
        p_config: {
          mode,
          subject_path_id: mode === "EXTRACT" ? text(f, "subjectPath") : null,
          organization_path_ids: mode === "EXTRACT" ? f.getAll("orgPath").map(String) : [],
          account_global: mode === "EXTRACT" && text(f, "accountGlobal") === "yes",
          include_null_organization: mode === "EXTRACT" && text(f, "nullOrg") === "yes",
          fields: included,
          excluded_fields: excluded,
          legal_reference: reference,
          reason,
        },
      },
      true,
    );
  }
  const pathLabel = (p: Source["subject_paths"][number]) =>
    source.builtin_kind
      ? tr("Données personnellement rédigées ou signées, dans l’organisation exacte de la demande", "بيانات حررها أو وقعها الشخص في مؤسسة الطلب المحددة")
      : p.steps.length
        ? p.steps.map((s) => `${s.source_table}.${s.source_columns.join("+")} → ${s.target_table}.${s.target_columns.join("+")}`).join(" / ")
        : tr("Compte lui-même", "الحساب نفسه");
  return (
    <details className="ws-panel">
      <summary className="cursor-pointer py-2">
        <bdi className="break-all">{sourceLabel(source.key, locale)}</bdi> · {config ? tr("Classée", "مصنف") : tr("À classer", "يلزم التصنيف")}
      </summary>
      <form onSubmit={(e) => void submit(e)} className="mt-3 grid gap-3">
        <label>
          {tr("Disposition de la source", "التصرف في المصدر")}
          <select className={control} value={mode} onChange={(e) => setMode(e.target.value)} required disabled={!canEdit}>
            <option value="" disabled>
              {tr("Choisir explicitement", "اختر صراحة")}
            </option>
            <option value="EXTRACT">{tr("Extraire les données rattachées au sujet", "استخراج البيانات المرتبطة بالشخص")}</option>
            <option value="EXCLUDE">{tr("Exclusion motivée soumise à revue indépendante", "استبعاد معلل يخضع لمراجعة مستقلة")}</option>
          </select>
        </label>
        {mode === "EXTRACT" ? (
          <>
            <label>
              {tr("Lien vérifiable avec le demandeur", "رابط قابل للتحقق مع مقدم الطلب")}
              <select name="subjectPath" className={control} defaultValue={config?.subject_path_id ?? ""} required disabled={!canEdit}>
                <option value="" disabled>
                  {tr("Choisir le lien personnel exact", "اختر الرابط الشخصي الدقيق")}
                </option>
                {source.hash_reference ? <option value="HASH_REFERENCE">{tr("Référence personnelle vérifiée de la demande", "المرجع الشخصي المتحقق للطلب")}</option> : null}
                {source.subject_paths.map((p) => (
                  <option key={p.id} value={p.id}>
                    {pathLabel(p)}
                  </option>
                ))}
              </select>
            </label>
            {source.organization_paths.length ? (
              <fieldset className="ws-panel">
                <legend>{tr("Liens avec l’organisation de la demande", "روابط مؤسسة الطلب")}</legend>
                {source.organization_paths.map((p) => (
                  <label key={p.id}>
                    <input type="checkbox" name="orgPath" value={p.id} defaultChecked={config?.organization_path_ids.includes(p.id)} disabled={!canEdit} />{" "}
                    <bdi className="break-all">{pathLabel(p)}</bdi>
                  </label>
                ))}
                <label>
                  <input type="checkbox" name="nullOrg" value="yes" defaultChecked={config?.include_null_organization} disabled={!canEdit} />{" "}
                  {tr("Inclure les enregistrements du compte sans organisation, si le lien direct le permet", "تضمين سجلات الحساب بلا مؤسسة إذا سمح الرابط المباشر")}
                </label>
              </fieldset>
            ) : (
              <label>
                <input type="checkbox" name="accountGlobal" value="yes" defaultChecked={config?.account_global} required disabled={!canEdit} />{" "}
                {tr("Cette source concerne le compte global, sans données d’une autre organisation", "يتعلق هذا المصدر بالحساب العام دون بيانات مؤسسة أخرى")}
              </label>
            )}
            <fieldset className="ws-panel">
              <legend>{tr("Champs remis au demandeur", "الحقول المسلمة لصاحب الطلب")}</legend>
              {source.columns.map((c) => (
                <label key={c.name} className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={fields.includes(c.name)}
                    disabled={!canEdit || !c.exportable}
                    onChange={(e) => setFields((v) => (e.target.checked ? [...v, c.name] : v.filter((x) => x !== c.name)))}
                  />
                  <bdi className="break-all">{c.name}</bdi>
                  <small>
                    {c.type}
                    {!c.exportable
                      ? ` · ${c.security_secret ? tr("secret non exportable", "سر غير قابل للتصدير") : tr("canal protégé ou classification spécifique requise", "يلزم مسار محمي أو تصنيف خاص")}`
                      : ""}
                  </small>
                </label>
              ))}
            </fieldset>
          </>
        ) : null}
        <p>
          {tr(
            "Chaque champ non remis doit avoir une base et une référence revues. Les secrets d’authentification ne peuvent jamais être autorisés à l’export.",
            "يجب أن يكون لكل حقل غير مسلم أساس ومرجع مراجعان. لا يمكن الترخيص بتصدير أسرار المصادقة.",
          )}
        </p>
        <label>
          {tr("Base des exclusions hors secrets", "أساس الاستبعادات غير السرية")}
          <select name="basis" className={control} defaultValue="" required disabled={!canEdit}>
            <option value="" disabled>
              {tr("Choisir une base justifiée", "اختر أساسا مبررا")}
            </option>
            {exclusionBases.map((b) => (
              <option key={b} value={b}>
                {basisLabel(b, locale)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("Référence juridique ou décision applicable", "المرجع القانوني أو القرار المطبق")}
          <input name="reference" className={control} required minLength={8} maxLength={1000} defaultValue={config?.legal_reference} disabled={!canEdit} />
        </label>
        <label>
          {tr("Motif détaillé et portée des champs exclus", "السبب المفصل ونطاق الحقول المستبعدة")}
          <textarea name="reason" className={control} required minLength={10} maxLength={2000} defaultValue={config?.reason} disabled={!canEdit} />
        </label>
        {canEdit ? <button className="admin-primary-cta">{tr("Enregistrer la classification proposée", "حفظ التصنيف المقترح")}</button> : null}
      </form>
    </details>
  );
}
function basisLabel(b: string, locale: Locale) {
  const labels: Record<string, [string, string]> = {
    THIRD_PARTY_RIGHTS: ["Droits d’autres personnes", "حقوق أشخاص آخرين"],
    NOT_PERSONAL_DATA: ["Données ne concernant pas le sujet", "بيانات لا تتعلق بالشخص"],
    LEGAL_RETENTION_RESTRICTION: ["Restriction légale documentée", "قيد قانوني موثق"],
    LEGAL_PRIVILEGE: ["Secret protégé par la loi", "سر يحميه القانون"],
  };
  return labels[b]?.[locale === "ar" ? 1 : 0] ?? b;
}
export function DsrAllWorkspace({ locale, initialDraftId, initialRequestId, initialPackageId, openRequests }: { locale: Locale; initialDraftId?: string; initialRequestId?: string; initialPackageId?: string; /** Requests asking for a full copy, ready to open. */ openRequests: { id: string; label: string }[] }) {
  const tr = useCallback((fr: string, ar: string) => (locale === "ar" ? ar : fr), [locale]);
  const [data, setData] = useState<InventoryConsole | null>(null),
    [draftId, setDraftId] = useState(initialDraftId ?? ""),
    [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [version, setVersion] = useState<InventoryVersion | null>(null),
    [versionPage, setVersionPage] = useState(1),
    [caseData, setCaseData] = useState<CaseConsole | null>(null),
    [requestId, setRequestId] = useState(initialRequestId ?? ""),
    [packageId, setPackageId] = useState(initialPackageId ?? ""),
    [sourceKey, setSourceKey] = useState(""),
    [casePage, setCasePage] = useState(1),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const pending = useRef(new Map<string, { payload: string; key: string }>()),
    inventorySequence = useRef(0),
    caseSequence = useRef(0),
    versionSequence = useRef(0);
  const fetchInventory = useCallback(async () => {
    const result = await getSupabaseBrowserClient().rpc("get_dsr_all_inventory_console_v1", { p_draft_id: draftId || null, p_page: page, p_search: search });
    if (result.error) throw Error(result.error.message);
    return inventoryConsoleSchema.parse(result.data);
  }, [draftId, page, search]);
  const fetchCase = useCallback(async () => {
    if (!requestId) return null;
    const result = await getSupabaseBrowserClient().rpc("get_dsr_all_case_console_v1", { p_request_id: requestId, p_package_id: packageId || null, p_source_key: sourceKey || null, p_page: casePage });
    if (result.error) throw Error(result.error.message);
    return caseConsoleSchema.parse(result.data);
  }, [requestId, packageId, sourceKey, casePage]);
  const load = useCallback(async () => {
    const sequence = ++inventorySequence.current;
    const next = await fetchInventory();
    if (sequence === inventorySequence.current) setData(next);
  }, [fetchInventory]);
  const loadCase = useCallback(async () => {
    const sequence = ++caseSequence.current;
    const next = await fetchCase();
    if (sequence === caseSequence.current) setCaseData(next);
  }, [fetchCase]);
  const loadVersion = useCallback(async (idValue: string, p = 1) => {
    const sequence = ++versionSequence.current;
    setVersion(null);
    const result = await getSupabaseBrowserClient().rpc("get_dsr_all_inventory_version_v1", { p_inventory_version_id: idValue, p_page: p, p_search: "" });
    if (result.error) throw Error(result.error.message);
    if (sequence === versionSequence.current) {
      setVersion(inventoryVersionSchema.parse(result.data));
      setVersionPage(p);
    }
  }, []);
  const readableError = useCallback(
    (message: string) => {
      if (/MFA|AAL2/i.test(message)) return tr("Le second facteur est requis. Configurez-le dans Sécurité du compte.", "يلزم العامل الثاني. يمكن إعداده في أمان الحساب.");
      if (/42501|FORBIDDEN|DENIED|UNAUTHORIZED/i.test(message)) return tr("Votre rôle ne permet pas cette opération d’inventaire.", "دورك لا يسمح بعملية الجرد هذه.");
      if (/STALE_|40001|PT409|CHANGED|CATALOG/i.test(message))
        return tr("La structure ou la version a changé. Actualisez puis reprenez la classification.", "تغيرت البنية أو النسخة. حدّث ثم استأنف التصنيف.");
      if (/FOUR_EYES|INDEPENDENT/i.test(message)) return tr("Une revue indépendante d’une autre personne habilitée est requise.", "تلزم مراجعة مستقلة من شخص مخول آخر.");
      if (/UNCLASSIFIED|POLICY|RETENTION|SHARED/i.test(message))
        return tr("Toutes les sources et exclusions doivent être classées avec une base et une référence applicables.", "يجب تصنيف كل المصادر والاستبعادات بأساس ومرجع قابلين للتطبيق.");
      if (/INVALID|PARSE|Zod/i.test(message)) return tr("Réponse invalide : actualisez la page et vérifiez les champs saisis.", "استجابة غير صالحة: حدّث الصفحة وتحقق من الحقول.");
      return tr(
        "Commande refusée. Aucune clôture ni divulgation n’est déduite de cette erreur. Actualisez ou contactez l’assistance.",
        "رفض الأمر. لا يستنتج من هذا الخطأ إغلاق أو إفصاح. حدّثوا أو تواصلوا مع الدعم.",
      );
    },
    [tr],
  );
  useEffect(() => {
    let active = true;
    const sequence = ++inventorySequence.current;
    void fetchInventory()
      .then((next) => {
        if (active && sequence === inventorySequence.current) {
          setData(next);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(readableError(e instanceof Error ? e.message : String(e)));
      });
    return () => {
      active = false;
    };
  }, [fetchInventory, readableError]);
  useEffect(() => {
    let active = true;
    const sequence = ++caseSequence.current;
    void fetchCase()
      .then((next) => {
        if (active && sequence === caseSequence.current) setCaseData(next);
      })
      .catch((e) => {
        if (active) setError(readableError(e instanceof Error ? e.message : String(e)));
      });
    return () => {
      active = false;
    };
  }, [fetchCase, readableError]);
  const run: Run = async (name, args, idempotent = false) => {
    if (busy) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let input = args;
      if (idempotent) {
        const payload = JSON.stringify(args),
          old = pending.current.get(name);
        const key = old?.payload === payload ? old.key : crypto.randomUUID();
        pending.current.set(name, { payload, key });
        input = { ...args, p_idempotency_key: key };
      }
      const result = await getSupabaseBrowserClient().rpc(name, input);
      if (result.error) throw Error(result.error.message);
      const outcome = String((result.data as { outcome?: unknown } | null)?.outcome ?? "");
      if (!outcome) throw Error(tr("Réponse invalide : aucune action confirmée.", "استجابة غير صالحة: لم يؤكد أي إجراء."));
      setNotice(outcomeLabel(outcome, locale));
      pending.current.delete(name);
      await Promise.all([load(), loadCase()]);
      if (version) await loadVersion(version.id, versionPage);
      return true;
    } catch (e) {
      setError(readableError(e instanceof Error ? e.message : String(e)));
      return false;
    } finally {
      setBusy(false);
    }
  };
  async function createDraft(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await run("create_dsr_all_inventory_draft_v1", { p_reason: text(new FormData(e.currentTarget), "reason") }, true);
  }
  const selected = data?.selected_draft?.id === draftId ? data.selected_draft : null;
  const visibleCase =
    caseData?.request.id === requestId
      ? {
          ...caseData,
          selected_package:
            packageId && caseData.selected_package?.id !== packageId
              ? null
              : caseData.selected_package
                ? { ...caseData.selected_package, selected_source: sourceKey && caseData.selected_package.selected_source?.source_key !== sourceKey ? null : caseData.selected_package.selected_source }
                : null,
        }
      : null;
  return (
    <div className="client-stack" dir={locale === "ar" ? "rtl" : "ltr"} aria-busy={busy}>
      {error ? (
        <p role="alert" className="client-access-note">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="client-access-note">
          {notice}
        </p>
      ) : null}
      {!data ? (
        <p>{tr("Chargement de l’inventaire autorisé…", "تحميل الجرد المصرح به…")}</p>
      ) : (
        <>
          <WorkspaceFigures title={tr("Chiffres clés", "الأرقام الأساسية")} items={[
            { id: "drafts", label: tr("En préparation", "قيد الإعداد"), value: data.drafts.length, tone: "peach", Icon: ClipboardList },
            { id: "waiting", label: tr("À relire par une deuxième personne", "تنتظر مراجعة شخص ثانٍ"), value: data.versions.filter((item) => !item.decision).length, tone: "coral", Icon: FolderSearch },
            { id: "done", label: tr("Terminés", "منتهية"), value: data.versions.filter((item) => item.decision).length, tone: "mint", Icon: FileCheck2 },
          ]} />
          {data.can_manage ? (
            <form onSubmit={(e) => void createDraft(e)} className="client-card client-stack">
              <WorkspaceHeading id="inventory-new" Icon={ClipboardPlus} tone="mint" title={tr("Commencer un inventaire", "بدء جرد")} detail={tr("La liste de tous les endroits où des données de personnes sont gardées.", "قائمة كل الأماكن التي تُحفظ فيها بيانات الأشخاص.")} />
              <label>
                {tr("Motif", "السبب")}
                <textarea name="reason" className={control} required minLength={10} maxLength={2000} />
              </label>
              <button disabled={busy} className="admin-primary-cta">
                {tr("Lister les données de la plateforme", "جرد بيانات المنصة")}
              </button>
            </form>
          ) : null}
          <section className="client-card client-stack">
            <WorkspaceHeading id="inventory-drafts" Icon={ClipboardList} tone="peach" title={tr("Inventaires en préparation", "عمليات جرد قيد الإعداد")} detail={tr("Chaque source doit être classée avant l’envoi en relecture.", "يجب تصنيف كل مصدر قبل الإرسال للمراجعة.")} />
            {data.drafts.length === 0 ? <p>{tr("Aucun pour l’instant. Un inventaire liste où sont gardées les données de chaque personne.", "لا يوجد حالياً. يحدد الجرد أين تُحفظ بيانات كل شخص.")}</p> : null}
            {data.drafts.map((d) => (
              <article key={d.id} className="ws-panel">
                <p>
                  {d.reason} · {d.source_count} {tr("sources", "مصادر")}
                </p>
                <button
                  type="button"
                  className="admin-soft-cta"
                  onClick={() => {
                    setDraftId(d.id);
                    setPage(1);
                    setSearch("");
                  }}
                >
                  {tr("Ouvrir les classifications", "فتح التصنيفات")}
                </button>
              </article>
            ))}
          </section>
          {selected ? (
            <section className="client-card client-stack">
              <WorkspaceHeading id="inventory-sources" Icon={ListChecks} tone="violet" title={tr("Classifications proposées", "التصنيفات المقترحة")} />
              <p>
                {selected.source_total} {tr("sources au total", "مصدرا إجمالا")} · {selected.unclassified_filtered} {tr("non classées dans le filtre", "غير مصنفة ضمن التصفية")}
              </p>
              {!selected.catalog_current ? (
                <p role="alert" className="client-access-note">{tr("La structure ou les extracteurs ont changé. Créez un nouvel inventaire avant publication.", "تغيرت البنية أو أدوات الاستخراج. أنشئ جردا جديدا قبل النشر.")}</p>
              ) : null}
              <label>
                {tr("Filtrer les sources", "تصفية المصادر")}
                <input
                  className={control}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  maxLength={200}
                />
              </label>
              {selected.sources.map((row) => (
                <SourceEditor
                  key={`${selected.id}:${row.source.key}:${row.row_version}`}
                  source={row.source}
                  config={row.config}
                  rowVersion={row.row_version}
                  draftId={selected.id}
                  canEdit={data.can_manage && !selected.sealed && selected.created_by === data.actor_id && !busy}
                  locale={locale}
                  run={run}
                />
              ))}
              <Pager page={page} next={selected.has_next || data.lists_has_next} setPage={setPage} locale={locale} />
              {data.can_manage && !selected.sealed && selected.created_by === data.actor_id ? (
                <form
                  className="ws-panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run(
                      "submit_dsr_all_inventory_v1",
                      { p_draft_id: selected.id, p_expected_catalog_hash: selected.catalog_hash, p_legal_reference: text(new FormData(e.currentTarget), "reference") },
                      true,
                    );
                  }}
                >
                  <p>{tr("Toutes les sources et tous les champs doivent être classés avant le gel pour revue indépendante.", "يجب تصنيف كل المصادر والحقول قبل تجميدها للمراجعة المستقلة.")}</p>
                  <label>
                    {tr("Référence du cadre de divulgation", "مرجع إطار الإفصاح")}
                    <input name="reference" className={control} required minLength={8} maxLength={1000} />
                  </label>
                  <button disabled={busy || !selected.catalog_current} className="admin-primary-cta">
                    {tr("Figer et soumettre l’inventaire", "تجميد وإرسال الجرد")}
                  </button>
                </form>
              ) : null}
            </section>
          ) : null}
          <section className="client-card client-stack">
            <WorkspaceHeading id="inventory-done" Icon={FileCheck2} tone="mint" title={tr("Inventaires terminés", "عمليات الجرد المنتهية")} detail={tr("Figés, puis approuvés ou refusés par une deuxième personne.", "مجمدة ثم معتمدة أو مرفوضة من شخص ثانٍ.")} />
            {data.versions.length === 0 ? <p>{tr("Aucun pour l’instant. Un inventaire terminé doit être approuvé par une deuxième personne.", "لا يوجد حالياً. يجب أن يوافق شخص ثانٍ على الجرد المنتهي.")}</p> : null}
            {data.versions.map((v) => (
              <article key={v.id} className="ws-panel">
                <p>
                  v{v.version} · {v.decision ? statusLabel(v.decision, locale) : tr("En attente de revue indépendante", "بانتظار مراجعة مستقلة")} · {v.legal_reference}
                </p>
                <button type="button" className="admin-soft-cta" onClick={() => void loadVersion(v.id).catch((e) => setError(readableError(e instanceof Error ? e.message : String(e))))}>
                  {tr("Lire la version et statuer", "قراءة النسخة واتخاذ القرار")}
                </button>
              </article>
            ))}
            {!selected ? <Pager page={page} next={data.lists_has_next} setPage={setPage} locale={locale} /> : null}
          </section>
          {version ? (
            <section className="client-card client-stack">
              <WorkspaceHeading id="inventory-review" Icon={FolderSearch} tone="violet" title={`${tr("Revue de l’inventaire", "مراجعة الجرد")} v${version.version}`} />
              <p>
                {version.source_total} {tr("sources", "مصادر")} ·{" "}
                <bdi className="break-all">
                  <ShortReference value={version.content_hash} />
                </bdi>
              </p>
              {version.items.map((i) => (
                <details key={i.source.key} className="ws-panel">
                  <summary>
                    {sourceLabel(i.source.key, locale)} · {statusLabel(i.config.mode, locale)}
                  </summary>
                  <p>
                    {tr("Champs remis", "الحقول المسلمة")}: {i.config.fields.join(", ") || "∅"}
                  </p>
                  <p>
                    {i.config.reason} · {i.config.legal_reference}
                  </p>
                  <p>
                    {tr("Lien personnel et portée organisationnelle", "الرابط الشخصي ونطاق المؤسسة")}:{" "}
                    <bdi className="break-all">
                      {i.source.builtin_kind
                        ? tr("Auteur ou signataire vérifié dans l’organisation de la demande", "محرر أو موقع متحقق في مؤسسة الطلب")
                        : i.config.subject_path_id === "HASH_REFERENCE"
                          ? tr("Référence personnelle vérifiée", "مرجع شخصي متحقق")
                          : (i.source.subject_paths
                              .find((p) => p.id === i.config.subject_path_id)
                              ?.steps.map((s) => `${s.source_table}.${s.source_columns.join("+")} → ${s.target_table}.${s.target_columns.join("+")}`)
                              .join(" / ") ?? "∅")}
                    </bdi>{" "}
                    ·{" "}
                    {i.config.account_global
                      ? tr("Compte global", "الحساب العام")
                      : i.source.organization_paths
                          .filter((p) => i.config.organization_path_ids.includes(p.id))
                          .map((p) => p.steps.map((s) => `${s.source_table}.${s.source_columns.join("+")} → ${s.target_table}`).join(" / "))
                          .join(" ; ")}{" "}
                    ·{" "}
                    {i.config.include_null_organization
                      ? tr("Inclut les lignes sans organisation pour ce seul compte", "يشمل الأسطر بلا مؤسسة لهذا الحساب فقط")
                      : tr("Organisation exacte", "المؤسسة المحددة")}
                  </p>
                  <pre className="font-sans overflow-auto whitespace-pre-wrap break-words text-xs">{readableValue(i.config.excluded_fields, locale)}</pre>
                </details>
              ))}
              <Pager
                page={versionPage}
                next={version.has_next}
                setPage={(p) => {
                  const n = typeof p === "function" ? p(versionPage) : p;
                  void loadVersion(version.id, n).catch((e) => setError(readableError(e instanceof Error ? e.message : String(e))));
                }}
                locale={locale}
              />
              {version.can_decide ? (
                <LegalDecision
                  locale={locale}
                  busy={busy}
                  onSubmit={(f, approve) =>
                    run("decide_dsr_all_inventory_v1", {
                      p_inventory_version_id: version.id,
                      p_expected_content_hash: version.content_hash,
                      p_approve: approve,
                      p_review_confirmed: text(f, "confirmed") === "yes",
                      p_legal_reference: text(f, "reference"),
                      p_reason: text(f, "reason"),
                    })
                  }
                />
              ) : null}
            </section>
          ) : null}
        </>
      )}
      <CaseWorkspace
        openRequests={openRequests}
        locale={locale}
        data={visibleCase}
        requestId={requestId}
        setRequestId={setRequestId}
        setPackageId={setPackageId}
        setSourceKey={setSourceKey}
        page={casePage}
        setPage={setCasePage}
        busy={busy}
        run={run}
        refresh={() => loadCase().catch((e) => setError(readableError(e instanceof Error ? e.message : String(e))))}
      />
    </div>
  );
}
function Pager({ page, next, setPage, locale }: { page: number; next: boolean; setPage: React.Dispatch<React.SetStateAction<number>>; locale: Locale }) {
  return page === 1 && !next ? null : (
    <nav className="workspace-pager" aria-label={locale === "ar" ? "الصفحات" : "Pagination"}>
      <button type="button" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
        {locale === "ar" ? "السابق" : "Précédente"}
      </button>
      <p>{page}</p>
      <button type="button" disabled={!next} onClick={() => setPage((p) => p + 1)}>
        {locale === "ar" ? "التالي" : "Suivante"}
      </button>
    </nav>
  );
}
function LegalDecision({ locale, busy, onSubmit }: { locale: Locale; busy: boolean; onSubmit: (f: FormData, approve: boolean) => Promise<boolean> }) {
  const [decision, setDecision] = useState("");
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return (
    <form
      className="ws-panel"
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit(new FormData(e.currentTarget), decision === "APPROVE");
      }}
    >
      <label>
        {tr("Décision indépendante", "القرار المستقل")}
        <select value={decision} onChange={(e) => setDecision(e.target.value)} required className={control}>
          <option value="" disabled>
            {tr("Choisir explicitement", "اختر صراحة")}
          </option>
          <option value="APPROVE">{tr("Approuver après revue", "الاعتماد بعد المراجعة")}</option>
          <option value="REJECT">{tr("Refuser avec motif", "الرفض مع التعليل")}</option>
        </select>
      </label>
      <label>
        <input type="checkbox" name="confirmed" value="yes" required={decision === "APPROVE"} />{" "}
        {tr("J’ai examiné la portée, les champs et les exclusions ainsi que les droits des tiers.", "راجعت النطاق والحقول والاستبعادات وحقوق الأطراف الأخرى.")}
      </label>
      <label>
        {tr("Référence juridique de la décision", "المرجع القانوني للقرار")}
        <input name="reference" className={control} required minLength={8} maxLength={1000} />
      </label>
      <label>
        {tr("Motif détaillé", "السبب المفصل")}
        <textarea name="reason" className={control} required minLength={10} maxLength={2000} />
      </label>
      <button disabled={busy} className="admin-primary-cta">
        {tr("Enregistrer la décision indépendante", "حفظ القرار المستقل")}
      </button>
    </form>
  );
}
function CaseWorkspace({
  openRequests,
  locale,
  data,
  requestId,
  setRequestId,
  setPackageId,
  setSourceKey,
  page,
  setPage,
  busy,
  run,
  refresh,
}: {
  openRequests: { id: string; label: string }[];
  locale: Locale;
  data: CaseConsole | null;
  requestId: string;
  setRequestId: (s: string) => void;
  setPackageId: (s: string) => void;
  setSourceKey: (s: string) => void;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  busy: boolean;
  run: Run;
  refresh: () => Promise<void>;
}) {
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const pkg = data?.selected_package,
    src = pkg?.selected_source;
  return (
    <section className="client-card client-stack">
      <WorkspaceHeading id="inventory-copy" Icon={PackageCheck} tone="violet" title={tr("Copie complète pour une personne", "نسخة كاملة لشخص")} detail={tr("Réunir toutes les données d’une personne qui en a fait la demande.", "جمع كل بيانات شخص طلب ذلك.")} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPackageId("");
          setSourceKey("");
          setPage(1);
          setRequestId(text(new FormData(e.currentTarget), "request").trim().toLowerCase());
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <label className="min-w-0 flex-1">
          {tr("Demande", "الطلب")}
          <select key={requestId} name="request" defaultValue={requestId} className={control} required>
            <option value="" disabled>
              {openRequests.length ? tr("Choisir", "اختاروا") : tr("Aucune demande de copie complète", "لا يوجد طلب نسخة كاملة")}
            </option>
            {openRequests.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
            {requestId && !openRequests.some((item) => item.id === requestId) ? <option value={requestId}>{tr("Demande ouverte", "الطلب المفتوح")}</option> : null}
          </select>
        </label>
        <button className="admin-primary-cta" disabled={!openRequests.length && !requestId}>{tr("Ouvrir le dossier", "فتح الملف")}</button>
      </form>
      {data ? (
        <>
          <p>
            {statusLabel(data.request.status, locale)} · {data.request.verified ? tr("Identité vérifiée", "الهوية متحققة") : tr("Identité à vérifier", "يلزم التحقق من الهوية")}
          </p>
          {data.request.scope?.requested_scopes.join(", ") !== "ALL" ? (
            <p>
              {tr(
                "Le titulaire doit confirmer explicitement le périmètre « inventaire exhaustif » dans son espace de confidentialité.",
                "على صاحب الطلب تأكيد نطاق «الجرد الشامل» صراحة في مساحة الخصوصية.",
              )}
            </p>
          ) : null}
          {data.request.verified && data.request.status === "IN_REVIEW" && data.request.scope?.requested_scopes.join(", ") === "ALL" && data.effective_inventory ? (
            <button
              type="button"
              disabled={busy}
              className="admin-soft-cta"
              onClick={() =>
                void run("capture_admin_dsr_all_v1", { p_request_id: data.request.id, p_expected_scope_version_id: data.request.scope!.id, p_inventory_version_id: data.effective_inventory!.id }, true)
              }
            >
              {tr("Capturer les sources au même instant avec l’inventaire approuvé", "التقاط المصادر في اللحظة نفسها بالجرد المعتمد")}
            </button>
          ) : (
            <p>
              {tr(
                "La capture exige une identité vérifiée, le périmètre inventaire exhaustif actuel et un inventaire approuvé compatible avec les extracteurs déployés.",
                "يلزم للالتقاط هوية متحققة ونطاق الجرد الشامل الحالي وجرد معتمد متوافق مع أدوات الاستخراج المنشورة.",
              )}
            </p>
          )}
          <div className="grid gap-2">
            {data.packages.map((p) => (
              <button
                key={p.id}
                type="button"
                className="admin-soft-cta"
                onClick={() => {
                  setPackageId(p.id);
                  setSourceKey("");
                  setPage(1);
                }}
              >
                {tr("Capture", "لقطة")} {p.captured_at} ·{" "}
                <bdi className="break-all">
                  <ShortReference value={p.source_sha256} />
                </bdi>
              </button>
            ))}
          </div>
          {pkg ? (
            <>
              <p>
                {pkg.source_count} {tr("sources", "مصادر")} · {pkg.record_count} {tr("enregistrements au cut", "سجلات عند الالتقاط")} ·{" "}
                {tr("Fichiers et traitements externes", "الملفات والمعالجات الخارجية")}:{" "}
                {pkg.file_coverage_complete && pkg.external_processing_configured
                  ? tr("inventoriés, dispositions à vérifier", "مفهرسة، يلزم التحقق من التصرفات")
                  : tr("couverture incomplète, inventaire exhaustif impossible", "تغطية غير مكتملة، الجرد الشامل غير ممكن")}
              </p>
              <p>
                <a className="underline" href={`/${locale}/administration/confidentialite/inventaire?requestId=${encodeURIComponent(data.request.id)}&packageId=${encodeURIComponent(pkg.id)}#files`}>
                  {tr("Ouvrir la préparation et la revue des fichiers", "فتح إعداد الملفات ومراجعتها")}
                </a>
              </p>
              <section id="files">
                <DsrAllFilesPanel packageId={pkg.id} locale={locale} />
              </section>
              <button type="button" className="admin-soft-cta" disabled={busy} onClick={() => void refresh()}>
                {tr("Actualiser le dossier et le manifeste après revue des fichiers", "تحديث الملف والبيان بعد مراجعة الملفات")}
              </button>
              <div className="grid gap-2">
                {pkg.source_summaries.map((s) => (
                  <button
                    key={String(s.source_key)}
                    type="button"
                    className="admin-soft-cta"
                    onClick={() => {
                      setSourceKey(String(s.source_key));
                      setPage(1);
                    }}
                  >
                    <bdi className="break-all">{sourceLabel(String(s.source_key), locale)}</bdi> · {statusLabel(String(s.status), locale)} · {String(s.record_count ?? 0)}
                  </button>
                ))}
              </div>
              {src ? (
                <section className="ws-panel">
                  <h3 className="font-semibold">
                    <bdi className="break-all">{sourceLabel(src.source_key, locale)}</bdi>
                  </h3>
                  <p>
                    {statusLabel(src.status, locale)} ·{" "}
                    <bdi className="break-all">
                      <ShortReference value={src.source_hash} />
                    </bdi>
                  </p>
                  {src.records.map((r) => (
                    <details key={r.record_hash} className="ws-panel">
                      <summary>
                        <bdi className="break-all">{r.record_hash}</bdi>
                      </summary>
                      <pre className="font-sans overflow-auto whitespace-pre-wrap break-words text-xs">{readableValue(r.fields, locale)}</pre>
                    </details>
                  ))}
                  {data.can_legal_manage && src.status === "EXTRACTED" ? (
                    <form
                      className="ws-panel"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        void run(
                          "propose_admin_dsr_all_exclusion_v1",
                          {
                            p_package_id: pkg.id,
                            p_expected_source_sha256: pkg.source_sha256,
                            p_source_key: src.source_key,
                            p_expected_source_hash: src.source_hash,
                            p_fields: f.getAll("field").map(String),
                            p_record_hashes: f.getAll("record").map(String),
                            p_basis_code: text(f, "basis"),
                            p_legal_reference: text(f, "reference"),
                            p_reason: text(f, "reason"),
                          },
                          true,
                        );
                      }}
                    >
                      <h4>{tr("Proposer une exclusion justifiée", "اقتراح استبعاد مبرر")}</h4>
                      <p>
                        {tr(
                          "Champs seuls : tous les enregistrements. Enregistrements seuls : retrait de ces lignes. Les deux : retrait de ces champs dans les lignes sélectionnées. Les chemins /… ciblent une propriété JSON ; les collections se revoient entières. Aucune source originale n’est modifiée.",
                          "الحقول فقط: كل السجلات. السجلات فقط: حذف هذه الأسطر من الإفصاح. كلاهما: حذف هذه الحقول من الأسطر المحددة. تستهدف المسارات /… خاصية JSON؛ تراجع القوائم كاملة. لا يتغير المصدر الأصلي.",
                        )}
                      </p>
                      <fieldset>
                        <legend>{tr("Champs à exclure", "الحقول المستبعدة")}</legend>
                        {disclosureFieldChoices(src.records, src.included_fields ?? []).map((f) => (
                          <label key={f.value} className="block break-all">
                            <input type="checkbox" name="field" value={f.value} /> <bdi className="break-all">{f.label}</bdi>
                          </label>
                        ))}
                      </fieldset>
                      <fieldset>
                        <legend>{tr("Enregistrements de cette page à exclure ou expurger", "سجلات هذه الصفحة للاستبعاد أو التنقيح")}</legend>
                        {src.records.map((r) => (
                          <label key={r.record_hash} className="block break-all">
                            <input type="checkbox" name="record" value={r.record_hash} />{" "}
                            <bdi className="break-all">
                              <ShortReference value={r.record_hash} />
                            </bdi>
                          </label>
                        ))}
                      </fieldset>
                      <label>
                        {tr("Base applicable", "الأساس المطبق")}
                        <select name="basis" className={control} defaultValue="" required>
                          <option value="" disabled>
                            {tr("Choisir", "اختر")}
                          </option>
                          {exclusionBases.map((b) => (
                            <option key={b} value={b}>
                              {basisLabel(b, locale)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {tr("Référence juridique", "المرجع القانوني")}
                        <input name="reference" className={control} required minLength={8} maxLength={1000} />
                      </label>
                      <label>
                        {tr("Motif et portée de l’exclusion", "سبب الاستبعاد ونطاقه")}
                        <textarea name="reason" className={control} required minLength={10} maxLength={2000} />
                      </label>
                      <button disabled={busy} className="admin-primary-cta">
                        {tr("Soumettre à une autre personne habilitée", "الإرسال لشخص مخول آخر")}
                      </button>
                    </form>
                  ) : null}
                  {src.exclusion_proposals.map((p) => (
                    <article key={p.id} className="ws-panel">
                      <p>
                        {basisLabel(p.basis_code, locale)} · {p.decision ? statusLabel(p.decision, locale) : tr("En attente de revue", "بانتظار المراجعة")}
                      </p>
                      <p>
                        {p.reason} · {p.legal_reference}
                      </p>
                      <p>
                        {tr("Champs", "حقول")}: {p.fields.join(", ") || "∅"} · {p.record_hashes.length} {tr("empreintes de lignes", "بصمات أسطر")}
                      </p>
                      {p.can_decide ? (
                        <LegalDecision
                          locale={locale}
                          busy={busy}
                          onSubmit={(f, approve) =>
                            run("decide_admin_dsr_all_exclusion_v1", {
                              p_proposal_id: p.id,
                              p_expected_content_hash: p.content_hash,
                              p_approve: approve,
                              p_review_confirmed: text(f, "confirmed") === "yes",
                              p_legal_reference: text(f, "reference"),
                              p_reason: text(f, "reason"),
                            })
                          }
                        />
                      ) : null}
                    </article>
                  ))}
                </section>
              ) : null}
              <Pager page={page} next={data.packages_has_next || pkg.sources_has_next || Boolean(src?.records_has_next) || Boolean(src?.exclusions_has_next)} setPage={setPage} locale={locale} />
              {typeof pkg.file_manifest?.manifest_hash === "string" ? (
                <button
                  type="button"
                  disabled={busy}
                  className="admin-soft-cta"
                  onClick={() =>
                    void run(
                      "prepare_admin_dsr_all_response_v1",
                      { p_package_id: pkg.id, p_expected_source_sha256: pkg.source_sha256, p_expected_file_manifest_hash: pkg.file_manifest!.manifest_hash },
                      true,
                    )
                  }
                >
                  {tr("Assembler la réponse privée avec les dispositions revues", "تجميع الاستجابة الخاصة بالتصرفات المراجعة")}
                </button>
              ) : (
                <p>
                  {tr(
                    "Le manifeste des fichiers doit être établi avant l’assemblage. Les sources brutes du paquet ne sont jamais remises au titulaire.",
                    "يجب إعداد بيان الملفات قبل التجميع. لا تسلم المصادر الخام للحزمة لصاحب الطلب.",
                  )}
                </p>
              )}
              <a className="underline" href={`/${locale}/administration/confidentialite/remise`}>
                {tr("Revoir la réponse, la remettre et suivre l’accusé", "مراجعة الاستجابة وتسليمها وتتبع التأكيد")}
              </a>
            </>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
function outcomeLabel(value: string, locale: Locale) {
  const labels: Record<string, [string, string]> = {
    DSR_ALL_INVENTORY_DRAFTED: ["Projet capturé. Les classifications restent à préparer.", "التقط المشروع. ما زالت التصنيفات مطلوبة."],
    DSR_ALL_SOURCE_CLASSIFIED: ["Classification proposée enregistrée.", "حفظ التصنيف المقترح."],
    DSR_ALL_INVENTORY_SUBMITTED: ["Version figée, en attente d’une revue indépendante.", "جمدت النسخة وتنتظر مراجعة مستقلة."],
    DSR_ALL_INVENTORY_REVIEWED: ["Décision indépendante enregistrée.", "حفظ القرار المستقل."],
    DSR_ALL_CAPTURED: ["Capture immuable créée. Les exclusions, fichiers et la remise restent à revoir.", "أنشئت لقطة ثابتة. ما زالت الاستبعادات والملفات والتسليم تحتاج مراجعة."],
    DSR_ALL_EXCLUSION_PROPOSED: ["Exclusion proposée, aucune donnée remise ou supprimée.", "اقترح الاستبعاد دون تسليم أو حذف بيانات."],
    DSR_ALL_EXCLUSION_REVIEWED: ["Décision d’exclusion enregistrée.", "حفظ قرار الاستبعاد."],
    DSR_ALL_RESPONSE_PREPARED: [
      "Réponse assemblée. Consultez son état complet ou partiel puis faites-la revoir indépendamment.",
      "جمعت الاستجابة. راجع حالتها الكاملة أو الجزئية ثم اطلب مراجعتها المستقلة.",
    ],
    DSR_ALL_RESPONSE_REVIEWED: ["Réponse revue indépendamment. La remise reste à confirmer.", "روجعت الاستجابة باستقلال. ما زال التسليم بانتظار التأكيد."],
    DSR_ALL_RESPONSE_DELIVERED: ["Réponse remise. L’accusé du titulaire reste attendu.", "سلمت الاستجابة. ما زال تأكيد صاحب الطلب منتظرا."],
    DSR_ALL_FULFILLED: ["Demande clôturée avec preuves de remise.", "أغلق الطلب بأدلة التسليم."],
  };
  return labels[value]?.[locale === "ar" ? 1 : 0] ?? (locale === "ar" ? "تم تسجيل الإجراء. راجعوا الحالة الفعلية للملف." : "Action enregistrée. Consultez l’état réel du dossier.");
}

function sourceLabel(value: string, locale: Locale) {
  const known: Record<string, [string, string]> = {
    "@subject_financial_records_v1": ["Sources financières personnellement rédigées ou signées", "السجلات المالية التي حررها أو وقعها مقدم الطلب"],
    "public.user_profiles": ["Profils utilisateurs", "ملفات المستخدمين"],
    "public.organization_memberships": ["Adhésions aux organisations", "عضويات المؤسسات"],
    "public.client_solution_bookmarks": ["Favoris de solutions", "مفضلات الحلول"],
    "public.audit_events": ["Journal d’audit (conservation légale)", "سجل التدقيق (احتفاظ قانوني)"],
  };
  const hit = known[value];
  if (hit) return locale === "ar" ? hit[1] : hit[0];
  if (value.startsWith("public.") || value.startsWith("private.") || value.startsWith("@")) return locale === "ar" ? `مصدر تقني · ${value}` : `Source technique · ${value}`;
  return value;
}
function statusLabel(value: string, locale: Locale) {
  const labels: Record<string, [string, string]> = {
    APPROVE: ["Approuvé", "معتمد"],
    REJECT: ["Refusé", "مرفوض"],
    EXTRACT: ["Extraire les champs approuvés", "استخراج الحقول المعتمدة"],
    EXCLUDE: ["Exclure avec justification", "استبعاد مبرر"],
    EXTRACTED: ["Extrait au cut", "مستخرج عند الالتقاط"],
    EXCLUDED_BY_REVIEWED_POLICY: ["Exclusion selon la politique revue", "استبعاد بموجب السياسة المراجعة"],
    IN_REVIEW: ["En revue", "قيد المراجعة"],
    FULFILLED: ["Réponse clôturée", "استجابة مغلقة"],
    REJECTED: ["Demande refusée", "طلب مرفوض"],
  };
  return labels[value]?.[locale === "ar" ? 1 : 0] ?? value;
}
