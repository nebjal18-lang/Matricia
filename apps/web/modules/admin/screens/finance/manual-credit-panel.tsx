"use client";
import { useCallback,useEffect,useRef,useState,type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { z } from "zod";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { getSupabaseBrowserClient } from "@/modules/shared/lib/supabase/client";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { manualCreditConsole,manualCreditRequest,manualCreditOutcome } from "./manual-credit-model";
import { loadManualCreditConsoleAction } from "./actions";
const text = (f: FormData, k: string) => String(f.get(k) ?? "");
function sourceTypeLabel(value: string, locale: Locale, tr: (fr: string, ar: string) => string) {
  return (
    ({ ADMIN_GRANT: tr("Geste commercial", "مبادرة تجارية"), BONUS: tr("Bonus", "مكافأة"), PROMOTION: tr("Promotion", "عرض ترويجي") } as Record<string, string>)[value] ??
    localizeStatus(value, locale)
  );
}
export function ManualCreditGrantPanel({ locale, wallets }: { locale: Locale; wallets: Array<{ wallet_id: string; organization_id: string; organization_name: string; wallet_type: string }> }) {
  const tr = useCallback((fr: string, ar: string) => (locale === "ar" ? ar : fr), [locale]),
    router = useRouter(),
    [data, setData] = useState<z.infer<typeof manualCreditConsole> | null>(null),
    [page, setPage] = useState(1),
    [status, setStatus] = useState("ALL"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const version = useRef(0),
    pending = useRef<{ fingerprint: string; key: string } | null>(null);
  const fetchConsole = useCallback(async () => {
    const result = await loadManualCreditConsoleAction({ page, status });
    if (result.status === "error") {
      if (result.reason === "MFA_REQUIRED" || result.reason === "FORBIDDEN") throw Error("MANUAL_CREDIT_FINANCE_AAL2_REQUIRED");
      throw Error(result.reason);
    }
    return result.value;
  }, [page, status]);
  useEffect(() => {
    const current = ++version.current;
    void fetchConsole()
      .then((v) => {
        if (current === version.current) {
          setData(v);
          setError("");
        }
      })
      .catch(() => {
        if (current === version.current) {
          setData(null);
          setError(tr("La console exige une habilitation Finance et une session MFA active.", "تتطلب اللوحة تفويض المالية وجلسة تحقق معزز نشطة."));
        }
      });
    return () => {
      version.current += 1;
    };
  }, [fetchConsole, tr]);
  function failure(message: string) {
    if (/CURRENT_AUTHORITIES|FINANCE|42501/u.test(message))
      return tr("Les habilitations Finance actuelles et la MFA des acteurs sont requises.", "تلزم صلاحيات المالية الحالية والتحقق المعزز للأطراف.");
    if (message.includes("STALE_")) return tr("La preuve affichée est périmée. Rechargez le dossier avant de décider.", "انتهت صلاحية الدليل المعروض. حدّث الملف قبل القرار.");
    if (message.includes("ENVIRONMENT")) return tr("L’environnement fiable de déploiement ne correspond pas à la demande.", "بيئة النشر الموثوقة لا تطابق الطلب.");
    if (message.includes("INDEPENDENT")) return tr("Une autre personne habilitée doit effectuer la revue.", "يجب أن يجري المراجعة شخص مخول آخر.");
    if (/EXPIRY|ORGANIZATION/u.test(message)) return tr("L’organisation doit être active et l’expiration future.", "يجب أن تكون المؤسسة نشطة والانتهاء في المستقبل.");
    return tr("Commande refusée. Vérifiez les termes et rechargez le dossier.", "رفض الأمر. تحقق من الشروط وحدّث الملف.");
  }
  async function run(name: string, args: Record<string, unknown>, idempotent = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const fp = JSON.stringify({ name, args });
      if (idempotent && pending.current?.fingerprint !== fp) pending.current = { fingerprint: fp, key: crypto.randomUUID() };
      const r = await getSupabaseBrowserClient().rpc(name, { ...args, ...(idempotent ? { p_idempotency_key: pending.current!.key } : {}) });
      if (r.error) throw Error(r.error.message);
      const result = manualCreditOutcome(r.data);
      setNotice(
        result.status === "EXECUTED"
          ? tr("Crédits réellement attribués, preuve de lot enregistrée.", "منحت الأرصدة فعليا وسجل دليل الدفعة.")
          : result.status === "APPROVED"
            ? tr("Demande approuvée. Une exécution explicite reste nécessaire.", "اعتمد الطلب. لا يزال التنفيذ الصريح مطلوبا.")
            : result.status === "REJECTED"
              ? tr("Demande refusée sans attribution.", "رفض الطلب دون منح.")
              : tr("Demande figée, en attente d’une autre personne habilitée.", "جمد الطلب بانتظار شخص مخول آخر."),
      );
      pending.current = null;
      setData(await fetchConsole());
      router.refresh();
    } catch (e) {
      setError(failure(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  }
  async function request(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const raw = text(f, "expiresAt"),
        date = new Date(raw);
      if (!Number.isFinite(date.getTime())) throw Error("EXPIRY");
      const args = manualCreditRequest(
        {
          walletId: text(f, "walletId"),
          sourceType: text(f, "sourceType"),
          quantity: text(f, "quantity"),
          expiresAt: date.toISOString(),
          sourceReference: text(f, "sourceReference"),
          reason: text(f, "reason"),
        },
        wallets.filter((w) => w.wallet_type === "CLIENT"),
      );
      await run("request_manual_credit_grant_v1", args, true);
    } catch {
      setError(tr("Choisissez un client, un nombre entier de crédits, une date à venir et une explication.", "اختر محفظة عميل وكمية صحيحة دقيقة وموعد انتهاء وسببا كاملا."));
    }
  }
  const label = (value: string) =>
    ({ PENDING_REVIEW: tr("À relire", "بانتظار المراجعة"), APPROVED: tr("Acceptée, à ajouter", "مقبول، يجب إضافته"), REJECTED: tr("Refusée", "مرفوض"), EXECUTED: tr("Crédits ajoutés", "أُضيفت الأرصدة") })[
      value
    ] ?? value;
  const tone = (value: string) => (value === "EXECUTED" ? "mint" : value === "REJECTED" ? "coral" : value === "APPROVED" ? "violet" : "peach");
  const clients = wallets.filter((wallet) => wallet.wallet_type === "CLIENT");
  return (
    <div className="client-stack" aria-busy={busy}>
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {data ? (
        <>
          {clients.length ? (
            <form onSubmit={(event) => void request(event)} className="ws-form">
              <WorkspaceField id="grant-wallet" label={tr("Client", "العميل")}>
                <select id="grant-wallet" name="walletId" required defaultValue={clients.length === 1 ? clients[0]!.wallet_id : ""}>
                  <option value="" disabled>{tr("Choisir", "اختاروا")}</option>
                  {clients.map((wallet) => <option key={wallet.wallet_id} value={wallet.wallet_id}>{wallet.organization_name}</option>)}
                </select>
              </WorkspaceField>
              <WorkspaceField id="grant-type" label={tr("Pourquoi ces crédits ?", "ما سبب هذه الأرصدة؟")}>
                <select id="grant-type" name="sourceType" required defaultValue="">
                  <option value="" disabled>{tr("Choisir", "اختاروا")}</option>
                  {["ADMIN_GRANT", "BONUS", "PROMOTION"].map((value) => <option key={value} value={value}>{sourceTypeLabel(value, locale, tr)}</option>)}
                </select>
              </WorkspaceField>
              <WorkspaceField id="grant-quantity" label={tr("Nombre de crédits", "عدد الأرصدة")}><input id="grant-quantity" name="quantity" type="text" required inputMode="numeric" pattern="[1-9][0-9]{0,18}" dir="ltr" /></WorkspaceField>
              <WorkspaceField id="grant-expiry" label={tr("À utiliser avant le", "تُستعمل قبل")}><input id="grant-expiry" name="expiresAt" type="datetime-local" required /></WorkspaceField>
              <WorkspaceField id="grant-reference" label={tr("Dossier ou échange lié", "الملف أو المراسلة")} hint={tr("Exemple : e-mail du 12 mars.", "مثال: بريد 12 مارس.")}><input id="grant-reference" name="sourceReference" type="text" required minLength={3} maxLength={500} aria-describedby="grant-reference-hint" /></WorkspaceField>
              <WorkspaceField id="grant-reason" label={tr("Explication pour la personne qui relit", "توضيح لمن يراجع")} hint={tr("10 caractères au moins.", "10 أحرف على الأقل.")} wide><textarea id="grant-reason" name="reason" required minLength={10} maxLength={2000} rows={3} aria-describedby="grant-reason-hint" /></WorkspaceField>
              <div className="ws-form__foot"><button type="submit" disabled={busy} className="admin-primary-cta">{tr("Demander l’ajout", "طلب الإضافة")}</button></div>
            </form>
          ) : null}
          <WorkspaceField id="grant-status" label={tr("Demandes à afficher", "الطلبات المعروضة")}>
            <select id="grant-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
              <option value="ALL">{tr("Toutes", "الكل")}</option>
              {["PENDING_REVIEW", "APPROVED", "REJECTED", "EXECUTED"].map((value) => <option key={value} value={value}>{label(value)}</option>)}
            </select>
          </WorkspaceField>
          {data.items.length === 0 ? <p role="status">{tr("Aucune demande.", "لا طلبات.")}</p> : (
            <ul className="ws-cards">
              {data.items.map((item) => (
                <li key={item.id} className="client-card">
                  <div className="ws-cards__head"><h3>{item.organization_name}</h3><span className="client-status-chip" data-tone={tone(item.status)}>{label(item.status)}</span></div>
                  <p className="ws-cards__price">{item.quantity} {tr("crédits", "رصيد")}</p>
                  <dl className="ws-lines">
                    <div><dt>{tr("Raison", "السبب")}</dt><dd>{sourceTypeLabel(item.source_type, locale, tr)}</dd></div>
                    <div><dt>{tr("À utiliser avant le", "تُستعمل قبل")}</dt><dd>{formatDateTimeCasablanca(item.expires_at, locale)}</dd></div>
                    <div><dt>{tr("Dossier lié", "الملف")}</dt><dd>{item.source_reference}</dd></div>
                    {item.review_reason ? <div><dt>{tr("Avis", "الرأي")}</dt><dd>{item.review_reason}</dd></div> : null}
                  </dl>
                  <p>{item.reason}</p>
                  {item.can_review ? (
                    <details className="ws-more"><summary>{tr("Décider", "اتخاذ القرار")}</summary>
                      <form className="ws-form" onSubmit={(event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        void run("review_manual_credit_grant_v1", {
                          p_request_id: item.id, p_expected_content_hash: item.content_hash, p_approve: text(form, "decision") === "APPROVE",
                          p_terms_confirmed: text(form, "confirmed") === "yes", p_approval_reference: text(form, "reference"), p_reason: text(form, "reason"),
                        });
                      }}>
                        <WorkspaceField id={`decision-${item.id}`} label={tr("Décision", "القرار")}>
                          <select id={`decision-${item.id}`} name="decision" required defaultValue=""><option value="" disabled>{tr("Choisir", "اختاروا")}</option><option value="APPROVE">{tr("Accepter", "قبول")}</option><option value="REJECT">{tr("Refuser", "رفض")}</option></select>
                        </WorkspaceField>
                        <WorkspaceField id={`reference-${item.id}`} label={tr("Référence du dossier", "مرجع الملف")} hint={tr("8 caractères au moins.", "8 أحرف على الأقل.")}><input id={`reference-${item.id}`} name="reference" type="text" required minLength={8} maxLength={500} aria-describedby={`reference-${item.id}-hint`} /></WorkspaceField>
                        <WorkspaceField id={`motive-${item.id}`} label={tr("Motif", "السبب")} hint={tr("10 caractères au moins.", "10 أحرف على الأقل.")} wide><textarea id={`motive-${item.id}`} name="reason" required minLength={10} maxLength={2000} rows={3} aria-describedby={`motive-${item.id}-hint`} /></WorkspaceField>
                        <label className="ws-check"><input name="confirmed" value="yes" type="checkbox" required /><span>{tr("J’ai vérifié le client, le nombre de crédits, la date et la raison.", "تحققت من العميل وعدد الأرصدة والتاريخ والسبب.")}</span></label>
                        <div className="ws-form__foot"><button type="submit" disabled={busy} className="admin-primary-cta">{tr("Enregistrer la décision", "حفظ القرار")}</button></div>
                      </form>
                    </details>
                  ) : null}
                  {item.can_execute ? (
                    <form className="ws-form" onSubmit={(event) => { event.preventDefault(); void run("execute_manual_credit_grant_v1", { p_request_id: item.id, p_expected_content_hash: item.content_hash, p_expected_review_proof_hash: item.review_proof_hash }, true); }}>
                      <label className="ws-check"><input type="checkbox" required /><span>{tr("J’ajoute exactement ces crédits.", "أضيف هذه الأرصدة بالضبط.")}</span></label>
                      <div className="ws-form__foot"><button type="submit" disabled={busy} className="admin-primary-cta">{tr("Ajouter les crédits", "إضافة الأرصدة")}</button></div>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {page > 1 || data.has_next ? (
            <nav className="workspace-pager" aria-label={tr("Pages des demandes", "صفحات الطلبات")}>
              <button type="button" className="client-ghost-link" disabled={page === 1 || busy} onClick={() => setPage((current) => current - 1)}>{tr("Précédent", "السابق")}</button>
              <p>{tr("Page", "صفحة")} <bdi>{page}</bdi></p>
              <button type="button" className="client-ghost-link" disabled={!data.has_next || busy} onClick={() => setPage((current) => current + 1)}>{tr("Suivant", "التالي")}</button>
            </nav>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
