"use client";

import { useState } from "react";
import { codeFromName } from "@/modules/shared/lib/format/code-from-name";
import { WorkspaceField } from "./workspace-field";

/** French and Arabic names of a new record. Its internal code comes from the French name, nobody types it. */
export function NameFields({ id, locale, maxCodeLength = 64, values, onValues, hint }: {
  id: string; locale: "fr" | "ar"; maxCodeLength?: number | undefined; hint?: string | undefined;
  values?: { fr: string; ar: string } | undefined; onValues?: ((next: { fr: string; ar: string }) => void) | undefined;
}) {
  const [own, setOwn] = useState({ fr: "", ar: "" });
  const current = values ?? own, change = onValues ?? setOwn, ar = locale === "ar";
  const code = codeFromName(current.fr, maxCodeLength), tooShort = code.length < 3;
  return (
    <>
      <WorkspaceField id={`${id}-fr`} label={ar ? "الاسم بالفرنسية" : "Nom en français"} hint={hint}>
        <input
          id={`${id}-fr`} name="nameFr" type="text" required minLength={3} maxLength={160} value={current.fr} aria-describedby={hint ? `${id}-fr-hint` : undefined}
          onChange={(event) => change({ ...current, fr: event.target.value })}
          ref={(field) => { field?.setCustomValidity(current.fr && tooShort ? (ar ? "اكتبوا 3 حروف لاتينية على الأقل." : "Écrivez au moins 3 lettres latines.") : ""); }}
        />
      </WorkspaceField>
      <WorkspaceField id={`${id}-ar`} label={ar ? "الاسم بالعربية" : "Nom en arabe"}>
        <input id={`${id}-ar`} name="nameAr" type="text" dir="rtl" lang="ar" required minLength={2} maxLength={160} value={current.ar} onChange={(event) => change({ ...current, ar: event.target.value })} />
      </WorkspaceField>
      <input type="hidden" name="code" value={code} />
    </>
  );
}
