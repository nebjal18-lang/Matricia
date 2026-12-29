import { z } from "zod";

/** Lettres des blocs arabes Unicode (de base, supplément, étendu A et formes de présentation). */
const ARABIC_LETTER = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/u;

/** Motif HTML d'un champ arabe : au moins une lettre arabe (les sigles latins restent permis autour). */
export const ARABIC_INPUT_PATTERN = "[\\s\\S]*[\\u0600-\\u06FF][\\s\\S]*";

export const arabicInputHint = {
  fr: "Saisissez le libellé en arabe : une copie du français n'est pas acceptée.",
  ar: "اكتبوا التسمية بالعربية: لا تُقبل نسخة من النص الفرنسي.",
} as const;

const normalized = (value: string) => value.normalize("NFC").replace(/\s+/gu, " ").trim().toLocaleLowerCase("fr");

/**
 * Vrai si `ar` est une traduction arabe : il contient au moins une lettre arabe et n'est pas la
 * recopie de `fr`. Un libellé arabe resté en français est une traduction manquante.
 */
export function isArabicTranslation(ar: string | null | undefined, fr?: string | null): boolean {
  const value = ar?.trim() ?? "";
  if (!ARABIC_LETTER.test(value)) return false;
  return fr == null || normalized(value) !== normalized(fr);
}

/** Schéma serveur d'un texte arabe obligatoire. */
export function arabicTextSchema(min: number, max: number) {
  return z.string().trim().min(min).max(max).refine((value) => isArabicTranslation(value), { message: "ARABIC_TEXT_REQUIRED" });
}
