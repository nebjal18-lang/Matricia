import assert from "node:assert/strict";
import { test } from "node:test";
import { lintPageText } from "./ux-content-lint.mjs";

const clear = "Mes finances\nPaiements d’abonnement et règlements de missions confirmés pour votre organisation.";

test("clear French copy raises no finding", () => {
  assert.deepEqual(lintPageText({ text: clear, locale: "fr" }), []);
});

test("technical codes and leaked values are flagged", () => {
  const findings = lintPageText({ text: `${clear}\nStatut : PAYMENT_SUCCEEDED\nMontant : undefined`, locale: "fr" });
  assert.ok(findings.includes("code-brut:PAYMENT_SUCCEEDED"));
  assert.ok(findings.includes("valeur-technique:undefined"));
});

test("French left untranslated on an Arabic page is flagged", () => {
  const text = "أموالي\nمدفوعات الاشتراك وتسويات المهام المؤكدة لمؤسستكم.\nAucune opération ne correspond à vos filtres pour le moment.";
  assert.match(lintPageText({ text, locale: "ar" }).join(" "), /francais-sur-page-ar/u);
});

test("near-empty pages and repeated sentences are flagged", () => {
  assert.deepEqual(lintPageText({ text: "Titre", locale: "fr" }), ["contenu-quasi-vide"]);
  const repeated = `${clear}\nPréparez vos contenus et suivez leur publication.\nPréparez vos contenus et suivez leur publication.`;
  assert.match(lintPageText({ text: repeated, locale: "fr" }).join(" "), /texte-repete/u);
});
