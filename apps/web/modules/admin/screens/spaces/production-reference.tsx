"use client";

import { useId } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { useLiveSite } from "@/modules/admin/ui/admin-environment";

/** The approval number of a change made on the live site. Elsewhere the server never asks for it, so nothing is shown. */
export function ProductionReference({ locale, value, onChange }: { locale: Locale; value?: string; onChange?: (value: string) => void }) {
  const id = useId();
  if (!useLiveSite()) return null;
  const ar = locale === "ar";
  return (
    <div className="admin-production-reference">
      <label htmlFor={id}>{ar ? "رقم الموافقة على التغيير" : "Numéro d’accord du changement"}</label>
      <input
        id={id} name="productionAuthorizationReference" minLength={8} maxLength={500} autoComplete="off" aria-describedby={`${id}-help`}
        {...(onChange ? { value: value ?? "", onChange: (event) => onChange(event.target.value) } : {})}
      />
      <small id={`${id}-help`}>{ar ? "يُطلب فقط على الموقع المباشر: رقم القرار الذي يسمح بهذا التغيير." : "Demandé seulement sur le site en ligne : le numéro de la décision qui autorise ce changement."}</small>
    </div>
  );
}
