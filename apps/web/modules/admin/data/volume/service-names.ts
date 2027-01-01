import "server-only";
import { z } from "zod";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const skuRows = z.array(z.object({ code: z.string(), service_id: z.string().uuid() }));
const nameRows = z.array(z.object({ service_id: z.string().uuid(), name_fr: z.string(), name_ar: z.string().nullable() }));

/** Example lines of the demonstration mode have no unit in the database. */
const demoNames: Record<string, readonly [string, string]> = { DEMO_COM_STRATEGY: ["Stratégie de communication", "استراتيجية التواصل"] };

/** Name of the service behind each unit sold in volume. A display aid: when it cannot be read, the screens keep the reference. */
export async function loadVolumeServiceNames(locale: Locale, codes: readonly string[]): Promise<Record<string, string>> {
  const demo = Object.fromEntries(codes.flatMap((code) => (demoNames[code] ? [[code, demoNames[code][locale === "ar" ? 1 : 0]] as const] : [])));
  const wanted = [...new Set(codes)].filter((code) => !demoNames[code]).slice(0, 200);
  if (wanted.length === 0) return demo;
  try {
    const client = await getSupabaseServerClient();
    const skus = await client.from("service_skus").select("code,service_id").in("code", wanted).limit(1000);
    const parsedSkus = skus.error ? null : skuRows.safeParse(skus.data);
    if (!parsedSkus?.success || parsedSkus.data.length === 0) return demo;
    const versions = await client.from("catalog_service_versions").select("service_id,name_fr,name_ar").in("service_id", [...new Set(parsedSkus.data.map((row) => row.service_id))]).order("version", { ascending: true }).limit(1000);
    const parsedNames = versions.error ? null : nameRows.safeParse(versions.data);
    if (!parsedNames?.success) return demo;
    // The latest version read wins.
    const names = new Map(parsedNames.data.map((row) => [row.service_id, locale === "ar" ? row.name_ar ?? row.name_fr : row.name_fr] as const));
    return { ...demo, ...Object.fromEntries(parsedSkus.data.flatMap((row) => { const name = names.get(row.service_id); return name ? [[row.code, name] as const] : []; })) };
  } catch {
    return demo;
  }
}
