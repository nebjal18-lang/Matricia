import { contractPolicyConsoleSchema,type ContractPolicyConsole } from "./model";

type PageReader = (page: number) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;
const MAXIMUM_PAGES = 200;

/** The register answers 25 versions at a time; the page counts what is in force, so it needs every one of them. */
export async function loadEveryContractPolicy(read: PageReader): Promise<{ status: "success"; value: ContractPolicyConsole } | { status: "error"; error: { code?: string; message?: string } | null }> {
  const policies = new Map<string, ContractPolicyConsole["policies"][number]>();
  for (let page = 1; page <= MAXIMUM_PAGES; page += 1) {
    const result = await read(page), parsed = contractPolicyConsoleSchema.safeParse(result.data);
    if (result.error || !parsed.success) return { status: "error", error: result.error };
    for (const policy of parsed.data.policies) policies.set(policy.id, policy);
    if (!parsed.data.has_next) return { status: "success", value: { ...parsed.data, policies: [...policies.values()] } };
  }
  return { status: "error", error: null };
}
