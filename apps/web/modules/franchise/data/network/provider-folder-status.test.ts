import { describe, expect, it } from "vitest";
import { providerFolderStatus } from "./filters";

const dossier = (status: string) => ({ status, documents: [], qualifications: [], capacities: [], regions: [] }) as never;

describe("providerFolderStatus", () => {
  it("ne présente jamais un prospect non relié comme qualifié, même si son compte est vérifié", () => {
    expect(providerFolderStatus({ linkedOrganizationId: null, dossier: undefined }, "fr")).toEqual({ label: "Prospect non relié", tone: "violet", decided: false });
    expect(providerFolderStatus({ linkedOrganizationId: null, dossier: dossier("VERIFIED") }, "ar")).toEqual({ label: "عميل محتمل غير مرتبط", tone: "violet", decided: false });
  });

  it("porte le statut de l’organisation reliée et signale une décision rendue", () => {
    expect(providerFolderStatus({ linkedOrganizationId: "org", dossier: dossier("APPROVED") }, "fr")).toMatchObject({ label: "Approuvé", tone: "mint", decided: true });
    expect(providerFolderStatus({ linkedOrganizationId: "org", dossier: dossier("QUALITY_RESTRICTED") }, "fr")).toMatchObject({ tone: "peach", decided: true });
  });

  it("n’affiche pas de décision tant que la qualification est en cours", () => {
    expect(providerFolderStatus({ linkedOrganizationId: "org", dossier: dossier("UNDER_REVIEW") }, "fr")).toEqual({ label: "En cours de vérification", tone: "sky", decided: false });
  });
});
