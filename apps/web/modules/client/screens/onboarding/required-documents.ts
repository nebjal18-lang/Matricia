/** State of each mandatory supporting document, computed with the same rule the database applies at submission. */
export type RequiredDocumentType = "REGISTRATION_DOCUMENT" | "REPRESENTATIVE_AUTHORITY" | "TAX_DOCUMENT";
export type RequiredDocumentState = "MISSING" | "EXPIRED" | "REJECTED" | "IN_REVIEW" | "VERIFIED";
export type RequiredDocumentStatus = { type: RequiredDocumentType; state: RequiredDocumentState; expiresOn: string | null };

type UploadedDocument = { type: string; status: string; expiresOn: string | null; version: number };

/** Counts toward submission: waiting for review or verified, and not expired on `today` (YYYY-MM-DD). */
function counts(document: UploadedDocument, today: string) {
  return (document.status === "PENDING_REVIEW" || document.status === "VERIFIED") && (document.expiresOn === null || document.expiresOn >= today);
}

export function requiredDocumentStatuses(
  requiredTypes: readonly RequiredDocumentType[],
  documents: readonly UploadedDocument[],
  today: string,
): RequiredDocumentStatus[] {
  return [...new Set(requiredTypes)].map((type) => {
    const ofType = documents.filter((document) => document.type === type);
    const valid = ofType.filter((document) => counts(document, today));
    if (valid.length > 0) {
      const verified = valid.some((document) => document.status === "VERIFIED");
      return { type, state: verified ? "VERIFIED" : "IN_REVIEW", expiresOn: valid.find((document) => document.expiresOn)?.expiresOn ?? null } as const;
    }
    const expired = ofType.filter((document) => (document.status === "PENDING_REVIEW" || document.status === "VERIFIED") && document.expiresOn !== null && document.expiresOn < today);
    if (expired.length > 0) return { type, state: "EXPIRED", expiresOn: expired.map((document) => document.expiresOn!).sort().at(-1)! } as const;
    if (ofType.some((document) => document.status === "REJECTED" || document.status === "QUARANTINED")) return { type, state: "REJECTED", expiresOn: null } as const;
    return { type, state: "MISSING", expiresOn: null } as const;
  });
}
