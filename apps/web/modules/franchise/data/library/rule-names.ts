/** Rules only carry a technical key; their label for people is the one of their first result. */
export function ruleResultNames(actions: ReadonlyArray<Record<string, unknown>>): { fr: string | null; ar: string | null } {
  const metadata = actions[0]?.["metadata"];
  if (!metadata || typeof metadata !== "object") return { fr: null, ar: null };
  const read = (key: string) => {
    const value = (metadata as Record<string, unknown>)[key];
    return typeof value === "string" && value.trim() ? value.trim() : null;
  };
  return { fr: read("title_fr") ?? read("label_fr"), ar: read("title_ar") ?? read("label_ar") };
}
