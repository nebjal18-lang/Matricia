import { z } from "zod";
import { readAllPages, readRelatedPages } from "@/modules/shared/lib/data/read-pages";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { OBLIGATION_EVENT_TYPES, sha256Hex, type ObligationEventType, type Side } from "./model";

const id = z.string().uuid();
const json = z.record(z.string(), z.unknown());
const contractRow = z.object({ id, status: z.string(), current_version: z.number().int().positive(), client_organization_id: id, provider_organization_id: id });
const versionRow = z.object({ id, version: z.number().int().positive() });
const partyRow = z.object({ organization_id: id, party_role: z.enum(["CLIENT", "PROVIDER"]), legal_snapshot: json });
const proposalRow = z.object({ id, contract_version_id: id, proposer_organization_id: id, terms: json, annexes: z.array(json), obligations: z.array(json), content_hash: sha256Hex, proposed_at: z.string() });
const decisionRow = z.object({ proposal_id: id, decision: z.enum(["ACCEPTED", "REJECTED", "WITHDRAWN"]), reason: z.string(), decided_at: z.string() });
const definitionRow = z.object({ id, contract_version_id: id, obligation_key: z.string(), obligor_organization_id: id, beneficiary_organization_id: id, due_rule: json, acceptance_rule: json, notice_rule: json });
const eventRow = z.object({ id: z.number().int(), obligation_id: id, event_type: z.enum(OBLIGATION_EVENT_TYPES), evidence_hash: sha256Hex.nullable(), reason: z.string(), occurred_at: z.string() });
const membershipRow = z.object({ organization_id: id, organization_member_roles: z.array(z.object({ role_code: z.string() })) });

const COMMIT_ROLES: Record<Side, readonly string[]> = { CLIENT: ["CLIENT_OWNER", "CLIENT_ADMIN"], PROVIDER: ["PROVIDER_OWNER", "PROVIDER_MANAGER"] };

export type ConditionsProposal = {
  id: string;
  versionId: string;
  version: number | null;
  proposer: Side;
  contentHash: string;
  proposedAt: string;
  terms: Record<string, unknown>;
  annexes: Record<string, unknown>[];
  obligations: Record<string, unknown>[];
  decision: { kind: "ACCEPTED" | "REJECTED" | "WITHDRAWN"; reason: string; decidedAt: string } | null;
};

export type TrackedObligation = {
  id: string;
  key: string;
  version: number | null;
  obligor: Side;
  dueRule: Record<string, unknown>;
  acceptanceRule: Record<string, unknown>;
  noticeRule: Record<string, unknown>;
  events: { id: number; type: ObligationEventType; evidenceHash: string | null; reason: string; occurredAt: string }[];
};

export type ContractConditions = {
  contractId: string;
  status: string;
  version: { id: string; number: number };
  names: Record<Side, string | null>;
  clientOrganizationId: string;
  providerOrganizationId: string;
  viewer: {
    side: Side;
    /** Peut proposer, accepter, refuser ou retirer au nom de son organisation. */
    canCommit: boolean;
    /** Habilité des deux côtés : la base lui interdit d'engager l'un ou l'autre. */
    bothSides: boolean;
    /** Membre d'une seule des deux organisations : peut suivre les obligations. */
    canTrack: boolean;
  };
  proposals: ConditionsProposal[];
  obligations: TrackedObligation[];
};

export type ContractConditionsResult =
  | { status: "success"; value: ContractConditions }
  | { status: "error"; reason: "UNAUTHENTICATED" | "FORBIDDEN" | "UNAVAILABLE" | "INVALID_RESPONSE" };

const partyName = (snapshot: Record<string, unknown> | undefined) => {
  const name = snapshot?.display_name ?? snapshot?.legal_name;
  return typeof name === "string" && name.trim() ? name.trim() : null;
};

/** Toutes les lectures passent par la RLS : seules les parties au contrat reçoivent des lignes. */
export async function loadContractConditions(side: Side, organizationId: string, contractId: string): Promise<ContractConditionsResult> {
  const client = await getSupabaseServerClient();
  const auth = await client.auth.getUser();
  if (!auth.data.user) return { status: "error", reason: "UNAUTHENTICATED" };
  if (!id.safeParse(organizationId).success || !id.safeParse(contractId).success) return { status: "error", reason: "FORBIDDEN" };

  const contractResult = await client
    .from("contracts")
    .select("id,status,current_version,client_organization_id,provider_organization_id")
    .eq("id", contractId)
    .eq(side === "CLIENT" ? "client_organization_id" : "provider_organization_id", organizationId)
    .maybeSingle();
  if (contractResult.error) return { status: "error", reason: "UNAVAILABLE" };
  if (!contractResult.data) return { status: "error", reason: "FORBIDDEN" };
  const contract = contractRow.safeParse(contractResult.data);
  if (!contract.success) return { status: "error", reason: "INVALID_RESPONSE" };
  const { client_organization_id: clientId, provider_organization_id: providerId } = contract.data;

  const [versions, memberships, proposals, decisions, definitions] = await Promise.all([
    readAllPages((from, to) => client.from("contract_versions").select("id,version").eq("contract_id", contractId).order("version").range(from, to)),
    readAllPages((from, to) => client.from("organization_memberships").select("organization_id,organization_member_roles!inner(role_code,revoked_at)").eq("user_id", auth.data.user!.id).eq("status", "ACTIVE").is("organization_member_roles.revoked_at", null).in("organization_id", [clientId, providerId]).order("id").range(from, to)),
    readAllPages((from, to) => client.from("contract_lifecycle_proposals").select("id,contract_version_id,proposer_organization_id,terms,annexes,obligations,content_hash,proposed_at").eq("contract_id", contractId).order("proposed_at", { ascending: false }).order("id").range(from, to)),
    readAllPages((from, to) => client.from("contract_lifecycle_proposal_decisions").select("proposal_id,decision,reason,decided_at").eq("contract_id", contractId).order("proposal_id").range(from, to)),
    readAllPages((from, to) => client.from("contract_obligation_definitions").select("id,contract_version_id,obligation_key,obligor_organization_id,beneficiary_organization_id,due_rule,acceptance_rule,notice_rule").eq("contract_id", contractId).order("created_at").order("obligation_key").range(from, to)),
  ]);
  if (versions.error || memberships.error || proposals.error || decisions.error || definitions.error) return { status: "error", reason: "UNAVAILABLE" };

  const parsed = z.object({
    versions: z.array(versionRow),
    memberships: z.array(membershipRow),
    proposals: z.array(proposalRow),
    decisions: z.array(decisionRow),
    definitions: z.array(definitionRow),
  }).safeParse({ versions: versions.data, memberships: memberships.data, proposals: proposals.data, decisions: decisions.data, definitions: definitions.data });
  if (!parsed.success) return { status: "error", reason: "INVALID_RESPONSE" };
  const data = parsed.data;
  const current = data.versions.find((version) => version.version === contract.data.current_version);
  if (!current) return { status: "error", reason: "INVALID_RESPONSE" };

  const [partiesResult, eventsResult] = await Promise.all([
    client.from("contract_parties").select("organization_id,party_role,legal_snapshot").eq("contract_version_id", current.id),
    readRelatedPages(data.definitions.map((definition) => definition.id), (ids, from, to) => client.from("contract_obligation_events").select("id,obligation_id,event_type,evidence_hash,reason,occurred_at").in("obligation_id", ids).order("id").range(from, to)),
  ]);
  if (partiesResult.error || eventsResult.error) return { status: "error", reason: "UNAVAILABLE" };
  const parties = z.array(partyRow).safeParse(partiesResult.data);
  const events = z.array(eventRow).safeParse(eventsResult.data);
  if (!parties.success || !events.success) return { status: "error", reason: "INVALID_RESPONSE" };

  const rolesIn = (organization: string) => data.memberships.filter((row) => row.organization_id === organization).flatMap((row) => row.organization_member_roles.map((role) => role.role_code));
  const bothSides = rolesIn(clientId).some((role) => COMMIT_ROLES.CLIENT.includes(role)) && rolesIn(providerId).some((role) => COMMIT_ROLES.PROVIDER.includes(role));
  const own = side === "CLIENT" ? clientId : providerId;
  const opposite = side === "CLIENT" ? providerId : clientId;
  const memberOf = (organization: string) => data.memberships.some((row) => row.organization_id === organization);
  const sideOf = (organization: string): Side => (organization === clientId ? "CLIENT" : "PROVIDER");
  const versionNumber = (versionId: string) => data.versions.find((version) => version.id === versionId)?.version ?? null;

  return {
    status: "success",
    value: {
      contractId,
      status: contract.data.status,
      version: { id: current.id, number: current.version },
      names: {
        CLIENT: partyName(parties.data.find((party) => party.party_role === "CLIENT")?.legal_snapshot),
        PROVIDER: partyName(parties.data.find((party) => party.party_role === "PROVIDER")?.legal_snapshot),
      },
      clientOrganizationId: clientId,
      providerOrganizationId: providerId,
      viewer: {
        side,
        canCommit: !bothSides && rolesIn(own).some((role) => COMMIT_ROLES[side].includes(role)),
        bothSides,
        canTrack: memberOf(own) && !memberOf(opposite),
      },
      proposals: data.proposals.map((proposal) => {
        const decision = data.decisions.find((row) => row.proposal_id === proposal.id);
        return {
          id: proposal.id,
          versionId: proposal.contract_version_id,
          version: versionNumber(proposal.contract_version_id),
          proposer: sideOf(proposal.proposer_organization_id),
          contentHash: proposal.content_hash,
          proposedAt: proposal.proposed_at,
          terms: proposal.terms,
          annexes: proposal.annexes,
          obligations: proposal.obligations,
          decision: decision ? { kind: decision.decision, reason: decision.reason, decidedAt: decision.decided_at } : null,
        };
      }),
      obligations: data.definitions.map((definition) => ({
        id: definition.id,
        key: definition.obligation_key,
        version: versionNumber(definition.contract_version_id),
        obligor: sideOf(definition.obligor_organization_id),
        dueRule: definition.due_rule,
        acceptanceRule: definition.acceptance_rule,
        noticeRule: definition.notice_rule,
        events: events.data.filter((event) => event.obligation_id === definition.id).map((event) => ({ id: event.id, type: event.event_type, evidenceHash: event.evidence_hash, reason: event.reason, occurredAt: event.occurred_at })),
      })),
    },
  };
}
