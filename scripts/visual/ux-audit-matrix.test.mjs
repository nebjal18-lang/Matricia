import assert from "node:assert/strict";
import { test } from "node:test";
import { buildMatrix, matrixCsv } from "./ux-audit-matrix.mjs";

const inventory = [
  { route: "", space: "public", dynamic: false, file: "home.tsx" },
  { route: "organisation", space: "shared", dynamic: false, file: "organisation.tsx" },
];

test("a passing render never grants an unreviewed UX visa", () => {
  const evidence = new Map([["|anonyme|fr|360", { row: { route: "", rendered: true, issues: [], screenshot: null }, reportPath: "proof.json", axeExecuted: true }]]);
  const rows = buildMatrix(inventory, evidence);
  const homepage = rows.find((row) => row.route === "" && row.role === "anonyme" && row.locale === "fr" && row.width === 360 && row.state === "nominal");
  assert.equal(homepage.render, "PASSÉ");
  assert.equal(homepage.accessibility, "PASSÉ");
  assert.equal(homepage.comprehension, "NON_TESTÉ");
  assert.equal(homepage.action, "NON_TESTÉ");
  assert.equal(homepage.overall, "NON_TESTÉ");
  assert.equal(rows.length, 150);
  assert.match(matrixCsv(rows), /"organisation","shared","admin","ar","1440","accès_refusé"/u);
});

test("an accessibility failure is reported without hiding a successful render", () => {
  const evidence = new Map([["|anonyme|ar|768", { row: { rendered: true, issues: ["axe:color-contrast"] }, reportPath: "proof.json", axeExecuted: true }]]);
  const row = buildMatrix(inventory, evidence).find((entry) => entry.route === "" && entry.locale === "ar" && entry.width === 768 && entry.state === "nominal");
  assert.equal(row.render, "PASSÉ");
  assert.equal(row.accessibility, "ÉCHOUÉ");
  assert.equal(row.overall, "ÉCHOUÉ");
  assert.equal(row.issues, "axe:color-contrast");
});

test("verified link results are recorded without granting comprehension", () => {
  const evidence = new Map([["|anonyme|fr|360", { row: { rendered: true, issues: [], actionResults: [{ name: "Voir", destination: "/fr/next", passed: true }] }, reportPath: "proof.json", axeExecuted: false }]]);
  const row = buildMatrix(inventory, evidence).find((entry) => entry.route === "" && entry.locale === "fr" && entry.width === 360 && entry.state === "nominal");
  assert.equal(row.action, "PASSÉ");
  assert.equal(row.accessibility, "NON_TESTÉ");
  assert.equal(row.overall, "NON_TESTÉ");
});
