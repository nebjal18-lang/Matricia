import { createReadStream } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { describe, expect, it } from "vitest";
import { diagnosticDomainIds, domainLibraries, domainQuestionBank, libraryCodes, type SpecificDomainId } from "./diagnostic-domains";
import { getDiagnosticDomainCopy } from "./diagnostic-domain-copy";

type CatalogueQuestion = { question_id: string; library_code: string; label_fr: string; options_json: string; anomaly_code: string; risk_code: string; recommendation_code: string; status: string };

/** Chargement ciblé : uniquement les questions DIAGNOSTIC de niveau bibliothèque (`BASE`), jamais tout le catalogue en mémoire. */
async function loadBaseDiagnosticQuestions(): Promise<Map<string, CatalogueQuestion>> {
  const file = resolve(__dirname, "../../../../../../catalogue/Matricia_Catalogue_Metier_V1/questions_all.jsonl");
  const result = new Map<string, CatalogueQuestion>();
  for await (const line of createInterface({ input: createReadStream(file, "utf8") })) {
    if (!line.includes("\"Q-DIAG-") || !line.includes("-BASE-")) continue;
    const question = JSON.parse(line) as CatalogueQuestion;
    result.set(question.question_id, question);
  }
  return result;
}

const specific = diagnosticDomainIds.filter((id): id is SpecificDomainId => id !== "general");

describe("diagnostic domain contract", () => {
  it("maps every catalogue library to exactly one client domain, plus a general review", () => {
    const mapped = Object.values(domainLibraries).flat();
    expect([...mapped].sort()).toEqual([...libraryCodes].sort());
    expect(new Set(mapped).size).toBe(libraryCodes.length);
    expect(diagnosticDomainIds).toContain("general");
  });

  it("only uses validated catalogue questions with their published options and codes", async () => {
    const catalogue = await loadBaseDiagnosticQuestions();
    const frQuestions = getDiagnosticDomainCopy("fr").questions;
    for (const domain of specific) {
      const bank = domainQuestionBank(domain);
      expect(bank.filter((question) => !question.followUpOf).length).toBeGreaterThanOrEqual(4);
      expect(bank.filter((question) => !question.followUpOf).length).toBeLessThanOrEqual(6);
      expect(bank.filter((question) => question.followUpOf).length).toBeLessThanOrEqual(2);
      for (const question of bank) {
        const source = catalogue.get(question.catalogQuestionId);
        expect(source, question.catalogQuestionId).toBeDefined();
        expect(source!.status).toBe("ACTIVE");
        expect(domainLibraries[domain]).toContain(source!.library_code);
        expect(JSON.parse(source!.options_json)).toEqual([...question.options]);
        expect([source!.anomaly_code, source!.risk_code, source!.recommendation_code]).toEqual([question.anomalyCode, question.riskCode, question.recommendationCode]);
        expect(frQuestions[question.id].label).toBe(source!.label_fr);
      }
    }
  });

  it("covers both libraries of grouped domains", () => {
    for (const domain of specific) {
      const used = new Set(domainQuestionBank(domain).map((question) => question.library));
      expect([...used].sort()).toEqual([...domainLibraries[domain]].sort());
    }
  });

  it("has complete FR and AR copy for every domain, question, option and chain", () => {
    for (const locale of ["fr", "ar"] as const) {
      const copy = getDiagnosticDomainCopy(locale);
      for (const domain of diagnosticDomainIds) expect(copy.domains[domain].every((text) => text.trim().length > 3)).toBe(true);
      for (const domain of specific) {
        for (const question of domainQuestionBank(domain)) {
          expect(copy.questions[question.id].label.length).toBeGreaterThan(10);
          expect(Object.values(copy.chain[question.id]).every((text) => text.length > 5)).toBe(true);
          for (const option of question.options) expect(copy.options[option]).toBeTruthy();
        }
      }
    }
  });

  it("never exposes library names or codes in the client-facing domain choice", () => {
    for (const locale of ["fr", "ar"] as const) {
      const text = Object.values(getDiagnosticDomainCopy(locale).domains).flat().join(" ");
      for (const code of libraryCodes) expect(text).not.toMatch(new RegExp(`\\b${code}\\b`));
      expect(text).not.toMatch(/biblioth|catalogue/i);
    }
  });
});
