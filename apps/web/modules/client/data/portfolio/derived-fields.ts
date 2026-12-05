/**
 * Internal portfolio fields (codes and change reason) are computed on the server so the
 * client never has to type technical identifiers. Codes stay stable for an idempotency key.
 */
const PREFIX = { site: "SITE", project: "PRJ", task: "TSK", center: "CC" } as const;
export type DerivedCodeKind = keyof typeof PREFIX;

function slug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 20)
    .replace(/-+$/u, "");
}

function suffix(seed: string): string {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash.toString(36).toUpperCase().padStart(6, "0").slice(-6);
}

/** e.g. ("site", "Usine de Kénitra", key) -> "SITE-USINE-DE-KENITRA-3F9K2A" (matches ^[A-Z][A-Z0-9_-]+$, <= 40 chars). */
export function deriveBusinessCode(kind: DerivedCodeKind, name: string, seed: string): string {
  const body = slug(name);
  return [PREFIX[kind], body, suffix(`${kind}:${name}:${seed}`)].filter(Boolean).join("-").slice(0, 40);
}

export function defaultChangeReason(locale: "fr" | "ar", mode: "create" | "update"): string {
  if (locale === "ar") return mode === "create" ? "إنشاء من فضاء العميل" : "تحديث من فضاء العميل";
  return mode === "create" ? "Création depuis l’espace client" : "Mise à jour depuis l’espace client";
}

/** Fills empty code / reason fields of a submitted form object; explicit values are kept. */
export function withDerivedPortfolioFields(
  input: Record<string, string>,
  options: { kind: DerivedCodeKind; codeField?: string; mode: "create" | "update" },
): Record<string, string> {
  const output = { ...input };
  const localeValue = output.locale === "ar" ? "ar" : "fr";
  if (options.codeField && !output[options.codeField]?.trim()) {
    const name = output.nameFr?.trim() || output.titleFr?.trim() || output.nameAr?.trim() || output.titleAr?.trim() || "";
    output[options.codeField] = deriveBusinessCode(options.kind, name, output.idempotencyKey ?? "");
  }
  if (!output.changeReason?.trim()) output.changeReason = defaultChangeReason(localeValue, options.mode);
  return output;
}
