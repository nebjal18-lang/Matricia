#!/usr/bin/env node
// Builds packages/prediagnostic-engine/rules/prediagnostic-rules-v1.json from the validated
// content in docs/refonte-sans-catalogue/prediagnostic/*.md (validated by Jalil-NEOXA on 2026-12-06).
// Question tables are parsed from the documents; orders, visibility and start keys, written in prose
// in the documents, are transcribed below. Run: node scripts/prediagnostic/build-rules-v1.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const docs = join(root, "docs", "refonte-sans-catalogue", "prediagnostic");
const out = join(root, "packages", "prediagnostic-engine", "rules", "prediagnostic-rules-v1.json");

const SERVICE = /\b((?:ACC|IT|SALES|COM|LEGAL|INS|HR|LOG|BTP|QHSE)-[A-Z0-9]+(?:-[A-Z0-9]+)*)\b/;
const SECTORS = ["IND", "COMM", "SERV", "BTPI", "HORECA", "AGRO", "TRANS", "SANTE", "AUTRE"];
const SIZES = ["SOLO", "TPE", "PE", "ME"];

const domainFiles = {
  finance: "01_COMPTABILITE.md",
  digital: "02_INFORMATIQUE.md",
  customers: "03_CLIENTS.md",
  legal_risk: "04_CONTRATS_ASSURANCES.md",
  team: "05_EQUIPE.md",
  operations: "06_OPERATIONS.md",
  quality: "07_QUALITE.md",
};
const domainLibraries = {
  finance: ["ACC"], digital: ["IT"], customers: ["SALES", "COM"], legal_risk: ["LEGAL", "INS"],
  team: ["HR"], operations: ["LOG", "BTP"], quality: ["QHSE"],
};

// Start keys chosen by a routing answer ("Départ …" in the documents).
const startKeys = {
  "CLI-A1": { a: "SALES", b: "SALES", c: "COM", d: "COM", e: "SALES_CX" },
  "JUR-A1": { a: "LEGAL_CONTRACTS", b: "LEGAL_LITIGATION", c: "LEGAL_CORP", d: "LEGAL_COMPLIANCE", e: "INS" },
  "OPS-A1": { a: "LOG_PURCHASING", b: "LOG_STOCK", c: "LOG_INTL", d: "BTP_WORKS", e: "BTP_MAINT" },
  "G-CLI": { a: "SALES", b: "COM", c: "SALES_CX" },
  "G-JUR": { a: "LEGAL_LITIGATION", b: "LEGAL_CONTRACTS", c: "INS" },
  "G-OPS": { a: "LOG_PURCHASING", b: "LOG_STOCK", c: "BTP_WORKS" },
};
const routingQuestion = { customers: "CLI-A1", legal_risk: "JUR-A1", operations: "OPS-A1" };

// "Ordre initial" sections.
const orders = {
  finance: { DEFAULT: ["ACC-S1", "ACC-S3", "ACC-S2", "ACC-S4", "ACC-S5", "ACC-S6"] },
  digital: { DEFAULT: ["IT-S1", "IT-S2", "IT-S3", "IT-S4"] },
  customers: {
    SALES: ["SALES-S2", "SALES-S1", "SALES-S3", "SALES-S4", "COM-S2", "COM-S1"],
    COM: ["COM-S1", "COM-S2", "COM-S3", "COM-S4", "SALES-S2"],
    SALES_CX: ["SALES-S3", "SALES-S1", "SALES-S2"],
  },
  legal_risk: {
    LEGAL_CONTRACTS: ["LEGAL-S1", "LEGAL-S2", "LEGAL-S3", "LEGAL-S5", "INS-S1"],
    LEGAL_LITIGATION: ["LEGAL-S3", "LEGAL-S1", "LEGAL-S2"],
    LEGAL_CORP: ["LEGAL-S4", "LEGAL-S5", "LEGAL-S1"],
    LEGAL_COMPLIANCE: ["LEGAL-S5", "LEGAL-S1", "LEGAL-S4"],
    INS: ["INS-S1", "INS-S2", "INS-S3", "INS-S4", "LEGAL-S1"],
  },
  team: { DEFAULT: ["HR-S1", "HR-S2", "HR-S4", "HR-S3", "HR-S5"], SOLO: ["HR-S2", "HR-S1", "HR-S5"] },
  operations: {
    LOG_PURCHASING: ["LOG-S1", "LOG-S2", "LOG-S3"],
    LOG_STOCK: ["LOG-S2", "LOG-S1", "LOG-S3"],
    LOG_INTL: ["LOG-S3", "LOG-S1", "LOG-S2"],
    BTP_WORKS: ["BTP-S1", "BTP-S2", "BTP-S3", "BTP-S4"],
    BTP_MAINT: ["BTP-S3", "BTP-S4", "BTP-S1"],
  },
  quality: {
    DEFAULT: ["QHSE-S1", "QHSE-S2", "QHSE-S4", "QHSE-S5", "QHSE-S3", "QHSE-S6"],
    AGRO: ["QHSE-S5", "QHSE-S1", "QHSE-S2", "QHSE-S4", "QHSE-S3", "QHSE-S6"],
    HORECA: ["QHSE-S5", "QHSE-S1", "QHSE-S2", "QHSE-S4", "QHSE-S3", "QHSE-S6"],
    BTPI: ["QHSE-S4", "QHSE-S1", "QHSE-S2", "QHSE-S5", "QHSE-S3", "QHSE-S6"],
  },
};

// "Visible :" lines. hide: the question is not asked; show: asked only when one condition holds;
// hideOptions: options hidden for a context.
const visibility = {
  "ACC-S4": { hide: [{ size: ["SOLO"], answer: { question: "ACC-S3", options: ["a"] } }] },
  "ACC-S6": { hideOptions: [{ options: ["d", "e"], sector: ["SERV", "SANTE"] }] },
  "IT-S4": { hide: [{ size: ["SOLO"] }] },
  "SALES-S4": { hideOptions: [{ options: ["c", "d", "e"], size: ["SOLO"] }] },
  "COM-S4": { hide: [{ size: ["SOLO"], answer: { question: "CLI-A1", options: ["a", "b"] } }] },
  "LEGAL-S2": { hide: [{ size: ["SOLO"] }] },
  "HR-S3": { hide: [{ size: ["SOLO"] }] },
  "HR-S4": { hide: [{ size: ["SOLO"] }] },
  "LOG-S2": { hide: [{ sector: ["SERV"], notAnswer: { question: "OPS-A1", options: ["b"] } }] },
  "BTP-S2": { show: [{ answer: { question: "BTP-S1", options: ["b", "c", "d"] } }] },
  "QHSE-S3": { hide: [{ sector: ["SERV"], notAnswer: { question: "QHSE-P1", options: ["b"] } }, { size: ["SOLO"], notAnswer: { question: "QHSE-P1", options: ["b"] } }] },
  "QHSE-S6": { show: [{ sector: ["IND", "AGRO", "SANTE"] }, { answer: { question: "QHSE-R2", options: ["a"] } }] },
  "G-EQU": { hideOptions: [{ options: ["b", "c"], size: ["SOLO"] }] },
};
// Label overrides by context (G-EQU for a sole trader).
const labelOverrides = {
  "G-EQU": [{ option: "a", size: ["SOLO"], fr: "Je voudrais recruter ma première personne", ar: "أود توظيف أول شخص" }],
};

// "Lien avec d'autres domaines": related needs proposed when an answer is chosen.
const crossLinks = {
  team: [{ question: "HR-S4", options: ["d"], service: "LEGAL-HR-DISPUTE" }],
  operations: [
    { question: "BTP-S1", options: ["b", "c"], service: "INS-CONSTRUCTION" },
    { question: "BTP-S3", options: ["e"], service: "IT-CCTV-IOT" },
  ],
  quality: [
    { question: "QHSE-S4", options: ["b"], service: "INS-WORK-ACC" },
    { question: "QHSE-S2", options: ["d"], service: "LOG-SUP-QUAL" },
  ],
};

const read = (file) => readFileSync(join(docs, file), "utf8").replace(/\r\n/g, "\n");
const cells = (line) => line.split("|").slice(1, -1).map((cell) => cell.trim());
const delta = (text) => Number(text.replace("−", "-"));

function parseEffects(questionId, optionId, text) {
  const effects = [];
  const exclude = [];
  let urgent = false;
  let start;
  let domainPoints;
  let closesCategory = false;
  if (text.includes("⚡")) urgent = true;
  if (/Catégorie close/.test(text)) closesCategory = true;
  const domain = text.match(/Domaine (ACC|CLI|IT|JUR|EQU|OPS|QUA) \+(\d)/);
  if (domain) domainPoints = { domain: domain[1], points: Number(domain[2]) };
  if (/[Dd]épart /.test(text)) {
    start = startKeys[questionId]?.[optionId];
    if (!start) throw new Error(`Missing start key for ${questionId} ${optionId}`);
  }
  for (const part of text.replace(/⚡/g, "").split(/[;,]/)) {
    const service = part.match(SERVICE);
    if (!service) continue;
    const rest = part.slice(part.indexOf(service[1]) + service[1].length).trim();
    if (/^exclu/.test(rest)) { exclude.push(service[1]); continue; }
    const weight = rest.match(/^([+−-]\d)/);
    if (!weight) throw new Error(`Unreadable effect "${part}" in ${questionId} ${optionId}`);
    effects.push({ service: service[1], delta: delta(weight[1]) });
  }
  return { effects, exclude, urgent, start, domainPoints, closesCategory };
}

function parseTrigger(id, title) {
  const tied = title.match(/([A-Z]+-[A-Z0-9-]+) et ([A-Z]+-[A-Z0-9-]+) sont à égalité/);
  if (tied) return { tiedServices: [tied[1], tied[2]] };
  const answer = title.match(/si ([A-Z]+-[SRCPA]\d) = ([a-e])\)/);
  if (answer) return { answer: { question: answer[1], options: [answer[2]] } };
  throw new Error(`Approfondissement ${id} without trigger`);
}

function parseQuestions(text) {
  const questions = [];
  let current;
  for (const line of text.split("\n")) {
    const heading = line.match(/^#{3,4} ((?:[A-Z]+-[SRCPA]\d)|(?:G-[A-Z]+)) — (.*)$/);
    if (heading) {
      const id = heading[1];
      const kind = id.startsWith("G-") ? "G" : id.match(/-([SRCPA])\d$/)[1];
      current = { id, kind, title: heading[2], options: [] };
      if (kind === "P") current.trigger = parseTrigger(id, heading[2]);
      questions.push(current);
      continue;
    }
    if (/^#{1,4} /.test(line)) { current = undefined; continue; }
    if (!current) continue;
    const fr = line.match(/^- \*\*FR :\*\* (.*)$/);
    if (fr) { current.fr = fr[1]; continue; }
    const ar = line.match(/^- \*\*AR :\*\* (.*)$/);
    if (ar) { current.ar = ar[1]; continue; }
    const row = line.startsWith("| ") ? cells(line) : null;
    if (row && /^[a-e]$/.test(row[0]) && row.length === 4) {
      current.options.push({ id: row[0], fr: row[1], ar: row[2], ...parseEffects(current.id, row[0], row[3]) });
    }
  }
  for (const question of questions) {
    if (!question.fr || !question.ar || question.options.length === 0) throw new Error(`Incomplete question ${question.id}`);
    delete question.title;
  }
  return questions;
}

function sectionRows(text, heading) {
  const start = text.indexOf(heading);
  if (start < 0) return [];
  const rest = text.slice(start + heading.length);
  const end = rest.search(/\n## /);
  return (end < 0 ? rest : rest.slice(0, end)).split("\n").filter((line) => line.startsWith("| ") && !/^\|[-| ]+\|$/.test(line)).map(cells).slice(1);
}

function parsePriors(text) {
  return sectionRows(text, "Score de départ selon le contexte").map(([contexts, effectsText]) => {
    const codes = [...contexts.matchAll(/`([A-Z]+)`/g)].map((match) => match[1]);
    const when = {};
    const sector = codes.filter((code) => SECTORS.includes(code));
    const size = codes.filter((code) => SIZES.includes(code));
    if (sector.length) when.sector = sector;
    if (size.length) when.size = size;
    if (/Domaine réduit/.test(effectsText)) {
      const keep = effectsText.split(":")[1].split(/seuls possibles/)[0];
      return { when, keepOnly: [...keep.matchAll(new RegExp(SERVICE.source, "g"))].map((match) => match[1]) };
    }
    const parsed = parseEffects("PRIOR", "-", effectsText.replace(/\(sauf réponse explicite\)/, ""));
    return { when, effects: parsed.effects, exclude: parsed.exclude };
  });
}

function parseCondition(text) {
  if (/les deux détectés/.test(text)) return undefined;
  const match = text.match(/(sauf )?([A-Z]+-[SRCPA]\d) = ([a-e](?:(?: ou | et |, )[a-e])*)/);
  if (!match) throw new Error(`Unreadable root cause condition "${text}"`);
  const condition = { question: match[2], options: match[3].split(/ ou | et |, /) };
  return match[1] ? { notAnswer: condition } : { answer: condition };
}

function parseRootCauses(text) {
  return sectionRows(text, "Causes racines").map(([cause, linked, condition]) => ({ cause, linked, ...(parseCondition(condition) ? { when: parseCondition(condition) } : {}) }));
}

function attach(question) {
  const v = visibility[question.id];
  const labels = labelOverrides[question.id];
  return { ...question, ...(v ?? {}), ...(labels ? { labelOverrides: labels } : {}) };
}

const common = read("00_REGLES_COMMUNES.md");
const sectorRows = sectionRows(common, "## 4. Contexte").filter((row) => /^`[A-Z]+`$/.test(row[0]));
const rules = {
  schema: "matricia.prediagnostic.rules",
  version: 1,
  source: "docs/refonte-sans-catalogue/prediagnostic (validé le 2026-12-06)",
  thresholds: { netScore: 6, netMargin: 2, probableMin: 2, minQuestions: 5, maxQuestions: 12, maxNeeds: 3, generalDomainThreshold: 3 },
  labels: {
    none: { fr: "Aucune de ces situations", ar: "لا تنطبق عليّ أي من هذه الحالات" },
    unknown: { fr: "Je ne sais pas", ar: "لا أعرف" },
    generalNone: { fr: "Rien de tout cela", ar: "لا شيء من ذلك" },
  },
  sectors: sectorRows.map(([code, fr, ar]) => ({ code: code.replace(/`/g, ""), fr, ar })),
  sizes: [
    { code: "SOLO", fr: "Je travaille seul(e)", ar: "أعمل بمفردي" },
    { code: "TPE", fr: "1 à 9 personnes", ar: "1 إلى 9 أشخاص" },
    { code: "PE", fr: "10 à 49 personnes", ar: "10 إلى 49 شخصاً" },
    { code: "ME", fr: "50 personnes ou plus", ar: "50 شخصاً أو أكثر" },
  ],
  domains: Object.entries(domainFiles).map(([id, file]) => {
    const text = read(file);
    return {
      id,
      libraries: domainLibraries[id],
      ...(routingQuestion[id] ? { routingQuestion: routingQuestion[id] } : {}),
      priors: parsePriors(text),
      questions: parseQuestions(text).map(attach),
      rootCauses: parseRootCauses(text),
      crossLinks: crossLinks[id] ?? [],
      orders: orders[id],
    };
  }),
};

const general = read("08_BILAN_GENERAL.md");
const generalDomains = { ACC: "finance", CLI: "customers", IT: "digital", JUR: "legal_risk", EQU: "team", OPS: "operations", QUA: "quality" };
rules.general = {
  domainCodes: generalDomains,
  questions: parseQuestions(general).map(attach),
  orders: Object.fromEntries(sectionRows(general, "Ordre selon le secteur").flatMap(([sectors, order]) => [...sectors.matchAll(/`([A-Z]+)`/g)].map((match) => [match[1], order.split(", ").map((code) => code.replace(/^G-/, ""))]))),
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(rules, null, 2) + "\n");
const count = rules.domains.reduce((sum, domain) => sum + domain.questions.length, 0) + rules.general.questions.length;
console.log(`prediagnostic-rules-v1.json: ${rules.domains.length} domains, ${count} questions`);
