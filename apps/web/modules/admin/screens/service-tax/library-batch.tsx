"use client";

import { accord } from "@/modules/shared/lib/format/accord";
import { Hourglass,LibraryBig,Tags } from "lucide-react";
import { withoutAdminLabContent } from "@/modules/admin/data/spaces/selectable-organizations";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { useCallback,useEffect,useMemo,useRef,useState,type FormEvent } from "react";
import { z } from "zod";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseBrowserClient } from "@/modules/shared/lib/supabase/client";

const named = { name_fr: z.string(), name_ar: z.string() };
const batchSchema = z.object({
  libraries: z.array(z.object({ id: z.string().uuid(), code: z.string(), ...named })),
  categories: z.array(z.object({ code: z.string(), ...named })),
  unclassified: z.number(),
  pending: z.array(z.object({ proposal_id: z.string().uuid(), service_code: z.string(), category_code: z.string(), mine: z.boolean(), ...named })),
  digest: z.string(),
});
type Batch = z.infer<typeof batchSchema>;

/** Classer toute une bibliothèque : une personne propose, une autre approuve la liste affichée. */
export function ServiceTaxLibraryBatch({ locale }: { locale: Locale }) {
  const tr = useCallback((fr: string, ar: string) => (locale === "ar" ? ar : fr), [locale]);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [library, setLibrary] = useState("");
  const [notice, setNotice] = useState("");
  const [counts, setCounts] = useState<Record<string, { unclassified: number; pending: number }>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pendingKey = useRef<{ payload: string; key: string } | null>(null);
  const name = (item: { name_fr: string; name_ar: string }) => (locale === "ar" ? item.name_ar : item.name_fr);

  const readableError = useCallback(
    (message: string) => {
      if (message.includes("FOUR_EYES_REQUIRED")) return tr("Une autre personne habilitée doit approuver.", "يجب أن يوافق شخص مخول آخر.");
      if (message.includes("CHANGED")) return tr("La liste a changé. Relisez-la avant de décider.", "تغيرت القائمة. راجعها قبل القرار.");
      if (message.includes("RULE_REQUIRED") || message.includes("RULE_VALIDATION_REQUIRED"))
        return tr("Le taux de cette catégorie doit d’abord être validé dans « Fiscalité Maroc ».", "يجب أولا المصادقة على نسبة هذه الفئة في «الضرائب المغربية».");
      if (message.includes("AAL2_REQUIRED")) return tr("Accès réservé à la finance avec authentification renforcée.", "الدخول للمالية مع تحقق معزز.");
      return tr("La lecture ou l’enregistrement n’a pas pu aboutir. Actualisez la page.", "تعذرت القراءة أو الحفظ. حدّثوا الصفحة.");
    },
    [tr],
  );

  const load = useCallback(async (selected: string) => {
    const result = await getSupabaseBrowserClient().rpc("get_library_service_tax_batch_v1", { p_library_id: selected || null });
    if (result.error) throw new Error(result.error.message);
    setBatch(batchSchema.parse(result.data));
  }, []);

  const libraries = useMemo(() => withoutAdminLabContent(batch?.libraries ?? [], (item) => [item.name_fr, item.code]), [batch]);
  const libraryKeys = libraries.map((item) => item.id).join(",");
  // What is left in each library, read again after every decision.
  useEffect(() => {
    if (!libraryKeys) return;
    let active = true;
    void Promise.all(
      libraryKeys.split(",").map(async (id) => {
        const result = await getSupabaseBrowserClient().rpc("get_library_service_tax_batch_v1", { p_library_id: id });
        const parsed = batchSchema.safeParse(result.data);
        return parsed.success ? ([id, { unclassified: parsed.data.unclassified, pending: parsed.data.pending.length }] as const) : null;
      }),
    ).then((rows) => {
      if (active) setCounts(Object.fromEntries(rows.filter((row) => row !== null)));
    });
    return () => {
      active = false;
    };
  }, [libraryKeys, notice]);

  useEffect(() => {
    void Promise.resolve()
      .then(() => load(library))
      .catch((cause: unknown) => setError(readableError(String(cause))));
  }, [library, load, readableError]);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setNotice(await action());
      await load(library);
    } catch (cause) {
      setError(readableError(cause instanceof Error ? cause.message : String(cause)));
    } finally {
      setBusy(false);
    }
  }

  function propose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const args = {
      p_library_id: library,
      p_category_code: String(form.get("category") ?? ""),
      p_valid_from: String(form.get("from") ?? ""),
      p_development_only: form.get("development") === "yes",
      p_reason: String(form.get("reason") ?? ""),
    };
    const payload = JSON.stringify(args);
    if (pendingKey.current?.payload !== payload) pendingKey.current = { payload, key: crypto.randomUUID() };
    void run(async () => {
      const result = await getSupabaseBrowserClient().rpc("propose_library_service_tax_category_v1", { ...args, p_idempotency_key: pendingKey.current!.key });
      if (result.error) throw new Error(result.error.message);
      const { proposed } = z.object({ proposed: z.number() }).parse(result.data);
      return tr(accord(`${proposed} service(s) proposé(s). Une autre personne doit approuver.`), `تم اقتراح ${proposed} خدمة. يجب أن يوافق شخص آخر.`);
    });
  }

  function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const result = await getSupabaseBrowserClient().rpc("decide_library_service_tax_category_v1", {
        p_library_id: library,
        p_expected_digest: batch!.digest,
        p_approve: form.get("decision") === "approve",
        p_approval_reference: String(form.get("reference") ?? ""),
        p_reason: String(form.get("reason") ?? ""),
      });
      if (result.error) throw new Error(result.error.message);
      const { decided } = z.object({ decided: z.number() }).parse(result.data);
      return tr(accord(`${decided} décision(s) enregistrée(s).`), `تم تسجيل ${decided} قرار.`);
    });
  }

    const reason = (
    <label>
      {tr("Motif détaillé", "السبب المفصل")}
      <textarea name="reason" required minLength={10} maxLength={1000} />
    </label>
  );
  const decidable = batch?.pending.filter((item) => !item.mine) ?? [];

  const totals = Object.values(counts);
  return (
    <>
      <WorkspaceFigures
        title={tr("Chiffres clés", "الأرقام الأساسية")}
        items={[
          { id: "todo", label: tr("Services à classer", "خدمات للتصنيف"), value: totals.length ? totals.reduce((sum, item) => sum + item.unclassified, 0) : "…", tone: "coral", Icon: Tags },
          { id: "waiting", label: tr("Classements à décider", "تصنيفات للبت"), value: totals.length ? totals.reduce((sum, item) => sum + item.pending, 0) : "…", tone: "peach", Icon: Hourglass },
          { id: "libraries", label: tr("Bibliothèques", "المكتبات"), value: batch ? libraries.length : "…", tone: "violet", Icon: LibraryBig },
        ]}
      />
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
      <section className="client-card" aria-labelledby="tax-libraries">
        <WorkspaceHeading id="tax-libraries" Icon={LibraryBig} title={tr("Classer une bibliothèque entière", "تصنيف مكتبة كاملة")} detail={tr("Le plus rapide : une seule catégorie pour tous ses services. Une autre personne approuve.", "الأسرع: فئة واحدة لكل خدماتها. ويوافق شخص آخر.")} />
        <ul className="ws-cards">
          {libraries.map((item) => {
            const count = counts[item.id], open = library === item.id;
            return (
              <li key={item.id}>
                <div className="ws-cards__head">
                  <h3>{name(item)}</h3>
                  {count ? (
                    <span className="client-status-chip" data-tone={count.pending ? "peach" : count.unclassified ? "coral" : "mint"}>
                      {count.pending ? tr("À décider", "للبت") : count.unclassified ? tr("À classer", "للتصنيف") : tr("Tout est classé", "كل شيء مصنف")}
                    </span>
                  ) : null}
                </div>
                <dl className="ws-lines">
                  <div>
                    <dt>{tr("Services à classer", "خدمات للتصنيف")}</dt>
                    <dd>{count ? count.unclassified : "…"}</dd>
                  </div>
                  <div>
                    <dt>{tr("En attente de décision", "في انتظار القرار")}</dt>
                    <dd>{count ? count.pending : "…"}</dd>
                  </div>
                </dl>
                {count && count.pending + count.unclassified === 0 ? null : (
                  <button
                    type="button"
                    className={open ? "admin-soft-cta justify-self-start" : "admin-primary-cta justify-self-start"}
                    aria-expanded={open}
                    aria-controls="tax-library-panel"
                    onClick={() => {
                      setLibrary(open ? "" : item.id);
                      setNotice("");
                      setError("");
                      pendingKey.current = null;
                    }}
                  >
                    {open ? tr("Fermer", "إغلاق") : count?.pending ? tr("Décider", "اتخاذ القرار") : tr("Classer", "تصنيف")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <div id="tax-library-panel">
      {library && batch ? (
        <section className="client-card client-stack" aria-label={tr("Bibliothèque choisie", "المكتبة المختارة")}>
          <h2>{name(libraries.find((item) => item.id === library) ?? { name_fr: "", name_ar: "" })}</h2>
          {batch.unclassified > 0 ? (
            <form className="ws-form" onSubmit={propose}>
              <label>
                {tr("Catégorie fiscale", "الفئة الضريبية")}
                <select name="category" required defaultValue="">
                  <option value="" disabled>
                    {tr("Choisir explicitement", "اختر صراحة")}
                  </option>
                  {batch.categories.map((item) => (
                    <option key={item.code} value={item.code}>
                      {name(item)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {tr("Applicable à partir du", "ساري من")}
                <input name="from" type="date" required />
              </label>
              <label className="ws-check">
                <input name="development" type="checkbox" value="yes" />
                {tr("Démonstration seulement, refusée en production", "للتجربة فقط، مرفوضة في الإنتاج")}
              </label>
              {reason}
              <button disabled={busy} className="admin-primary-cta justify-self-start">
                {tr("Proposer pour tous ces services", "اقتراحها لكل هذه الخدمات")}
              </button>
            </form>
          ) : null}
          {batch.pending.length > 0 ? (
            <ul className="ws-steps">
              {batch.pending.map((item) => (
                <li key={item.proposal_id}>
                  {name(item)} ·{" "}
                  {name(batch.categories.find((category) => category.code === item.category_code) ?? { name_fr: item.category_code, name_ar: item.category_code })}
                </li>
              ))}
            </ul>
          ) : null}
          {decidable.length > 0 ? (
            <form className="ws-form" onSubmit={decide}>
              <label>
                {tr("Décision pour les services listés", "القرار بشأن الخدمات المذكورة")}
                <select name="decision" required defaultValue="">
                  <option value="" disabled>
                    {tr("Choisir", "اختر")}
                  </option>
                  <option value="approve">{tr("Approuver", "موافقة")}</option>
                  <option value="reject">{tr("Rejeter", "رفض")}</option>
                </select>
              </label>
              <label>
                {tr("Référence de la validation", "مرجع المصادقة")}
                <input name="reference" required minLength={3} maxLength={200} pattern="[A-Za-z0-9][A-Za-z0-9._:\/\-]{2,199}" />
              </label>
              {reason}
              <button disabled={busy} className="admin-primary-cta justify-self-start">
                {tr(accord(`Décider pour ${decidable.length} service(s)`), `اتخاذ القرار لـ${decidable.length} خدمة`)}
              </button>
            </form>
          ) : batch.pending.length > 0 ? (
            <p>{tr("Vos propositions attendent une autre personne habilitée.", "اقتراحاتك تنتظر شخصا مخولا آخر.")}</p>
          ) : null}
        </section>
      ) : null}
      </div>
    </>
  );
}
