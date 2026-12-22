import { isArabicTranslation } from "@/modules/shared/lib/i18n/arabic-text";
import type { FranchiseLibraryWorkspace } from "./workspace-model";

export type LibraryTranslationGap = { id: string; title: string; href: string | null };
export type LibraryTranslationCoverage = {
  /** Éléments bilingues mesurés : services, questionnaires et questions (les règles n'ont pas de libellé). */
  total: number;
  french: number;
  arabic: number;
  complete: boolean;
  /** Premiers éléments dont le libellé arabe manque ou recopie le français. */
  arabicGaps: LibraryTranslationGap[];
  arabicGapCount: number;
};

const filled = (value: string | null | undefined) => (value?.trim() ?? "") !== "";

/** Couverture calculée depuis les libellés réellement chargés, jamais déclarée. */
export function libraryTranslationCoverage(workspace: Pick<FranchiseLibraryWorkspace, "services" | "questionnaires" | "questions">, gapLimit = 5): LibraryTranslationCoverage {
  const entries = [
    ...workspace.services.map((item) => ({ id: item.id, title: item.nameFr?.trim() || item.title, href: item.href, fr: item.nameFr, ar: item.nameAr })),
    ...workspace.questionnaires.map((item) => ({ id: item.id, title: item.nameFr?.trim() || item.title, href: item.href, fr: item.nameFr, ar: item.nameAr })),
    ...workspace.questions.map((item) => ({ id: item.id, title: item.labelFr?.trim() || item.label, href: null, fr: item.labelFr ?? null, ar: item.labelAr ?? null })),
  ];
  const gaps = entries.filter((entry) => !isArabicTranslation(entry.ar, entry.fr));
  const french = entries.filter((entry) => filled(entry.fr)).length;
  const arabic = entries.length - gaps.length;
  return {
    total: entries.length,
    french,
    arabic,
    complete: entries.length > 0 && french === entries.length && arabic === entries.length,
    arabicGaps: gaps.slice(0, gapLimit).map(({ id, title, href }) => ({ id, title, href })),
    arabicGapCount: gaps.length,
  };
}

export const coveragePercent = (count: number, total: number) => (total === 0 ? 0 : Math.round((count / total) * 100));
