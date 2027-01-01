import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * First line of every decision list. No decision is ever proposed by default:
 * the select carries `required defaultValue=""`, so the form cannot be sent before a choice.
 */
export function ChooseDecisionOption({ locale }: { locale: Locale }) {
  return <option value="" disabled>{locale === "ar" ? "اختاروا قراراً" : "Choisir une décision"}</option>;
}
