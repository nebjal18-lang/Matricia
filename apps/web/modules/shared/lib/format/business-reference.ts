/**
 * Products, agreements and offers carry a reference typed by the team (« COM_BRAND_KIT »). It stays recognisable,
 * without the marks of the database: no underscore, and no demonstration prefix.
 */
export function businessReference(code: string | null | undefined): string {
  const clean = (code ?? "").trim().replace(/^DEMO_/u, "").replaceAll("_", "-");
  return clean || "—";
}
