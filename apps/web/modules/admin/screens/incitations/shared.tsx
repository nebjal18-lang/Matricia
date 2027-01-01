"use client";

import { useState } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { codeFromName } from "@/modules/shared/lib/format/code-from-name";
import { errorReasonLabel } from "@/modules/shared/lib/format/readable";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import type { State } from "./actions";

export type Row = Record<string, unknown>;
export const idle = { status: "idle" } as State;
export const text = (value: unknown) => String(value ?? "");
export const words = (locale: Locale) => (fr: string, ar: string) => (locale === "ar" ? ar : fr);

export function CommandFields({ locale, idempotencyKey }: { locale: Locale; idempotencyKey: string }) {
  return <><input type="hidden" name="locale" value={locale} /><input type="hidden" name="idempotencyKey" value={idempotencyKey} /></>;
}

export function Feedback({ state, locale }: { state: State; locale: Locale }) {
  if (state.status === "idle") return null;
  return state.status === "error"
    ? <p role="alert" className="text-destructive">{errorReasonLabel(state.code, locale)}</p>
    : <p role="status">{words(locale)("Enregistré.", "تم الحفظ.")}</p>;
}

export { codeFromName };

/** Either a new version of something that exists, or a new name. */
export function NamedVersion({ locale, id, existing, choice, onChoice, createLabel }: {
  locale: Locale; id: string; existing: readonly { code: string; label: string }[]; choice: string; onChoice: (code: string) => void; createLabel: string;
}) {
  const t = words(locale), [name, setName] = useState("");
  const code = codeFromName(name), tooShort = code.length < 3;
  return (
    <>
      <WorkspaceField id={`${id}-choice`} label={t("Que voulez-vous faire ?", "ماذا تريدون أن تفعلوا؟")}>
        <select id={`${id}-choice`} value={choice} onChange={(event) => onChoice(event.target.value)}>
          <option value="">{createLabel}</option>
          {existing.map((item) => <option key={item.code} value={item.code}>{t("Nouvelle version : ", "نسخة جديدة: ")}{item.label}</option>)}
        </select>
      </WorkspaceField>
      {choice ? <input type="hidden" name="code" value={choice} /> : (
        <WorkspaceField id={`${id}-name`} label={t("Nom court", "اسم مختصر")} hint={t("En lettres latines, 3 au moins. Exemple : Bienvenue client.", "بحروف لاتينية، 3 على الأقل. مثال: Bienvenue client.")}>
          <input
            id={`${id}-name`} type="text" required maxLength={64} value={name} aria-describedby={`${id}-name-hint`} onChange={(event) => setName(event.target.value)}
            ref={(field) => { field?.setCustomValidity(name && tooShort ? t("Écrivez au moins 3 lettres latines.", "اكتبوا 3 حروف لاتينية على الأقل.") : ""); }}
          />
          <input type="hidden" name="code" value={code} />
        </WorkspaceField>
      )}
    </>
  );
}

export function Period({ locale, id }: { locale: Locale; id: string }) {
  const t = words(locale);
  return (
    <>
      <WorkspaceField id={`${id}-from`} label={t("Commence le", "تبدأ في")} hint={t("Heure du Maroc.", "بتوقيت المغرب.")}>
        <input id={`${id}-from`} name="from" type="datetime-local" required aria-describedby={`${id}-from-hint`} />
      </WorkspaceField>
      <WorkspaceField id={`${id}-until`} label={t("Se termine le", "تنتهي في")} hint={t("Laissez vide si elle n’a pas de fin.", "اتركوه فارغاً إن لم يكن لها نهاية.")}>
        <input id={`${id}-until`} name="until" type="datetime-local" aria-describedby={`${id}-until-hint`} />
      </WorkspaceField>
    </>
  );
}

export function Reason({ locale, id, name = "reason", label, min = 3 }: { locale: Locale; id: string; name?: string; label?: string; min?: number }) {
  const t = words(locale);
  return (
    <WorkspaceField wide id={id} label={label ?? t("Pourquoi ce changement ?", "لماذا هذا التغيير؟")} hint={t(`${min} caractères au moins. Cette phrase reste dans l’historique.`, `${min} أحرف على الأقل. تبقى هذه الجملة في السجل.`)}>
      <textarea id={id} name={name} required minLength={min} maxLength={500} rows={2} aria-describedby={`${id}-hint`} />
    </WorkspaceField>
  );
}
