"use client";
import { useActionState, useId } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Label } from "@/modules/shared/ui/label";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminProviderReviewSla } from "@/modules/admin/data/providers/model";
import { setProviderReviewSla, type AdminProviderActionState } from "./actions";

const idle: AdminProviderActionState = { status: "idle" };
const copy = {
  fr: {
    title: "Délai de revue annoncé",
    intro: "Jours ouvrés du lundi au vendredi, fuseau Africa/Casablanca. Une nouvelle version s'applique à tous les dossiers en revue ; les versions précédentes sont conservées.",
    current: (version: number | undefined) => (version ? `Version en vigueur : ${version}.` : "Version en vigueur inconnue."),
    days: "Jours ouvrés (1 à 30)",
    warning: "Seuil d'échéance proche, en % du délai (50 à 95)",
    holidays: "Jours fériés (une date AAAA-MM-JJ par ligne)",
    holidaysHint: "Saisissez les fêtes nationales et religieuses de l'année : elles ne comptent pas comme jours ouvrés.",
    reason: "Motif du changement (3 caractères au moins)",
    submit: "Enregistrer une nouvelle version",
    pending: "Enregistrement…",
    success: (outcome: string) => (outcome === "PROVIDER_REVIEW_SLA_REPLAYED" ? "Cette version existe déjà : rien n'a été ajouté." : "Nouvelle version enregistrée."),
    errors: { VALIDATION: "Valeurs invalides : vérifiez les jours, le seuil, les dates et le motif.", UNAUTHENTICATED: "Session expirée : reconnectez-vous.", FORBIDDEN: "Seuls les administrateurs peuvent changer ce délai.", MFA_REQUIRED: "Double authentification requise.", CONFLICT: "Le délai a changé entre-temps : rechargez la page.", FAILED: "Enregistrement impossible pour le moment." },
  },
  ar: {
    title: "أجل المراجعة المعلن",
    intro: "أيام عمل من الاثنين إلى الجمعة بتوقيت Africa/Casablanca. تُطبَّق النسخة الجديدة على كل الملفات قيد المراجعة وتبقى النسخ السابقة محفوظة.",
    current: (version: number | undefined) => (version ? `النسخة السارية: ${version}.` : "النسخة السارية غير معروفة."),
    days: "أيام العمل (من 1 إلى 30)",
    warning: "عتبة اقتراب الأجل بنسبة من الأجل (من 50 إلى 95)",
    holidays: "العطل الرسمية (تاريخ بصيغة السنة-الشهر-اليوم في كل سطر)",
    holidaysHint: "أدخلوا الأعياد الوطنية والدينية لهذه السنة: لا تُحتسب أيام عمل.",
    reason: "سبب التغيير (3 أحرف على الأقل)",
    submit: "تسجيل نسخة جديدة",
    pending: "جارٍ التسجيل…",
    success: (outcome: string) => (outcome === "PROVIDER_REVIEW_SLA_REPLAYED" ? "هذه النسخة موجودة مسبقاً: لم تُضَف أي نسخة." : "تم تسجيل نسخة جديدة."),
    errors: { VALIDATION: "قيم غير صالحة: تحققوا من الأيام والعتبة والتواريخ والسبب.", UNAUTHENTICATED: "انتهت الجلسة: أعيدوا تسجيل الدخول.", FORBIDDEN: "المسؤولون وحدهم يغيّرون هذا الأجل.", MFA_REQUIRED: "المصادقة الثنائية مطلوبة.", CONFLICT: "تغيّر الأجل في الأثناء: أعيدوا تحميل الصفحة.", FAILED: "تعذّر التسجيل حالياً." },
  },
} as const;

export function ReviewSlaForm({ locale, sla }: { locale: Locale; sla: AdminProviderReviewSla | null }) {
  const t = copy[locale === "ar" ? "ar" : "fr"];
  const prefix = useId();
  const [state, action, pending] = useActionState(setProviderReviewSla, idle);
  return (
    <details className="mt-3 admin-panel p-4" data-review-sla-form>
      <summary className="cursor-pointer font-medium">{t.title}</summary>
      <form action={action} className="mt-4 grid gap-4 md:max-w-xl">
        <p className="text-sm text-muted-foreground">{t.intro} {t.current(sla?.version)}</p>
        <div className="space-y-2"><Label htmlFor={`${prefix}-days`}>{t.days}</Label><Input id={`${prefix}-days`} name="businessDays" type="number" min={1} max={30} step={1} required defaultValue={sla?.businessDays ?? 2} /></div>
        <div className="space-y-2"><Label htmlFor={`${prefix}-warning`}>{t.warning}</Label><Input id={`${prefix}-warning`} name="warningPercent" type="number" min={50} max={95} step={1} required defaultValue={sla?.warningPercent ?? 75} /></div>
        <div className="space-y-2"><Label htmlFor={`${prefix}-holidays`}>{t.holidays}</Label><Textarea id={`${prefix}-holidays`} name="holidays" rows={5} dir="ltr" defaultValue={(sla?.holidays ?? []).join("\n")} aria-describedby={`${prefix}-holidays-hint`} /><p id={`${prefix}-holidays-hint`} className="text-xs text-muted-foreground">{t.holidaysHint}</p></div>
        <div className="space-y-2"><Label htmlFor={`${prefix}-reason`}>{t.reason}</Label><Textarea id={`${prefix}-reason`} name="reason" rows={2} required minLength={3} maxLength={1000} /></div>
        <div><Button type="submit" disabled={pending}>{pending ? t.pending : t.submit}</Button></div>
        {state.status === "success" ? <p role="status" className="text-sm">{t.success(state.outcome)}</p> : null}
        {state.status === "error" ? <p role="alert" className="text-sm text-destructive">{t.errors[state.reason as keyof typeof t.errors] ?? t.errors.FAILED}</p> : null}
      </form>
    </details>
  );
}
