/**
 * The three documents every provider needs to be accepted, and where each one stands.
 *
 * Same rule as list_provider_entry_documents_v1.required_documents_complete: the
 * latest version of each LEGAL, FISCAL and INSURANCE family must be VERIFIED and
 * not expired. A REJECTED version carries the reviewer's reason
 * (metadata.review_rationale, written by review_provider_document).
 */
export const ENTRY_DOCUMENT_KINDS = ["LEGAL", "FISCAL", "INSURANCE"] as const;
export type EntryDocumentKind = (typeof ENTRY_DOCUMENT_KINDS)[number];

export type EntryDocumentState = "valid" | "missing" | "pending" | "rejected" | "expired" | "expiring";

export type EntryDocumentItem = {
  kind: EntryDocumentKind;
  state: EntryDocumentState;
  documentId: string | null;
  expiresOn: string | null;
  rejectionReason: string | null;
};

export type EntryDocumentInput = { id: string; kind: string; status: string; expiresOn: string | null; rejectionReason?: string | null };

const EXPIRING_DAYS = 30;

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

/** `documents` holds the latest version of each family (as returned by the entry-documents RPC). */
export function entryDocumentChecklist(documents: readonly EntryDocumentInput[], today: string): EntryDocumentItem[] {
  return ENTRY_DOCUMENT_KINDS.map((kind) => {
    const document = documents.find((item) => item.kind === kind);
    if (!document) return { kind, state: "missing", documentId: null, expiresOn: null, rejectionReason: null };
    const base = { kind, documentId: document.id, expiresOn: document.expiresOn, rejectionReason: null };
    if (document.status === "REJECTED") return { ...base, state: "rejected", rejectionReason: document.rejectionReason?.trim() || null };
    if (document.expiresOn && document.expiresOn <= today) return { ...base, state: "expired" };
    if (document.status !== "VERIFIED") return { ...base, state: "pending" };
    if (document.expiresOn && daysBetween(today, document.expiresOn) <= EXPIRING_DAYS) return { ...base, state: "expiring" };
    return { ...base, state: "valid" };
  });
}
