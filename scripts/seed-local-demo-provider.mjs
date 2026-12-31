// A qualified demo provider for the local Docker database only: accepted company, documents, services, capacity,
// requests to answer, offers, missions, feedback and one Matricia invoice.
// A provider that already started its folder is left untouched; an empty profile is filled in. Called by seed-local-demo.mjs.
import { createHash } from "node:crypto";
import { daysFromNow, demoUuid, digest, seedConsultation, seedMission, withoutGuards } from "./seed-local-demo-journey.mjs";
import { pdf } from "./seed-local-demo-records.mjs";

const DAY = (days) => daysFromNow(days).slice(0, 10);
const BUCKET = "provider-qualification";

const documents = [
  { kind: "LEGAL", code: "DEMO_REGISTRE_COMMERCE", title: "Registre de commerce", issuer: "Tribunal de commerce", number: "RC-DEMO-48213", issued: -60, expires: 300, status: "VERIFIED" },
  { kind: "FISCAL", code: "DEMO_ATTESTATION_FISCALE", title: "Attestation de regularite fiscale", issuer: "Direction générale des impôts", number: "AF-DEMO-7731", issued: -80, expires: 280, status: "VERIFIED" },
  // Close to its end date: the home and the documents page ask for a renewal.
  { kind: "INSURANCE", code: "DEMO_ASSURANCE_RC_PRO", title: "Assurance responsabilite civile", issuer: "Assurance Démo", number: "ASS-DEMO-1290", issued: -345, expires: 18, status: "VERIFIED" },
  { kind: "CERTIFICATION", code: "DEMO_CERTIFICATION_QUALITE", title: "Certification qualite", issuer: "Organisme Démo", number: "ISO-DEMO-9001", issued: -200, expires: 520, status: "VERIFIED" },
  { kind: "REFERENCE", code: "DEMO_REFERENCE_CLIENT", title: "Reference client", issuer: "Riad Al Andalous · Démo", number: "REF-DEMO-01", issued: -100, status: "VERIFIED" },
  { kind: "PORTFOLIO", code: "DEMO_PORTFOLIO", title: "Portfolio", issuer: "Sous-traitant Démo", number: "PF-DEMO-01", issued: -30, status: "UNDER_REVIEW" },
];

const buyers = ["Riad Al Andalous · Démo", "Coopérative Argane Souss · Démo", "Clinique Atlas · Démo", "Maison Tazi · Démo"];

const requests = [
  { key: "riad", buyer: 0, status: "MATCHING", age: 3, urgency: "HIGH", text: "Identité visuelle et signalétique d’un riad de douze chambres." },
  { key: "argane", buyer: 1, status: "MATCHING", age: 5, urgency: "NORMAL", text: "Reportage photo des produits d’une coopérative d’argane." },
  { key: "clinic", buyer: 2, status: "MATCHING", age: 7, urgency: "NORMAL", text: "Livret d’accueil bilingue pour les patients." },
  { key: "tazi", buyer: 3, status: "QUOTES_RECEIVED", age: 14, urgency: "NORMAL", text: "Catalogue imprimé et numérique de la nouvelle collection." },
  { key: "fair", buyer: 1, status: "CONTRACTED", age: 60, urgency: "NORMAL", text: "Stand et supports pour un salon professionnel." },
  { key: "menu", buyer: 0, status: "CONTRACTED", age: 100, urgency: "LOW", text: "Cartes de restaurant en trois langues." },
  { key: "launch", buyer: 2, status: "CONTRACTED", age: 48, urgency: "HIGH", text: "Campagne de lancement du nouveau service de radiologie." },
  { key: "packaging", buyer: 3, status: "CONTRACTED", age: 130, urgency: "NORMAL", text: "Emballages de la collection d’hiver." },
];

/** `upload(path, bytes, contentType, bucket)` stores the file in the private provider bucket. */
export async function seedLocalDemoProvider(sql, { clientEmail, providerEmail, upload }) {
  const [clientUser] = await sql`select id from auth.users where email=${clientEmail}`;
  const providers = await sql`select u.id as user_id, m.organization_id
    from auth.users u
    join public.organization_memberships m on m.user_id=u.id and m.status='ACTIVE'
    join public.organization_member_roles r on r.membership_id=m.id and r.revoked_at is null
    where u.email=${providerEmail} and r.role_code='PROVIDER_OWNER' order by m.organization_id`;
  for (const provider of providers) {
    const [known] = await sql`select 1 from public.provider_profiles where provider_organization_id=${provider.organization_id}::uuid and overall_status<>'PROFILE_INCOMPLETE'
      union all select 1 from public.provider_services where provider_organization_id=${provider.organization_id}::uuid
      union all select 1 from public.provider_document_families where provider_organization_id=${provider.organization_id}::uuid limit 1`;
    if (known || !clientUser) continue;
    const key = (name) => demoUuid(`provider:${provider.organization_id}:${name}`);
    // Files first: a failed upload must not leave documents that cannot be opened.
    const files = [];
    for (const item of documents) {
      const id = key(`document:${item.kind}`), path = `${provider.organization_id}/${id}.pdf`;
      const bytes = pdf([item.title, `Reference : ${item.number}`, "Entreprise : Sous-traitant - Demo Matricia", "Document fictif de demonstration, sans valeur juridique."]);
      await upload(path, bytes, "application/pdf", BUCKET);
      files.push({ ...item, id, path, size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
    }
    await sql.begin(async (tx) => {
      const services = await offeredServices(tx);
      await withoutGuards(tx, () => seedFolder(tx, { provider, key, files, services }));
      if (services.length) await seedActivity(tx, { provider, key, service: services[0], clientUserId: clientUser.id });
      await withoutGuards(tx, () => seedInvoice(tx, { provider, key }));
    });
  }
}

/** Published services of one library that has a provider questionnaire, communication first. */
function offeredServices(tx) {
  return tx`with library as (
      select l.id, v.id as questionnaire_version_id, v.catalog_release_id
      from public.catalog_libraries l
      join public.questionnaires q on q.library_id=l.id and q.code='PROVIDER_'||l.code
      join public.questionnaire_versions v on v.questionnaire_id=q.id and v.status='PUBLISHED'
      where l.status='PUBLISHED' order by (l.code='COM') desc, l.code, v.version desc limit 1)
    select s.id, s.library_id, s.code, s.current_published_version_id as version_id, library.questionnaire_version_id, library.catalog_release_id
    from public.catalog_services s join library on library.id=s.library_id
    where s.status='PUBLISHED' and s.current_published_version_id is not null
    order by (s.code in ('COM-VISUAL-ID','COM-GRAPHIC','COM-PHOTO','COM-BRAND')) desc, s.code limit 4`;
}

async function seedFolder(tx, { provider, key, files, services }) {
  const org = provider.organization_id, user = provider.user_id, at = daysFromNow(-75), accepted = daysFromNow(-70);
  await tx`insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,secondary_subcontracting_allowed,accounting_contact_email,partner_contract_status,partner_contract_expires_at,created_by,created_at,updated_at,review_requested_at)
    values(${org}::uuid,'VERIFIED','ACTIVE','Studio de création : identité visuelle, supports imprimés et photographie pour les PME marocaines.',8,6,false,'compta.demo@matricia.test','SIGNED',${daysFromNow(290)},${user}::uuid,${at},${accepted},${daysFromNow(-73)})
    on conflict(provider_organization_id) do update set company_status=excluded.company_status,overall_status=excluded.overall_status,activity_summary=excluded.activity_summary,team_size=excluded.team_size,
      years_experience=excluded.years_experience,accounting_contact_email=excluded.accounting_contact_email,partner_contract_status=excluded.partner_contract_status,partner_contract_expires_at=excluded.partner_contract_expires_at,
      updated_at=excluded.updated_at,review_requested_at=excluded.review_requested_at,created_at=excluded.created_at`;
  await tx`insert into public.provider_company_decisions(id,provider_organization_id,decision_version,company_status,partner_contract_status,partner_contract_expires_at,reason,rule_version,decided_by,correlation_id,decided_at)
    values(${key("company-decision")}::uuid,${org}::uuid,1,'VERIFIED','SIGNED',${daysFromNow(290)},'Dossier de démonstration accepté','LOCAL-DEMO-V1',${user}::uuid,${key("company-correlation")}::uuid,${accepted})`;
  const number = parseInt(digest(org).slice(0, 8), 16);
  for (const [type, value] of [["ICE", String(number).padStart(15, "0")], ["RC", String(number % 900_000 + 100_000)], ["IF", String(number % 90_000_000 + 10_000_000)]]) {
    await tx`insert into public.organization_identifiers(id,organization_id,identifier_type,normalized_value,verification_status,is_active,created_at)
      select ${key(`identifier:${type}`)}::uuid,${org}::uuid,${type},${value},'VERIFIED',true,${at}
      where not exists(select 1 from public.organization_identifiers where organization_id=${org}::uuid and identifier_type=${type} and is_active)`;
  }
  await tx`update public.organization_identifiers set verification_status='VERIFIED' where organization_id=${org}::uuid and is_active and identifier_type in('ICE','RC','IF')`;

  for (const file of files) {
    const family = key(`family:${file.kind}`), scan = key(`scan:${file.kind}`), job = key(`scan-job:${file.kind}`), reviewed = file.status === "VERIFIED";
    await tx`insert into public.provider_document_families(id,provider_organization_id,document_kind,code,created_by,created_at)
      values(${family}::uuid,${org}::uuid,${file.kind},${file.code},${user}::uuid,${at})`;
    await tx`insert into public.provider_document_versions(id,family_id,provider_organization_id,version_number,status,issuer_name,reference_number,issued_on,expires_on,storage_object_path,content_hash,metadata,change_reason,submitted_by,reviewed_by,reviewed_at,created_at)
      values(${file.id}::uuid,${family}::uuid,${org}::uuid,1,${file.status},${file.issuer},${file.number},${DAY(file.issued)},${file.expires === undefined ? null : DAY(file.expires)},${file.path},${file.sha256},${tx.json({ declared_mime_type: "application/pdf", declared_size_bytes: file.size })},'Document de démonstration',${user}::uuid,${reviewed ? user : null}::uuid,${reviewed ? accepted : null},${at})`;
    await tx`insert into public.provider_document_scan_jobs(id,document_version_id,provider_organization_id,storage_object_path,declared_sha256,declared_mime_type,scan_status,scanned_at,created_at,current_scan_result_id)
      values(${job}::uuid,${file.id}::uuid,${org}::uuid,${file.path},${file.sha256},'application/pdf','CLEAN',${at},${at},${scan}::uuid)`;
    await tx`insert into private.provider_document_scan_results(id,upload_id,sequence,result,engine_code,engine_version,computed_sha256,correlation_id,recorded_at)
      values(${scan}::uuid,${job}::uuid,1,'CLEAN','LOCAL_DEMO','1',${file.sha256},${key(`scan-correlation:${file.kind}`)}::uuid,${at})`;
  }
  // Same order as private.provider_current_identity_documents_v1.
  const proofs = ["LEGAL", "FISCAL", "INSURANCE"].map((kind) => files.find((file) => file.kind === kind).id);
  await tx`insert into public.provider_identity_verification_history(id,organization_id,organization_row_version,identity_hash,identity_snapshot,company_decision_id,document_version_ids,verified_at,verified_by,reason,idempotency_key,request_hash,response_body)
    select ${key("identity")}::uuid,o.id,o.row_version,private.canonical_request_hash(s.snapshot),s.snapshot,${key("company-decision")}::uuid,${tx.array(proofs)}::uuid[],${accepted},${user}::uuid,'Identité de démonstration vérifiée',${key("identity-key")}::uuid,${digest("identity")},'{}'::jsonb
    from public.organizations o cross join lateral(select private.provider_current_identity_snapshot_v1(o.id) as snapshot) s where o.id=${org}::uuid`;

  await tx`insert into public.provider_region_versions(id,provider_organization_id,version_number,region_codes,reason,declared_by,declared_at)
    values(${key("regions")}::uuid,${org}::uuid,1,${tx.array(["SOUSS_MASSA", "MARRAKECH_SAFI", "CASABLANCA_SETTAT"])}::text[],'Régions de démonstration',${user}::uuid,${at})`;
  await tx`insert into public.provider_intervention_mode_versions(id,provider_organization_id,version_number,modes,reason,declared_by,declared_at,idempotency_key,request_hash)
    values(${key("modes")}::uuid,${org}::uuid,1,${tx.array(["ONSITE", "REMOTE"])}::text[],'Modes de démonstration',${user}::uuid,${at},${key("modes-key")}::uuid,${digest("modes")})`;
  await tx`insert into public.provider_work_scope_versions(id,provider_organization_id,version_number,intervention_radius_km,mission_size_summary,reason,created_by,created_at,operation_key,request_hash,response_body)
    values(${key("scope")}::uuid,${org}::uuid,1,250,'Missions de 5 000 à 150 000 MAD, de deux semaines à quatre mois.','Périmètre de démonstration',${user}::uuid,${at},${key("scope-key")}::uuid,${digest("scope")},'{}'::jsonb)`;
  await tx`insert into public.provider_match_profiles(provider_organization_id,company_verified,documents_valid,financial_status,quality_status,capacity_status,region_codes,partner_contract_signed,intervention_modes)
    values(${org}::uuid,true,true,'OK','OK','AVAILABLE',${tx.array(["SOUSS_MASSA", "MARRAKECH_SAFI", "CASABLANCA_SETTAT"])}::text[],true,${tx.array(["ONSITE", "REMOTE"])}::text[]) on conflict(provider_organization_id) do nothing`;
  await tx`insert into public.provider_capacity_versions(id,provider_organization_id,service_id,version_number,capacity_status,available_units,lead_time_days,effective_from,reason,declared_by,created_at)
    values(${key("capacity")}::uuid,${org}::uuid,null,1,'AVAILABLE',3,7,${at},'Disponibilité de démonstration',${user}::uuid,${at})`;

  if (!services.length) return;
  const session = key("questionnaire"), { library_id: library, questionnaire_version_id: questionnaire, catalog_release_id: release } = services[0];
  await tx`insert into public.questionnaire_sessions(id,organization_id,actor_user_id,library_id,catalog_release_id,questionnaire_version_id,audience,locale,status,is_simulation,started_at,updated_at,submitted_at,answer_manifest,answer_manifest_hash)
    values(${session}::uuid,${org}::uuid,${user}::uuid,${library}::uuid,${release}::uuid,${questionnaire}::uuid,'PROVIDER','fr-MA','SUBMITTED',false,${at},${at},${at},'{}'::jsonb,${digest("questionnaire")})`;
  for (const [index, service] of services.entries()) {
    const request = key(`service:${service.code}`), qualification = key(`qualification:${service.code}`), decision = key(`decision:${service.code}`), decided = index < 3;
    await tx`insert into public.provider_services(id,provider_organization_id,service_id,request_status,requested_by,requested_at)
      values(${request}::uuid,${org}::uuid,${service.id}::uuid,${decided ? "DECIDED" : "UNDER_REVIEW"},${user}::uuid,${at})`;
    await tx`insert into public.provider_capacity_versions(id,provider_organization_id,service_id,version_number,capacity_status,available_units,lead_time_days,effective_from,reason,declared_by,created_at)
      values(${key(`capacity:${service.code}`)}::uuid,${org}::uuid,${service.id}::uuid,1,${index === 1 ? "LIMITED" : "AVAILABLE"},${index === 1 ? 1 : 3},7,${at},'Capacité de démonstration',${user}::uuid,${at})`;
    if (!decided) continue;
    await tx`insert into public.provider_qualifications(id,provider_service_id,provider_organization_id,service_id,current_decision_id,created_at)
      values(${qualification}::uuid,${request}::uuid,${org}::uuid,${service.id}::uuid,${decision}::uuid,${at})`;
    await tx`insert into public.provider_qualification_decisions(id,qualification_id,provider_organization_id,service_id,decision_version,status,questionnaire_version_id,questionnaire_session_id,score_basis_points,mandatory_checks,rationale,rule_version,effective_from,expires_at,decided_by,decided_at,correlation_id)
      values(${decision}::uuid,${qualification}::uuid,${org}::uuid,${service.id}::uuid,1,'APPROVED',${questionnaire}::uuid,${session}::uuid,${8800 - index * 400},'[{"code":"DOCUMENTS","passed":true}]'::jsonb,'Qualification de démonstration','LOCAL-DEMO-V1',${accepted},${daysFromNow(290)},${user}::uuid,${accepted},${key(`decision-correlation:${service.code}`)}::uuid)`;
    await tx`insert into public.provider_service_match_profiles(id,provider_organization_id,service_id,qualification_status,required_certifications_valid,service_fit_score,quality_score,historical_delay_score,experience_score,satisfaction_score)
      values(${key(`match:${service.code}`)}::uuid,${org}::uuid,${service.id}::uuid,'APPROVED',true,90,88,84,80,90) on conflict(provider_organization_id,service_id) do nothing`;
  }
}

/** Work with fictitious buyers, so the demo client keeps its own figures. */
async function seedActivity(tx, { provider, key, service, clientUserId }) {
  const org = provider.organization_id, organizations = buyers.map((_, index) => key(`buyer:${index}`)), rival = key("rival");
  const buyer = (index) => ({ organization_id: organizations[index], user_id: clientUserId });
  await withoutGuards(tx, async () => {
    for (const [id, name] of [...organizations.map((id, index) => [id, buyers[index]]), [rival, "Atelier Majorelle · Démo"]]) {
      await tx`insert into public.organizations(id,legal_name,display_name,status,created_by) values(${id}::uuid,${name},${name},'ACTIVE',${provider.user_id}::uuid) on conflict(id) do nothing`;
    }
    for (const item of requests) {
      const id = key(`request:${item.key}`), version = key(`request-version:${item.key}`), client = organizations[item.buyer], at = daysFromNow(-item.age);
      await tx`insert into public.service_requests(id,client_organization_id,library_id,service_id,current_version_id,status,created_by,created_at,updated_at)
        values(${id}::uuid,${client}::uuid,${service.library_id}::uuid,${service.id}::uuid,${version}::uuid,${item.status},${clientUserId}::uuid,${at},${at})`;
      await tx`insert into public.service_request_versions(id,request_id,client_organization_id,library_id,version_number,description,urgency,currency_code,required_quote_data,required_fields_complete,catalog_snapshot_hash,questionnaire_snapshot_hash,change_reason,content_hash,created_by,created_at)
        values(${version}::uuid,${id}::uuid,${client}::uuid,${service.library_id}::uuid,1,${item.text},${item.urgency},'MAD','{"region_code":"SOUSS_MASSA"}'::jsonb,true,${digest("catalog")},${digest("questionnaire")},'Demande de démonstration',${digest(version)},${clientUserId}::uuid,${at})`;
    }
  });

  const consult = (request, index, options) => seedConsultation(tx, { key, client: buyer(index), provider, request, ...options });
  await consult("riad", 0, { age: 2, status: "OPEN", offers: [{ org, age: 2, invite: "INVITED", noQuote: true }] });
  await consult("argane", 1, { age: 4, status: "OPEN", offers: [{ org, age: 4, invite: "INVITED", noQuote: true }] });
  await consult("clinic", 2, { age: 6, status: "OPEN", offers: [{ org, age: 1, invite: "VIEWED", quoteStatus: "DRAFT", subtotal: 1_850_000, days: 25, items: ["Maquette du livret", "Version française", "Version arabe"] }] });
  await consult("tazi", 3, { age: 12, status: "OPEN", offers: [
    { org, age: 8, subtotal: 2_600_000, days: 30, items: ["Catalogue imprimé", "Catalogue numérique"] },
    { org: rival, age: 7, subtotal: 2_950_000, days: 28, items: ["Catalogue imprimé", "Catalogue numérique"] },
  ] });

  const fair = await consult("fair", 1, { age: 56, status: "CLOSED", offers: [
    { org, age: 52, subtotal: 3_200_000, days: 40, selected: true, items: ["Plan du stand", "Panneaux", "Brochure"] },
    { org: rival, age: 51, subtotal: 3_450_000, days: 45, items: ["Plan du stand", "Panneaux"] },
  ] });
  await seedMission(tx, { key, client: buyer(1), provider, service, request: "fair", offer: fair.rows[0], status: "ACTIVE", age: 40, milestones: [
    { name: "Plan du stand validé", ar: "اعتماد مخطط الجناح", status: "ACCEPTED", due: -20 },
    { name: "Fichiers d’impression", ar: "ملفات الطباعة", status: "REJECTED", due: 1, deliverable: ["Panneaux du stand", "لوحات الجناح", "REJECTED"] },
    { name: "Livraison du stand", ar: "تسليم الجناح", status: "PENDING", due: 9, deliverable: ["Brochure du salon", "كتيب المعرض", "PENDING"] },
  ] });
  const menu = await consult("menu", 0, { age: 96, status: "CLOSED", offers: [
    { org, age: 92, subtotal: 1_400_000, days: 20, selected: true, items: ["Cartes en français", "Cartes en arabe", "Cartes en anglais"] },
  ] });
  await seedMission(tx, { key, client: buyer(0), provider, service, request: "menu", offer: menu.rows[0], status: "COMPLETED", age: 88, milestones: [
    { name: "Cartes livrées", ar: "تسليم القوائم", status: "ACCEPTED", due: -66 },
  ] });

  const lost = [["launch", 2, 44, 2, 3], ["packaging", 3, 126, 2, 2]];
  for (const [request, index, age] of lost) await consult(request, index, { age, status: "CLOSED", offers: [
    { org, age: age - 4, subtotal: 5_400_000, days: 50, items: ["Concept", "Déclinaisons"] },
    { org: rival, age: age - 5, subtotal: 4_900_000, days: 35, selected: true, items: ["Concept", "Déclinaisons", "Suivi"] },
  ] });
  await withoutGuards(tx, () => seedReputation(tx, { org, user: provider.user_id, key, service, lost, organizations }));
}

async function seedReputation(tx, { org, user, key, service, lost, organizations }) {
  const axes = {
    launch: [
      { dimension: "DELIVERY", message_fr: "Un délai plus court aurait renforcé votre offre.", message_ar: "كان أجل أقصر سيعزز عرضكم." },
      { dimension: "QUALITY", message_fr: "Ajoutez un suivi après la livraison.", message_ar: "أضيفوا متابعة بعد التسليم." },
    ],
    packaging: [{ dimension: "RESPONSIVENESS", message_fr: "Votre réponse rapide et claire a été appréciée.", message_ar: "حظي ردكم السريع والواضح بالتقدير." }],
  };
  const [allowed] = await tx`select pg_get_constraintdef(oid) as rule from pg_constraint where conrelid='public.provider_reputation_evidence_events'::regclass and pg_get_constraintdef(oid) like '%dimension%QUALITY%' limit 1`;
  if (!allowed) throw new Error("dimensions de réputation absentes");
  for (const [request, buyer, age, rank, count] of lost) {
    await tx`insert into public.provider_feedback_snapshots(id,quote_id,rfq_id,client_organization_id,provider_organization_id,ranking_position,ranked_quote_count,improvement_axes,methodology_version,published_by,correlation_id,published_at)
      values(${key(`feedback:${request}`)}::uuid,${key(`quote:${request}:0`)}::uuid,${key(`rfq:${request}`)}::uuid,${organizations[buyer]}::uuid,${org}::uuid,${rank},${count},${tx.json(axes[request])},'FEEDBACK-V1',${user}::uuid,${key(`feedback-correlation:${request}`)}::uuid,${daysFromNow(-age + 20)})`;
  }
  const [policy] = await tx`select policy_version from public.provider_reputation_policy_versions order by effective_from desc limit 1`;
  if (!policy) return;
  const scores = { quality: 9000, delivery: 8400, compliance: 9200, responsiveness: 8800, satisfaction: 9100, finance: 8600 };
  // Weights of PROVIDER-REPUTATION-V1: 20, 20, 20, 15, 15, 10.
  const overall = Math.round((scores.quality * 20 + scores.delivery * 20 + scores.compliance * 20 + scores.responsiveness * 15 + scores.satisfaction * 15 + scores.finance * 10) / 100);
  const snapshot = key("reputation");
  await tx`insert into public.provider_reputation_snapshots(id,provider_organization_id,service_id,version_number,policy_version,quality_basis_points,delivery_basis_points,compliance_basis_points,responsiveness_basis_points,satisfaction_basis_points,finance_basis_points,overall_basis_points,evidence_count,explanation,evidence_refs,input_hash,calculated_by,correlation_id,calculated_at)
    values(${snapshot}::uuid,${org}::uuid,${service.id}::uuid,1,${policy.policy_version},${scores.quality},${scores.delivery},${scores.compliance},${scores.responsiveness},${scores.satisfaction},${scores.finance},${overall},4,'{"source":"LOCAL_DEMO"}'::jsonb,${tx.json(lost.map(([request]) => key(`feedback:${request}`)))},${digest(`reputation:${org}`)},${user}::uuid,${key("reputation-correlation")}::uuid,${daysFromNow(-10)})`;
  const [badge] = await tx`select id from public.provider_badge_policy_versions where badge_code='TRUSTED_PROVIDER' order by version_number desc limit 1`;
  if (!badge) return;
  await tx`insert into public.provider_badge_evaluations(id,provider_organization_id,service_id,badge_policy_id,reputation_snapshot_id,evaluation_version,eligible,evaluated_basis_points,explanation,evaluated_by,correlation_id,evaluated_at)
    values(${key("badge")}::uuid,${org}::uuid,${service.id}::uuid,${badge.id}::uuid,${snapshot}::uuid,1,true,${overall},'{"source":"LOCAL_DEMO"}'::jsonb,${user}::uuid,${key("badge-correlation")}::uuid,${daysFromNow(-10)})`;
  await tx`insert into public.provider_badge_decisions(id,evaluation_id,provider_organization_id,decision_version,action,rationale,decided_by,correlation_id,decided_at)
    values(${key("badge-decision")}::uuid,${key("badge")}::uuid,${org}::uuid,1,'PUBLISHED','Badge de démonstration',${user}::uuid,${key("badge-decision-correlation")}::uuid,${daysFromNow(-9)})`;
}

/** One open Matricia invoice for the latest commission of this provider, due in twelve days. */
async function seedInvoice(tx, { provider, key }) {
  const org = provider.organization_id;
  const [event] = await tx`select e.id, e.currency, e.commission_amount_minor, e.tax_amount_minor, e.tax_rule_version_id, e.tax_rate_basis_points
    from public.provider_payable_events e where e.provider_organization_id=${org}::uuid
    and not exists(select 1 from public.provider_statement_lines l where l.payable_event_id=e.id) order by e.occurred_on desc, e.id limit 1`;
  if (!event) return;
  const subtotal = BigInt(event.commission_amount_minor), tax = BigInt(event.tax_amount_minor), total = subtotal + tax, reference = key("invoice").slice(0, 8).toUpperCase();
  const amounts = [subtotal, tax, total].map(String), statement = key("statement"), journal = key("journal"), at = daysFromNow(-18);
  await tx`insert into public.provider_statements(id,provider_organization_id,statement_number,period_start,period_end,currency,subtotal_minor,tax_minor,total_minor,document_hash,issued_at,correlation_id,created_by)
    values(${statement}::uuid,${org}::uuid,${`REL-DEMO-${reference}`},${DAY(-50)},${DAY(-19)},${event.currency},${amounts[0]},${amounts[1]},${amounts[2]},${digest(statement)},${at},${key("invoice-correlation")}::uuid,${provider.user_id}::uuid)`;
  await tx`insert into public.provider_statement_lines(id,provider_organization_id,statement_id,payable_event_id,subtotal_minor,tax_minor,total_minor,created_at)
    overriding system value values(${String(parseInt(digest(statement).slice(0, 12), 16))},${org}::uuid,${statement}::uuid,${event.id}::uuid,${amounts[0]},${amounts[1]},${amounts[2]},${at})`;
  const accounts = [["RECEIVABLE", "ASSET", "Créances sous-traitant"], ["COMMISSION", "REVENUE", "Commissions"], ["VAT", "LIABILITY", "TVA collectée"]];
  for (const [code, type, name] of accounts) await tx`insert into public.financial_accounts(id,organization_id,code,name,account_type,currency,created_at)
    values(${key(`account:${code}`)}::uuid,${org}::uuid,${`DEMO_${code}`},${name},${type},${event.currency},${at})`;
  await tx`insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by,created_at)
    values(${journal}::uuid,${org}::uuid,'PROVIDER_INVOICE',${event.currency},'LOCAL_DEMO',${`local-demo-${journal}`},${key("invoice-correlation")}::uuid,${at},'Facture de démonstration',${provider.user_id}::uuid,${at})`;
  const base = parseInt(digest(journal).slice(0, 12), 16);
  for (const [index, [code, direction, amount]] of [["RECEIVABLE", "DEBIT", total], ["COMMISSION", "CREDIT", subtotal], ["VAT", "CREDIT", tax]].entries()) {
    if (amount > 0n) await tx`insert into public.financial_entries(id,organization_id,journal_id,account_id,direction,amount_minor,currency,created_at)
      overriding system value values(${String(base + index)},${org}::uuid,${journal}::uuid,${key(`account:${code}`)}::uuid,${direction},${String(amount)},${event.currency},${at})`;
  }
  await tx`insert into public.provider_invoices(id,provider_organization_id,statement_id,invoice_number,currency,subtotal_minor,tax_minor,total_minor,issued_on,due_on,tax_rule_snapshot,document_hash,journal_id,correlation_id,created_by,created_at)
    values(${key("invoice")}::uuid,${org}::uuid,${statement}::uuid,${`FAC-DEMO-${reference}`},${event.currency},${amounts[0]},${amounts[1]},${amounts[2]},${DAY(-18)},${DAY(12)},${tx.json([{ tax_rule_version_id: event.tax_rule_version_id, rate_basis_points: event.tax_rate_basis_points }])},${digest(key("invoice"))},${journal}::uuid,${key("invoice-correlation")}::uuid,${provider.user_id}::uuid,${at})`;
}
