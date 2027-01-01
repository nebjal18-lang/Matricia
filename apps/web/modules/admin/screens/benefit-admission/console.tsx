"use client";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { ListChecks,ShieldCheck } from "lucide-react";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { useCallback,useEffect,useRef,useState,type FormEvent } from "react";
import { z } from "zod";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseBrowserClient } from "@/modules/shared/lib/supabase/client";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { benefitAdmissionError,boxesSchema,contextSchema,hash,policyProposalArgs,sourcesSchema,uuid,type BenefitAdmissionContext } from "./model";
async function rpc<T>(name: string, args: Record<string, unknown>, schema: z.ZodType<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      Promise.resolve(getSupabaseBrowserClient().rpc(name, args)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("BENEFIT_ADMISSION_UNAVAILABLE")), 15000);
      }),
    ]);
    if (result.error) throw new Error(result.error.message);
    return schema.parse(result.data);
  } finally {
    clearTimeout(timer);
  }
}
const outcome = z.object({ outcome: z.enum(["BENEFIT_ADMISSION_POLICY_PROPOSED", "BENEFIT_ADMISSION_POLICY_REVIEWED", "BENEFIT_LEGACY_ADMISSION_PROPOSED", "BENEFIT_LEGACY_ADMISSION_REVIEWED"]) });
function Pager({ page, hasNext, busy, onPage, locale }: { page: number; hasNext: boolean; busy: boolean; onPage: (page: number) => void; locale: Locale }) {
  return page === 1 && !hasNext ? null : (
    <nav className="workspace-pager">
      <button type="button" className="client-ghost-link" disabled={busy || page === 1} onClick={() => onPage(page - 1)}>
        {locale === "ar" ? "السابق" : "Précédent"}
      </button>
      <p>
        {locale === "ar" ? "صفحة" : "Page"} <bdi>{page}</bdi>
      </p>
      <button type="button" className="client-ghost-link" disabled={busy || !hasNext} onClick={() => onPage(page + 1)}>
        {locale === "ar" ? "التالي" : "Suivant"}
      </button>
    </nav>
  );
}
function ReviewFields({ locale }: { locale: Locale }) {
  return (
    <>
      <label>
        {locale === "ar" ? "الملف أو المراسلة" : "Dossier ou échange lié (8 caractères au moins)"}
        <input name="reference" required minLength={8} maxLength={1000} />
      </label>
      <label>
        {locale === "ar" ? "السبب" : "Motif (10 caractères au moins)"}
        <textarea name="reason" required minLength={10} maxLength={2000} />
      </label>
    </>
  );
}
export function BenefitAdmissionConsole({ locale }: { locale: Locale }) {
  const tr = useCallback((fr: string, ar: string) => (locale === "ar" ? ar : fr), [locale]);
  const [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    [sources, setSources] = useState<z.infer<typeof sourcesSchema> | null>(null),
    [selected, setSelected] = useState("");
  const [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    let current = true;
    void Promise.resolve().then(async () => {
      setLoading(true);
      try {
        const result = await rpc("list_admin_benefit_admission_versions_v1", { p_search: search, p_page: page }, sourcesSchema);
        if (current) {
          setSources(result);
          setError("");
        }
      } catch (e) {
        if (current) setError(benefitAdmissionError(e instanceof Error ? e.message : String(e), locale));
      } finally {
        if (current) setLoading(false);
      }
    });
    return () => {
      current = false;
    };
  }, [search, page, locale]);
  return (
    <div className="client-stack">
      <section className="client-card client-stack" aria-labelledby="admission-choice">
        <WorkspaceHeading
          id="admission-choice"
          Icon={ListChecks}
          title={tr("Choisir un service", "اختيار خدمة")}
          detail={tr("Sans règle approuvée, un client ne peut pas le réserver.", "دون قاعدة معتمدة لا يمكن للعميل حجزه.")}
        />
        <label className="ws-field" htmlFor="admission-search">
          {tr("Chercher", "بحث")}
          <input
            id="admission-search"
            type="search"

            maxLength={100}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        {error ? <p role="alert">{error}</p> : null}
        {loading ? <p role="status">{tr("Chargement…", "جار التحميل…")}</p> : null}
        {sources ? (
          <>
            {sources.items.length === 0 ? (
              <p role="status">{search ? tr("Aucun service ne correspond.", "لا خدمة مطابقة.") : tr("Aucun service : créez-en un dans Boxes.", "لا خدمات: أنشئوا واحدة في الصناديق.")}</p>
            ) : null}
            <ul className="ws-cards">
              {sources.items.map((item) => (
                <li key={item.id} className="client-card" data-selected={selected === item.id || undefined}>
                  <div className="ws-cards__head">
                    <h3>{locale === "ar" ? item.name_ar : item.name_fr}</h3>
                    <span className="client-status-chip" data-tone={item.status === "ACTIVE" ? "mint" : "peach"}>
                      {workflowStatusLabel(item.status, locale)}
                    </span>
                  </div>
                  <dl className="ws-lines">
                    <div>
                      <dt>{tr("Réalisé par", "ينجزها")}</dt>
                      <dd>{localizeStatus(item.fulfillment_mode, locale)}</dd>
                    </div>
                    <div>
                      <dt>{tr("Limite prévue", "الحد المقرر")}</dt>
                      <dd>{item.quota ?? tr("Aucune", "لا حد")}</dd>
                    </div>
                    <div>
                      <dt>{tr("Version", "النسخة")}</dt>
                      <dd>{item.version}</dd>
                    </div>
                  </dl>
                  <button type="button" aria-pressed={selected === item.id} className="admin-soft-cta" onClick={() => setSelected(item.id)}>
                    {selected === item.id ? tr("Ouvert ci-dessous", "مفتوح أدناه") : tr("Voir ses règles", "عرض قواعدها")}
                  </button>
                </li>
              ))}
            </ul>
            <Pager page={page} hasNext={sources.has_next} busy={loading} onPage={setPage} locale={locale} />
          </>
        ) : null}
      </section>
      {selected ? <BenefitPolicyScope key={selected} benefitVersionId={selected} locale={locale} /> : null}
    </div>
  );
}
function BenefitPolicyScope({ benefitVersionId, locale }: { benefitVersionId: string; locale: Locale }) {
  const tr = useCallback((fr: string, ar: string) => (locale === "ar" ? ar : fr), [locale]);
  const [context, setContext] = useState<BenefitAdmissionContext | null>(null),
    [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false),
    [revision, setRevision] = useState(0);
  const [boxSearch, setBoxSearch] = useState(""),
    [boxPage, setBoxPage] = useState(1),
    [boxes, setBoxes] = useState<z.infer<typeof boxesSchema> | null>(null),
    [selectedBoxes, setSelectedBoxes] = useState<Record<string, string>>({});
  const keys = useRef(new Map<string, string>()),
    sequence = useRef(0);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const request = ++sequence.current;
      setLoading(true);
      try {
        const value = await rpc("get_admin_benefit_admission_context_v1", { p_benefit_version_id: benefitVersionId, p_page: page }, contextSchema);
        if (!signal?.aborted && request === sequence.current && value.benefit_version_id === benefitVersionId) {
          setContext(value);
          setError("");
        }
      } catch (e) {
        if (!signal?.aborted && request === sequence.current) setError(benefitAdmissionError(e instanceof Error ? e.message : String(e), locale));
      } finally {
        if (!signal?.aborted && request === sequence.current) setLoading(false);
      }
    },
    [benefitVersionId, page, locale],
  );
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);
  useEffect(() => {
    let current = true;
    void rpc("list_admin_benefit_policy_boxes_v1", { p_search: boxSearch, p_page: boxPage }, boxesSchema)
      .then((value) => {
        if (current) setBoxes(value);
      })
      .catch((e) => {
        if (current) setError(benefitAdmissionError(e instanceof Error ? e.message : String(e), locale));
      });
    return () => {
      current = false;
    };
  }, [boxSearch, boxPage, locale]);
  async function mutate(event: FormEvent<HTMLFormElement>, policy?: BenefitAdmissionContext["policies"][number]) {
    event.preventDefault();
    if (busy || loading || !context || context.benefit_version_id !== benefitVersionId) return;
    setBusy(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    try {
      let name: string, args: Record<string, unknown>;
      if (policy) {
        if (form.get("reviewed") !== "yes") throw new Error("REVIEW_CONFIRMATION_REQUIRED");
        name = "decide_benefit_admission_policy_v1";
        args = {
          p_policy_id: policy.id,
          p_expected_content_hash: policy.content_hash,
          p_approve: form.get("decision") === "approve",
          p_reference: String(form.get("reference") ?? ""),
          p_reason: String(form.get("reason") ?? ""),
        };
      } else {
        name = "propose_benefit_admission_policy_v1";
        args = policyProposalArgs(context, form, Object.keys(selectedBoxes));
        const signature = JSON.stringify(args);
        if (!keys.current.has(signature)) keys.current.set(signature, crypto.randomUUID());
        args.p_idempotency_key = keys.current.get(signature);
      }
      await rpc(name, args, outcome);
      setNotice(tr("Enregistré. La règle s’applique une fois approuvée par une autre personne.", "تم الحفظ. تُطبق القاعدة بعد موافقة شخص آخر."));
      await load();
      setRevision((v) => v + 1);
    } catch (e) {
      setError(benefitAdmissionError(e instanceof Error ? e.message : String(e), locale));
    } finally {
      setBusy(false);
    }
  }
  if (!context) return <p role={error ? "alert" : "status"}>{error || tr("Chargement…", "جار التحميل…")}</p>;
  return (
    <section className="client-card client-stack" aria-labelledby="admission-rules">
      <WorkspaceHeading
        id="admission-rules"
        Icon={ShieldCheck}
        tone="mint"
        title={locale === "ar" ? context.name_ar : context.name_fr}
        detail={
          context.source.quota
            ? tr(`Limite prévue à la création : ${context.source.quota}.`, `الحد المقرر عند الإنشاء: ${context.source.quota}.`)
            : tr("Aucune limite prévue à la création.", "لا حد مقرر عند الإنشاء.")
        }
      />
      {error ? <p role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {context.source.fulfillment_mode === "AUTOMATED_PLATFORM" ? (
        <p role="alert">{benefitAdmissionError("BENEFIT_AUTOMATION_NOT_CONFIGURED", locale)}</p>
      ) : (
        <>
          <details className="ws-panel" open={context.policies.length === 0}>
            <summary>{context.policies.length ? tr("Proposer une nouvelle règle", "اقتراح قاعدة جديدة") : tr("Proposer la première règle", "اقتراح القاعدة الأولى")}</summary>
            <fieldset disabled={busy || loading} className="client-stack">
              <legend>{tr("Réservé aux clients qui ont une de ces Boxes (facultatif)", "مخصص للعملاء الذين يملكون أحد هذه الصناديق (اختياري)")}</legend>
              <label>
                {tr("Chercher une Box en vente", "البحث عن صندوق معروض")}
                <input
                  value={boxSearch}
                  maxLength={100}
                  onChange={(e) => {
                    setBoxSearch(e.target.value);
                    setBoxPage(1);
                  }}
                />
              </label>
              {boxes?.items.map((box) => (
                <label key={box.id} className="ws-check">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedBoxes[box.id])}
                    onChange={(e) =>
                      setSelectedBoxes((current) => {
                        const next = { ...current };
                        if (e.target.checked) next[box.id] = `${locale === "ar" ? box.name_ar : box.name_fr} · v${box.version}`;
                        else delete next[box.id];
                        return next;
                      })
                    }
                  />{" "}
                  {locale === "ar" ? box.name_ar : box.name_fr} · v{box.version}
                </label>
              ))}
              {boxes ? <Pager page={boxPage} hasNext={boxes.has_next} busy={busy} onPage={setBoxPage} locale={locale} /> : null}
              <ul>
                {Object.entries(selectedBoxes).map(([id, name]) => (
                  <li key={id}>
                    {name}{" "}
                    <button
                      type="button"
                      className="client-ghost-link"
                      onClick={() =>
                        setSelectedBoxes((current) => {
                          const next = { ...current };
                          delete next[id];
                          return next;
                        })
                      }
                    >
                      {tr("Retirer", "إزالة")}
                    </button>
                  </li>
                ))}
              </ul>
            </fieldset>
            <form key={`${context.source_hash}:${context.head_id ?? "initial"}`} onSubmit={mutate} className="grid gap-3">
              <BenefitPolicyFields locale={locale} declaredQuota={context.source.quota} />
              <ReviewFields locale={locale} />
              <button className="admin-primary-cta" disabled={busy || loading}>
                {tr("Envoyer pour approbation", "إرسال للموافقة")}
              </button>
            </form>
          </details>
        </>
      )}
      <h3>{tr("Règles de ce service", "قواعد هذه الخدمة")}</h3>
      {context.policies.length === 0 ? <p>{tr("Aucune règle : ce service ne peut pas encore être réservé.", "لا قاعدة: لا يمكن حجز هذه الخدمة بعد.")}</p> : null}
      <div className="ws-cards">
        {context.policies.map((policy) => (
          <article key={policy.id} className="client-card">
            <div className="ws-cards__head">
              <h4>
                {tr("Règle", "القاعدة")} {policy.version}
              </h4>
              <span className="client-status-chip" data-tone={policy.decision === "APPROVE" ? "mint" : policy.decision === "REJECT" ? "coral" : "peach"}>
                {policy.decision === "APPROVE" ? tr("Approuvée", "معتمدة") : policy.decision === "REJECT" ? tr("Refusée", "مرفوضة") : tr("À approuver", "بانتظار الموافقة")}
              </span>
            </div>
            <dl className="ws-lines">
              <div>
                <dt>{tr("Limite", "الحد")}</dt>
                <dd>{policy.quota_units ? `${policy.quota_units} · ${quotaScopeLabel(policy.quota_scope, locale)}` : tr("Aucune", "لا حد")}</dd>
              </div>
              <div>
                <dt>{tr("En même temps", "في الوقت نفسه")}</dt>
                <dd>{policy.capacity_units ?? tr("Sans limite", "بلا حد")}</dd>
              </div>
              <div>
                <dt>{tr("Pays", "البلدان")}</dt>
                <dd>{policy.allowed_country_codes.map((code) => new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code).join(", ") || tr("Tous", "الكل")}</dd>
              </div>
              <div>
                <dt>{tr("Du", "من")}</dt>
                <dd>{formatDateTimeCasablanca(policy.effective_from, locale)}</dd>
              </div>
              {policy.effective_until ? (
                <div>
                  <dt>{tr("Au", "إلى")}</dt>
                  <dd>{formatDateTimeCasablanca(policy.effective_until, locale)}</dd>
                </div>
              ) : null}
              <div>
                <dt>{tr("Dossier", "الملف")}</dt>
                <dd>{policy.reference}</dd>
              </div>
            </dl>
            <p>{policy.reason}</p>
            {policy.can_review ? (
              <form onSubmit={(event) => void mutate(event, policy)} className="grid gap-3 ws-review">
                <label>
                  {tr("Décision", "القرار")}
                  <select name="decision" required>
                    <option value="">—</option>
                    <option value="approve">{tr("Approuver", "الموافقة")}</option>
                    <option value="reject">{tr("Refuser", "الرفض")}</option>
                  </select>
                </label>
                <ReviewFields locale={locale} />
                <label>
                  <input name="reviewed" type="checkbox" value="yes" required /> {tr("J’ai vérifié les limites, les conditions et les dates.", "تحققت من الحدود والشروط والتواريخ.")}
                </label>
                <button className="client-ghost-link" disabled={busy || loading}>
                  {tr("Enregistrer la décision", "حفظ القرار")}
                </button>
              </form>
            ) : null}
          </article>
        ))}
      </div>
      <Pager page={page} hasNext={context.has_next} busy={busy || loading} onPage={setPage} locale={locale} />
      <LegacyBenefitAdmissions key={`${benefitVersionId}:${revision}`} benefitVersionId={benefitVersionId} locale={locale} />
    </section>
  );
}
export function quotaScopeLabel(scope: string, locale: Locale) {
  const values: Record<string, [string, string]> = {
    NONE: ["Aucune limite", "لا حد"],
    GLOBAL_VERSION: ["Pour tous les clients ensemble", "لجميع العملاء معاً"],
    ORGANIZATION_VERSION: ["Par client, une fois pour toutes", "لكل عميل، مرة واحدة"],
    ORGANIZATION_SUBSCRIPTION_PERIOD: ["Par client et par période d’abonnement payée", "لكل عميل ولكل فترة اشتراك مدفوعة"],
  };
  return values[scope]?.[locale === "ar" ? 1 : 0] ?? "—";
}
export function BenefitPolicyFields({ locale, declaredQuota }: { locale: Locale; declaredQuota: string | null }) {
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return (
    <>
      <label>
        {tr("Comment limiter ?", "كيف يُحدَّد الاستعمال؟")}
        <select name="quotaScope" required defaultValue="">
          <option value="">—</option>
          {["NONE", "GLOBAL_VERSION", "ORGANIZATION_VERSION", "ORGANIZATION_SUBSCRIPTION_PERIOD"].map((scope) => (
            <option key={scope} value={scope} disabled={scope === "NONE" && declaredQuota !== null}>
              {quotaScopeLabel(scope, locale)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {tr("Nombre maximum (vide si aucune limite)", "العدد الأقصى (فارغ إذا لا حد)")}
        <input name="quotaUnits" defaultValue={declaredQuota ?? ""} readOnly={declaredQuota !== null} inputMode="numeric" pattern="[1-9][0-9]*" />
      </label>
      <label>
        {tr("Réservations en même temps", "الحجوزات في الوقت نفسه")}
        <select name="capacityMode" required defaultValue="">
          <option value="">—</option>
          <option value="UNLIMITED">{tr("Sans limite", "بلا حد")}</option>
          <option value="GLOBAL_CONCURRENT_UNITS">{tr("Avec un maximum", "بحد أقصى")}</option>
        </select>
      </label>
      <label>
        {tr("Maximum en même temps (si limité)", "الحد الأقصى في الوقت نفسه (إن وُجد)")}
        <input name="capacityUnits" inputMode="numeric" pattern="[1-9][0-9]*" />
      </label>
      <label>
        {tr("Pays, en deux lettres : MA, FR (vide : tous)", "البلدان بحرفين: MA, FR (فارغ: الكل)")}
        <input name="countries" maxLength={200} />
      </label>
      <label>
        {tr("À partir du (heure GMT)", "ابتداء من (توقيت غرينتش)")}
        <input name="from" type="datetime-local" required />
      </label>
      <label>
        {tr("Jusqu’au (facultatif, heure GMT)", "إلى غاية (اختياري، توقيت غرينتش)")}
        <input name="until" type="datetime-local" />
      </label>
      <label>
        <input type="checkbox" name="humanEvidence" value="yes" required />{" "}
        {tr("Ce service est réalisé par une personne : elle rend compte, puis le client confirme la réception.", "ينجز هذه الخدمة شخص: يقدم تقريره ثم يؤكد العميل الاستلام.")}
      </label>
    </>
  );
}
const legacyProposal = z.object({ id: uuid, content_hash: hash, reason: z.string(), reference: z.string(), decision: z.enum(["APPROVE", "REJECT"]).nullable(), can_review: z.boolean() });
const legacyRows = z.object({
  items: z
    .array(
      z.object({
        redemption_id: uuid,
        organization_name: z.string(),
        units: z.string(),
        status: z.string(),
        created_at: z.string(),
        reservation_expires_at: z.string(),
        context: z.object({ redemption_hash: hash, admission: z.object({ admissible: z.boolean(), blocked_reason: z.string().nullable().optional(), policy_id: uuid.optional() }) }),
        already_admitted: z.boolean(),
      }),
    )
    .max(25),
  page: z.number(),
  total: z.number(),
  has_next: z.boolean(),
});
function LegacyBenefitAdmissions({ benefitVersionId, locale }: { benefitVersionId: string; locale: Locale }) {
  const [rows, setRows] = useState<z.infer<typeof legacyRows> | null>(null),
    [page, setPage] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0),
    [notice, setNotice] = useState("");
  const keys = useRef(new Map<string, string>());
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  useEffect(() => {
    let current = true;
    void rpc("get_admin_benefit_legacy_admissions_v1", { p_benefit_version_id: benefitVersionId, p_page: page }, legacyRows)
      .then((value) => {
        if (current) setRows(value);
      })
      .catch((e) => {
        if (current) setError(benefitAdmissionError(e instanceof Error ? e.message : String(e), locale));
      });
    return () => {
      current = false;
    };
  }, [benefitVersionId, page, revision, locale]);
  async function submit(event: FormEvent<HTMLFormElement>, row: z.infer<typeof legacyRows>["items"][number], proposal?: z.infer<typeof legacyProposal>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    const f = new FormData(event.currentTarget);
    try {
      if (f.get("reviewed") !== "yes") throw new Error("REVIEW_CONFIRMATION_REQUIRED");
      const args: Record<string, unknown> = proposal
        ? {
            p_proposal_id: proposal.id,
            p_expected_content_hash: proposal.content_hash,
            p_approve: f.get("decision") === "approve",
            p_reference: String(f.get("reference") ?? ""),
            p_reason: String(f.get("reason") ?? ""),
          }
        : {
            p_redemption_id: row.redemption_id,
            p_expected_redemption_hash: row.context.redemption_hash,
            p_expected_policy_id: row.context.admission.policy_id,
            p_reference: String(f.get("reference") ?? ""),
            p_reason: String(f.get("reason") ?? ""),
          };
      if (!proposal) {
        const signature = JSON.stringify(args);
        if (!keys.current.has(signature)) keys.current.set(signature, crypto.randomUUID());
        args.p_idempotency_key = keys.current.get(signature);
      }
      await rpc(proposal ? "decide_legacy_benefit_admission_v1" : "propose_legacy_benefit_admission_v1", args, outcome);
      setNotice(tr("Revue historique enregistrée. Aucun crédit supplémentaire n’a été réservé ni consommé.", "سجلت المراجعة التاريخية. لم تحجز أو تستهلك أرصدة إضافية."));
      setRevision((v) => v + 1);
    } catch (e) {
      setError(benefitAdmissionError(e instanceof Error ? e.message : String(e), locale));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="ws-panel">
      <summary>
        {tr("Anciennes réservations à régulariser", "حجوزات قديمة للتسوية")}
        {rows ? ` (${rows.total})` : ""}
      </summary>
      <p>{tr("Réservations faites avant la première règle. Une autre personne de la finance confirme chaque régularisation.", "حجوزات سبقت القاعدة الأولى. يؤكد شخص مالي آخر كل تسوية.")}</p>
      {error ? <p role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {rows?.items.map((row) => (
        <article key={row.redemption_id} className="ws-panel">
          <h4>
            {row.organization_name} · {row.units} {tr("unités", "وحدات")}
          </h4>
          <p>
            {workflowStatusLabel(row.status, locale)} · {tr("Création / échéance", "الإنشاء / الأجل")} : {formatDateTimeCasablanca(row.created_at, locale)} /{" "}
            {formatDateTimeCasablanca(row.reservation_expires_at, locale)}
          </p>
          {row.already_admitted ? (
            <p>{tr("Régularisation indépendante enregistrée ; les conditions d’origine sont conservées.", "سجلت التسوية المستقلة؛ الشروط الأصلية محفوظة.")}</p>
          ) : row.context.admission.admissible ? (
            <form onSubmit={(event) => void submit(event, row)} className="grid gap-2">
              <ReviewFields locale={locale} />
              <label>
                <input name="reviewed" type="checkbox" value="yes" required />{" "}
                {tr("J’ai examiné la réservation historique et sa délégation humaine sous la politique affichée.", "راجعت الحجز القديم وتفويضه البشري وفق السياسة المعروضة.")}
              </label>
              <button className="client-ghost-link" disabled={busy}>
                {tr("Proposer la régularisation ciblée", "اقتراح التسوية المستهدفة")}
              </button>
            </form>
          ) : (
            <p>{benefitAdmissionError(row.context.admission.blocked_reason ?? "POLICY_REQUIRED", locale)}</p>
          )}
          <LegacyHistory redemptionId={row.redemption_id} locale={locale} busy={busy} onReview={(event, proposal) => void submit(event, row, proposal)} />
        </article>
      ))}
      {rows && !rows.items.length ? <p>{tr("Aucune réservation historique à régulariser sur cette page.", "لا حجوزات قديمة لتسويتها في هذه الصفحة.")}</p> : null}
      {rows ? <Pager page={page} hasNext={rows.has_next} busy={busy} onPage={setPage} locale={locale} /> : null}
    </details>
  );
}

function LegacyHistory({
  redemptionId,
  locale,
  busy,
  onReview,
}: {
  redemptionId: string;
  locale: Locale;
  busy: boolean;
  onReview: (event: FormEvent<HTMLFormElement>, proposal: z.infer<typeof legacyProposal>) => void;
}) {
  const [opened, setOpened] = useState(false),
    [page, setPage] = useState(1),
    [rows, setRows] = useState<{ items: z.infer<typeof legacyProposal>[]; has_next: boolean } | null>(null),
    [error, setError] = useState("");
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  useEffect(() => {
    if (!opened) return;
    let current = true;
    void rpc("get_admin_benefit_legacy_history_v1", { p_redemption_id: redemptionId, p_page: page }, z.object({ items: z.array(legacyProposal).max(25), has_next: z.boolean() }))
      .then((value) => {
        if (current) setRows(value);
      })
      .catch((e) => {
        if (current) setError(benefitAdmissionError(e instanceof Error ? e.message : String(e), locale));
      });
    return () => {
      current = false;
    };
  }, [redemptionId, page, opened, locale]);
  return (
    <details
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary className="min-h-11 cursor-pointer">{tr("Historique et décisions de régularisation", "سجل التسوية وقراراتها")}</summary>
      {error ? <p role="alert">{error}</p> : null}
      {rows?.items.map((proposal) => (
        <div key={proposal.id} className="rounded border p-3">
          <p>
            {proposal.reason} · {proposal.reference}
          </p>
          <p>{proposal.decision ? workflowStatusLabel(proposal.decision, locale) : tr("En attente de revue indépendante", "في انتظار مراجعة مستقلة")}</p>
          {proposal.can_review ? (
            <form onSubmit={(event) => onReview(event, proposal)} className="grid gap-2">
              <label>
                {tr("Décision indépendante", "قرار مستقل")}
                <select name="decision" required defaultValue="" className="block min-h-11 rounded border p-2">
                  <option value="">—</option>
                  <option value="approve">{tr("Approuver", "الموافقة")}</option>
                  <option value="reject">{tr("Refuser", "الرفض")}</option>
                </select>
              </label>
              <ReviewFields locale={locale} />
              <label>
                <input name="reviewed" type="checkbox" value="yes" required /> {tr("Je confirme la revue indépendante de cette réservation exacte.", "أؤكد المراجعة المستقلة لهذا الحجز المحدد.")}
              </label>
              <button className="client-ghost-link" disabled={busy}>
                {tr("Enregistrer la décision", "تسجيل القرار")}
              </button>
            </form>
          ) : null}
        </div>
      ))}
      {rows ? <Pager page={page} hasNext={rows.has_next} busy={busy} onPage={setPage} locale={locale} /> : null}
    </details>
  );
}
