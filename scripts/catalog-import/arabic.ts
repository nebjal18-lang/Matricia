import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Arabic text of the Gold Master business catalogue, rebuilt from the translation units in
 * catalogue/Matricia_Catalogue_Metier_V1/translations_ar. The French source is generated
 * (templates, service names, focus terms, units), so the Arabic is generated the same way:
 * one translated unit per meaning, never one per row.
 */
type Row = Record<string, unknown>;
type Hierarchy = {
  _meta: { description_templates: { category: string; subcategory: string } };
  libraries: Record<string, { name_ar: string; description_ar: string }>;
  categories: Record<string, string>;
  subcategories: Record<string, string>;
};
type ServiceTypes = Record<string, [string, string]> & { _description_template: string };
type Templates = Record<string, [string, string | null]> & { _RFQ_TYPE_HELP: string };

export type ArabicCatalog = {
  hierarchy: Hierarchy;
  services: Record<string, { name_ar: string; unit_label_ar: string }>;
  serviceTypes: ServiceTypes;
  focusTerms: Record<string, string>;
  templates: Templates;
  sections: Record<string, string>;
};

export const translationsRoot = resolve(import.meta.dirname, '..', '..', 'catalogue', 'Matricia_Catalogue_Metier_V1', 'translations_ar');

const readJson = <T>(name: string): T => JSON.parse(readFileSync(resolve(translationsRoot, name), 'utf8')) as T;

export function loadArabicCatalog(): ArabicCatalog {
  return {
    hierarchy: readJson('hierarchy.json'),
    services: readJson('services.json'),
    serviceTypes: readJson('service_types.json'),
    focusTerms: readJson('focus_terms.json'),
    templates: readJson('question_templates.json'),
    sections: readJson('sections.json'),
  };
}

function required(value: string | null | undefined, key: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`CATALOG_AR_TRANSLATION_MISSING:${key}`);
  return value;
}

function fill(template: string, values: Record<string, string>, key: string): string {
  const text = template.replace(/\{([A-Z]+)\}/gu, (_, name: string) => required(values[name], `${key}:{${name}}`));
  if (/\{[A-Z]+\}/u.test(text)) throw new Error(`CATALOG_AR_TEMPLATE_UNRESOLVED:${key}`);
  return text;
}

const text = (row: Row, field: string) => (typeof row[field] === 'string' ? (row[field] as string) : '');

export function libraryArabic(catalog: ArabicCatalog, code: string) {
  const library = catalog.hierarchy.libraries[code];
  return { name_ar: required(library?.name_ar, `library:${code}`), description_ar: required(library?.description_ar, `library:${code}:description`) };
}

export function categoryArabic(catalog: ArabicCatalog, code: string, libraryCode: string) {
  const name = required(catalog.hierarchy.categories[code], `category:${code}`);
  return { name_ar: name, description_ar: fill(catalog.hierarchy._meta.description_templates.category, { name, library: libraryArabic(catalog, libraryCode).name_ar }, `category:${code}`) };
}

export function subcategoryArabic(catalog: ArabicCatalog, code: string, libraryCode: string) {
  const name = required(catalog.hierarchy.subcategories[code], `subcategory:${code}`);
  return { name_ar: name, description_ar: fill(catalog.hierarchy._meta.description_templates.subcategory, { name, library: libraryArabic(catalog, libraryCode).name_ar }, `subcategory:${code}`) };
}

export function serviceArabic(catalog: ArabicCatalog, row: Row) {
  const code = text(row, 'code');
  const service = catalog.services[code];
  const name = required(service?.name_ar, `service:${code}`);
  const type = text(row, 'service_type');
  const standard = catalog.serviceTypes[type];
  if (!Array.isArray(standard)) throw new Error(`CATALOG_AR_TRANSLATION_MISSING:service-type:${type}`);
  return {
    name_ar: name,
    unit_label_ar: required(service?.unit_label_ar, `service:${code}:unit`),
    description_ar: fill(catalog.serviceTypes._description_template, { name }, `service:${code}:description`),
    standard_deliverables_ar: required(standard[0], `service-type:${type}:deliverables`),
    standard_proof_ar: required(standard[1], `service-type:${type}:proof`),
  };
}

/** Arabic label, help and section of one question row of questions_all.jsonl. */
export function questionArabic(catalog: ArabicCatalog, row: Row, services: Record<string, Row>) {
  const key = text(row, 'template_key');
  const template = catalog.templates[key];
  if (!Array.isArray(template)) throw new Error(`CATALOG_AR_TRANSLATION_MISSING:template:${key}`);
  const service = services[text(row, 'service_code')];
  const values: Record<string, string> = { LIBRARY: libraryArabic(catalog, text(row, 'library_code')).name_ar };
  if (service) {
    const arabic = serviceArabic(catalog, service);
    values.SERVICE = arabic.name_ar;
    values.SCOPE = arabic.unit_label_ar;
    const focus = /^RFQ_FOCUS_([1-5])$/u.exec(key);
    if (focus) {
      const terms = Array.isArray(service.focus_terms) ? (service.focus_terms as string[]) : (JSON.parse(text(service, 'focus_terms') || '[]') as string[]);
      const term = terms[Number(focus[1]) - 1];
      values.FOCUS = required(term ? catalog.focusTerms[term] : undefined, `focus:${text(row, 'service_code')}:${focus[1]}`);
    }
  }
  const help = template[1] ?? (key.startsWith('RFQ_TYPE_') ? catalog.templates._RFQ_TYPE_HELP : null);
  return {
    label_ar: fill(template[0], values, `question:${text(row, 'question_id')}`),
    help_ar: help ? fill(help, values, `question:${text(row, 'question_id')}:help`) : '',
    section_ar: required(catalog.sections[text(row, 'section')], `section:${text(row, 'section')}`),
  };
}

/** Readable questionnaire title, replacing the technical code (e.g. « RFQ COM BRAND »). */
export function questionnaireTitles(catalog: ArabicCatalog, phase: string, library: { code: string; name_fr: string }, service?: Row) {
  const libraryAr = libraryArabic(catalog, library.code).name_ar;
  if (phase === 'RFQ') {
    if (!service) throw new Error('CATALOG_AR_QUESTIONNAIRE_SERVICE_REQUIRED');
    return { title_fr: `Demande de devis — ${text(service, 'name_fr')}`, title_ar: `طلب عرض سعر — ${serviceArabic(catalog, service).name_ar}` };
  }
  if (phase === 'DIAGNOSTIC') return { title_fr: `Diagnostic — ${library.name_fr}`, title_ar: `تشخيص — ${libraryAr}` };
  return { title_fr: `Qualification des prestataires — ${library.name_fr}`, title_ar: `تأهيل مقدمي الخدمات — ${libraryAr}` };
}
