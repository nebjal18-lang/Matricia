// Demo activity for the local Docker database only: requests, three offers, two missions and a message,
// so the demo spaces show their real screens instead of empty states.
// An organization that already has a request is left untouched. Called by seed-local-demo.mjs.
import { createHash } from "node:crypto";

export const digest = (value) => createHash("sha256").update(value).digest("hex");
export function demoUuid(seed) {
  const hex = digest(`LOCAL_DEMO_JOURNEY_V1:${seed}`);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
export const daysFromNow = (days) => new Date(Date.now() + days * 86_400_000).toISOString();

async function resolveService(tx, createdBy) {
  const [known] = await tx`select s.id, s.library_id, v.id as version_id from public.catalog_services s
    join public.catalog_service_versions v on v.service_id=s.id
    order by (s.status='PUBLISHED') desc, s.code, v.version desc limit 1`;
  if (known) return known;
  const [library] = await tx`select id from public.catalog_libraries where status not in ('RETIRED','ARCHIVED') order by code limit 1`;
  if (!library) throw new Error("bibliothèque de démonstration absente");
  const category = demoUuid("category"), subcategory = demoUuid("subcategory"), service = demoUuid("service"), version = demoUuid("service-version");
  await tx`insert into public.catalog_categories(id,library_id,code,slug,created_by)
    values(${category}::uuid,${library.id}::uuid,'COM-DEMO','com-demo',${createdBy}::uuid) on conflict do nothing`;
  await tx`insert into public.catalog_subcategories(id,library_id,category_id,code,slug,created_by)
    values(${subcategory}::uuid,${library.id}::uuid,${category}::uuid,'COM-DEMO-01','com-demo-01',${createdBy}::uuid) on conflict do nothing`;
  await tx`insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,created_by)
    values(${service}::uuid,${library.id}::uuid,${subcategory}::uuid,'COM-DEMO-01-01','com-demo-01-01',${createdBy}::uuid) on conflict do nothing`;
  await tx`insert into public.catalog_service_versions(id,service_id,library_id,version,name_fr,name_ar,short_description_fr,short_description_ar,long_description_fr,long_description_ar,service_type,unit_label_fr,unit_label_ar,sort_order,change_reason,content_hash,created_by,primary_subcategory_id,code,slug)
    values(${version}::uuid,${service}::uuid,${library.id}::uuid,1,'Identité de marque','هوية العلامة','Identité visuelle et supports.','الهوية البصرية والدعائم.','Stratégie, identité visuelle et supports de communication.','الاستراتيجية والهوية البصرية ودعائم التواصل.','PROJECT','projet','مشروع',1,'Service de démonstration locale',${digest("service")},${createdBy}::uuid,${subcategory}::uuid,'COM-DEMO-01-01','com-demo-01-01') on conflict do nothing`;
  return { id: service, library_id: library.id, version_id: version };
}

/** Runs the callback without triggers: demo offers have no qualified provider behind them. Local superuser only. */
export async function withoutGuards(tx, run) {
  await tx`set local session_replication_role = replica`;
  await run();
  await tx`set local session_replication_role = origin`;
}

export async function seedLocalDemoJourney(sql, { clientEmail, providerEmail }) {
  await sql.begin(async (tx) => {
    const actors = await tx`select u.email, u.id as user_id, m.organization_id
      from auth.users u
      join public.organization_memberships m on m.user_id=u.id and m.status='ACTIVE'
      join public.organization_member_roles r on r.membership_id=m.id and r.revoked_at is null
      where (u.email=${clientEmail} and r.role_code='CLIENT_OWNER') or (u.email=${providerEmail} and r.role_code='PROVIDER_OWNER')
      order by m.organization_id`;
    const provider = actors.find((row) => row.email === providerEmail);
    const clients = actors.filter((row) => row.email === clientEmail);
    if (!provider || !clients.length) return;
    let service;
    for (const client of clients) {
      const [busy] = await tx`select 1 from public.service_requests where client_organization_id=${client.organization_id}::uuid limit 1`;
      if (busy) continue;
      service ??= await resolveService(tx, client.user_id);
      await seedClient(tx, { client, provider, service });
    }
  });
}

async function seedClient(tx, { client, provider, service }) {
  const org = client.organization_id;
  const key = (name) => demoUuid(`${org}:${name}`);

  const rivals = [];
  for (const [index, name] of ["Atelier Atlas · Démo", "Studio Médina · Démo"].entries()) {
    const id = key(`rival:${index}`);
    await tx`insert into public.organizations(id,legal_name,display_name,status,created_by)
      values(${id}::uuid,${name},${name},'ACTIVE',${provider.user_id}::uuid) on conflict(id) do nothing`;
    rivals.push(id);
  }

  const requests = [
    { key: "brand", status: "QUOTES_RECEIVED", age: 24, urgency: "HIGH", text: "Déploiement de la marque : stratégie, identité visuelle et supports de communication." },
    { key: "site", status: "CONTRACTED", age: 96, urgency: "NORMAL", text: "Refonte du site vitrine en français et en arabe." },
    { key: "photo", status: "CONTRACTED", age: 158, urgency: "NORMAL", text: "Reportage photo des produits et de l’atelier." },
    { key: "social", status: "MATCHING", age: 9, urgency: "NORMAL", text: "Animation des réseaux sociaux pendant six mois." },
    { key: "event", status: "DRAFT", age: 2, urgency: "LOW", text: "Organisation d’une journée portes ouvertes." },
  ];
  await withoutGuards(tx, async () => {
    for (const item of requests) {
      const id = key(`request:${item.key}`), version = key(`request-version:${item.key}`), at = daysFromNow(-item.age);
      await tx`insert into public.service_requests(id,client_organization_id,library_id,service_id,current_version_id,status,created_by,created_at,updated_at)
        values(${id}::uuid,${org}::uuid,${service.library_id}::uuid,${service.id}::uuid,${version}::uuid,${item.status},${client.user_id}::uuid,${at},${at})`;
      await tx`insert into public.service_request_versions(id,request_id,client_organization_id,library_id,version_number,description,urgency,currency_code,required_quote_data,required_fields_complete,catalog_snapshot_hash,questionnaire_snapshot_hash,change_reason,content_hash,created_by,created_at)
        values(${version}::uuid,${id}::uuid,${org}::uuid,${service.library_id}::uuid,1,${item.text},${item.urgency},'MAD','{"region_code":"SOUSS_MASSA"}'::jsonb,true,${digest("catalog")},${digest("questionnaire")},'Demande de démonstration',${digest(version)},${client.user_id}::uuid,${at})`;
    }
  });

  const offers = await seedConsultation(tx, { key, client, provider, request: "brand", age: 20, status: "OPEN", offers: [
    { org: provider.organization_id, age: 12, subtotal: 4_200_000, days: 45, items: ["Plateforme de marque", "Logo et charte graphique", "Modèles de documents", "Kit réseaux sociaux"] },
    { org: rivals[0], age: 9, subtotal: 5_600_000, days: 30, items: ["Plateforme de marque", "Logo et charte graphique", "Modèles de documents"] },
    { org: rivals[1], age: 6, subtotal: 6_100_000, days: 60, items: ["Plateforme de marque", "Logo et charte graphique"] },
  ] });
  await seedComparison(tx, { key, client, offers, request: "brand" });

  const site = await seedConsultation(tx, { key, client, provider, request: "site", age: 90, status: "CLOSED", offers: [
    { org: provider.organization_id, age: 84, subtotal: 3_800_000, days: 90, selected: true, items: ["Maquettes", "Site bilingue"] },
  ] });
  await seedMission(tx, { key, client, provider, service, request: "site", offer: site.rows[0], status: "ACTIVE", age: 70, milestones: [
    { name: "Maquettes validées", ar: "اعتماد النماذج", status: "ACCEPTED", due: -40 },
    { name: "Intégration des pages", ar: "إدماج الصفحات", status: "SUBMITTED", due: 2, deliverable: ["Pages intégrées", "الصفحات المدمجة"] },
    { name: "Mise en ligne", ar: "النشر على الإنترنت", status: "PENDING", due: 6 },
  ] });

  const photo = await seedConsultation(tx, { key, client, provider, request: "photo", age: 150, status: "CLOSED", offers: [
    { org: provider.organization_id, age: 146, subtotal: 900_000, days: 20, selected: true, items: ["Photos retouchées"] },
    { org: rivals[0], age: 144, subtotal: 1_150_000, days: 15, items: ["Photos retouchées"] },
  ] });
  await seedMission(tx, { key, client, provider, service, request: "photo", offer: photo.rows[0], status: "COMPLETED", age: 138, milestones: [
    { name: "Livraison des photos", ar: "تسليم الصور", status: "ACCEPTED", due: -118 },
  ] });

  const thread = key("thread"), participantClient = key("participant:client"), participantProvider = key("participant:provider");
  await tx`insert into public.internal_message_threads(id,object_type,object_id,service_request_id,client_organization_id,provider_organization_id,subject,created_by)
    values(${thread}::uuid,'RFQ',${offers.rfq}::uuid,${key("request:brand")}::uuid,${org}::uuid,${provider.organization_id}::uuid,'Supports à prévoir pour le lancement',${provider.user_id}::uuid)`;
  await tx`insert into public.internal_message_participants(id,thread_id,organization_id,participant_kind,display_alias)
    values(${participantClient}::uuid,${thread}::uuid,${org}::uuid,'CLIENT','CLIENT'),(${participantProvider}::uuid,${thread}::uuid,${provider.organization_id}::uuid,'PROVIDER','PROVIDER')`;
  await tx`insert into public.internal_messages(id,thread_id,sender_participant_id,sender_organization_id,sender_user_id,body,idempotency_key)
    values(${key("message:1")}::uuid,${thread}::uuid,${participantProvider}::uuid,${provider.organization_id}::uuid,${provider.user_id}::uuid,'Souhaitez-vous inclure les supports imprimés dans le lancement ?',${`local-demo-${thread}`})`;
}

/** `invite` and `quoteStatus` override the usual accepted invitation and submitted offer; `noQuote` leaves the invitation unanswered. */
export async function seedConsultation(tx, { key, client, provider, request, age, status, offers }) {
  const requestId = key(`request:${request}`), version = key(`request-version:${request}`);
  const run = key(`run:${request}`), rfq = key(`rfq:${request}`), opened = daysFromNow(-age);
  const rows = [];
  await withoutGuards(tx, async () => {
    await tx`insert into public.matching_runs(id,request_id,request_version_id,policy_version,status,target_panel_size,started_by,started_at,completed_at)
      values(${run}::uuid,${requestId}::uuid,${version}::uuid,'MATCH-V1','COMPLETED',${offers.length},${client.user_id}::uuid,${opened},${opened})`;
    await tx`insert into public.rfqs(id,request_id,request_version_id,matching_run_id,deadline,status,invited_count,opened_by,opened_at,closed_at)
      values(${rfq}::uuid,${requestId}::uuid,${version}::uuid,${run}::uuid,${daysFromNow(status === "OPEN" ? 10 : -age + 15)},${status},${offers.length},${client.user_id}::uuid,${opened},${status === "OPEN" ? null : daysFromNow(-age + 15)})`;
    for (const [index, offer] of offers.entries()) {
      const candidate = key(`candidate:${request}:${index}`), invite = key(`invite:${request}:${index}`);
      const quote = key(`quote:${request}:${index}`), quoteVersion = key(`quote-version:${request}:${index}`), at = daysFromNow(-offer.age);
      const invitation = offer.invite ?? "ACCEPTED", answered = invitation === "ACCEPTED" || invitation === "DECLINED";
      await tx`insert into public.matching_candidates(id,matching_run_id,provider_organization_id,eligible,score_basis_points,score_explanation,rotation_component)
        values(${candidate}::uuid,${run}::uuid,${offer.org}::uuid,true,${9200 - index * 500},'{}'::jsonb,50)`;
      await tx`insert into public.rfq_providers(id,rfq_id,provider_organization_id,matching_candidate_id,status,invited_at,responded_at,decline_reason)
        values(${invite}::uuid,${rfq}::uuid,${offer.org}::uuid,${candidate}::uuid,${invitation},${opened},${answered ? at : null},${invitation === "DECLINED" ? offer.declineReason : null})`;
      if (offer.noQuote) continue;
      const tax = offer.subtotal / 5, quoteStatus = offer.quoteStatus ?? (offer.selected ? "SELECTED" : status === "OPEN" ? "SUBMITTED" : "NOT_SELECTED"), draft = quoteStatus === "DRAFT";
      await tx`insert into public.quotes(id,rfq_id,rfq_provider_id,provider_organization_id,status,current_version_id,selected_version_id,last_published_version_id,created_by,created_at,updated_at)
        values(${quote}::uuid,${rfq}::uuid,${invite}::uuid,${offer.org}::uuid,${quoteStatus},${quoteVersion}::uuid,${offer.selected ? quoteVersion : null}::uuid,${draft ? null : quoteVersion}::uuid,${provider.user_id}::uuid,${at},${at})`;
      await tx`insert into public.quote_versions(id,quote_id,rfq_id,provider_organization_id,version_number,lifecycle_status,change_reason,currency,solution_fr,deliverables,warranty_fr,correction_terms_fr,proposed_start_date,duration_days,valid_until,subtotal_minor,tax_minor,total_minor,recurring_subtotal_minor,calculation_basis,content_hash,submitted_at,created_by,created_at)
        values(${quoteVersion}::uuid,${quote}::uuid,${rfq}::uuid,${offer.org}::uuid,1,${draft ? "DRAFT" : "SUBMITTED"},'Offre de démonstration','MAD','Accompagnement complet avec un point d’avancement chaque semaine.',${tx.json(offer.items)},'Garantie corrective de 30 jours','Deux séries de corrections incluses',${daysFromNow(14).slice(0, 10)},${offer.days},${daysFromNow(30)},${offer.subtotal},${tax},${offer.subtotal + tax},0,'{"money":"MINOR_UNITS"}'::jsonb,${digest(quoteVersion)},${draft ? null : at},${provider.user_id}::uuid,${at})`;
      rows.push({ ...offer, quote, quoteVersion, tax });
    }
  });
  return { rfq, rows };
}

async function seedComparison(tx, { key, client, offers, request }) {
  const byPrice = [...offers.rows].sort((left, right) => left.subtotal - right.subtotal);
  const comparison = {
    criteria: ["total_minor", "duration_days", "deliverables_count"],
    tax_basis: "VERSIONED_MA_RULE_PER_LINE",
    rows: byPrice.map((row, index) => ({
      quote_id: row.quote, quote_version_id: row.quoteVersion, provider_organization_id: row.org, version_number: 1, currency: "MAD",
      subtotal_minor: row.subtotal, tax_minor: row.tax, total_minor: row.subtotal + row.tax, recurring_subtotal_minor: 0,
      duration_days: row.days, deliverables_count: row.items.length, valid_until: daysFromNow(30), price_rank: index + 1,
      explanation: ["Classement par montant total"],
    })),
  };
  await tx`insert into public.quote_comparison_snapshots(id,rfq_id,client_organization_id,normalization_version,quote_version_ids,currency,comparison,input_hash,created_by)
    values(${key(`comparison:${request}`)}::uuid,${offers.rfq}::uuid,${client.organization_id}::uuid,'QUOTE_COMPARE_V1',${tx.array(byPrice.map((row) => row.quoteVersion))}::uuid[],'MAD',${tx.json(comparison)},${digest(offers.rfq)},${client.user_id}::uuid)`;
}

export async function seedMission(tx, { key, client, provider, service, request, offer, status, age, milestones }) {
  const contract = key(`contract:${request}`), version = key(`contract-version:${request}`), mission = key(`mission:${request}`), at = daysFromNow(-age);
  const parties = [client.organization_id, provider.organization_id];
  await withoutGuards(tx, async () => {
    await tx`insert into public.contracts(id,client_organization_id,provider_organization_id,status,current_version,created_by,created_at,updated_at)
      values(${contract}::uuid,${parties[0]}::uuid,${parties[1]}::uuid,${status === "COMPLETED" ? "COMPLETED" : "ACTIVE"},1,${client.user_id}::uuid,${at},${at})`;
    await tx`insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
      values(${version}::uuid,${contract}::uuid,1,${offer.quoteVersion}::uuid,${tx.json({ service_version_id: service.version_id })},${tx.json({ quote_version_id: offer.quoteVersion })},'{}'::jsonb,${offer.subtotal + offer.tax},'MAD','{}'::jsonb,${digest(version)},'Contrat de démonstration',${client.user_id}::uuid)`;
    for (const [index, organization] of parties.entries()) {
      const signer = index === 0 ? client.user_id : provider.user_id;
      await tx`insert into public.contract_signatures(id,contract_id,contract_version_id,organization_id,signer_user_id,signer_role,contract_hash,proof,signed_at,correlation_id)
        values(${key(`signature:${request}:${index}`)}::uuid,${contract}::uuid,${version}::uuid,${organization}::uuid,${signer}::uuid,${index === 0 ? "CLIENT_OWNER" : "PROVIDER_OWNER"},${digest(version)},${tx.json({ method: "LOCAL_DEMO", signed_at: at, evidence_hash: digest(version) })},${at},${key(`correlation:${request}`)}::uuid)`;
    }
    await tx`insert into public.missions(id,contract_id,contract_version_id,client_organization_id,provider_organization_id,status,started_at,completed_at,created_by,created_at,updated_at)
      values(${mission}::uuid,${contract}::uuid,${version}::uuid,${parties[0]}::uuid,${parties[1]}::uuid,${status},${at},${status === "COMPLETED" ? daysFromNow(-age + 25) : null},${client.user_id}::uuid,${at},${at})`;
    await tx`insert into public.mission_scope_initial_versions_v1(mission_id,contract_version_id,source)
      values(${mission}::uuid,${version}::uuid,'MISSION_CREATION')`;
    for (const [index, item] of milestones.entries()) {
      const milestone = key(`milestone:${request}:${index}`);
      await tx`insert into public.mission_milestones(id,mission_id,milestone_key,title_fr,title_ar,sort_order,owner_organization_id,due_at,status,submitted_at,decided_at)
        values(${milestone}::uuid,${mission}::uuid,${`M${index + 1}-DEMO`},${item.name},${item.ar},${index + 1},${parties[1]}::uuid,${daysFromNow(item.due)},${item.status},${item.status === "PENDING" ? null : daysFromNow(Math.min(item.due, -1))},${item.status === "ACCEPTED" ? daysFromNow(item.due) : null})`;
      if (item.deliverable) await tx`insert into public.deliverables(id,mission_id,milestone_id,deliverable_key,label_fr,label_ar,proof_required,current_version,status)
        values(${key(`deliverable:${request}:${index}`)}::uuid,${mission}::uuid,${milestone}::uuid,${`D${index + 1}-DEMO`},${item.deliverable[0]},${item.deliverable[1]},true,${item.deliverable[2] === "PENDING" ? 0 : 1},${item.deliverable[2] ?? "SUBMITTED"})`;
    }
  });
}
