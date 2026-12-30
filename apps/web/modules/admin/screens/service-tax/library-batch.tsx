"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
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
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pendingKey = useRef<{ payload: string; key: string } | null>(null);
  const name = (item: { name_fr: string; name_ar: string }) => (locale === "ar" ? item.name_ar : item.name_fr);

  const readableError = useCallback((message: string) => {
    if (message.includes("FOUR_EYES_REQUIRED")) return tr("Une autre personne habilitée doit approuver.", "يجب أن يوافق شخص مخول آخر.");
    if (message.includes("CHANGED")) return tr("La liste a changé. Relisez-la avant de décider.", "تغيرت القائمة. راجعها قبل القرار.");
    if (message.includes("RULE_REQUIRED") || message.includes("RULE_VALIDATION_REQUIRED")) return tr("Le taux de cette catégorie doit d’abord être validé dans « Fiscalité Maroc ».", "يجب أولا المصادقة على نسبة هذه الفئة في «الضرائب المغربية».");
    if (message.includes("AAL2_REQUIRED")) return tr("Accès réservé à la finance avec authentification renforcée.", "الدخول للمالية مع تحقق معزز.");
    return tr("La lecture ou l’enregistrement n’a pas pu aboutir. Actualisez la page.", "تعذرت القراءة أو الحفظ. حدّثوا الصفحة.");
  }, [tr]);

  const load = useCallback(async (selected: string) => {
    const result = await getSupabaseBrowserClient().rpc("get_library_service_tax_batch_v1", { p_library_id: selected || null });
    if (result.error) throw new Error(result.error.message);
    setBatch(batchSchema.parse(result.data));
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load(library)).catch((cause: unknown) => setError(readableError(String(cause))));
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
      return tr(`${proposed} service(s) proposé(s). Une autre personne doit approuver.`, `تم اقتراح ${proposed} خدمة. يجب أن يوافق شخص آخر.`);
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
      return tr(`${decided} décision(s) enregistrée(s).`, `تم تسجيل ${decided} قرار.`);
    });
  }

  const control = "block min-h-11 w-full rounded border p-2";
  const reason = (
    <label>
      {tr("Motif détaillé", "السبب المفصل")}
      <textarea name="reason" required minLength={10} maxLength={1000} className={control} />
    </label>
  );
  const decidable = batch?.pending.filter((item) => !item.mine) ?? [];

  return (
    <section className="client-card grid gap-4" dir={locale === "ar" ? "rtl" : "ltr"}>
      <h2 className="text-lg font-semibold">{tr("Classer toute une bibliothèque", "تصنيف مكتبة كاملة")}</h2>
      {error ? <p role="alert" className="rounded border p-3">{error}</p> : null}
      {notice ? <p role="status" className="rounded border p-3">{notice}</p> : null}
      <label>
        {tr("Bibliothèque", "المكتبة")}
        <select className={control} value={library} onChange={(event) => { setLibrary(event.target.value); setNotice(""); setError(""); pendingKey.current = null; }}>
          <option value="">{tr("Choisir une bibliothèque", "اختر مكتبة")}</option>
          {batch?.libraries.map((item) => <option key={item.id} value={item.id}>{name(item)} · {item.code}</option>)}
        </select>
      </label>
      {library && batch ? (
        <>
          <p>{tr("Services sans catégorie", "خدمات دون فئة")}: {batch.unclassified} · {tr("En attente de décision", "في انتظار القرار")}: {batch.pending.length}</p>
          {batch.unclassified > 0 ? (
            <form className="grid gap-3" onSubmit={propose}>
              <label>
                {tr("Catégorie fiscale", "الفئة الضريبية")}
                <select name="category" required defaultValue="" className={control}>
                  <option value="" disabled>{tr("Choisir explicitement", "اختر صراحة")}</option>
                  {batch.categories.map((item) => <option key={item.code} value={item.code}>{name(item)}</option>)}
                </select>
              </label>
              <label>
                {tr("Applicable à partir du", "ساري من")}
                <input name="from" type="date" required className={control} />
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input name="development" type="checkbox" value="yes" />
                {tr("Démonstration seulement, refusée en production", "للتجربة فقط، مرفوضة في الإنتاج")}
              </label>
              {reason}
              <button disabled={busy} className="min-h-11 rounded border p-2">{tr("Proposer pour tous ces services", "اقتراحها لكل هذه الخدمات")}</button>
            </form>
          ) : null}
          {batch.pending.length > 0 ? (
            <ul className="grid gap-1">
              {batch.pending.map((item) => (
                <li key={item.proposal_id}>
                  {name(item)} · <bdi>{item.service_code}</bdi> · {name(batch.categories.find((category) => category.code === item.category_code) ?? { name_fr: item.category_code, name_ar: item.category_code })}
                </li>
              ))}
            </ul>
          ) : null}
          {decidable.length > 0 ? (
            <form className="grid gap-3" onSubmit={decide}>
              <label>
                {tr("Décision pour les services listés", "القرار بشأن الخدمات المذكورة")}
                <select name="decision" required defaultValue="" className={control}>
                  <option value="" disabled>{tr("Choisir", "اختر")}</option>
                  <option value="approve">{tr("Approuver", "موافقة")}</option>
                  <option value="reject">{tr("Rejeter", "رفض")}</option>
                </select>
              </label>
              <label>
                {tr("Référence de la validation", "مرجع المصادقة")}
                <input name="reference" required minLength={3} maxLength={200} pattern="[A-Za-z0-9][A-Za-z0-9._:\/\-]{2,199}" className={control} />
              </label>
              {reason}
              <button disabled={busy} className="min-h-11 rounded border p-2">{tr(`Décider pour ${decidable.length} service(s)`, `اتخاذ القرار لـ${decidable.length} خدمة`)}</button>
            </form>
          ) : batch.pending.length > 0 ? (
            <p>{tr("Vos propositions attendent une autre personne habilitée.", "اقتراحاتك تنتظر شخصا مخولا آخر.")}</p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
