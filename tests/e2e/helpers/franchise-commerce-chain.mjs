// Commerce chain of the franchise full-cycle E2E (local Docker only).
// Every business transition is a governed command executed by the actor who owns it.
// SQL is read-only here, except the declared platform-role fixtures already used by
// linked-commercial-commands.mjs (FINANCE_MANAGER / LIBRARY_MANAGER for central reviewers).
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { localFixturePdf } from './local-fixture-pdf.mjs';

const sha = (value) => createHash('sha256').update(value).digest('hex');

export async function call(client, name, input) {
  const result = await client.rpc(name, input);
  if (result.error) throw Object.assign(new Error(`FFC_${name.toUpperCase()}_FAILED:${result.error.code}:${result.error.message}`), { code: result.error.code });
  return result.data;
}

/** Adapter so the existing linked commercial commands run on this cycle's real actors. */
export function commerceFixture({ sql, service, config, run, userIds, organizationIds, catalog, reviewers, client, foreign }) {
  return {
    config: { runtimeMode: 'isolated-local-docker', localDockerVerified: true, ...config },
    manifest: { runId: run },
    resources: { database: sql, admin: service, userIds, organizationIds, storagePaths: [], localCatalog: catalog, localJourneyReviewers: reviewers, localJourneyActors: { fr: client, ar: foreign } },
  };
}

/** Client compliance through the public commands; the scanner port records CLEAN only for the known bytes. */
// `identifiers` is given when the organisation already holds verified IF and RC (a sous-traitant that also buys).
export async function activateClient({ sql, service, actor, reviewerA, reviewerB, run, identifiers }) {
  const token = randomUUID();
  const fiscal = identifiers?.fiscal ?? (BigInt(`0x${sha(`${token}:if`).slice(0, 10)}`) % 100_000_000n).toString().padStart(8, '0');
  const registration = identifiers?.registration ?? `FFC${token.replaceAll('-', '').slice(0, 14).toUpperCase()}`;
  const profile = { legal_form: 'SARL', incorporation_date: '2020-01-01', activity: 'Client du réseau IT (test local)', sector: 'Services', employee_count: 5, registered_city: 'Casablanca', registered_address: { line1: 'Adresse de test local — non officielle', country_code: 'MA' }, contact: { phone: '+212600000002', email: actor.email }, representative: { first_name: 'Jalil', last_name: 'Client test', title: 'Gérant', email: actor.email, phone: '+212600000002', power: 'Mandat déclaré pour le test local uniquement' }, declarations: { accuracy_confirmed: true, representation_authorized: true }, if_number: fiscal, rc_number: registration };
  const saved = await call(actor.client, 'save_client_profile_draft', { p_organization_id: actor.organizationId, p_profile: profile, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const caseId = saved.compliance_case_id;
  const documents = [];
  for (const kind of ['REGISTRATION_DOCUMENT', 'REPRESENTATIVE_AUTHORITY', 'TAX_DOCUMENT']) {
    const bytes = localFixturePdf([kind, 'TEST ONLY / NON CONTRACTUEL / NOT AN OFFICIAL DOCUMENT', `Organization: ${actor.organizationId}`, `IF: ${fiscal}`, `RC: ${registration}`, `Run: ${run}`]);
    const digest = sha(bytes);
    const reserved = await call(actor.client, 'begin_client_compliance_document_upload', { p_compliance_case_id: caseId, p_document_type: kind, p_document_number: kind === 'TAX_DOCUMENT' ? fiscal : registration, p_issuer: 'Pièce de test local — aucun émetteur officiel', p_issued_on: '2026-01-01', p_expires_on: null, p_original_file_name: `${kind.toLowerCase()}.pdf`, p_mime_type: 'application/pdf', p_size_bytes: bytes.length, p_sha256: digest, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
    const uploaded = await actor.client.storage.from(reserved.bucket).upload(reserved.object_path, bytes, { contentType: 'application/pdf', upsert: false });
    assert.equal(uploaded.error, null, 'client compliance upload');
    await call(actor.client, 'finalize_client_compliance_document_upload', { p_document_id: reserved.document_id, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
    await call(service, 'record_client_document_scan_result', { p_document_id: reserved.document_id, p_result: 'CLEAN', p_engine_code: 'LOCAL_KNOWN_FIXTURE_PDF', p_engine_version: '1', p_computed_sha256: digest, p_detected_mime_type: 'application/pdf', p_detected_size_bytes: bytes.length, p_observed_claims: {}, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
    await call(reviewerA.client, 'review_client_compliance_document', { p_document_id: reserved.document_id, p_decision: 'VERIFIED', p_verified_sha256: digest, p_reason_public: null, p_reason_internal: 'Revue indépendante de la pièce PDF de test local, sans registre officiel', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
    documents.push(reserved.document_id);
  }
  const review = await call(reviewerA.client, 'get_client_identity_review_context_v1', { p_compliance_case_id: caseId });
  const verified = await call(reviewerA.client, 'review_client_canonical_identifiers_v1', { p_compliance_case_id: caseId, p_expected_case_row_version: review.case_row_version, p_expected_profile_version: review.profile_version, p_expected_identity_hash: review.identity_hash, p_document_ids: documents, p_reason: 'Vérification humaine des identifiants sur les trois pièces de test local', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  assert.equal(verified.outcome, 'CLIENT_CANONICAL_IDENTIFIERS_VERIFIED');
  await call(reviewerA.client, 'evaluate_client_compliance', { p_compliance_case_id: caseId, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  await call(actor.client, 'submit_client_compliance', { p_compliance_case_id: caseId, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const decision = { p_compliance_case_id: caseId, p_decision: 'VERIFIED', p_reason_public: 'Validation de test local, aucun registre officiel consulté', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() };
  const same = await reviewerA.client.rpc('decide_client_compliance', decision);
  assert.equal(same.error?.code, '42501', 'the document reviewer cannot also decide the case');
  const decided = await call(reviewerB.client, 'decide_client_compliance', decision);
  assert.equal(decided.outcome, 'CLIENT_COMPLIANCE_VERIFIED');
  const [proof] = await sql`select o.status, c.status case_status from public.organizations o join public.client_compliance_cases c on c.organization_id=o.id where o.id=${actor.organizationId}::uuid and c.id=${caseId}::uuid`;
  return { caseId, documents, ...proof };
}

function cell(field, today) {
  switch (field.type) {
    case 'SHORT_TEXT': return `Valeur de test ${field.key.toLowerCase()}`;
    case 'LONG_TEXT': return `Description de test local pour ${field.key.toLowerCase()} — aucune donnée réelle.`;
    case 'INTEGER': return { kind: 'INTEGER', value: '3' };
    case 'YES_NO': return true;
    case 'DATE': return today;
    case 'SINGLE_CHOICE': return field.options[0];
    default: throw new Error(`FFC_UNSUPPORTED_TABLE_CELL:${field.type}`);
  }
}

/** Typed answers for every question of a published questionnaire version (test content only). */
export async function questionnaireAnswers(sql, questionnaireVersionId, regionCode) {
  const questions = await sql`select v.id::text, v.answer_type, v.options, v.structured_schema, v.validation_schema from public.questionnaire_version_questions x join public.question_versions v on v.id=x.question_version_id where x.questionnaire_version_id=${questionnaireVersionId}::uuid order by x.sort_order`;
  const today = new Date().toISOString().slice(0, 10);
  return questions.map((question) => {
    const minLength = Number(question.validation_schema?.minLength ?? 0);
    let value;
    switch (question.answer_type) {
      case 'LONG_TEXT': value = `Réponse de test local, sans engagement réel. ${'Détail de l’organisation et des moyens déclarés. '.repeat(Math.max(1, Math.ceil(minLength / 40)))}`.trim(); break;
      case 'SHORT_TEXT': value = 'Réponse de test local'; break;
      case 'YES_NO': value = true; break;
      case 'SINGLE_CHOICE': value = question.options[0]; break;
      case 'MULTIPLE_CHOICE': value = [question.options.includes(regionCode) ? regionCode : question.options[0]]; break;
      case 'INTEGER': value = { kind: 'INTEGER', value: '3' }; break;
      case 'DECIMAL': case 'QUANTITY': case 'PERCENTAGE': case 'UNIT_VALUE': value = { kind: 'DECIMAL', value: '5' }; break;
      case 'DATE': value = today; break;
      case 'TABLE': {
        const schema = question.structured_schema;
        value = Array.from({ length: Math.max(1, schema.minRows) }, () => Object.fromEntries(schema.columns.map((field) => [field.key, cell(field, today)])));
        break;
      }
      default: throw new Error(`FFC_UNSUPPORTED_ANSWER_TYPE:${question.answer_type}`);
    }
    return { question_version_id: question.id, value, expected_answer_row_version: 0 };
  });
}

/** Provider side: service request, regions, capacity and the submitted qualification questionnaire. */
export async function prepareProviderQualification({ sql, provider, serviceId, questionnaireVersionId, regionCode }) {
  const requested = await call(provider.client, 'request_provider_service', { p_provider_organization_id: provider.organizationId, p_service_id: serviceId, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  await call(provider.client, 'declare_provider_regions', { p_provider_organization_id: provider.organizationId, p_region_codes: [regionCode], p_reason: 'Zone déclarée pour le test local', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  await call(provider.client, 'declare_provider_capacity', { p_provider_organization_id: provider.organizationId, p_service_id: serviceId, p_capacity_status: 'AVAILABLE', p_available_units: 5, p_lead_time_days: 2, p_reason: 'Capacité déclarée pour le test local', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  // Matching reads the provider-wide availability (home dashboard toggle), not only the per-service capacity.
  await call(provider.client, 'declare_provider_capacity', { p_provider_organization_id: provider.organizationId, p_service_id: null, p_capacity_status: 'AVAILABLE', p_available_units: 5, p_lead_time_days: 2, p_reason: 'Disponibilité globale ouverte pour le test local', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const started = await call(provider.client, 'start_questionnaire_session', { p_organization_id: provider.organizationId, p_questionnaire_version_id: questionnaireVersionId, p_locale: 'fr-MA', p_due_at: null, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID(), p_site_id: null });
  const answers = await questionnaireAnswers(sql, questionnaireVersionId, regionCode);
  const saved = await call(provider.client, 'autosave_questionnaire_answers', { p_session_id: started.session_id, p_expected_row_version: started.row_version, p_answers: answers, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  assert.equal(saved.outcome, 'AUTOSAVE_SAVED', `provider answers: ${JSON.stringify(saved).slice(0, 400)}`);
  const submitted = await call(provider.client, 'submit_questionnaire_session', { p_session_id: started.session_id, p_expected_row_version: saved.server_row_version, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  assert.equal(submitted.outcome, 'QUESTIONNAIRE_SESSION_SUBMITTED');
  const [qualification] = await sql`select q.id::text from public.provider_qualifications q where q.provider_organization_id=${provider.organizationId}::uuid and q.service_id=${serviceId}::uuid`;
  return { requested, sessionId: started.session_id, answers: answers.length, qualificationId: qualification?.id };
}

/** Central side: lift the default FINANCIAL and QUALITY review restrictions (governed human decisions). */
export async function liftProviderOnboardingRestrictions({ reviewer, provider, evidence }) {
  for (const type of ['FINANCIAL', 'QUALITY']) {
    await call(reviewer.client, 'decide_provider_restriction', { p_provider_organization_id: provider.organizationId, p_service_id: null, p_restriction_type: type, p_action: 'LIFTED', p_reason: `Levée humaine de la revue ${type} d’entrée pour le test local`, p_evidence_refs: evidence, p_rule_version: 'FFC-LOCAL', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  }
}

/** VAT reference for the service tax category: four-eyes proposal/decision, reused if it still covers the
 * proposed start date (tomorrow); otherwise a new version starts the day after the active one ends. */
export async function ensureServiceTaxRule({ sql, author, reviewer, categoryCode }) {
  const [existing] = await sql`select id::text from public.tax_rule_versions where jurisdiction_code='MA' and category_code=${categoryCode} and rule_type='VAT' and status='ACTIVE' and professional_validation_status='VALIDATED' and effective_from<=current_date and (effective_to is null or effective_to>=current_date+1) order by version desc limit 1`;
  if (existing) return { taxRuleVersionId: existing.id, reused: true };
  const [window] = await sql`select greatest(current_date, coalesce(max(effective_to)+1, current_date))::text as start_on from public.tax_rule_versions where jurisdiction_code='MA' and category_code=${categoryCode} and rule_type='VAT' and status='ACTIVE' and effective_to is not null and effective_to>=current_date`;
  const today = window.start_on;
  const until = new Date(Date.parse(`${today}T00:00:00Z`) + 2 * 86_400_000).toISOString().slice(0, 10);
  const proposal = await call(author.client, 'propose_morocco_tax_rule', { p_audit_organization_id: null, p_category_code: categoryCode, p_rule_type: 'VAT', p_rate_basis_points: 2000, p_priority: 100, p_conditions: { environment_class: 'NON_PRODUCTION_DEMO' }, p_legal_reference: 'TEST ONLY synthetic fiscal rule, not professional advice', p_effective_from: today, p_effective_to: until, p_change_reason: 'TEST ONLY — règle TVA synthétique du cycle franchise local, aucun avis fiscal.', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const decision = { p_audit_organization_id: null, p_tax_rule_version_id: proposal.tax_rule_version_id, p_decision: 'APPROVE', p_professional_validation_status: 'VALIDATED', p_validation_reference: 'TEST ONLY synthetic validation reference, never a professional approval.', p_reason: 'TEST ONLY — contre-revue indépendante de la règle synthétique locale.', p_expected_row_version: 1, p_idempotency_key: randomUUID() };
  const self = await author.client.rpc('decide_morocco_tax_rule', decision);
  assert.equal(self.error?.code, '42501', 'the author cannot approve its own tax rule');
  await call(reviewer.client, 'decide_morocco_tax_rule', decision);
  return { taxRuleVersionId: proposal.tax_rule_version_id, reused: false };
}

/** Client request through RFQ, quote, comparison, selection and canonical contract draft. */
export async function requestToContract({ sql, fixture, client, provider, catalog, questionnaireVersionId, regionCode, policies, taxRuleVersionId, run }) {
  // The governed intake binds the request to the published service version carried by the questionnaire's release.
  const [snapshot] = await sql`select i.content_hash catalog_hash, v.snapshot_hash questionnaire_hash from public.questionnaire_versions v join public.catalog_services s on s.id=${catalog.service}::uuid join public.catalog_release_items i on i.release_id=v.catalog_release_id and i.object_type='SERVICE' and i.object_id=s.id and i.version_id=s.current_published_version_id where v.id=${questionnaireVersionId}::uuid`;
  if (!snapshot) throw new Error('FFC_RELEASE_SERVICE_VERSION_MISSING');
  const created = await call(client.client, 'create_service_request', { p_client_organization_id: client.organizationId, p_library_id: catalog.library, p_service_id: catalog.service, p_questionnaire_version_id: questionnaireVersionId, p_payload: { description: `Besoin IT du client invité par le franchisé (test local ${run})`, urgency: 'NORMAL', desired_date: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10), budget_minor: '2000000', currency_code: 'MAD', required_quote_data: { region_code: regionCode }, required_fields_complete: true, catalog_snapshot_hash: snapshot.catalog_hash, questionnaire_snapshot_hash: snapshot.questionnaire_hash }, p_change_reason: 'Demande du client invité dans le réseau franchise IT', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const requestId = created.request_id;
  const [current] = await sql`select row_version from public.service_requests where id=${requestId}::uuid`;
  await call(client.client, 'mark_service_request_ready', { p_request_id: requestId, p_expected_row_version: current.row_version, p_change_reason: 'Demande prête pour la consultation', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const matched = await call(client.client, 'run_service_request_matching', { p_request_id: requestId, p_policy_version: 'MATCH-V1', p_target_panel_size: 100, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const opened = await call(client.client, 'open_service_request_rfq', { p_request_id: requestId, p_matching_run_id: matched.matching_run_id, p_deadline: new Date(Date.now() + 7 * 86_400_000).toISOString(), p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const invitation = (await provider.client.from('rfq_providers').select('id,row_version').eq('rfq_id', opened.rfq_id).eq('provider_organization_id', provider.organizationId).single()).data;
  assert.ok(invitation, 'the qualified network provider is invited to the RFQ');
  await call(provider.client, 'respond_to_rfq_invitation', { p_rfq_provider_id: invitation.id, p_decision: 'ACCEPT', p_reason: null, p_expected_row_version: invitation.row_version, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const payload = { currency: 'MAD', solution_fr: 'Solution IT du sous-traitant du réseau (test local)', solution_ar: 'حل تقني لمقاول الشبكة (اختبار محلي)', deliverables: ['Rapport d’intervention de test'], inclusions: [], exclusions: [], prerequisites: [], warranty_fr: 'Garantie de test uniquement', warranty_ar: 'ضمان اختبار فقط', correction_terms_fr: 'Corrections de test incluses', correction_terms_ar: 'تصحيحات الاختبار مشمولة', sla: {}, proposed_start_date: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10), duration_days: '10', valid_until: new Date(Date.now() + 30 * 86_400_000).toISOString(), items: [{ line_number: '1', item_kind: 'ONE_TIME', label_fr: 'Forfait d’intervention IT (test local)', label_ar: 'حزمة تدخل تقني (اختبار محلي)', quantity: '1', unit_code: 'FORFAIT', unit_price_minor: '1500000', tax_rule_version_id: taxRuleVersionId, recurrence_interval: '' }], options: [], expected_current_version_id: null };
  const quote = await call(provider.client, 'create_quote_revision', { p_rfq_provider_id: invitation.id, p_payload: payload, p_change_reason: 'Devis du sous-traitant du réseau', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const identity = await call(provider.client, 'get_my_provider_identity_status_v1', { p_provider_organization_id: provider.organizationId });
  await call(provider.client, 'submit_provider_quote_with_identity_v1', { p_quote_id: quote.quote_id, p_expected_version_id: quote.quote_version_id, p_expected_identity_hash: identity.identity_hash, p_registered_address: identity.canonical_registered_address ?? 'Adresse de test local — non officielle', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const comparison = await call(client.client, 'compare_quotes', { p_rfq_id: opened.rfq_id, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  await call(client.client, 'select_quote_and_notify', { p_quote_id: quote.quote_id, p_expected_version_id: quote.quote_version_id, p_selection_reason: 'Sélection du devis du sous-traitant du réseau', p_comparison_snapshot_id: comparison.comparison_snapshot_id, p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  const [request] = await sql`select row_version from public.service_requests where id=${requestId}::uuid`;
  const contract = await call(client.client, 'generate_selected_quote_contract_v1', { p_request_id: requestId, p_quote_version_id: quote.quote_version_id, p_expected_request_row_version: request.row_version, p_template_version_id: policies.template, p_commission_policy_version_id: policies.commission, p_reason: 'Génération canonique du contrat de test local, sans approbation juridique', p_idempotency_key: randomUUID(), p_correlation_id: randomUUID() });
  assert.equal(contract.outcome, 'SELECTED_QUOTE_CONTRACT_DRAFTED');
  const [version] = await sql`select id::text, content_hash from public.contract_versions where id=${contract.contract_version_id}::uuid and contract_id=${contract.contract_id}::uuid`;
  // The sessionId only labels the delivery PDF in completeLinkedLocalMission.
  return { locale: 'fr', requestId, sessionId: requestId, rfqId: opened.rfq_id, invitationId: invitation.id, quoteId: quote.quote_id, quoteVersionId: quote.quote_version_id, comparisonSnapshotId: comparison.comparison_snapshot_id, contractId: contract.contract_id, contractVersionId: version.id, contractHash: version.content_hash, providerOrganizationId: provider.organizationId, clientOrganizationId: client.organizationId, identityHash: identity.identity_hash, templatePolicyId: policies.template, commissionPolicyId: policies.commission, fixtureScope: fixture.manifest.runId };
}
