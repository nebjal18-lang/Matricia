/**
 * Business summary of a provider contract: who the client is, what it is
 * about, how much, its status, the next due date and the linked mission.
 * Technical details (hashes, snapshots, versions) stay in the folded dossier.
 */
export type ContractCardInput = {
  id: string;
  status: string;
  currentVersion: number;
  versions: Array<{
    version: number;
    price_minor: string;
    currency: string;
    request_snapshot?: unknown;
    parties: Array<{ party_role: string; legal_snapshot: unknown }>;
  }>;
};

export type ContractCardMission = { id: string; contractId: string; status: string; milestones: Array<{ title: string; status: string; dueAt: string | null; retired?: boolean }> };

export type ContractCard = {
  id: string;
  client: string | null;
  subject: string | null;
  priceMinor: string | null;
  currency: string | null;
  status: string;
  nextDueAt: string | null;
  nextDueLabel: string | null;
  missionId: string | null;
};

const MILESTONE_DONE = new Set(["DONE", "COMPLETED", "ACCEPTED"]);

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

export function buildContractCard(contract: ContractCardInput, missions: readonly ContractCardMission[]): ContractCard {
  const current = contract.versions.find((version) => version.version === contract.currentVersion) ?? contract.versions[0] ?? null;
  const clientSnapshot = record(current?.parties.find((party) => party.party_role === "CLIENT")?.legal_snapshot);
  const request = record(current?.request_snapshot);
  const mission = missions.find((item) => item.contractId === contract.id) ?? null;
  const next = mission?.milestones
    .filter((item) => !item.retired && !MILESTONE_DONE.has(item.status) && item.dueAt)
    .sort((left, right) => (left.dueAt ?? "").localeCompare(right.dueAt ?? ""))[0] ?? null;
  return {
    id: contract.id,
    client: text(clientSnapshot?.display_name) ?? text(clientSnapshot?.legal_name),
    subject: text(request?.title) ?? text(request?.description),
    priceMinor: current?.price_minor ?? null,
    currency: current?.currency ?? null,
    status: contract.status,
    nextDueAt: next?.dueAt ?? null,
    nextDueLabel: next?.title ?? null,
    missionId: mission?.id ?? null,
  };
}
