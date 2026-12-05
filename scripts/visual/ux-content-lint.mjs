import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/*
 * Comprehension lint over the visible text captured by the visual route matrix.
 * It flags copy a user cannot understand: technical codes, leaked placeholders,
 * text in the wrong language, near-empty pages and repeated sentences. It never
 * grants a UX visa: a clean page still needs a human review of its capture.
 */

const LEAKS = /\b(?:undefined|null|NaN|Invalid Date)\b|\[object Object\]|\{\{|\}\}|\bTODO\b|\bFIXME\b|lorem ipsum/iu;
// SNAKE_CASE identifiers (FRANCHISE_OWNER, PAYMENT_SUCCEEDED) are database or enum values, never user copy.
const RAW_CODE = /\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)+\b/gu;
const ARABIC = /[؀-ۿ]/u;
const FRENCH_WORDS = /\b(?:le|la|les|des|du|une|vos|votre|pour|avec|dans|sur|est|sont|aucun|aucune)\b/giu;

function sentences(text) {
  return text.split(/\n+/u).map((line) => line.trim()).filter((line) => line.length >= 25);
}

export function lintPageText({ text, locale }) {
  const findings = [];
  const body = String(text ?? "");
  if (body.replace(/\s+/gu, "").length < 80) findings.push("contenu-quasi-vide");
  const leak = body.match(LEAKS);
  if (leak) findings.push(`valeur-technique:${leak[0]}`);
  const codes = [...new Set(body.match(RAW_CODE) ?? [])];
  if (codes.length) findings.push(`code-brut:${codes.slice(0, 3).join("|")}`);
  const lines = sentences(body);
  if (locale === "fr") {
    const arabic = lines.find((line) => ARABIC.test(line));
    if (arabic) findings.push(`arabe-sur-page-fr:${arabic.slice(0, 60)}`);
  } else {
    const french = lines.find((line) => !ARABIC.test(line) && (line.match(FRENCH_WORDS) ?? []).length >= 2);
    if (french) findings.push(`francais-sur-page-ar:${french.slice(0, 60)}`);
  }
  const seen = new Map();
  for (const line of lines) seen.set(line, (seen.get(line) ?? 0) + 1);
  const repeated = [...seen].find(([, count]) => count > 1);
  if (repeated) findings.push(`texte-repete:${repeated[0].slice(0, 60)}`);
  return findings;
}

export function lintReports(evidenceRoots) {
  const results = [];
  for (const root of evidenceRoots) {
    const directory = resolve(root, "reports");
    if (!existsSync(directory)) continue;
    for (const file of readdirSync(directory).filter((name) => name.endsWith(".json"))) {
      const report = JSON.parse(readFileSync(resolve(directory, file), "utf8"));
      for (const row of report.rows ?? []) {
        if (!row.rendered || typeof row.text !== "string") continue;
        const findings = lintPageText({ text: row.text, locale: report.locale });
        if (findings.length) results.push({ route: row.route, space: report.space, locale: report.locale, width: report.viewport, findings });
      }
    }
  }
  return results;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const results = lintReports(process.argv.slice(2));
  // One line per route and finding, widths folded together, so the output stays short.
  const grouped = new Map();
  for (const { route, space, locale, width, findings } of results) {
    for (const finding of findings) {
      const key = `${space} ${locale}/${route} :: ${finding}`;
      grouped.set(key, [...(grouped.get(key) ?? []), width]);
    }
  }
  for (const [key, widths] of [...grouped].sort()) console.log(`${key} [${[...new Set(widths)].join(",")}]`);
  console.log(`total ${grouped.size}`);
}
