import { splitProjectTitle } from "@/modules/client/data/home/view-model";
import { readRelatedPages } from "@/modules/shared/lib/data/read-pages";
import type { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

type Client = Awaited<ReturnType<typeof getSupabaseServerClient>>;
export type RequestDossier = { title: string; status: string };

const unique = (ids: ReadonlyArray<string | null | undefined>) => [...new Set(ids.filter((id): id is string => Boolean(id)))];

/** Titles come from the client's own words. A failed read leaves the dossier unnamed, it never blocks the page. */
export async function loadRequestDossiers(client: Client, requestIds: ReadonlyArray<string>): Promise<Map<string, RequestDossier>> {
  const ids = unique(requestIds);
  if (!ids.length) return new Map();
  const requests = await readRelatedPages(ids, (batch, from, to) => client.from("service_requests").select("id,status,current_version_id").in("id", batch).order("id").range(from, to));
  const versionIds = unique((requests.data ?? []).map((row) => row.current_version_id));
  if (!versionIds.length) return new Map();
  const versions = await readRelatedPages(versionIds, (batch, from, to) => client.from("service_request_versions").select("id,description").in("id", batch).order("id").range(from, to));
  const descriptions = new Map((versions.data ?? []).map((row) => [String(row.id), String(row.description ?? "").trim()]));
  return new Map((requests.data ?? []).flatMap((row) => {
    const description = descriptions.get(String(row.current_version_id));
    return description ? [[String(row.id), { title: splitProjectTitle(description).title, status: String(row.status) }] as const] : [];
  }));
}

export async function loadRfqRequestIds(client: Client, rfqIds: ReadonlyArray<string>): Promise<Map<string, string>> {
  const ids = unique(rfqIds);
  if (!ids.length) return new Map();
  const rfqs = await readRelatedPages(ids, (batch, from, to) => client.from("rfqs").select("id,request_id").in("id", batch).order("id").range(from, to));
  return new Map((rfqs.data ?? []).map((row) => [String(row.id), String(row.request_id)]));
}

/** Contract version → the request it was signed for, through the selected offer. */
export async function loadContractVersionRequestIds(client: Client, contractVersionIds: ReadonlyArray<string>): Promise<Map<string, string>> {
  const ids = unique(contractVersionIds);
  if (!ids.length) return new Map();
  const contracts = await readRelatedPages(ids, (batch, from, to) => client.from("contract_versions").select("id,selected_quote_version_id").in("id", batch).order("id").range(from, to));
  const quoteIds = unique((contracts.data ?? []).map((row) => row.selected_quote_version_id));
  if (!quoteIds.length) return new Map();
  const quotes = await readRelatedPages(quoteIds, (batch, from, to) => client.from("quote_versions").select("id,rfq_id").in("id", batch).order("id").range(from, to));
  const rfqByQuote = new Map((quotes.data ?? []).map((row) => [String(row.id), String(row.rfq_id)]));
  const requestByRfq = await loadRfqRequestIds(client, [...rfqByQuote.values()]);
  return new Map((contracts.data ?? []).flatMap((row) => {
    const request = requestByRfq.get(rfqByQuote.get(String(row.selected_quote_version_id)) ?? "");
    return request ? [[String(row.id), request] as const] : [];
  }));
}
