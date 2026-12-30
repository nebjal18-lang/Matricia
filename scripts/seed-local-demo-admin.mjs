// The work of the Matricia team for the local Docker database only: one open case of every kind, eight weeks of
// closed cases, decisions waiting for a second person, a dispute in mediation, privacy requests, draft offers,
// a shared stock and marketing campaigns. Nothing here is approved, active or published on behalf of the team.
// Each part is added once and never touches existing rows. Called by seed-local-demo.mjs.
import { daysFromNow, demoUuid, digest, withoutGuards } from "./seed-local-demo-journey.mjs";

const DAY = (days) => daysFromNow(days).slice(0, 10);
const HOUR = 1 / 24;
const id = (name) => demoUuid(`admin:${name}`);
const DEMO = { demo: true };

// `due`: days before the deadline, negative when it has passed. `link`: the real record the case opens.
const openCases = [
  { key: "dispute", queue: "EXCEPTIONS", kind: "DISPUTE", type: "dispute_case", link: "dispute", org: "client", priority: "CRITICAL", due: -1, fr: "Litige sur une livraison : médiation à conduire", ar: "نزاع حول تسليم: وساطة مطلوبة" },
  { key: "milestone", queue: "EXCEPTIONS", kind: "SLA_BREACH", type: "mission", link: "mission", org: "client", priority: "CRITICAL", due: 2 * HOUR, fr: "Jalon de mission sans livrable à l’échéance", ar: "مرحلة مهمة دون تسليم عند الأجل" },
  { key: "invoice", queue: "EXCEPTIONS", kind: "FINANCE", type: "BILLING_EXCEPTION", link: "invoice", org: "provider", priority: "HIGH", due: -2, fr: "Facture sous-traitant à rapprocher du paiement", ar: "فاتورة مقاول للمطابقة مع الدفع" },
  { key: "document", queue: "CENTRAL_APPROVALS", kind: "DOCUMENT", type: "provider_document_version", link: "document", org: "provider", priority: "HIGH", due: 4 * HOUR, fr: "Attestation d’assurance à contrôler", ar: "شهادة تأمين للتحقق" },
  { key: "service", queue: "CENTRAL_APPROVALS", kind: "CATALOG", type: "catalog_service_version", link: "service", org: "franchise", priority: "HIGH", due: 1, fr: "Service « Campagne avec créateurs de contenu » à valider", ar: "خدمة «حملة مع صناع المحتوى» للمصادقة" },
  { key: "mandate", queue: "CENTRAL_APPROVALS", kind: "APPROVAL", type: "franchise_performance", link: "franchise", org: "franchise", priority: "HIGH", due: 2, status: "CLAIMED", fr: "Plan d’amélioration du franchisé à relire", ar: "خطة تحسين صاحب الامتياز للمراجعة" },
  { key: "login", queue: "RISK_FLAGS", kind: "RISK_FLAG", type: "organization", link: "provider", org: "provider", priority: "HIGH", due: 1, fr: "Connexions inhabituelles signalées sur un compte", ar: "عمليات دخول غير معتادة على حساب" },
  { key: "stock", queue: "EXCEPTIONS", kind: "POOL", type: "inventory_pool", link: "pool", org: "provider", priority: "HIGH", due: 3, fr: "Stock mutualisé de séances photo bientôt épuisé", ar: "مخزون مشترك لجلسات التصوير على وشك النفاد" },
  { key: "matching", queue: "EXCEPTIONS", kind: "EXCEPTION", type: "service_request", link: "request", org: "client", priority: "HIGH", due: 2, status: "WAITING_INFORMATION", fr: "Demande sans sous-traitant disponible dans la région", ar: "طلب دون مقاول متاح في الجهة" },
  { key: "identity", queue: "EXECUTIVE_TODAY", kind: "MANUAL_REVIEW", type: "client_compliance", link: "client", org: "client", priority: "HIGH", due: 5 * HOUR, fr: "Dossier d’entreprise cliente à vérifier", ar: "ملف مؤسسة عميلة للتحقق" },
];

// Closed work, one line per case: weeks ago, hours to be taken in charge, days to be closed, days allowed.
const closedCases = [
  [7, 9, 3, 2], [7, 14, 4, 3], [6, 8, 2, 3], [6, 20, 5, 3], [6, 5, 2, 2], [5, 6, 3, 2], [5, 9, 1, 2],
  [4, 4, 2, 3], [4, 7, 4, 3], [4, 5, 1, 2], [3, 3, 2, 3], [3, 6, 1, 2], [3, 4, 3, 2], [2, 3, 1, 2],
  [2, 5, 2, 3], [2, 2, 3, 2], [1, 3, 2, 1], [1, 2, 1, 2], [1, 4, 1, 2], [0.4, 2, 1, 2], [0.3, 1, 1, 2],
  [0.05, 2, 1, 2], [0, 1, 1, 2],
];
const closedKinds = [
  { queue: "CENTRAL_APPROVALS", kind: "DOCUMENT", type: "provider_document", fr: "Document professionnel contrôlé", ar: "وثيقة مهنية تم التحقق منها" },
  { queue: "EXCEPTIONS", kind: "FINANCE", type: "payment", fr: "Paiement client rapproché", ar: "دفعة عميل تمت مطابقتها" },
  { queue: "EXECUTIVE_TODAY", kind: "MANUAL_REVIEW", type: "client_compliance", fr: "Dossier d’entreprise vérifié", ar: "ملف مؤسسة تم التحقق منه" },
  { queue: "CENTRAL_APPROVALS", kind: "CATALOG", type: "questionnaire", fr: "Questionnaire relu", ar: "استبيان تمت مراجعته" },
];

const actions = [
  { key: "restrict", type: "RESTRICT_ENTITY", work: "login", org: "provider", resource: "organization", approvals: 2, age: 1, reason: "Limiter les connexions du compte le temps de vérifier l’identité de l’utilisateur." },
  { key: "assign", type: "ASSIGN_CASE", work: "dispute", org: "client", resource: "case", approvals: 1, age: 0.5, reason: "Confier la médiation à la personne qui suit déjà cette mission." },
  { key: "exception", type: "MANUAL_EXCEPTION", work: "matching", org: "client", resource: "case", approvals: 1, age: 0.2, reason: "Élargir la recherche de sous-traitants à la région voisine pour cette demande." },
];

const privacy = [
  { key: "access", type: "ACCESS", status: "IN_REVIEW", level: "ENHANCED", age: 9 },
  { key: "correct", type: "RECTIFICATION", status: "IDENTITY_VERIFIED", level: "STANDARD", age: 4 },
  { key: "stop", type: "CONSENT_WITHDRAWAL", status: "RECEIVED", level: "STANDARD", age: 1 },
  { key: "copy", type: "PORTABILITY", status: "IDENTITY_PENDING", level: "STANDARD", age: 2 },
];

const benefits = [
  { code: "DEMO_BRAND_REVIEW", type: "CONSULTATION", mode: "MATRICIA_INTERNAL", credits: 40, value: 60_000, cost: 25_000, fr: "Revue de marque", ar: "مراجعة العلامة", textFr: "Une heure avec un conseiller pour relire vos supports.", textAr: "ساعة مع مستشار لمراجعة دعائمكم." },
  { code: "DEMO_PHOTO_SESSION", type: "SERVICE_UNIT", mode: "VOLUME_POOL", credits: 120, value: 180_000, cost: 110_000, fr: "Séance photo produit", ar: "جلسة تصوير منتجات", textFr: "Une demi-journée de prise de vue pour dix produits.", textAr: "نصف يوم تصوير لعشرة منتجات." },
];
const boxes = [
  { code: "DEMO_BOX_LAUNCH", status: "UNDER_REVIEW", type: "FIXED", budget: 160, costs: [90_000, 135_000, 135_000], fr: "Box Lancement", ar: "صندوق الانطلاق", slots: ["DEMO_BRAND_REVIEW", "DEMO_PHOTO_SESSION"] },
  { code: "DEMO_BOX_IMAGE", status: "DRAFT", type: "SEMI_CUSTOM", budget: 240, costs: [110_000, 180_000, 220_000], fr: "Box Image de marque", ar: "صندوق صورة العلامة", slots: ["DEMO_PHOTO_SESSION"] },
];
const packs = [
  { code: "DEMO_PACK_100", quantity: 100, price: 90_000, days: 180, fr: "Pack 100 crédits", ar: "حزمة 100 رصيد" },
  { code: "DEMO_PACK_500", quantity: 500, price: 420_000, days: 365, fr: "Pack 500 crédits", ar: "حزمة 500 رصيد" },
];

const campaigns = [
  { key: "season", status: "GENERATED", channel: "INSTAGRAM", risk: 12, state: "GENERATED", fr: "Préparer la haute saison", ar: "الاستعداد للموسم", hook: "La haute saison se prépare maintenant.", body: "Photos, menus et réseaux : trois points à vérifier avant l’arrivée des clients." },
  { key: "expert", status: "VALIDATED_BY_RULES", channel: "LINKEDIN", risk: 6, state: "VALIDATED_BY_RULES", fr: "Conseil d’expert : un brief clair", ar: "نصيحة خبير: طلب واضح", hook: "Un bon brief évite deux allers-retours sur trois.", body: "Objectif, public, budget et délai : quatre lignes suffisent pour recevoir des offres comparables." },
  { key: "proof", status: "DRAFT", channel: "FACEBOOK", risk: 38, state: "BLOCKED", fr: "Avant et après une refonte", ar: "قبل وبعد إعادة التصميم", hook: "La même boutique, deux images.", body: "Texte à revoir : l’accord écrit du client manque pour publier ces photos." },
];

const rewards = [
  { code: "DEMO_FIRST_MISSION", trigger: "REFERRAL_VERIFIED", audience: "CLIENT_ORGANIZATION", credits: 50, cap: 200, total: 5000, reason: "Remercier un client qui en invite un autre." },
  { code: "DEMO_WELCOME_CLIENT", trigger: "REFERRAL_VERIFIED", audience: "REFERRED_CLIENT", credits: 30, cap: 30, total: 3000, reason: "Aider un nouveau client à démarrer." },
];

export async function seedLocalDemoAdmin(sql, { adminEmail, clientEmail, providerEmail, franchiseEmail }) {
  await sql.begin(async (tx) => {
    const rows = await tx`select u.email, u.id as user_id, m.organization_id
      from auth.users u left join public.organization_memberships m on m.user_id=u.id and m.status='ACTIVE'
      left join public.organizations o on o.id=m.organization_id
      where u.email in (${adminEmail},${clientEmail},${providerEmail},${franchiseEmail}) order by o.created_at`;
    const pick = (email) => rows.find((row) => row.email === email);
    const admin = pick(adminEmail)?.user_id;
    if (!admin) return;
    // The mission links a client and a provider that already work together.
    const [mission] = await tx`select m.id, m.contract_id, m.contract_version_id, m.client_organization_id as client, m.provider_organization_id as provider
      from public.missions m
      where m.status='ACTIVE' and m.client_organization_id = any(${rows.filter((row) => row.email === clientEmail).map((row) => row.organization_id)}::uuid[])
        and m.provider_organization_id = any(${rows.filter((row) => row.email === providerEmail).map((row) => row.organization_id)}::uuid[])
      order by m.created_at limit 1`;
    if (!mission) return;
    const context = { admin, mission, clientUser: pick(clientEmail).user_id, providerUser: pick(providerEmail).user_id, franchise: pick(franchiseEmail) };
    await withoutGuards(tx, async () => {
      for (const seed of [seedCases, seedPrivacy, seedOffers, seedMarketing, seedDecisions]) await seed(tx, context);
    });
  });
}

async function seedCases(tx, { admin, mission, clientUser, providerUser, franchise }) {
  const [known] = await tx`select 1 from public.admin_work_items where id=${id("case:invoice")}::uuid`;
  const queues = new Map((await tx`select queue_key, id from public.admin_queue_versions where status='ACTIVE'`).map((row) => [row.queue_key, row.id]));
  if (known || queues.size === 0) return;
  const one = async (query) => (await query)[0]?.id ?? null;
  const pool = await seedSharedStock(tx, { admin, mission });
  const orgs = { client: mission.client, provider: mission.provider, franchise: franchise?.organization_id ?? null };
  const links = {
    ...orgs, pool,
    mission: mission.id,
    dispute: await seedDispute(tx, { admin, mission, clientUser, providerUser }),
    invoice: await one(tx`select id from public.provider_invoices where provider_organization_id=${mission.provider}::uuid order by due_on limit 1`),
    document: await one(tx`select id from public.provider_document_versions where provider_organization_id=${mission.provider}::uuid order by (status='UNDER_REVIEW') desc, created_at desc limit 1`),
    service: await one(tx`select v.id from public.catalog_service_versions v join public.catalog_services s on s.id=v.service_id where s.code='COM-DEMO-CREATORS' order by v.version desc limit 1`),
    request: await one(tx`select id from public.service_requests where client_organization_id=${mission.client}::uuid order by created_at desc limit 1`),
  };
  const event = (work, type, from, to, reason, at) => tx`insert into public.admin_work_item_events(work_item_id,event_type,from_status,to_status,actor_user_id,reason,evidence_snapshot,correlation_id,occurred_at)
    values(${work}::uuid,${type},${from},${to},${admin}::uuid,${reason},${tx.json(DEMO)},${id(`event:${work}:${type}`)}::uuid,${at}::timestamptz)`;

  for (const item of openCases) {
    // No record behind it: the case would open on nothing.
    if (!links[item.link] || !queues.has(item.queue)) continue;
    const work = id(`case:${item.key}`), status = item.status ?? "OPEN", taken = status !== "OPEN";
    const created = daysFromNow(Math.min(item.due, 0) - 2), claimed = taken ? daysFromNow(-1.2) : null;
    await tx`insert into public.admin_work_items(id,queue_version_id,organization_id,source_kind,resource_type,resource_id,title_fr,title_ar,priority,status,due_at,redacted_context,assigned_to,claimed_at,created_by,created_at,updated_at,row_version)
      values(${work}::uuid,${queues.get(item.queue)}::uuid,${orgs[item.org]}::uuid,${item.kind},${item.type},${links[item.link]},${item.fr},${item.ar},${item.priority},${status},${daysFromNow(item.due)}::timestamptz,${tx.json(DEMO)},${taken ? admin : null},${claimed}::timestamptz,${admin}::uuid,${created}::timestamptz,${claimed ?? created}::timestamptz,${taken ? 2 : 1})
      on conflict do nothing`;
    await event(work, "OPENED", null, "OPEN", "Dossier de démonstration ouvert", created);
    if (taken) await event(work, "CLAIMED", "OPEN", status, "Dossier pris en charge", claimed);
  }

  for (const [index, [weeks, claimHours, days, allowed]] of closedCases.entries()) {
    const template = closedKinds[index % closedKinds.length];
    if (!queues.has(template.queue)) continue;
    const work = id(`closed:${index}`), org = index % 2 ? orgs.client : orgs.provider;
    const closed = -weeks * 7 - 0.2, created = closed - days, claimed = created + claimHours * HOUR;
    await tx`insert into public.admin_work_items(id,queue_version_id,organization_id,source_kind,resource_type,resource_id,title_fr,title_ar,priority,status,due_at,redacted_context,assigned_to,claimed_at,resolution_code,resolution_reason,resolution_evidence,created_by,created_at,updated_at,row_version)
      values(${work}::uuid,${queues.get(template.queue)}::uuid,${org}::uuid,${template.kind},${template.type},${id(`closed-record:${index}`)},${template.fr},${template.ar},'MEDIUM','RESOLVED',${daysFromNow(created + allowed)}::timestamptz,${tx.json(DEMO)},${admin}::uuid,${daysFromNow(claimed)}::timestamptz,'VERIFIED_AND_CLOSED','Contrôle terminé, dossier conforme.',${tx.json(DEMO)},${admin}::uuid,${daysFromNow(created)}::timestamptz,${daysFromNow(closed)}::timestamptz,3)
      on conflict do nothing`;
    await event(work, "OPENED", null, "OPEN", "Dossier de démonstration ouvert", daysFromNow(created));
    await event(work, "CLAIMED", "OPEN", "CLAIMED", "Dossier pris en charge", daysFromNow(claimed));
    await event(work, "RESOLVED", "CLAIMED", "RESOLVED", "Contrôle terminé, dossier conforme.", daysFromNow(closed));
  }

  // The requester is never the demo administrator, who can then give the second opinion.
  for (const action of actions) {
    const resource = action.resource === "case" ? id(`case:${action.work}`) : orgs[action.org];
    await tx`insert into public.admin_operational_action_requests(id,work_item_id,organization_id,action_type,target_environment,resource_type,resource_id,request_payload_hash,redacted_summary,reason,approvals_required,status,requested_by,requested_at)
      select ${id(`action:${action.key}`)}::uuid,w.id,${orgs[action.org]}::uuid,${action.type},'DEVELOPMENT',${action.resource},${resource},${digest(`admin:${action.key}`)},${tx.json(DEMO)},${action.reason},${action.approvals},'PENDING_APPROVAL',${franchise?.user_id ?? clientUser}::uuid,${daysFromNow(-action.age)}::timestamptz
      from public.admin_work_items w where w.id=${id(`case:${action.work}`)}::uuid on conflict do nothing`;
  }
}

async function seedDispute(tx, { admin, mission, clientUser, providerUser }) {
  const dispute = id("dispute");
  const policy = { version: "LOCAL-DEMO-V1", content_hash: digest("admin:dispute-policy"), response_hours: 48, urgent_response_hours: 8, correction_business_days: 5, review_business_days: 5, appeal_hours: 72 };
  const [added] = await tx`insert into public.dispute_cases(id,mission_id,contract_id,contract_version_id,client_organization_id,provider_organization_id,obligation_key,description,urgency,status,policy_snapshot,response_due_at,review_due_at,opened_by,opened_at,row_version)
    values(${dispute}::uuid,${mission.id}::uuid,${mission.contract_id}::uuid,${mission.contract_version_id}::uuid,${mission.client}::uuid,${mission.provider}::uuid,'DELIVERABLE_QUALITY','Les visuels livrés ne respectent pas les formats prévus au contrat. Le client demande une correction avant acceptation.','STANDARD','MEDIATION_REVIEW',${tx.json(policy)},${daysFromNow(-3)}::timestamptz,${daysFromNow(2)}::timestamptz,${clientUser}::uuid,${daysFromNow(-5)}::timestamptz,3)
    on conflict do nothing returning id`;
  if (!added) return dispute;
  await tx`insert into public.dispute_responses(id,dispute_case_id,response_type,statement,submitted_by,submitted_at)
    values(${id("dispute:response")}::uuid,${dispute}::uuid,'CONTEST','Les formats livrés suivent la dernière version du brief. Nous proposons une déclinaison complémentaire.',${providerUser}::uuid,${daysFromNow(-4)}::timestamptz)`;
  for (const [type, from, to, actor, age] of [["OPENED", null, "WARNING_LEVEL_1", clientUser, 5], ["PROVIDER_RESPONDED", "WARNING_LEVEL_1", "PROVIDER_RESPONDED", providerUser, 4], ["MEDIATION_STARTED", "PROVIDER_RESPONDED", "MEDIATION_REVIEW", admin, 3]]) {
    await tx`insert into public.dispute_case_events(dispute_case_id,event_type,from_status,to_status,actor_user_id,correlation_id,metadata,created_at)
      values(${dispute}::uuid,${type},${from},${to},${actor}::uuid,${id(`dispute:${type}`)}::uuid,${tx.json(DEMO)},${daysFromNow(-age)}::timestamptz)`;
  }
  return dispute;
}

/** A framework agreement and the units left in its shared stock, with one provider committed on it. */
async function seedSharedStock(tx, { admin, mission }) {
  const pool = id("pool"), sku = id("sku"), agreement = id("agreement"), version = id("agreement:1");
  const [service] = await tx`select service_id as id from public.provider_services where provider_organization_id=${mission.provider}::uuid and request_status='DECIDED' order by requested_at limit 1`;
  if (!service) return null;
  await tx`insert into public.service_skus(id,service_id,code,version,status,unit_code,unit_quantity,deliverables,exclusions,acceptance_criteria,correction_limit,sla_days,currency,reference_cost_minor,credit_cost,effective_from,content_hash,created_by)
    values(${sku}::uuid,${service.id}::uuid,'DEMO-PHOTO-SESSION',1,'ACTIVE','SESSION',1,${tx.json(["Dix photos retouchées"])},${tx.json(["Location de studio"])},${tx.json(["Photos nettes, fond uni"])},1,10,'MAD',110000,120,${DAY(-90)}::date,${digest("admin:sku")},${admin}::uuid) on conflict do nothing`;
  await tx`insert into public.framework_agreements(id,owner_organization_id,sku_id,agreement_code,status,current_version,created_by)
    values(${agreement}::uuid,${mission.provider}::uuid,${sku}::uuid,'DEMO-ACCORD-PHOTO','ACTIVE',1,${admin}::uuid) on conflict do nothing`;
  await tx`insert into public.framework_agreement_versions(id,agreement_id,version,valid_from,valid_to,forecast_units,minimum_commitment_units,maximum_units,payment_model,currency,price_tiers,rebate_rules,sla_snapshot,penalty_rules,exit_rules,content_hash,created_by)
    values(${version}::uuid,${agreement}::uuid,1,${DAY(-90)}::date,${DAY(275)}::date,60,20,80,'PAY_PER_USE','MAD',${tx.json([{ from_units: 1, unit_price_minor: 110000 }, { from_units: 40, unit_price_minor: 98000 }])},${tx.json([])},${tx.json({ delivery_days: 10 })},${tx.json([])},${tx.json({ notice_days: 30 })},${digest("admin:agreement")},${admin}::uuid) on conflict do nothing`;
  await tx`insert into public.service_inventory_pools(id,owner_organization_id,agreement_id,agreement_version_id,contracted_units,available_units,reserved_units,committed_units,consumed_units,released_units,low_stock_threshold_units,reservation_ttl,window_start,window_end,status)
    values(${pool}::uuid,${mission.provider}::uuid,${agreement}::uuid,${version}::uuid,60,7,4,11,38,0,10,interval '48 hours',${daysFromNow(-90)}::timestamptz,${daysFromNow(275)}::timestamptz,'LOW_STOCK') on conflict do nothing`;
  await tx`insert into public.provider_capacity_commitments(id,agreement_id,agreement_version_id,provider_organization_id,capacity_units,committed_units,consumed_units,released_units,allocation_share_basis_points,quality_score_basis_points,region_codes,monthly_capacity_units,unit_price_minor,status)
    values(${id("commitment")}::uuid,${agreement}::uuid,${version}::uuid,${mission.provider}::uuid,60,11,38,0,10000,8800,array['SOUSS'],12,110000,'ACTIVE') on conflict do nothing`;
  return pool;
}

async function seedPrivacy(tx, { mission, clientUser }) {
  for (const item of privacy) {
    const created = daysFromNow(-item.age), verified = ["IN_REVIEW", "IDENTITY_VERIFIED"].includes(item.status) ? daysFromNow(1 - item.age) : null;
    await tx`insert into public.data_subject_requests(id,organization_id,request_type,subject_reference_hash,identity_verification_level,locale,status,due_at,verified_at,correlation_id,created_by,created_at,updated_at)
      values(${id(`privacy:${item.key}`)}::uuid,${mission.client}::uuid,${item.type},${digest(`admin:privacy:${item.key}`)},${item.level},'fr-MA',${item.status},${daysFromNow(30 - item.age)}::timestamptz,${verified}::timestamptz,${id(`privacy:${item.key}:correlation`)}::uuid,${clientUser}::uuid,${created}::timestamptz,${verified ?? created}::timestamptz) on conflict do nothing`;
  }
}

async function seedOffers(tx, { admin }) {
  for (const item of benefits) {
    await tx`insert into public.benefit_definitions(id,code,status,created_by) values(${id(item.code)}::uuid,${item.code},'DRAFT',${admin}::uuid) on conflict do nothing`;
    await tx`insert into public.benefit_versions(id,benefit_id,version,status,benefit_type,fulfillment_mode,name_fr,name_ar,description_fr,description_ar,credit_cost,reference_value_minor,internal_cost_minor,currency,cancellation_rule_version,effective_from,content_hash,created_by)
      values(${id(`${item.code}:1`)}::uuid,${id(item.code)}::uuid,1,'DRAFT',${item.type},${item.mode},${item.fr},${item.ar},${item.textFr},${item.textAr},${item.credits},${item.value},${item.cost},'MAD','LOCAL-DEMO-V1',${daysFromNow(7)}::timestamptz,${digest(item.code)},${admin}::uuid) on conflict do nothing`;
  }
  for (const box of boxes) {
    const version = id(`${box.code}:1`), [low, expected, full] = box.costs;
    await tx`insert into public.box_definitions(id,code,status,created_by) values(${id(box.code)}::uuid,${box.code},'DRAFT',${admin}::uuid) on conflict do nothing`;
    const [added] = await tx`insert into public.box_versions(id,box_id,version,status,box_type,name_fr,name_ar,credit_budget,rollover_months,rules_snapshot,cost_low_minor,cost_expected_minor,cost_full_minor,currency,content_hash,effective_from,created_by)
      values(${version}::uuid,${id(box.code)}::uuid,1,${box.status},${box.type},${box.fr},${box.ar},${box.budget},1,${tx.json(DEMO)},${low},${expected},${full},'MAD',${digest(box.code)},${daysFromNow(7)}::timestamptz,${admin}::uuid) on conflict do nothing returning id`;
    if (!added) continue;
    for (const [index, code] of box.slots.entries()) {
      await tx`insert into public.box_slots(id,box_version_id,slot_code,slot_kind,minimum_selections,maximum_selections,allowed_benefit_version_ids)
        values(${id(`${box.code}:slot:${index}`)}::uuid,${version}::uuid,${`SLOT_${index + 1}`},${index ? "OPTIONAL" : "MANDATORY"},${index ? 0 : 1},1,array[${id(`${code}:1`)}]::uuid[])`;
    }
  }
  for (const pack of packs) {
    await tx`insert into public.credit_pack_definitions(id,code,status,current_version,created_by) values(${id(pack.code)}::uuid,${pack.code},'DRAFT',1,${admin}::uuid) on conflict do nothing`;
    await tx`insert into public.credit_pack_versions(id,pack_id,version,name_fr,name_ar,quantity,price_minor,currency,validity_days,status,content_hash,created_by)
      values(${id(`${pack.code}:1`)}::uuid,${id(pack.code)}::uuid,1,${pack.fr},${pack.ar},${pack.quantity},${pack.price},'MAD',${pack.days},'DRAFT',${digest(pack.code)},${admin}::uuid) on conflict do nothing`;
  }
}

async function seedMarketing(tx, { mission, providerUser }) {
  const [known] = await tx`select 1 from public.marketing_campaigns where organization_id=${mission.provider}::uuid limit 1`;
  if (known) return;
  const url = "https://matricia.test/fr";
  const [existing] = await tx`select id from public.brand_kits where organization_id=${mission.provider}::uuid`;
  const kit = existing?.id ?? id("brand");
  const kitVersion = id("brand:1");
  if (!existing) await tx`insert into public.brand_kits(id,organization_id,status,created_by) values(${kit}::uuid,${mission.provider}::uuid,'DRAFT',${providerUser}::uuid)`;
  const [last] = await tx`select coalesce(max(version),0)::int as version from public.brand_kit_versions where brand_kit_id=${kit}::uuid`;
  const payload = { legal_name: "Sous-traitant Démo", trade_name: "Studio Démo", primary_colors: ["#5b3fd6", "#cf2f45"], tone: "Clair et chaleureux", languages: ["FR", "AR"], primary_cta: "Demander un devis", tracked_url: url, required_mentions: [], forbidden_terms: ["garanti"], approved_hashtags: ["#PMEMaroc"] };
  await tx`insert into public.brand_kit_versions(id,brand_kit_id,version,payload,content_hash,change_reason,created_by)
    values(${kitVersion}::uuid,${kit}::uuid,${last.version + 1},${tx.json(payload)},${digest("admin:brand")},'Charte de démonstration',${providerUser}::uuid)`;
  if (!existing) await tx`update public.brand_kits set current_version_id=${kitVersion}::uuid where id=${kit}::uuid`;
  const [found] = await tx`select t.id, v.id as version_id from public.marketing_templates t join public.marketing_template_versions v on v.template_id=t.id where t.template_key='EXPERT_TIP' order by v.version desc limit 1`;
  const template = found?.version_id ?? id("template:1");
  if (!found) {
    const structure = { hook: "Une idée utile", body: "Un conseil applicable", target_characters: 400, required_media: false, allowed_ctas: ["Demander un devis"], forbidden_claims: ["garanti"], translation_rules: {}, repetition_rules: {} };
    await tx`insert into public.marketing_templates(id,template_key,status,created_by) values(${id("template")}::uuid,'EXPERT_TIP','DRAFT',${providerUser}::uuid) on conflict do nothing`;
    await tx`insert into public.marketing_template_versions(id,template_id,version,structure,frequency_max_weekly,content_hash,created_by)
      select ${template}::uuid,t.id,1,${tx.json(structure)},3,${digest("admin:template")},${providerUser}::uuid from public.marketing_templates t where t.template_key='EXPERT_TIP' on conflict do nothing`;
  }
  for (const [index, item] of campaigns.entries()) {
    const campaign = id(`campaign:${item.key}`), content = id(`content:${item.key}`), version = id(`content:${item.key}:1`);
    await tx`insert into public.marketing_campaigns(id,organization_id,brand_kit_version_id,mode,title_fr,title_ar,status,frequency_max_weekly,risk_threshold,audience_snapshot,source_snapshot,created_by,created_at)
      values(${campaign}::uuid,${mission.provider}::uuid,${kitVersion}::uuid,'ASSISTED',${item.fr},${item.ar},${item.status},3,30,${tx.json({ ...DEMO, audience: "PME de la région" })},${tx.json(DEMO)},${providerUser}::uuid,${daysFromNow(-6 + index * 2)}::timestamptz)`;
    await tx`insert into public.marketing_content(id,campaign_id,channel,template_version_id,current_version_id) values(${content}::uuid,${campaign}::uuid,${item.channel},${template}::uuid,${version}::uuid)`;
    const checks = { source: true, brand: true, claims: true, privacy: item.state !== "BLOCKED", certification: true, promotion: true, duplicate: true };
    await tx`insert into public.marketing_content_versions(id,content_id,version,language,title_internal,hook,body,cta,hashtags,landing_url,compliance_checks,risk_score,status,content_hash,created_by)
      values(${version}::uuid,${content}::uuid,1,'FR',${item.fr},${item.hook},${item.body},'Demander un devis',array['#PMEMaroc'],${url},${tx.json(checks)},${item.risk},${item.state},${digest(`admin:content:${item.key}`)},${providerUser}::uuid)`;
  }
}

/** Reward rules still in draft, campaigns waiting for an internal approval, and rights asked for a member. */
async function seedDecisions(tx, { admin, mission, providerUser, franchise }) {
  for (const rule of rewards) {
    await tx`insert into public.reward_rule_versions(id,rule_code,version_number,status,trigger_event,audience_type,bonus_credits,per_recipient_cap_credits,global_cap_credits,window_days,cooldown_hours,credit_validity_days,eligibility_rule,requires_approval,effective_from,content_hash,change_reason,created_by)
      values(${id(rule.code)}::uuid,${rule.code},1,'DRAFT',${rule.trigger},${rule.audience},${rule.credits},${rule.cap},${rule.total},90,24,180,${tx.json(DEMO)},true,${daysFromNow(7)}::timestamptz,${digest(rule.code)},${rule.reason},${admin}::uuid) on conflict do nothing`;
  }

  const policy = id("approval-policy");
  await tx`insert into public.business_approval_policy_versions(id,organization_id,policy_key,resource_type,version,status,minimum_approvals,required_role_codes,requester_cannot_approve,effective_from,change_reason,content_hash,created_by,activated_by,created_at,activated_at)
    values(${policy}::uuid,${mission.provider}::uuid,'DEMO_MARKETING_CAMPAIGN','MARKETING_CAMPAIGN',1,'ACTIVE',1,array['PROVIDER_OWNER'],true,${daysFromNow(-10)}::timestamptz,'Une campagne est relue par une seconde personne.',${digest("admin:approval-policy")},${providerUser}::uuid,${admin}::uuid,${daysFromNow(-10)}::timestamptz,${daysFromNow(-10)}::timestamptz) on conflict do nothing`;
  for (const [index, key] of ["expert", "season"].entries()) {
    await tx`insert into public.business_approval_requests(id,organization_id,policy_version_id,resource_type,resource_id,status,payload_hash,requested_by,requested_at)
      select ${id(`approval:${key}`)}::uuid,c.organization_id,${policy}::uuid,'MARKETING_CAMPAIGN',c.id::text,'PENDING',${digest(`admin:approval:${key}`)},${providerUser}::uuid,${daysFromNow(-1 - index)}::timestamptz
      from public.marketing_campaigns c where c.id=${id(`campaign:${key}`)}::uuid on conflict do nothing`;
  }

  const [member] = await tx`select id, organization_id from public.organization_memberships where user_id=${providerUser}::uuid and organization_id=${mission.provider}::uuid and status='ACTIVE'`;
  const review = id("capability-review");
  if (!member || !franchise) return;
  const [added] = await tx`insert into public.admin_operational_action_requests(id,organization_id,action_type,target_environment,resource_type,resource_id,request_payload_hash,redacted_summary,reason,approvals_required,status,requested_by,requested_at,authorized_at,executed_at,execution_result_hash,row_version)
    values(${review}::uuid,${member.organization_id}::uuid,'CHANGE_CONFIGURATION','DEVELOPMENT','organization_membership',${member.id},${digest("admin:capability-review")},${tx.json(DEMO)},'Ouvrir des droits complémentaires à un membre de l’équipe.',1,'EXECUTED',${franchise.user_id}::uuid,${daysFromNow(-3)}::timestamptz,${daysFromNow(-2)}::timestamptz,${daysFromNow(-2)}::timestamptz,${digest("admin:capability-review:result")},3)
    on conflict do nothing returning id`;
  if (added) await tx`insert into public.admin_membership_capability_reviews_v1(action_request_id,membership_id,requested_capabilities,status,created_at)
    values(${review}::uuid,${member.id}::uuid,array['readData','exportData'],'PENDING_POLICY_REVIEW',${daysFromNow(-2)}::timestamptz)`;
}
