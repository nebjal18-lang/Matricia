import { describe, expect, it } from "vitest";
import {
  canonicalizePublicNeedClassification,
  classificationSnapshot,
  formatNeedScoreBasisPoints,
  overlapBasisPoints,
  publicNeedRequestHref,
  rankPublicNeedServices,
  resolvePublicNeedQuery,
  serviceCodeFromNeedSnapshot,
} from "./model";

describe("public need intent", () => {
  it("resolves a canonical service code and derives its library", () => {
    const result = resolvePublicNeedQuery({ serviceCode: "IT-AUDIT-SI", service: "texte non fiable" }, "fr");
    expect(result.invalidSelection).toBe(false);
    expect(result.classification).toMatchObject({ serviceCode: "IT-AUDIT-SI", libraryCode: "IT" });
    expect(result.initialNeed).toContain("Audit du système");
  });

  it("rejects unknown codes and mismatched libraries", () => {
    expect(resolvePublicNeedQuery({ serviceCode: "UNKNOWN" }, "fr").invalidSelection).toBe(true);
    expect(resolvePublicNeedQuery({ serviceCode: "IT-AUDIT-SI", library: "LEGAL" }, "fr").invalidSelection).toBe(true);
    expect(canonicalizePublicNeedClassification({ serviceCode: "IT-AUDIT-SI", libraryCode: "LEGAL" }, "fr")).toBeNull();
  });

  it("localizes the library and creates an explicit durable snapshot", () => {
    const classification = canonicalizePublicNeedClassification({ serviceCode: "IT-AUDIT-SI", libraryCode: "IT" }, "ar");
    expect(classification?.libraryName).toContain("تكنولوجيا");
    expect(classification && classificationSnapshot(classification, "ar")).toContain("IT-AUDIT-SI");
    expect(serviceCodeFromNeedSnapshot(classificationSnapshot(classification!, "fr"))).toBe("IT-AUDIT-SI");
    expect(serviceCodeFromNeedSnapshot("Domaine présélectionné : Informatique (IT).")).toBeNull();
    expect(publicNeedRequestHref("fr", "11111111-1111-4111-8111-111111111111", "IT-AUDIT-SI")).toBe("/fr/client/demandes/nouvelle?intakeId=11111111-1111-4111-8111-111111111111&serviceCode=IT-AUDIT-SI");
    expect(publicNeedRequestHref("fr", "11111111-1111-4111-8111-111111111111", "IT-AUDIT-SI", "22222222-2222-4222-8222-222222222222")).toBe(
      "/fr/client/demandes/nouvelle?intakeId=11111111-1111-4111-8111-111111111111&serviceCode=IT-AUDIT-SI&organizationId=22222222-2222-4222-8222-222222222222",
    );
  });

  it("ranks published services from bounded free text without loading questions", () => {
    const ranked = rankPublicNeedServices("Audit du système d’information et feuille de route", "fr", 5);
    expect(ranked[0]?.serviceCode).toBe("IT-AUDIT-SI");
    expect(ranked[0]?.scoreBasisPoints).toBeGreaterThan(0);
    expect(ranked.every((item) => item.scoreBasisPoints <= 10_000)).toBe(true);
    expect(overlapBasisPoints("audit réseau", "audit réseau")).toBe(10_000);
    expect(formatNeedScoreBasisPoints(7500, "fr")).toBe("75 %");
    expect(formatNeedScoreBasisPoints(1234, "ar")).toBe("12,34٪");
    expect(rankPublicNeedServices("court", "fr")).toEqual([]);
  });

  it("uses the approved Arabic service name rather than the French label", () => {
    const fr = canonicalizePublicNeedClassification({ serviceCode: "IT-AUDIT-SI", libraryCode: "IT" }, "fr");
    const ar = canonicalizePublicNeedClassification({ serviceCode: "IT-AUDIT-SI", libraryCode: "IT" }, "ar");
    expect(ar?.serviceName).toBe("تدقيق نظام المعلومات وخارطة الطريق");
    expect(ar?.serviceName).not.toBe(fr?.serviceName);
    expect(fr?.serviceName ?? "").not.toContain("الاسم العربي");
  });

  it("matches approved Arabic domain terminology as well as French service names", () => {
    expect(rankPublicNeedServices("أحتاج دعم الأمن السيبراني والبيانات", "ar", 5).length).toBeGreaterThan(0);
    expect(rankPublicNeedServices("Audit du système d’information et feuille de route", "ar", 5)[0]?.serviceCode).toBe("IT-AUDIT-SI");
  });

  it("PUB-01: IT workstation maintenance outranks BTP library-name false positives", () => {
    const need =
      "Comparer deux propositions pour la maintenance informatique de trois postes dans une entreprise de Tanger.";
    const ranked = rankPublicNeedServices(need, "fr", 5);
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked[0]?.libraryCode).toBe("IT");
    expect(ranked.every((item) => item.libraryCode !== "BTP" || item.serviceCode === "BTP-MAINT")).toBe(true);
    expect(ranked.some((item) => item.serviceCode.startsWith("BTP-ARCH") || item.serviceCode.startsWith("BTP-FIRE"))).toBe(false);
    // Pre-fix flood was exactly 7.14 % from scoring the BTP library label « … et maintenance ».
    expect(ranked.every((item) => item.scoreBasisPoints !== 714)).toBe(true);
  });

  it("PUB-01: electrical building maintenance stays in BTP and accounting closure stays ACC-CLOSE", () => {
    const electrical = rankPublicNeedServices("maintenance électrique d’un bâtiment", "fr", 5);
    expect(electrical[0]?.libraryCode).toBe("BTP");
    expect(electrical.some((item) => item.serviceCode === "BTP-MAINT" || item.serviceCode === "BTP-ELEC")).toBe(true);

    const closing = rankPublicNeedServices("clôture comptable annuelle", "fr", 5);
    expect(closing[0]?.serviceCode).toBe("ACC-CLOSE");
  });

  it("keeps the audit's short workstation and electrical formulations in their domains", () => {
    const workstations = rankPublicNeedServices("trois postes informatiques", "fr", 5);
    const electrical = rankPublicNeedServices("maintenance électrique", "fr", 5);
    expect(workstations).toEqual([]);
    expect(electrical[0]?.serviceCode).toBe("BTP-ELEC");
  });

  it("PUB-01: ambiguous bare maintenance asks for clarification instead of filling five weak slots", () => {
    expect(rankPublicNeedServices("j’ai besoin de maintenance", "fr", 5)).toEqual([]);
  });

  it("PUB-01: Arabic IT maintenance formulation prefers the IT domain", () => {
    const ranked = rankPublicNeedServices("أحتاج صيانة معلوماتية لثلاثة أجهزة حاسوب في طنجة", "ar", 5);
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked[0]?.libraryCode).toBe("IT");
  });
});
