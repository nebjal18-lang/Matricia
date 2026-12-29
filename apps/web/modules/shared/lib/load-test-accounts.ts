import "server-only";
import { cache } from "react";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { noTestAccounts, type TestAccounts } from "./test-accounts";

const schema = z.object({ ids: z.array(z.string()), names: z.array(z.string()) });

/** A failed read hides nothing: showing a test account is safer than hiding a real one. */
export const loadTestAccounts = cache(async (): Promise<TestAccounts> => {
  try {
    const result = await (await getSupabaseServerClient()).rpc("list_test_accounts_v1");
    if (result.error) return noTestAccounts;
    const parsed = schema.safeParse(result.data);
    return parsed.success ? parsed.data : noTestAccounts;
  } catch {
    return noTestAccounts;
  }
});
