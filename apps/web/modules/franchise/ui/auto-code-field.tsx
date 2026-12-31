"use client";

import { useEffect,useRef,useState } from "react";
import { codeFromName } from "@/modules/franchise/data/labels/code-from-name";

/**
 * A technical code nobody has to invent. It follows the name typed in the same form until someone writes their own;
 * it stays folded because only an update of an existing element needs it.
 */
export function AutoCodeField({ locale, name, nameField, label, hint }: { locale: "fr" | "ar"; name: string; nameField: string; label: string; hint?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const own = useRef(false);
  const [code, setCode] = useState("");
  useEffect(() => {
    const source = input.current?.form?.elements.namedItem(nameField);
    if (!(source instanceof HTMLInputElement)) return;
    const follow = () => {
      if (!own.current) setCode(codeFromName(source.value));
    };
    source.addEventListener("input", follow);
    return () => source.removeEventListener("input", follow);
  }, [nameField]);
  return (
    <details className="ws-more ws-form__wide">
      <summary>{locale === "ar" ? "الرمز (يُملأ تلقائياً)" : "Code (rempli automatiquement)"}</summary>
      <label className="ws-field">
        <span>{label}</span>
        <input
          ref={input}
          name={name}
          required
          value={code}
          onChange={(event) => {
            own.current = event.target.value !== "";
            setCode(event.target.value);
          }}
          pattern="[A-Z][A-Z0-9_.\-]{1,119}"
          dir="ltr"
        />
        {hint ? <small>{hint}</small> : null}
      </label>
    </details>
  );
}
