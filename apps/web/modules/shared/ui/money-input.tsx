"use client";

import { useState } from "react";
import { formatMoneyInput,parseMoneyInput } from "@/modules/shared/lib/money-input";

/** People type « 1250,50 » in dirhams; the server receives the exact minor units under `name`. */
export function MoneyInput({ id, name, defaultMinor, currency = "MAD", locale, required = true, describedBy, signed = false }: {
  id: string; name: string; defaultMinor?: string | undefined; currency?: string | undefined; locale: "fr" | "ar"; required?: boolean | undefined; describedBy?: string | undefined; /** A difference: « -500 » lowers a price. */ signed?: boolean | undefined;
}) {
  const [text, setText] = useState(() => (defaultMinor === undefined ? "" : formatMoneyInput(defaultMinor, currency).replace(/\.00$/u, "")));
  const parsed = text.trim() ? parseMoneyInput(text, currency) : null;
  const minor = parsed !== null && (signed || !parsed.startsWith("-")) ? parsed : null;
  const invalid = Boolean(text.trim()) && minor === null;
  return (
    <span className="ws-percent">
      <input
        id={id} type="text" inputMode="decimal" dir="ltr" required={required} value={text} aria-describedby={describedBy} aria-invalid={invalid || undefined}
        ref={(field) => { field?.setCustomValidity(invalid ? (locale === "ar" ? "اكتبوا مبلغاً مثل 1250,50" : "Écrivez un montant comme 1250,50") : ""); }}
        onChange={(event) => setText(event.currentTarget.value)}
      />
      <span dir="ltr">{currency}</span>
      <input type="hidden" name={name} value={minor ?? ""} />
    </span>
  );
}
