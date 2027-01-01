"use client";

import { useState } from "react";
import { basisPointsToPercent,percentToBasisPoints } from "@/modules/shared/lib/format/percent";

/** People type « 80 % »; the server receives the exact basis points under `name`. */
export function PercentInput({ id, name, basisPoints, locale, className, describedBy, onBasisPointsChange }: {
  id: string; name: string; basisPoints: number; locale: "fr" | "ar"; className?: string | undefined; describedBy?: string | undefined;
  onBasisPointsChange?: (points: number) => void;
}) {
  const [text, setText] = useState(() => basisPointsToPercent(basisPoints));
  const points = percentToBasisPoints(text);
  return (
    <span className="ws-percent">
      <input
        id={id} type="text" inputMode="decimal" dir="ltr" required value={text} className={className} aria-describedby={describedBy}
        aria-invalid={points === null || undefined}
        ref={(field) => { field?.setCustomValidity(points === null ? (locale === "ar" ? "أدخلوا نسبة بين 0 و100" : "Saisissez un pourcentage entre 0 et 100") : ""); }}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setText(next);
          const parsed = percentToBasisPoints(next);
          if (parsed !== null) onBasisPointsChange?.(parsed);
        }}
      />
      <span aria-hidden>%</span>
      <input type="hidden" name={name} value={points ?? ""} />
    </span>
  );
}
