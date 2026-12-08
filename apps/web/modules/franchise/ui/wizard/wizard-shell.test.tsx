import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/modules/franchise/screens/wizard/actions", () => ({
  saveWizardDraft: vi.fn(),
  closeWizardDraft: vi.fn(),
}));

const { WizardShell } = await import("./wizard-shell");

const FRANCHISE = "11111111-1111-4111-8111-111111111111";

describe("WizardShell", () => {
  it("shows the progress, the step guidance and why it cannot continue yet", () => {
    const html = renderToStaticMarkup(<WizardShell locale="fr" franchiseId={FRANCHISE} kind="SERVICE" draft={null} submit={() => <button type="button">Envoyer</button>} />);
    expect(html).toContain("Créer un service");
    expect(html).toContain('aria-current="step"');
    expect(html).toContain("Rangez le service dans la bonne catégorie");
    expect(html).toContain("Complétez les éléments manquants pour continuer.");
    expect(html).toMatch(/<button type="submit"[^>]*disabled/u);
    expect(html).not.toContain("Abandonner le brouillon");
    expect(html).not.toContain("Envoyer");
  });

  it("resumes a saved draft on its review step and offers the submission when complete", () => {
    const payload = {
      subcategoryId: "c1",
      nameFr: "Audit social", nameAr: "تدقيق اجتماعي",
      descriptionFr: "Un diagnostic complet de vos obligations sociales.", descriptionAr: "تشخيص كامل لالتزاماتكم الاجتماعية في المقاولة.",
      deliverablesFr: "Rapport et plan d'action",
      deliverablesAr: "تقرير وخطة عمل",
    };
    const html = renderToStaticMarkup(<WizardShell locale="fr" franchiseId={FRANCHISE} kind="SERVICE" draft={{ id: "22222222-2222-4222-8222-222222222222", stepIndex: 3, payload, rowVersion: 4 }} submit={() => <button type="button">Envoyer</button>} />);
    expect(html).toContain("Tout est complet. Vous pouvez envoyer.");
    expect(html).toContain("Envoyer");
    expect(html).toContain("Abandonner le brouillon");
  });

  it("renders closed choices as an accessible radio group", () => {
    const html = renderToStaticMarkup(<WizardShell locale="fr" franchiseId={FRANCHISE} kind="QUESTIONNAIRE" draft={{ id: "22222222-2222-4222-8222-222222222222", stepIndex: 2, payload: { titleFr: "Diagnostic RH", titleAr: "تشخيص الموارد", descriptionFr: "Évaluer vos pratiques RH.", descriptionAr: "تقييم ممارساتكم في الموارد البشرية.", sectionLabelFr: "Situation", sectionLabelAr: "الوضعية" }, rowVersion: 2 }} submit={() => <button type="button">Envoyer</button>} />);
    expect(html).toContain("<legend>Sujet sensible</legend>");
    expect(html.match(/type="radio"/gu)).toHaveLength(2);
    expect(html).toContain("Oui, sujet financier ou juridique");
  });

  it("lists blockers on the review step instead of a submit button", () => {
    const html = renderToStaticMarkup(<WizardShell locale="ar" franchiseId={FRANCHISE} kind="INVITE_CLIENT" draft={{ id: "22222222-2222-4222-8222-222222222222", stepIndex: 2, payload: { displayName: "سعيد", email: "a@b.ma", message: "قصير" }, rowVersion: 1 }} submit={() => <button type="button">إرسال</button>} />);
    expect(html).toContain("الرسالة");
    expect(html).not.toContain("إرسال");
  });
});

describe("WizardShell runtime options", () => {
  it("renders runtime choices as a labelled list", () => {
    const html = renderToStaticMarkup(
      <WizardShell locale="fr" franchiseId="f" kind="SERVICE" draft={null} options={{ subcategoryId: [{ value: "s1", label: "Marketing › Audit" }] }} submit={() => null} />,
    );
    expect(html).toContain("<select");
    expect(html).toContain("Marketing › Audit");
  });
});
