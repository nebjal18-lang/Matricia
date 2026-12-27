"use client";
import { useActionState, useId, useState } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Label } from "@/modules/shared/ui/label";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { AdminProvider } from "@/modules/admin/data/providers/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { decideRestriction, type AdminProviderActionState } from "./actions";

const idle: AdminProviderActionState = { status: "idle" };
const selectClass = "min-h-11 w-full rounded-md border bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring";

const copy = {
  fr: {
    summary: "Restreindre ou lever une restriction",
    lead: "Décision humaine, motivée et appuyée par au moins une preuve. Elle est journalisée. La levée n’est jamais automatique.",
    action: "Décision",
    imposed: "Imposer la restriction",
    lifted: "Lever la restriction",
    type: "Type de restriction",
    types: { FINANCIAL: "Financière (impayé)", QUALITY: "Qualité", COMPLIANCE: "Conformité (dossier incomplet)", SUSPENSION: "Suspension", TERMINATION_REVIEW: "Revue de fin de relation" },
    reason: "Motif",
    evidence: "Preuves (une référence par ligne)",
    evidenceHint: "Exemple : référence de facture, numéro de dossier, identifiant de document.",
    rule: "Version de la règle appliquée",
    submit: "Enregistrer la décision",
    processing: "Enregistrement…",
    saved: "Décision enregistrée.",
    validation: "Vérifiez le motif, au moins une preuve et la version de règle.",
    forbidden: "Cette décision est réservée aux rôles de conformité et d’administration, avec authentification renforcée.",
    failed: "La décision n’a pas pu être enregistrée. Réessayez.",
  },
  ar: {
    summary: "فرض قيد أو رفعه",
    lead: "قرار بشري معلّل ومدعوم بدليل واحد على الأقل. يُسجَّل في سجل التدقيق. لا يتم رفع القيد آليا أبدا.",
    action: "القرار",
    imposed: "فرض القيد",
    lifted: "رفع القيد",
    type: "نوع القيد",
    types: { FINANCIAL: "مالي (مبلغ غير مسدد)", QUALITY: "الجودة", COMPLIANCE: "الامتثال (ملف ناقص)", SUSPENSION: "إيقاف", TERMINATION_REVIEW: "مراجعة إنهاء العلاقة" },
    reason: "السبب",
    evidence: "الأدلة (مرجع واحد في كل سطر)",
    evidenceHint: "مثال: مرجع فاتورة أو رقم ملف أو معرّف وثيقة.",
    rule: "نسخة القاعدة المطبّقة",
    submit: "تسجيل القرار",
    processing: "جارٍ التسجيل…",
    saved: "تم تسجيل القرار.",
    validation: "تحققوا من السبب ودليل واحد على الأقل ونسخة القاعدة.",
    forbidden: "هذا القرار مخصص لأدوار الامتثال والإدارة مع مصادقة معززة.",
    failed: "تعذر تسجيل القرار. أعيدوا المحاولة.",
  },
} as const;

export function RestrictionCard({ provider, locale, keyValue }: { provider: AdminProvider; locale: Locale; keyValue: string }) {
  const c = copy[locale === "ar" ? "ar" : "fr"];
  const prefix = useId();
  const [key, setKey] = useState(keyValue);
  const [state, action, pending] = useActionState(async (previous: AdminProviderActionState, data: FormData): Promise<AdminProviderActionState> => {
    let result: AdminProviderActionState;
    try {
      result = await decideRestriction(previous, data);
    } catch {
      return { status: "error", reason: "FAILED" };
    }
    if (result.status === "success") setKey(crypto.randomUUID());
    return result;
  }, idle);
  const message =
    state.status === "success" ? c.saved
    : state.status === "error" ? (state.reason === "VALIDATION" ? c.validation : state.reason === "FORBIDDEN" || state.reason === "MFA_REQUIRED" || state.reason === "UNAUTHENTICATED" ? c.forbidden : c.failed)
    : "";
  return (
    <details className="mt-3">
      <summary className="min-h-11 cursor-pointer rounded-md px-3 py-3 font-medium text-primary hover:bg-accent">{c.summary}</summary>
      <form action={action} className="mt-3 grid gap-4 border-t pt-4 sm:grid-cols-2">
        <p className="text-sm text-muted-foreground sm:col-span-2">{c.lead}</p>
        <input type="hidden" name="organizationId" value={provider.organizationId} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-action`}>{c.action}</Label>
          <select id={`${prefix}-action`} name="action" className={selectClass} required defaultValue="LIFTED">
            <option value="LIFTED">{c.lifted}</option>
            <option value="IMPOSED">{c.imposed}</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-type`}>{c.type}</Label>
          <select id={`${prefix}-type`} name="restrictionType" className={selectClass} required defaultValue="COMPLIANCE">
            {(Object.keys(c.types) as Array<keyof typeof c.types>).map((type) => (
              <option key={type} value={type}>{c.types[type]}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-rule`}>{c.rule}</Label>
          <Input id={`${prefix}-rule`} name="ruleVersion" required minLength={3} maxLength={80} defaultValue="RESTRICTION-REVIEW-1" dir="ltr" />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`${prefix}-reason`}>{c.reason}</Label>
          <Textarea id={`${prefix}-reason`} name="reason" required minLength={3} maxLength={2000} />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`${prefix}-evidence`}>{c.evidence}</Label>
          <Textarea id={`${prefix}-evidence`} name="evidenceRefs" required minLength={3} maxLength={4000} aria-describedby={`${prefix}-evidence-hint`} dir="ltr" />
          <p id={`${prefix}-evidence-hint`} className="text-xs text-muted-foreground">{c.evidenceHint}</p>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={pending} className="min-h-11">{pending ? c.processing : c.submit}</Button>
          <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className={state.status === "error" ? "mt-2 text-sm text-destructive" : "mt-2 text-sm"}>{message}</p>
        </div>
      </form>
    </details>
  );
}
