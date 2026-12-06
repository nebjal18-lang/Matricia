import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type QuoteDraftProposal = { solution: string; deliverables: string };

function excerpt(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trim()}…`;
}

/**
 * Starting text for a quote, built only from the client's request (MAT-FUNC-003).
 * It never invents a price, a delay or a commitment: the provider reviews and edits it,
 * and it is only saved or sent when the provider submits the form.
 */
export function proposeQuoteDraft(input: { description: string; regionLabel: string | null; locale: Locale }): QuoteDraftProposal | null {
  const need = excerpt(input.description, 280);
  if (need.length < 10) return null;
  const subject = excerpt(input.description, 90);
  if (input.locale === "ar") {
    return {
      solution: [
        `ردا على طلبكم: «${need}».`,
        `نقترح التدخل${input.regionLabel ? ` في جهة ${input.regionLabel}` : ""} وفق المراحل التالية: تحليل الحاجة معكم، ثم التنفيذ، ثم المراجعة المشتركة، ثم تسليم المخرجات.`,
        "سنحدد معكم المنهجية والفريق المخصص عند انطلاق المهمة.",
      ].join("\n"),
      deliverables: [
        "- محضر اجتماع الانطلاق",
        `- المخرجات المتفق عليها بخصوص: ${subject}`,
        "- تقرير نهاية التدخل",
      ].join("\n"),
    };
  }
  return {
    solution: [
      `En réponse à votre demande : « ${need} ».`,
      `Nous proposons d’intervenir${input.regionLabel ? ` en ${input.regionLabel}` : ""} en quatre étapes : analyse du besoin avec vous, réalisation, revue commune, puis remise des livrables.`,
      "La méthode et l’équipe dédiée seront confirmées avec vous au lancement.",
    ].join("\n"),
    deliverables: [
      "- Compte rendu de la réunion de lancement",
      `- Livrables convenus pour : ${subject}`,
      "- Rapport de fin d’intervention",
    ].join("\n"),
  };
}
