"use client";
import { useState, type RefObject } from "react";
import { Button } from "@/modules/shared/ui/button";
import { proposeQuoteDraft } from "@/modules/provider/data/quotes/draft-proposal";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Fills only empty text fields with a proposal the provider must review; never saves or sends. */
export function QuoteDraftAssist({ formRef, description, regionLabel, locale, onApplied }: {
  formRef: RefObject<HTMLFormElement | null>;
  description: string;
  regionLabel: string | null;
  locale: Locale;
  onApplied: () => void;
}) {
  const ar = locale === "ar";
  const [message, setMessage] = useState<string | null>(null);
  const proposal = proposeQuoteDraft({ description, regionLabel, locale });
  if (!proposal) return null;
  const apply = () => {
    const form = formRef.current;
    if (!form) return;
    let filled = 0;
    for (const [name, value] of [["solution", proposal.solution], ["deliverables", proposal.deliverables]] as const) {
      const control = form.elements.namedItem(name);
      if (control instanceof HTMLTextAreaElement && control.value.trim() === "") { control.value = value; filled += 1; }
    }
    setMessage(filled === 0
      ? (ar ? "الحقول مملوءة مسبقا: لم يتم تغيير أي شيء." : "Les champs sont déjà remplis : rien n’a été modifié.")
      : (ar ? "تمت إضافة اقتراح. راجعوه وعدلوه قبل الحفظ." : "Proposition ajoutée. Relisez-la et adaptez-la avant d’enregistrer."));
    if (filled > 0) onApplied();
  };
  return (
    <div className="grid gap-2 rounded-lg border border-dashed p-3">
      <p className="text-sm">{ar ? "ماتريسيا يمكنها اقتراح نص أولي انطلاقا من طلب العميل. لا يتم إرسال أي شيء دون موافقتكم." : "Matricia peut proposer un premier texte à partir de la demande du client. Rien n’est envoyé sans vous."}</p>
      <div><Button type="button" variant="outline" className="min-h-11" onClick={apply}>{ar ? "اقتراح نص انطلاقا من الطلب" : "Proposer un texte à partir de la demande"}</Button></div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-muted-foreground">{message ?? ""}</p>
    </div>
  );
}
