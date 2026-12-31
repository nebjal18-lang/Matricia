/**
 * French agreement of short counted texts: « 1 client(s) vérifié(s) » reads « 1 client vérifié »,
 * « 3 client(s) vérifié(s) » reads « 3 clients vérifiés ». Zero and one are singular in French.
 * Each ending follows the last number written before it; without any number the text is left as it is.
 */
export function accord(text: string): string {
  let count: number | null = null;
  return text.replace(/(\d+(?:[\s\u00a0\u202f]\d{3})*)|\((s|es|x)\)/gu, (match, digits: string | undefined, ending: string | undefined) => {
    if (digits !== undefined) { count = Number(digits.replace(/\D/gu, "")); return match; }
    return count === null ? match : count > 1 ? ending ?? "" : "";
  });
}
