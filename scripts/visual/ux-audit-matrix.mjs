import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { visualRouteInventory } from "./route-inventory.mjs";

const root = resolve(import.meta.dirname, "../..");
export const UX_STATES = ["nominal", "vide", "chargement", "erreur", "accès_refusé"];
export const UX_WIDTHS = [360, 768, 1440];
export const UX_LOCALES = ["fr", "ar"];

export function rolesForSpace(space) {
  if (space === "public") return ["anonyme"];
  if (space === "shared") return ["client", "sous_traitant", "franchisé", "admin"];
  return [{ client: "client", provider: "sous_traitant", franchise: "franchisé", admin: "admin" }[space]];
}

function readReports(directory, dynamic, index) {
  if (!existsSync(directory)) return;
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".json"))) {
    const path = resolve(directory, file);
    const report = JSON.parse(readFileSync(path, "utf8"));
    for (const row of report.rows ?? []) {
      const route = dynamic ? row.template : row.route;
      if (route === undefined || row.issues?.includes("dynamic-id-required")) continue;
      const locale = dynamic ? row.locale : report.locale;
      const width = dynamic ? row.width : report.viewport;
      const role = rolesForSpace(report.space)[0];
      index.set(`${route}|${role}|${locale}|${width}`, {
        row, reportPath: relative(root, path).replaceAll("\\", "/"),
        axeExecuted: Boolean(row.axeExecuted ?? (!dynamic && report.axeExecuted && row.rendered && row.screenshot)),
      });
    }
  }
}

export function evidenceIndex(evidenceRoots) {
  const index = new Map();
  for (const evidenceRoot of evidenceRoots) {
    readReports(resolve(evidenceRoot, "reports"), false, index);
    readReports(resolve(evidenceRoot, "dynamic/reports"), true, index);
  }
  return index;
}

function statusFor(evidence) {
  if (!evidence) return { render: "NON_TESTÉ", accessibility: "NON_TESTÉ", action: "NON_TESTÉ", issues: "" };
  const issues = evidence.row.issues ?? [];
  const renderIssues = issues.filter((issue) => issue !== "accessibility" && !issue.startsWith("axe:"));
  const render = renderIssues.length || evidence.row.rendered === false ? "ÉCHOUÉ" : "PASSÉ";
  const accessibility = !evidence.axeExecuted ? "NON_TESTÉ"
    : issues.some((issue) => issue === "accessibility" || issue.startsWith("axe:")) ? "ÉCHOUÉ" : "PASSÉ";
  const actionResults = evidence.row.actionResults ?? [];
  const action = !actionResults.length ? "NON_TESTÉ" : actionResults.every((result) => result.passed) ? "PASSÉ" : "ÉCHOUÉ";
  return { render, accessibility, action, issues: issues.join("; ") };
}

export function buildMatrix(inventory, index) {
  return inventory.flatMap(({ route, space, dynamic, file }) => rolesForSpace(space).flatMap((role) =>
    UX_LOCALES.flatMap((locale) => UX_WIDTHS.flatMap((width) => UX_STATES.map((state) => {
      const evidence = state === "nominal" ? index.get(`${route}|${role}|${locale}|${width}`) : undefined;
      const check = statusFor(evidence);
      return {
        route, space, role, locale, width, state, dynamic, file,
        objective: typeof evidence?.row.heading === "string" ? evidence.row.heading : "",
        primaryActionCandidate: evidence?.row.actionCandidates?.[0]?.name ?? "",
        finding: check.issues, correction: "",
        executedTest: evidence ? (dynamic ? "visual-dynamic-matrix" : "visual-route-matrix") : "",
        render: check.render, accessibility: check.accessibility,
        comprehension: "NON_TESTÉ", action: check.action,
        overall: check.render === "ÉCHOUÉ" || check.accessibility === "ÉCHOUÉ" || check.action === "ÉCHOUÉ" ? "ÉCHOUÉ" : "NON_TESTÉ",
        issues: check.issues, evidence: evidence?.reportPath ?? "",
        screenshot: evidence?.row.screenshot ? relative(root, evidence.row.screenshot).replaceAll("\\", "/") : "",
      };
    })))));
}

function csvCell(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

export function matrixCsv(rows) {
  const columns = ["route", "space", "role", "locale", "width", "state", "dynamic", "file", "objective", "primaryActionCandidate", "finding", "correction", "executedTest", "render", "accessibility", "comprehension", "action", "overall", "issues", "evidence", "screenshot"];
  return [columns.join(","), ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(","))].join("\n") + "\n";
}

function summaryMarkdown(rows, sha, dirty, roots) {
  const nominal = rows.filter((row) => row.state === "nominal");
  const count = (key, value) => nominal.filter((row) => row[key] === value).length;
  const routes = new Set(rows.map((row) => row.route));
  const failures = nominal.filter((row) => row.overall === "ÉCHOUÉ");
  return `# Audit UX de toutes les pages — 4 décembre 2026\n\n` +
    `Candidat : \`${sha}\`${dirty ? " (modifications locales en cours)" : " (arbre propre)"}. Inventaire : **${routes.size} routes**, ${rows.length} combinaisons route × rôle × langue × largeur × état.\n\n` +
    `| Contrôle de l’état nominal | Passé | Échoué | Non testé |\n| --- | ---: | ---: | ---: |\n` +
    `| Rendu | ${count("render", "PASSÉ")} | ${count("render", "ÉCHOUÉ")} | ${count("render", "NON_TESTÉ")} |\n` +
    `| Accessibilité automatisée | ${count("accessibility", "PASSÉ")} | ${count("accessibility", "ÉCHOUÉ")} | ${count("accessibility", "NON_TESTÉ")} |\n` +
    `| Compréhension humaine | ${count("comprehension", "PASSÉ")} | ${count("comprehension", "ÉCHOUÉ")} | ${count("comprehension", "NON_TESTÉ")} |\n` +
    `| Résultat de l’action principale | ${count("action", "PASSÉ")} | ${count("action", "ÉCHOUÉ")} | ${count("action", "NON_TESTÉ")} |\n\n` +
    `Les états vide, chargement, erreur et accès refusé restent **non testés** tant qu’un scénario dédié ne les a pas réellement provoqués. Un rendu et un contrôle axe réussis ne valident pas la compréhension ou le comportement d’un bouton.\n\n` +
    `Rapports locaux utilisés : ${roots.length ? roots.map((path) => `\`${relative(root, path).replaceAll("\\", "/")}\``).join(", ") : "aucun"}.\n\n` +
    `Échecs automatiques : ${failures.length ? failures.map((row) => `\`${row.locale}/${row.route}\` (${row.role}, ${row.width} px : ${row.issues || "voir rapport"})`).join(" ; ") : "aucun dans les vues exécutées"}.\n\n` +
    `La matrice détaillée se trouve dans [UX_ALL_PAGES_2026-12-04.csv](./UX_ALL_PAGES_2026-12-04.csv). Aucun visa global de qualité ou de mise en production n’est déduit de ces chiffres.\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const roots = process.argv.slice(2).map((path) => resolve(path));
  const outputDir = resolve(root, "docs/audits");
  const rows = buildMatrix(visualRouteInventory(), evidenceIndex(roots));
  const sha = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const dirty = Boolean(execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" }).trim());
  mkdirSync(dirname(resolve(outputDir, "UX_ALL_PAGES_2026-12-04.csv")), { recursive: true });
  writeFileSync(resolve(outputDir, "UX_ALL_PAGES_2026-12-04.csv"), matrixCsv(rows));
  writeFileSync(resolve(outputDir, "UX_ALL_PAGES_2026-12-04.md"), summaryMarkdown(rows, sha, dirty, roots));
  console.log(JSON.stringify({ routes: new Set(rows.map((row) => row.route)).size, combinations: rows.length,
    nominalRendered: rows.filter((row) => row.state === "nominal" && row.render === "PASSÉ").length,
    failed: rows.filter((row) => row.overall === "ÉCHOUÉ").length }));
}
