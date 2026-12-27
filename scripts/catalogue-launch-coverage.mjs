#!/usr/bin/env node
// Mesure en lecture seule la complétude FR et AR des bibliothèques ouvertes au lancement (plan 6.1).
// Sources : catalogue/Matricia_Catalogue_Metier_V1 (FR), approved-ar.json (noms arabes services et sous-catégories),
// docs/catalogue/TRADUCTIONS_AR_SERVICES_A_VALIDER_2026-12-08.csv (validation humaine des noms de services).
// N'affiche que des compteurs, jamais le contenu des questions. Option --strict : code 1 s'il reste un manque.
// Usage : node scripts/catalogue-launch-coverage.mjs [--libraries=ACC,COM,IT] [--strict]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const strict = args.includes("--strict");
const librariesArg = args.find((arg) => arg.startsWith("--libraries="));
const libraries = (librariesArg ? librariesArg.slice("--libraries=".length) : "ACC,COM,IT").split(",").map((code) => code.trim().toUpperCase()).filter(Boolean);

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^﻿/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') { cell += '"'; index += 1; } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows;
  return body.filter((values) => values.length === header.length).map((values) => Object.fromEntries(header.map((key, index) => [key, values[index]])));
}

const readCsv = (relativePath) => parseCsv(fs.readFileSync(path.join(root, relativePath), "utf8"));
const filled = (value) => typeof value === "string" && value.trim().length > 0;
const catalogue = "catalogue/Matricia_Catalogue_Metier_V1/";
const approved = JSON.parse(fs.readFileSync(path.join(root, "apps/web/modules/public/data/catalogue/approved-ar.json"), "utf8"));
const proposals = new Map(readCsv("docs/catalogue/TRADUCTIONS_AR_SERVICES_A_VALIDER_2026-12-08.csv").map((row) => [row.code, row]));
const services = readCsv(`${catalogue}services.csv`);
const subcategories = readCsv(`${catalogue}subcategories.csv`);
const questionFiles = [
  ["diagnostic", `${catalogue}questions_diagnostic.csv`],
  ["qualification", `${catalogue}questions_provider_qualification.csv`],
  ["rfq", `${catalogue}questions_rfq.csv`],
];
const questions = questionFiles.map(([phase, file]) => [phase, readCsv(file)]);

let gaps = 0;
const report = libraries.map((library) => {
  const libraryServices = services.filter((row) => row.library_code === library);
  const librarySubcategories = subcategories.filter((row) => row.library_code === library);
  const serviceAr = libraryServices.filter((row) => filled(approved.services[row.code])).length;
  const serviceValidated = libraryServices.filter((row) => filled(proposals.get(row.code)?.valide_par)).length;
  const subcategoryAr = librarySubcategories.filter((row) => filled(approved.categories[row.code])).length;
  const questionStats = Object.fromEntries(questions.map(([phase, rows]) => {
    const own = rows.filter((row) => row.library_code === library);
    return [phase, { total: own.length, labelFr: own.filter((row) => filled(row.label_fr)).length, helpFr: own.filter((row) => filled(row.help_fr)).length, labelAr: own.filter((row) => /[؀-ۿ]/u.test(row.label_fr)).length }];
  }));
  const questionTotal = Object.values(questionStats).reduce((sum, item) => sum + item.total, 0);
  const questionAr = Object.values(questionStats).reduce((sum, item) => sum + item.labelAr, 0);
  const frGaps = libraryServices.filter((row) => !filled(row.name_fr) || !filled(row.description_fr) || !filled(row.standard_deliverables_fr) || !filled(row.standard_proof_fr)).length
    + Object.values(questionStats).reduce((sum, item) => sum + (item.total - item.labelFr), 0);
  gaps += frGaps + (libraryServices.length - serviceAr) + (librarySubcategories.length - subcategoryAr) + (questionTotal - questionAr);
  return { library, services: libraryServices.length, serviceNameAr: serviceAr, serviceNameArValidatedByHuman: serviceValidated, subcategories: librarySubcategories.length, subcategoryNameAr: subcategoryAr, questions: questionTotal, questionsWithArabicText: questionAr, gapsFr: frGaps, byPhase: questionStats };
});

console.log(JSON.stringify({ libraries, report }, null, 2));
if (strict && gaps > 0) {
  console.error(`COVERAGE_GAPS: ${gaps}`);
  process.exitCode = 1;
}
