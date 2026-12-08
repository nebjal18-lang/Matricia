import { describe, expect, it } from "vitest";
import { emptyAdaptiveDraft, parseAdaptiveDraft, stepBack, switchToDomain, type AdaptiveDraft } from "./adaptive-prediagnostic-storage";

const now = 1_800_000_000_000;
const draft = (overrides: Partial<AdaptiveDraft> = {}): AdaptiveDraft => ({ ...emptyAdaptiveDraft(1, now), domain: "finance", sector: "COMM", size: "PE", ...overrides });

describe("adaptive prediagnostic draft", () => {
  it("round-trips a draft and drops expired or malformed ones", () => {
    const value = draft({ answers: [{ question: "ACC-S1", option: "a" }], asked: { "ACC-S1": { fr: "Question", ar: "سؤال", options: [{ id: "a", fr: "Choix", ar: "اختيار" }] } } });
    expect(parseAdaptiveDraft(JSON.stringify(value), now)).toEqual(value);
    expect(parseAdaptiveDraft(JSON.stringify(value), value.expiresAt + 1)).toBeNull();
    expect(parseAdaptiveDraft(JSON.stringify({ ...value, answers: [{ question: "ACC-S1", option: "texte libre du client" }] }), now)).toBeNull();
    expect(parseAdaptiveDraft(JSON.stringify({ ...value, domain: "mines" }), now)).toBeNull();
    expect(parseAdaptiveDraft("{", now)).toBeNull();
    expect(parseAdaptiveDraft(JSON.stringify({ ...value, version: 3 }), now)).toBeNull();
  });

  it("carries the general answers into the domain and comes back to the general check-up", () => {
    const general = draft({ domain: "general", answers: [{ question: "G-ACC", option: "a" }] });
    const finance = switchToDomain(general, "finance", "ACC");
    expect(finance).toMatchObject({ domain: "finance", answers: [], generalAnswers: [{ question: "G-ACC", option: "a" }], fromGeneral: true, start: "ACC" });
    const answered = { ...finance, answers: [{ question: "ACC-S1", option: "b" }] };
    expect(stepBack(answered)).toMatchObject({ domain: "finance", answers: [] });
    const back = stepBack(finance);
    expect(back).toMatchObject({ domain: "general", answers: [{ question: "G-ACC", option: "a" }], generalAnswers: [], fromGeneral: false });
    expect(back !== "setup" && "start" in back).toBe(false);
  });

  it("returns to the setup screens before the first question", () => {
    expect(stepBack(draft())).toBe("setup");
  });
});
