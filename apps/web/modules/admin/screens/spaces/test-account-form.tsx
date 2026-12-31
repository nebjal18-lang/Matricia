"use client";

import { useActionState, useId } from "react";
import { FlaskConical } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { setOrganizationTestAccount, type TestAccountState } from "./test-account-action";

const idle: TestAccountState = { status: "idle" };

const texts = {
  fr: {
    title: "Compte de test", lead: "Un compte coché est masqué des listes de pilotage. Son nom ne compte pas.",
    box: "Ceci est un compte de test", reason: "Motif du changement", save: "Enregistrer", saving: "Enregistrement…",
    marked: "Compte marqué comme compte de test.", unmarked: "Compte de nouveau visible dans les listes.",
    errors: { VALIDATION: "Indiquez un motif de 3 caractères au minimum.", UNAUTHENTICATED: "Reconnectez-vous puis réessayez.", FORBIDDEN: "Réservé à un administrateur Matricia avec double authentification.", FAILED: "Le changement n’a pas été enregistré. Réessayez." },
  },
  ar: {
    title: "حساب اختبار", lead: "الحساب المؤشَّر يُخفى من قوائم الإشراف. اسمه لا يؤثر.",
    box: "هذا حساب اختبار", reason: "سبب التغيير", save: "حفظ", saving: "جار الحفظ…",
    marked: "تم تأشير الحساب كحساب اختبار.", unmarked: "عاد الحساب ظاهرا في القوائم.",
    errors: { VALIDATION: "أدخلوا سببا من 3 أحرف على الأقل.", UNAUTHENTICATED: "أعيدوا تسجيل الدخول ثم حاولوا من جديد.", FORBIDDEN: "مخصص لمسؤول ماتريسيا بالمصادقة الثنائية.", FAILED: "لم يُحفظ التغيير. أعيدوا المحاولة." },
  },
} as const;

export function TestAccountForm({ locale, organizationId, isTestAccount, idempotencyKey }: {
  locale: Locale;
  organizationId: string;
  isTestAccount: boolean;
  idempotencyKey: string;
}) {
  const t = texts[locale];
  const titleId = useId();
  const reasonId = useId();
  const [state, action, pending] = useActionState(setOrganizationTestAccount, idle);
  const feedback = state.status === "success" ? (state.isTestAccount ? t.marked : t.unmarked) : state.status === "error" ? t.errors[state.reason] : "";
  return (
    <form action={action} className="client-card client-stack" aria-labelledby={titleId} data-test-account={isTestAccount ? "true" : "false"}>
      <WorkspaceHeading id={titleId} Icon={FlaskConical} tone="peach" title={t.title} detail={t.lead} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <label className="ws-check">
        <input key={String(isTestAccount)} type="checkbox" name="isTest" defaultChecked={isTestAccount} />
        {t.box}
      </label>
      <div className="ws-field">
        <label htmlFor={reasonId}>{t.reason}</label>
        <input id={reasonId} name="reason" required minLength={3} maxLength={500} />
      </div>
      <div className="ws-actions"><button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? t.saving : t.save}</button></div>
      <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">{feedback}</p>
    </form>
  );
}
