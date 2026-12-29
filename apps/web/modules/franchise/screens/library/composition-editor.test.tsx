import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./composition-actions", () => ({ saveFranchiseCompositionAction: vi.fn() }));
vi.mock("./bank-search", () => ({ CatalogBankSearch: () => null }));

const { QuestionnaireCompositionEditor } = await import("./composition-editor");

const versionId = "v-1";
const bank = ["q1", "q2", "q3"].map((id, index) => ({ id, questionId: `Q${index}`, labelFr: `Question ${index + 1}`, labelAr: `سؤال ${index + 1}`, answerType: "YES_NO", status: "DRAFT" }));
const workspace = {
  mandate: { libraryId: "lib", franchiseId: "fr" },
  compositionSections: [
    { versionId, key: "A", labelFr: "Cadrage", labelAr: "التأطير" },
    { versionId, key: "B", labelFr: "Budget", labelAr: "الميزانية" },
  ],
  compositionQuestions: [
    { versionId, questionVersionId: "q1", sectionKey: "A", required: true, sortOrder: 1 },
    { versionId, questionVersionId: "q2", sectionKey: "B", required: false, sortOrder: 2 },
    { versionId, questionVersionId: "q3", sectionKey: "GONE", required: true, sortOrder: 3 },
  ],
  compositionRules: [],
  questionVersionBank: bank,
  ruleVersionBank: [],
} as never;
const selected = { id: "qn", status: "DRAFT", draftVersionId: versionId, versionRowVersion: 1 } as never;

describe("questionnaire composition editor", () => {
  it("groups questions by folded section and names each move button after its question", () => {
    const html = renderToStaticMarkup(<QuestionnaireCompositionEditor workspace={workspace} selected={selected} locale="fr" organizationId={null} />);
    expect(html.match(/<details[^>]*class="franchise-composition-section"/g)).toHaveLength(2);
    expect(html).toMatch(/<details open="" class="franchise-composition-section"><summary>Cadrage <small>\(2\)<\/small>/);
    expect(html).toContain('aria-label="Monter : Question 2"');
    expect(html).toContain('aria-label="Retirer de cette version : Question 3"');
    // A question whose section no longer exists still shows, in the first section.
    expect(html).toContain("Question 3");
    expect(html).not.toContain(">Monter</button>");
  });
});
