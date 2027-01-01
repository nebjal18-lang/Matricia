import "server-only";
import { z } from "zod";
import type { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { SpaceRow } from "./space-data";

// Même format que le catalogue (catalog_services.code) : tout code de service, y compris les codes de recette.
const serviceCode = /^[A-Z][A-Z0-9_-]{1,79}$/u;
const versions = z.array(z.object({ code: z.string(), version: z.number().int(), name_fr: z.string(), name_ar: z.string().nullable() }));

/** The queues of sub-contractors carry service codes: the reader sees the names. Without a readable name a neutral label replaces the code. */
export async function nameRowServices(client: Awaited<ReturnType<typeof getSupabaseServerClient>>, locale: Locale, rows: SpaceRow[], column: number): Promise<SpaceRow[]> {
  const codesOf = (row: SpaceRow) => (row.cells[column] ?? "").split(/,\s*/u).filter((code) => serviceCode.test(code));
  const codes = [...new Set(rows.flatMap(codesOf))].slice(0, 150);
  if (codes.length === 0) return rows;
  const { data, error } = await client.from("catalog_service_versions").select("code,version,name_fr,name_ar").in("code", codes).order("version", { ascending: true }).limit(1000);
  const parsed = error ? null : versions.safeParse(data);
  if (!parsed?.success) return rows;
  const names = new Map(parsed.data.map((item) => [item.code, locale === "ar" ? item.name_ar ?? item.name_fr : item.name_fr] as const));
  const neutral = locale === "ar" ? "خدمة بدون اسم" : "Service sans nom";
  return rows.map((row) => (codesOf(row).length === 0 ? row : {
    ...row,
    cells: row.cells.map((cell, index) => (index === column ? cell.split(/,\s*/u).map((part) => names.get(part) ?? (serviceCode.test(part) ? neutral : part)).join(", ") : cell)),
  }));
}
