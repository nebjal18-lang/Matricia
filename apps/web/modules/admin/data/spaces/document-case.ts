import "server-only";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const row = z.object({ compliance_case_id: z.string().uuid().nullable() });

/** The compliance case where a client document is reviewed. Null when the file belongs to no case or cannot be read. */
export async function loadDocumentCaseId(documentId: string): Promise<string | null> {
  if (!z.string().uuid().safeParse(documentId).success) return null;
  try {
    const client = await getSupabaseServerClient();
    const result = await client.from("client_compliance_documents").select("compliance_case_id").eq("id", documentId).maybeSingle();
    const parsed = result.error ? null : row.safeParse(result.data);
    return parsed?.success ? parsed.data.compliance_case_id : null;
  } catch {
    return null;
  }
}
