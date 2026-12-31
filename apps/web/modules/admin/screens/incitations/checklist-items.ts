export const PROOF_TYPES = ["DOCUMENT", "IMAGE", "URL", "CHECKLIST", "OTHER"] as const;
export type ProofType = (typeof PROOF_TYPES)[number];
export type ChecklistRow = { key: number; labelFr: string; labelAr: string; helpFr: string; helpAr: string; proofs: readonly ProofType[] };

export const emptyChecklistRow = (key: number): ChecklistRow => ({ key, labelFr: "", labelAr: "", helpFr: "", helpAr: "", proofs: [] });

/** What the register expects for a published checklist: every point carries its two names, its two explanations and the proofs it accepts. */
export function checklistItems(rows: readonly ChecklistRow[]) {
  return rows.map((row, index) => ({
    key: `POINT_${index + 1}`,
    label_fr: row.labelFr.trim(), label_ar: row.labelAr.trim(),
    instructions_fr: row.helpFr.trim(), instructions_ar: row.helpAr.trim(),
    proof_required: row.proofs.length > 0, proof_types: [...row.proofs],
  }));
}
