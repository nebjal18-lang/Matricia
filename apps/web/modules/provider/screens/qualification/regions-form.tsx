"use client";
import { useActionState,useEffect,useId,useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/modules/shared/ui/button";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { Textarea } from "@/modules/shared/ui/textarea";
import { plural } from "@/modules/shared/lib/format/plural";
import { moroccoRegions } from "@/modules/shared/lib/geo/morocco-regions";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { declareProviderRegions,type ProviderActionState } from "./actions";
import type { ProviderMessages } from "./messages";

const idle: ProviderActionState = { status: "idle" };

export function RegionsForm({
  organizationId,
  locale,
  messages,
  current,
  idempotencyKey,
}: {
  organizationId: string;
  locale: Locale;
  messages: ProviderMessages;
  current: readonly string[];
  idempotencyKey: string;
}) {
  const router = useRouter();
  const prefix = useId();
  const [state, action, pending] = useActionState(declareProviderRegions, idle);
  const [key, setKey] = useState(idempotencyKey);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(current));

  useEffect(() => {
    if (pending || state.status !== "success") return;
    const timer = window.setTimeout(() => {
      setKey(crypto.randomUUID());
      router.refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pending, router, state.status]);

  const toggle = (code: string, checked: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked) next.add(code);
      else next.delete(code);
      return next;
    });

  const feedback =
    state.status === "success"
      ? messages.success
      : state.status === "error"
        ? state.reason === "VALIDATION"
          ? messages.validation
          : state.reason === "FORBIDDEN"
            ? messages.forbidden
            : state.reason === "CONFLICT"
              ? messages.conflict
              : messages.failed
        : "";

  return (
    <section id="zones" aria-labelledby={`${prefix}-title`} className="client-stack">
      <h2 id={`${prefix}-title`} className="sr-only">
        {messages.regions}
      </h2>
      <p className="client-access-note">{messages.regionsHelp}</p>
      {current.length === 0 ? (
        <p role="status" className="client-access-note" data-tone="coral">
          {messages.regionsEmpty}
        </p>
      ) : null}
      <form action={action} className="ws-form">
        <input type="hidden" name="organizationId" value={organizationId} />
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <fieldset className="ws-form__wide">
          <legend>{messages.regionsLegend}</legend>
          <div className="ws-actions">
            <button type="button" className="client-ghost-link" onClick={() => setSelected(new Set(moroccoRegions.map((region) => region.code)))}>
              {locale === "ar" ? "كل المغرب" : "Tout le Maroc"}
            </button>
            <button type="button" className="client-ghost-link" disabled={selected.size === 0} onClick={() => setSelected(new Set())}>
              {locale === "ar" ? "إلغاء التحديد" : "Tout décocher"}
            </button>
          </div>
          <div className="ws-check-grid">
            {moroccoRegions.map((region) => (
              <label key={region.code} className="ws-check">
                <input type="checkbox" name="regionCodes" value={region.code} checked={selected.has(region.code)} onChange={(event) => toggle(region.code, event.target.checked)} />
                <span>{locale === "ar" ? region.nameAr : region.nameFr}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <WorkspaceField id={`${prefix}-reason`} label={`${messages.regionsReason} (${locale === "ar" ? "اختياري" : "facultatif"})`} wide>
          <Textarea id={`${prefix}-reason`} name="reason" maxLength={500} rows={2} placeholder={locale === "ar" ? "مثال: فتح فرع جديد في الرباط" : "Ex. : ouverture d’une agence à Rabat"} />
        </WorkspaceField>
        <div className="ws-form__foot">
          <p aria-live="polite">
            {selected.size === 0
              ? locale === "ar"
                ? "اختاروا جهة واحدة على الأقل للحفظ."
                : "Cochez au moins une région pour enregistrer."
              : plural(selected.size, locale, { one: "{n} région sélectionnée", other: "{n} régions sélectionnées" }, { one: "جهة واحدة مختارة", two: "جهتان مختارتان", few: "{n} جهات مختارة", other: "{n} جهة مختارة" })}
          </p>
          <Button disabled={pending || selected.size === 0} className="min-h-11">
            {pending ? messages.pending : messages.saveRegions}
          </Button>
          <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className="ws-form__status">
            {feedback}
          </p>
        </div>
      </form>
    </section>
  );
}
