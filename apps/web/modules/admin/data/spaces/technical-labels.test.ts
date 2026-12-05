import { describe, expect, it } from "vitest";
import { adminStatusLabel, applyAdminGlossary, basisPointsLabel, decisionLabel, environmentLabel, notificationTemplateLabel, rewardRuleLabel } from "./technical-labels";

describe("libellés lisibles des codes admin", () => {
  it("traduit les modèles de notifications connus en FR et AR", () => {
    expect(notificationTemplateLabel("CLIENT_TRIAL_ENDING", "fr")).toBe("Fin prochaine de l’essai client");
    expect(notificationTemplateLabel("CLIENT_TRIAL_ENDING", "ar")).toBe("قرب نهاية تجربة العميل");
  });
  it("utilise le sujet actif ou un libellé générique pour les codes générés", () => {
    expect(notificationTemplateLabel("ACTIONS_1CCD3393E86A421C9165EDCEBB2B6CFD", "fr", "Relance {{reference}} à traiter")).toBe("Relance à traiter");
    expect(notificationTemplateLabel("ACTIONS_1CCD3393E86A421C9165EDCEBB2B6CFD", "fr")).toBe("Modèle de notification personnalisé");
    expect(notificationTemplateLabel("WEEKLY_SUMMARY", "fr")).toBe("Weekly summary");
  });
  it("traduit décisions, environnements et statuts", () => {
    expect(decisionLabel("APPROVE", "fr")).toBe("Approuvée");
    expect(decisionLabel("REJECT", "ar")).toBe("مرفوضة");
    expect(environmentLabel("DEVELOPMENT", "fr")).toBe("Environnement de développement");
    expect(adminStatusLabel("VERIFIED", "fr")).toBe("Vérifiée");
    expect(adminStatusLabel("ACTIVE", "fr")).toBe("Active");
  });
  it("convertit les points de base sans flottant", () => {
    expect(basisPointsLabel(750, "fr")).toBe("7,5 %");
    expect(basisPointsLabel(1000, "fr")).toBe("10 %");
    expect(basisPointsLabel(1234, "fr")).toBe("12,34 %");
    expect(basisPointsLabel(5, "fr")).toBe("0,05 %");
  });
  it("rend les règles de récompense lisibles", () => {
    expect(rewardRuleLabel("BONUS_9343D121_AR", "fr")).toBe("Bonus de parrainage · version arabe");
    expect(rewardRuleLabel("BONUS_9343D121_FR", "ar")).toBe("مكافأة الإحالة · النسخة الفرنسية");
  });
  it("applique le glossaire", () => {
    expect(applyAdminGlossary("Validation à quatre yeux et AAL2", "fr")).toBe("Validation à double validation et authentification renforcée");
  });
});
