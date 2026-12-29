import { describe, expect, it } from "vitest";
import { buildDocumentRows, dossierFilter, vaultTargetLabel, type VaultTarget } from "./documents-view";

type Value = Parameters<typeof buildDocumentRows>[0];
type Doc = Value["documents"][number];
const doc = (patch: Partial<Doc> = {}): Doc => ({ id: "d", organizationId: "o", type: "TAX_DOCUMENT", version: 1, fileName: "Attestation.PDF", expiresOn: null, status: "VERIFIED", scanStatus: "CLEAN", scanResultId: "s", ...patch });
const target = (patch: Partial<VaultTarget> = {}): VaultTarget => ({ id: "t", organizationId: "o", type: "MISSION", dossierId: "m", reference: "ABCD1234", status: "ACTIVE", title: "Refonte du site", ...patch });
const binding = (patch = {}) => ({ id: "b", organizationId: "o", documentId: "d", targetType: "MISSION", targetId: "t", purpose: "p", documentVersion: 1, revokedAt: null, ...patch });
const row = (document: Doc, bindings: Value["bindings"] = [], targets: VaultTarget[] = []) => buildDocumentRows({ documents: [document], bindings, targets }, "fr", "?organizationId=o")[0]!;

describe("client document rows", () => {
  it.each([
    [{}, "Privé", "download"],
    [{ status: "PENDING_REVIEW", scanStatus: "PENDING", scanResultId: null }, "Analyse en cours", undefined],
    [{ status: "PENDING_REVIEW" }, "Vérification en cours", undefined],
    [{ status: "UPLOAD_PENDING", scanStatus: "PENDING", scanResultId: null }, "Envoi non terminé", "replace"],
    [{ status: "REJECTED" }, "À remplacer", "replace"],
    [{ scanStatus: "INFECTED", status: "QUARANTINED" }, "Bloqué, à remplacer", "replace"],
    [{ scanStatus: "ERROR" }, "Analyse indisponible", "replace"],
    [{ status: "SUPERSEDED" }, "Version remplacée", undefined],
    [{ expiresOn: "2020-01-01" }, "Expiré", "replace"],
  ] as const)("offers a download only for a document the server would serve: %o", (patch, status, action) => {
    const result = row(doc(patch));
    expect(result.status).toBe(status);
    expect(result.action?.kind).toBe(action);
  });

  it("names the linked dossier in the client's words and links to it", () => {
    expect(row(doc(), [binding()], [target()])).toMatchObject({ status: "Partagé", extension: "PDF", folder: { kind: "missions", label: "Refonte du site", href: "/fr/client/missions/m?organizationId=o" } });
    expect(row(doc(), [binding({ targetType: "CONTRACT_VERSION" })], [target({ type: "CONTRACT_VERSION" })]).folder?.href).toBe("/fr/client/contrats?organizationId=o");
  });

  it("does not show a revoked link as shared", () => {
    expect(row(doc(), [binding({ revokedAt: "2026-01-01" })], [target()])).toMatchObject({ status: "Partage révoqué", folder: null });
  });

  it("labels targets without raw workflow codes, with a reference when the title is unknown", () => {
    expect(vaultTargetLabel(target({ type: "SERVICE_REQUEST", status: "CONTRACTED" }), "fr")).toBe("Demande · Refonte du site · Contractée");
    const untitled = target();
    delete untitled.title;
    expect(vaultTargetLabel(untitled, "fr")).toBe("Mission · ABCD1234 · Actif");
  });

  it("ignores an unknown dossier filter", () => {
    expect([dossierFilter("missions"), dossierFilter("x"), dossierFilter(undefined)]).toEqual(["missions", null, null]);
  });
});
