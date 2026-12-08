import { describe, expect, it } from "vitest";
import { parseFranchiseProviderCsv } from "./csv";

describe("parseFranchiseProviderCsv", () => {
  it("lit un fichier avec en-tête franco-arabe", () => {
    const parsed = parseFranchiseProviderCsv("nom,courriel,organisation\nStudio Atlas,atlas@example.invalid,Atlas\nConseil Anfa,anfa@example.invalid,");
    expect(parsed.status).toBe("ok");
    if (parsed.status !== "ok") return;
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toEqual({ displayName: "Studio Atlas", contactEmail: "atlas@example.invalid", organizationName: "Atlas" });
  });

  it("refuse plus de 50 lignes et un courriel invalide", () => {
    expect(parseFranchiseProviderCsv("a,not-an-email,org").status).toBe("error");
    const lines = Array.from({ length: 51 }, (_, index) => `Nom ${index},user${index}@example.invalid,Org`);
    expect(parseFranchiseProviderCsv(lines.join("\n")).status).toBe("error");
  });
});

describe("parseFranchiseProviderCsv hardening", () => {
  it("refuses cells a spreadsheet would run as formulas", async () => {
    const { parseFranchiseProviderCsv } = await import("./csv");
    expect(parseFranchiseProviderCsv("=HYPERLINK(\"http://x\"),a@b.ma,Org")).toEqual({ status: "error", reason: "FORMULA" });
    expect(parseFranchiseProviderCsv("Nom,a@b.ma,@SUM(1)")).toEqual({ status: "error", reason: "FORMULA" });
    expect(parseFranchiseProviderCsv("Nom,a@b.ma,-2+3")).toEqual({ status: "error", reason: "FORMULA" });
  });

  it("refuses an oversized text before parsing", async () => {
    const { parseFranchiseProviderCsv, MAX_CSV_CHARACTERS } = await import("./csv");
    expect(parseFranchiseProviderCsv("a".repeat(MAX_CSV_CHARACTERS + 1))).toEqual({ status: "error", reason: "TOO_LARGE" });
  });
});
