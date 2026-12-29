import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { arabicTranslationRows, translationMigration, translationMigrationSql } from './arabic-migration.ts';
import { categoryArabic, libraryArabic, loadArabicCatalog, questionArabic, questionnaireTitles, serviceArabic, subcategoryArabic } from './arabic.ts';

const source = resolve(import.meta.dirname, '..', '..', 'catalogue', 'Matricia_Catalogue_Metier_V1');
function csv(name: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  const text = readFileSync(resolve(source, name), 'utf8').replace(/^\uFEFF/u, '');
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]!;
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/u, '')); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(header!.map((h, i) => [h, r[i] ?? ''])));
}
const arabicLetter = /[\u0600-\u06FF]/u;
const catalog = loadArabicCatalog();
const libraries = csv('libraries.csv');
const services = Object.fromEntries(csv('services.csv').map((row) => [row.code!, row]));
const questions = readFileSync(resolve(source, 'questions_all.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);

function assertArabic(value: string, where: string) {
  assert.ok(arabicLetter.test(value), `${where}: no Arabic letter in « ${value} »`);
  assert.ok(!/\{[A-Z]+\}/u.test(value), `${where}: unresolved placeholder in « ${value} »`);
}

test('every library, category, subcategory and service has a complete Arabic text', () => {
  for (const row of libraries) for (const [field, value] of Object.entries(libraryArabic(catalog, row.code!))) assertArabic(value, `${row.code}.${field}`);
  for (const row of csv('categories.csv')) for (const [field, value] of Object.entries(categoryArabic(catalog, row.code!, row.library_code!))) assertArabic(value, `${row.code}.${field}`);
  for (const row of csv('subcategories.csv')) for (const [field, value] of Object.entries(subcategoryArabic(catalog, row.code!, row.library_code!))) assertArabic(value, `${row.code}.${field}`);
  assert.equal(Object.keys(services).length, 200);
  for (const row of Object.values(services)) for (const [field, value] of Object.entries(serviceArabic(catalog, row))) assertArabic(value, `${row.code}.${field}`);
});

test('every one of the 6 000 questions resolves to an Arabic label, help and section', () => {
  assert.equal(questions.length, 6000);
  for (const row of questions) {
    const arabic = questionArabic(catalog, row, services);
    assertArabic(arabic.label_ar, `${row.question_id}.label`);
    assertArabic(arabic.section_ar, `${row.question_id}.section`);
    if (row.help_fr) assertArabic(arabic.help_ar, `${row.question_id}.help`);
  }
});

test('one Arabic template stands for exactly one French wording, once service values are factored out', () => {
  const wording = new Map<string, Set<string>>();
  for (const row of questions) {
    const service = services[row.service_code as string];
    let label = String(row.label_fr); let help = String(row.help_fr);
    const library = libraries.find((item) => item.code === row.library_code)!;
    const swap = (from: string, to: string) => { label = label.split(from).join(to); help = help.split(from).join(to); };
    if (service) {
      const focus = /^RFQ_FOCUS_([1-5])$/u.exec(String(row.template_key));
      if (focus) swap(`« ${(JSON.parse(service.focus_terms!) as string[])[Number(focus[1]) - 1]} »`, '«F»');
      swap(`« ${service.name_fr} »`, '«S»'); swap(`(${service.unit_label_fr})`, '(U)'); swap(` en ${service.unit_label_fr}.`, ' en U.');
    }
    swap(`« ${library.name_fr} »`, '«L»');
    const key = String(row.template_key);
    wording.set(key, (wording.get(key) ?? new Set()).add(`${label}\u0000${help}`));
  }
  const ambiguous = [...wording].filter(([, set]) => set.size !== 1).map(([key]) => key);
  assert.deepEqual(ambiguous, []);
  assert.equal(wording.size, Object.keys(catalog.templates).filter((key) => !key.startsWith('_')).length);
});

test('a French phrase is never left in an Arabic field', () => {
  const sample = questionArabic(catalog, questions.find((row) => row.template_key === 'RFQ_FOCUS_3' && row.service_code === 'IT-NETWORK')!, services);
  assert.equal(sample.label_ar, 'ما هي الأحجام أو الترددات أو المستويات أو القدرات المنتظرة بالنسبة لـ«الصبيب المنتظر»؟');
  assert.doesNotMatch(sample.label_ar + sample.help_ar, /[A-Za-zÀ-ÿ]{4,}/u);
});

test('questionnaires get a readable title instead of their technical code', () => {
  const titles = questionnaireTitles(catalog, 'RFQ', { code: 'COM', name_fr: 'Communication, marketing et création' }, services['COM-BRAND']);
  assert.deepEqual(titles, { title_fr: 'Demande de devis — Plateforme de marque et stratégie de branding', title_ar: 'طلب عرض سعر — منصة العلامة واستراتيجية بناء العلامة' });
  assertArabic(questionnaireTitles(catalog, 'DIAGNOSTIC', { code: 'IT', name_fr: 'Informatique' }).title_ar, 'diagnostic title');
  assertArabic(questionnaireTitles(catalog, 'PROVIDER_QUALIFICATION', { code: 'IT', name_fr: 'Informatique' }).title_ar, 'provider title');
});

test('the generated SQL migration is in step with the translation files', async () => {
  assert.equal(translationMigrationSql(await arabicTranslationRows()), readFileSync(translationMigration, 'utf8'), 'run node --experimental-strip-types scripts/catalog-import/arabic-migration.ts');
});
