import { domainIds, type PrediagnosticRules, type RuleQuestion } from "./types";

const allowedDeltas = new Set([-2, -1, 1, 2, 3]);
const blank = (value: unknown) => typeof value !== "string" || value.trim().length === 0;

/**
 * Checks a rules document before it can be published: structure, bilingual labels, references,
 * and that every catalogue service of each domain is designated by at least one +3 situation.
 * `catalogue` maps each library code to its service codes. Returns readable issues; empty means valid.
 */
export function validatePrediagnosticRules(rules: PrediagnosticRules, catalogue: ReadonlyMap<string, readonly string[]>): string[] {
  const issues: string[] = [];
  const known = new Set([...catalogue.values()].flat());
  const { thresholds } = rules;

  if (rules.schema !== "matricia.prediagnostic.rules" || !Number.isInteger(rules.version) || rules.version < 1) issues.push("schema or version invalid");
  if (!(thresholds.minQuestions >= 1 && thresholds.minQuestions <= thresholds.maxQuestions && thresholds.maxQuestions <= 30)) issues.push("question limits invalid");
  if (!(thresholds.maxNeeds >= 1 && thresholds.maxNeeds <= 5 && thresholds.probableMin >= 1 && thresholds.netMargin >= 1 && thresholds.netScore > thresholds.probableMin)) issues.push("result thresholds invalid");
  for (const label of [rules.labels.none, rules.labels.unknown, rules.labels.generalNone]) if (blank(label.fr) || blank(label.ar)) issues.push("common label missing");
  if (rules.sectors.length === 0 || rules.sizes.length === 0) issues.push("sectors or sizes missing");

  const ids = new Set<string>();
  const checkQuestion = (question: RuleQuestion) => {
    if (ids.has(question.id)) issues.push(`${question.id}: duplicate id`);
    ids.add(question.id);
    if (blank(question.fr) || blank(question.ar)) issues.push(`${question.id}: label missing`);
    if (question.options.length < 1 || question.options.length > 6) issues.push(`${question.id}: 1 to 6 options expected`);
    const optionIds = new Set<string>();
    for (const option of question.options) {
      if (optionIds.has(option.id)) issues.push(`${question.id}.${option.id}: duplicate option`);
      optionIds.add(option.id);
      if (blank(option.fr) || blank(option.ar)) issues.push(`${question.id}.${option.id}: label missing`);
      for (const effect of option.effects) {
        if (!known.has(effect.service)) issues.push(`${question.id}.${option.id}: unknown service ${effect.service}`);
        if (!allowedDeltas.has(effect.delta)) issues.push(`${question.id}.${option.id}: weight ${effect.delta} not allowed`);
      }
      for (const service of option.exclude) if (!known.has(service)) issues.push(`${question.id}.${option.id}: unknown service ${service}`);
    }
    if (question.kind === "P" && !question.trigger) issues.push(`${question.id}: deepening without trigger`);
    for (const service of question.trigger?.tiedServices ?? []) if (!known.has(service)) issues.push(`${question.id}: unknown service ${service}`);
    if (question.kind === "G" && question.options.some((option) => !option.domainPoints)) issues.push(`${question.id}: general option without domain points`);
  };

  for (const domain of rules.domains) {
    if (!domainIds.includes(domain.id)) issues.push(`${domain.id}: unknown domain`);
    for (const question of domain.questions) checkQuestion(question);
    const local = new Set(domain.questions.map((question) => question.id));
    for (const question of domain.questions) {
      if ((question.kind === "R" || question.kind === "C") && !local.has(question.id.replace(/-[RC](\d)$/, "-S$1"))) issues.push(`${question.id}: no situation question`);
      const references = [
        ...(question.trigger?.answer ? [question.trigger.answer.question] : []),
        ...[...(question.hide ?? []), ...(question.show ?? [])].flatMap((condition) => [condition.answer?.question, condition.notAnswer?.question]),
      ].filter((reference): reference is string => !!reference);
      for (const reference of references) if (!local.has(reference)) issues.push(`${question.id}: unknown question ${reference}`);
    }
    if (domain.routingQuestion && !local.has(domain.routingQuestion)) issues.push(`${domain.id}: unknown routing question`);
    for (const [key, order] of Object.entries(domain.orders)) for (const id of order) if (!local.has(id)) issues.push(`${domain.id}.${key}: unknown question ${id}`);
    if (!domain.orders.DEFAULT && !domain.routingQuestion) issues.push(`${domain.id}: DEFAULT order missing`);
    for (const rule of domain.rootCauses) for (const service of [rule.cause, rule.linked]) if (!known.has(service)) issues.push(`${domain.id}: unknown root cause service ${service}`);
    for (const link of domain.crossLinks) {
      if (!known.has(link.service)) issues.push(`${domain.id}: unknown linked service ${link.service}`);
      if (!local.has(link.question)) issues.push(`${domain.id}: unknown linked question ${link.question}`);
    }
    for (const prior of domain.priors) for (const service of [...(prior.effects ?? []).map((effect) => effect.service), ...(prior.exclude ?? []), ...(prior.keepOnly ?? [])]) {
      if (!known.has(service)) issues.push(`${domain.id}: unknown prior service ${service}`);
    }
    const designated = new Set(domain.questions.flatMap((question) => question.options.flatMap((option) => option.effects.filter((effect) => effect.delta === 3).map((effect) => effect.service))));
    for (const library of domain.libraries) {
      const services = catalogue.get(library);
      if (!services || services.length === 0) { issues.push(`${domain.id}: library ${library} has no service`); continue; }
      for (const service of services) if (!designated.has(service)) issues.push(`${domain.id}: ${service} is never designated by a +3 situation`);
    }
  }
  for (const id of domainIds) if (!rules.domains.some((domain) => domain.id === id)) issues.push(`${id}: domain missing`);

  for (const question of rules.general.questions) checkQuestion(question);
  for (const [code, domain] of Object.entries(rules.general.domainCodes)) {
    if (!domainIds.includes(domain)) issues.push(`general: unknown domain ${domain}`);
    if (!rules.general.questions.some((question) => question.id === `G-${code}`)) issues.push(`general: question G-${code} missing`);
  }
  for (const [sector, order] of Object.entries(rules.general.orders)) for (const code of order) {
    if (!rules.general.domainCodes[code]) issues.push(`general.${sector}: unknown domain code ${code}`);
  }
  if (!rules.general.orders.AUTRE) issues.push("general: AUTRE order missing");
  return issues;
}
