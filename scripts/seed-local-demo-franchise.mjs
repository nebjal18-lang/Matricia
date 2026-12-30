// An active demo franchise for the local Docker database only: library contents at every stage of validation,
// a network of invited contacts, two measured periods, an improvement plan and two closed finance periods.
// The franchise itself is created by the application on the first click on « Franchisé »; until then this step does nothing.
// A franchise that already has contacts is left untouched. Called by seed-local-demo.mjs.
import { daysFromNow, demoUuid, digest, withoutGuards } from "./seed-local-demo-journey.mjs";

const DAY_MS = 86_400_000;
const DAY = (days) => daysFromNow(days).slice(0, 10);
const POLICY = "LOCAL-DEMO-V1";

const services = [
  { code: "COM-DEMO-PODCAST", subcategory: "COM-AV", type: "PRODUCTION", status: "DRAFT", unit: ["épisode", "حلقة"], fr: "Podcast d’entreprise", ar: "بودكاست المؤسسة", shortFr: "Écriture, enregistrement et montage d’une série audio pour votre entreprise.", shortAr: "كتابة وتسجيل ومونتاج سلسلة صوتية لمؤسستكم.", deliverables: "ligne éditoriale, épisodes montés et fiche de diffusion" },
  { code: "COM-DEMO-CREATORS", subcategory: "COM-DIGITAL", type: "CAMPAIGN", status: "IN_REVIEW", unit: ["campagne", "حملة"], fr: "Campagne avec créateurs de contenu", ar: "حملة مع صناع المحتوى", shortFr: "Sélection de créateurs marocains, brief, suivi des publications et bilan.", shortAr: "اختيار صناع محتوى مغاربة وتوجيههم ومتابعة المنشورات وإعداد الحصيلة.", deliverables: "liste de créateurs, calendrier de publication et bilan" },
  { code: "COM-DEMO-SIGNAGE", subcategory: "COM-DESIGN", type: "DESIGN", status: "DRAFT", unit: ["site", "موقع"], fr: "Signalétique intérieure accessible", ar: "لوحات داخلية سهلة الولوج", shortFr: "Plan de signalétique lisible et accessible pour vos locaux.", shortAr: "مخطط لوحات واضح وسهل الولوج لمقراتكم.", deliverables: "plan d’implantation, maquettes et fichiers d’impression", returned: "Précisez les livrables d’impression et ajoutez les formats en arabe." },
];

const questionnaires = [
  { code: "DEMO_CLIENT_SATISFACTION", status: "DRAFT", fr: "Satisfaction après campagne", ar: "الرضا بعد الحملة", about: "Mesure la satisfaction du client à la fin d’une campagne." },
  { code: "DEMO_PODCAST_BRIEF", status: "CENTRAL_REVIEW", fr: "Brief de podcast d’entreprise", ar: "ملخص بودكاست المؤسسة", about: "Recueille le besoin du client avant la production d’un podcast." },
];

const rules = [
  { key: "DEMO_BUDGET_NOT_TRACKED", status: "PUBLISHED", type: "RECOMMENDATION", question: "budget", fr: "Budget de communication non suivi", ar: "ميزانية التواصل غير متابَعة", textFr: "Définissez un budget annuel et suivez-le chaque trimestre.", textAr: "حدِّدوا ميزانية سنوية وتابعوها كل ثلاثة أشهر." },
  { key: "DEMO_NO_INDICATOR", status: "IN_REVIEW", type: "ANOMALY", question: "indicateurs", fr: "Aucun indicateur de performance", ar: "لا يوجد مؤشر أداء", textFr: "Aucun indicateur régulier ne permet de mesurer vos actions.", textAr: "لا يوجد مؤشر منتظم لقياس أعمالكم." },
  { key: "DEMO_CAMPAIGN_OPPORTUNITY", status: "DRAFT", type: "OPPORTUNITY", question: "budget", fr: "Campagne saisonnière à proposer", ar: "حملة موسمية مقترحة", textFr: "Votre budget permet de préparer une campagne saisonnière.", textAr: "تسمح ميزانيتكم بإعداد حملة موسمية." },
];

const STAGES = ["SENT", "OPENED", "REGISTERED", "PROFILE_STARTED", "VERIFIED", "DIAGNOSTIC_STARTED", "OPPORTUNITY_CREATED", "RFQ_STARTED", "CONTRACT_SIGNED"];
// `age`: days since the invitation; `next`: next follow-up in days, negative when it is late.
const contacts = [
  { key: "hotel", type: "CLIENT", name: "Salma Idrissi", company: "Hôtel Les Jardins · Démo", stage: "CONTRACT_SIGNED", age: 70, note: ["MEETING", "Réunion de lancement : planning validé avec le client."] },
  { key: "argan", type: "CLIENT", name: "Youssef Amrani", company: "Coopérative Tamaynut · Démo", stage: "RFQ_STARTED", age: 41, next: 4, note: ["CALL", "Le client compare deux offres, réponse attendue cette semaine."] },
  { key: "clinic", type: "CLIENT", name: "Nadia Berrada", company: "Centre dentaire Atlas · Démo", stage: "OPPORTUNITY_CREATED", age: 30, next: -2, note: ["CALL", "Besoin confirmé : refonte du site et prise de rendez-vous."] },
  { key: "school", type: "CLIENT", name: "Karim Tazi", company: "École Horizon · Démo", stage: "DIAGNOSTIC_STARTED", age: 18, next: 3, note: ["NOTE", "Diagnostic commencé, trois sections sur cinq remplies."] },
  { key: "bakery", type: "CLIENT", name: "Imane Lahlou", company: "Pâtisserie Lahlou · Démo", stage: "SENT", age: 11, next: -1, note: ["EMAIL", "Invitation envoyée, sans réponse pour le moment."] },
  { key: "garage", type: "CLIENT", name: "Omar Bennani", company: "Garage Central · Démo", stage: "OPENED", age: 4, next: 5, note: ["EMAIL", "Invitation ouverte, rappel prévu."] },
  { key: "studio", type: "PROVIDER", name: "Hajar Kabbaj", company: "Studio Lumière · Démo", stage: "VERIFIED", age: 55, note: ["MEETING", "Dossier vérifié, présentation des services proposés."] },
  { key: "print", type: "PROVIDER", name: "Rachid Ouali", company: "Imprimerie du Souss · Démo", stage: "PROFILE_STARTED", age: 21, next: 2, note: ["FOLLOW_UP", "Attestation d’assurance à ajouter au dossier."] },
  { key: "video", type: "PROVIDER", name: "Sofia Naciri", company: "Agence Vague · Démo", stage: "REGISTERED", age: 9, next: 1, note: ["CALL", "Compte créé, aide proposée pour compléter le profil."] },
  { key: "web", type: "PROVIDER", name: "Mehdi Zeroual", company: "Atelier Pixel · Démo", stage: "SENT", age: 3, next: 4, note: ["EMAIL", "Invitation envoyée au studio web."] },
];
const REASONS = { SENT: "INVITATION_SENT", OPENED: "INVITATION_OPENED", REGISTERED: "ACCOUNT_REGISTERED", PROFILE_STARTED: "PROFILE_STARTED", VERIFIED: "PROFILE_VERIFIED", DIAGNOSTIC_STARTED: "DIAGNOSTIC_STARTED", OPPORTUNITY_CREATED: "OPPORTUNITY_CREATED", RFQ_STARTED: "RFQ_INVITED", CONTRACT_SIGNED: "CONTRACT_ACTIVE" };

// Weights add up to 10 000 basis points; `scores` are the older then the latest period.
const metrics = [
  { axis: "LIBRARY_QUALITY", code: "DEMO_LIBRARY_QUALITY", fr: "Qualité de la bibliothèque", ar: "جودة المكتبة", weight: 2500, scores: [8200, 8800] },
  { axis: "CLIENT_NETWORK", code: "DEMO_CLIENT_NETWORK", fr: "Réseau de clients", ar: "شبكة العملاء", weight: 2000, scores: [6400, 7600] },
  { axis: "PROVIDER_NETWORK", code: "DEMO_PROVIDER_NETWORK", fr: "Réseau de sous-traitants", ar: "شبكة المقاولين", weight: 1500, scores: [5800, 6200] },
  { axis: "DELIVERY_PERFORMANCE", code: "DEMO_DELIVERY_PERFORMANCE", fr: "Respect des délais", ar: "احترام الآجال", weight: 1500, scores: [7800, 8400] },
  { axis: "CLIENT_SATISFACTION", code: "DEMO_CLIENT_SATISFACTION", fr: "Satisfaction des clients", ar: "رضا العملاء", weight: 1500, scores: [8600, 9000] },
  { axis: "COMPLIANCE_FINANCE", code: "DEMO_COMPLIANCE_FINANCE", fr: "Conformité et finance", ar: "الامتثال والمالية", weight: 1000, scores: [9000, 9400] },
];

/** Fictitious results of the two periods, in minor units. */
const periods = [
  { revenue: 3_850_000, costs: 2_910_000 },
  { revenue: 4_620_000, costs: 3_380_000 },
];
const ENTRY_FEE = 1_200_000, WITHHOLDING_BPS = 5000;

export async function seedLocalDemoFranchise(sql, { franchiseEmail, adminEmail }) {
  const [admin] = await sql`select id from auth.users where email=${adminEmail}`;
  const franchises = await sql`select distinct f.id, f.library_id, f.operator_organization_id as organization_id, f.current_mandate_version_id as mandate_id, u.id as user_id
    from auth.users u
    join public.organization_memberships m on m.user_id=u.id and m.status='ACTIVE'
    join public.franchises f on f.operator_organization_id=m.organization_id and f.status='ACTIVE' and f.franchise_type='STANDARD'
    where u.email=${franchiseEmail}`;
  for (const franchise of franchises) {
    const [known] = await sql`select 1 from public.franchise_crm_prospects where franchise_id=${franchise.id}::uuid limit 1`;
    if (known || !admin) continue;
    const key = (name) => demoUuid(`franchise:${franchise.id}:${name}`);
    const scope = { ...franchise, admin: admin.id, key };
    await sql.begin((tx) => withoutGuards(tx, async () => {
      const [mandate] = await tx`select * from public.franchise_mandate_versions where id=${franchise.mandate_id}::uuid`;
      await seedLibrary(tx, scope);
      await seedNetwork(tx, scope, mandate.territory_version_id);
      await seedPerformance(tx, scope);
      await seedFinance(tx, scope, mandate);
    }));
  }
}

async function seedLibrary(tx, { library_id: library, user_id: user, admin, key }) {
  const change = (item, target, id, version, status, age, comment = null) => tx`insert into public.catalog_change_requests(id,library_id,target_type,target_id,target_version_id,status,sensitive,requested_by,requested_at,reviewed_by,reviewed_at,review_comment)
    values(${key(`change:${item}`)}::uuid,${library}::uuid,${target},${id}::uuid,${version}::uuid,${status},false,${user}::uuid,${daysFromNow(-age)},${status === "IN_REVIEW" ? null : admin}::uuid,${status === "IN_REVIEW" ? null : daysFromNow(-age + 2)},${comment})`;

  const subcategories = await tx`select id, code from public.catalog_subcategories where library_id=${library}::uuid order by code`;
  for (const [index, item] of subcategories.length ? services.entries() : []) {
    const subcategory = subcategories.find((value) => value.code === item.subcategory) ?? subcategories[0];
    const id = key(`service:${item.code}`), version = key(`service-version:${item.code}`), slug = item.code.toLowerCase(), at = daysFromNow(-12 + index);
    await tx`insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,current_draft_version_id,created_by,created_at)
      values(${id}::uuid,${library}::uuid,${subcategory.id}::uuid,${item.code},${slug},${item.status},${version}::uuid,${user}::uuid,${at})`;
    await tx`insert into public.catalog_service_versions(id,service_id,library_id,version,status,name_fr,name_ar,short_description_fr,short_description_ar,long_description_fr,long_description_ar,service_type,unit_label_fr,unit_label_ar,rfq_required,sort_order,fulfillment_config,change_reason,content_hash,created_by,created_at,primary_subcategory_id,code,slug)
      values(${version}::uuid,${id}::uuid,${library}::uuid,1,${item.status},${item.fr},${item.ar},${item.shortFr},${item.shortAr},${item.shortFr},${item.shortAr},${item.type},${item.unit[0]},${item.unit[1]},true,${900 + index},
        ${tx.json({ standard_deliverables_fr: item.deliverables, standard_proof_fr: "livrables validés et compte rendu" })},'Contenu de démonstration',${digest(item.code)},${user}::uuid,${at},${subcategory.id}::uuid,${item.code},${slug})`;
    if (item.status === "IN_REVIEW") await change(item.code, "SERVICE", id, version, "IN_REVIEW", 4);
    if (item.returned) await change(item.code, "SERVICE", id, version, "REJECTED", 6, item.returned);
  }

  const questions = await tx`select v.id, v.label_fr from public.question_versions v
    where v.library_id=${library}::uuid and v.status='PUBLISHED' and v.answer_type='YES_NO' order by v.id limit 12`;
  if (!questions.length) return;
  const about = (word) => (questions.find((item) => item.label_fr.toLowerCase().includes(word)) ?? questions[0]).id;
  const [{ release }] = await tx`select current_release_id as release from public.catalog_libraries where id=${library}::uuid`;
  for (const [index, item] of release ? questionnaires.entries() : []) {
    const id = key(`questionnaire:${item.code}`), version = key(`questionnaire-version:${item.code}`), section = key(`section:${item.code}`), at = daysFromNow(-9 + index);
    await tx`insert into public.questionnaires(id,library_id,code,status,current_draft_version_id,created_by,created_at)
      values(${id}::uuid,${library}::uuid,${item.code},'DRAFT',${version}::uuid,${user}::uuid,${at})`;
    await tx`insert into public.questionnaire_versions(id,questionnaire_id,library_id,catalog_release_id,version,status,title_fr,title_ar,description_fr,description_ar,audience,engine_version,policy_version,snapshot_hash,change_reason,created_by,created_at)
      values(${version}::uuid,${id}::uuid,${library}::uuid,${release}::uuid,1,${item.status},${item.fr},${item.ar},${item.about},${item.ar},'CLIENT','1.0.0','1.0.0',${digest(item.code)},'Contenu de démonstration',${user}::uuid,${at})`;
    await tx`insert into public.questionnaire_sections(id,questionnaire_version_id,section_key,label_fr,label_ar,sort_order,content_hash)
      values(${section}::uuid,${version}::uuid,'SECTION_DEMO','Votre situation','وضعكم',1,${digest(`${item.code}:section`)})`;
    for (const [order, question] of questions.slice(0, 3).entries()) {
      await tx`insert into public.questionnaire_version_questions(questionnaire_version_id,library_id,section_id,question_version_id,sort_order)
        values(${version}::uuid,${library}::uuid,${section}::uuid,${question.id}::uuid,${order + 1})`;
    }
    if (item.status === "CENTRAL_REVIEW") await change(item.code, "QUESTIONNAIRE", id, version, "IN_REVIEW", 3);
  }

  for (const [index, item] of rules.entries()) {
    const id = key(`rule:${item.key}`), version = key(`rule-version:${item.key}`), at = daysFromNow(-15 + index), published = item.status === "PUBLISHED";
    const condition = { group: "AND", conditions: [{ operator: "EQ", question_version_id: about(item.question), value: item.type === "OPPORTUNITY" }] };
    const actions = [{ type: item.type, target: item.key, metadata: { title_fr: item.fr, title_ar: item.ar, label_fr: item.fr, label_ar: item.ar, client_text_fr: item.textFr, client_text_ar: item.textAr, severity: "WARNING", blocking: false } }];
    await tx`insert into public.question_rules(id,library_id,rule_key,status,current_draft_version_id,current_published_version_id,created_by,created_at)
      values(${id}::uuid,${library}::uuid,${item.key},${published ? "PUBLISHED" : "DRAFT"},${version}::uuid,${published ? version : null}::uuid,${user}::uuid,${at})`;
    await tx`insert into public.question_rule_versions(id,rule_id,library_id,version,status,condition_ast,actions,dependency_graph,priority,sensitive,compiled_hash,change_reason,created_by,created_at,published_at)
      values(${version}::uuid,${id}::uuid,${library}::uuid,1,${item.status},${tx.json(condition)},${tx.json(actions)},'{}'::jsonb,100,false,${digest(JSON.stringify([condition, actions]))},'Contenu de démonstration',${user}::uuid,${at},${published ? daysFromNow(-8) : null})`;
    if (item.status !== "DRAFT") await change(item.key, "RULE", id, version, published ? "APPROVED" : "IN_REVIEW", published ? 10 : 2, published ? "Règle claire et testée." : null);
  }
}

async function seedNetwork(tx, { id: franchise, library_id: library, user_id: user, admin, key }, territory) {
  const policy = key("followup-policy");
  await tx`insert into public.franchise_followup_policy_versions(id,franchise_id,version,status,eligible_stages,reminder_delays_minutes,retry_delays_minutes,maximum_attempts,maximum_reminders_per_7_days,lease_seconds,effective_from,change_reason,content_hash,proposed_by,approved_by,approved_at,created_at)
    values(${policy}::uuid,${franchise}::uuid,1,'ACTIVE',${["SENT", "OPENED", "REGISTERED", "PROFILE_STARTED"]},${[4320, 10080]},${[60, 240]},3,2,120,${daysFromNow(-75)},'Rythme de relance de démonstration',${digest(`${franchise}:policy`)},${user}::uuid,${admin}::uuid,${daysFromNow(-75)},${daysFromNow(-76)})`;
  for (const contact of contacts) {
    const prospect = key(`prospect:${contact.key}`), email = `${contact.key}.reseau@matricia.test`, sent = daysFromNow(-contact.age);
    const reached = STAGES.indexOf(contact.stage), step = contact.age / (reached + 2);
    // Each stage happens a little after the previous one, never in the future.
    const at = (index) => new Date(Date.parse(sent) + Math.round(index * step * DAY_MS)).toISOString();
    await tx`insert into public.franchise_crm_prospects(id,franchise_id,territory_version_id,prospect_type,display_name,contact_email,organization_name,source_code,pipeline_stage,next_followup_at,owner_user_id,created_by,created_at,updated_at,row_version)
      values(${prospect}::uuid,${franchise}::uuid,${territory}::uuid,${contact.type},${contact.name},${email},${contact.company},'INVITE',${contact.stage},${contact.next === undefined ? null : daysFromNow(contact.next)},${user}::uuid,${user}::uuid,${sent},${at(reached)},${reached + 1})`;
    const status = reached >= 2 ? "REGISTERED" : contact.stage;
    await tx`insert into public.franchise_network_invitations(id,franchise_id,prospect_id,library_id,territory_version_id,prospect_type,contact_email,locale,status,expires_at,queued_by,contact_permission_confirmed_at,created_at,sent_at,opened_at,registered_at,delivery_mode)
      values(${key(`invitation:${contact.key}`)}::uuid,${franchise}::uuid,${prospect}::uuid,${library}::uuid,${territory}::uuid,${contact.type},${email},'fr',${status},${daysFromNow(30)},${user}::uuid,${sent},${sent},${sent},${reached >= 1 ? at(1) : null},${reached >= 2 ? at(2) : null},'NON_CONTRACTUAL_DEMO')`;
    for (let index = 0; index <= reached; index += 1) {
      await tx`insert into public.franchise_pipeline_events(franchise_id,prospect_id,from_stage,to_stage,reason_code,evidence_refs,idempotency_key,actor_user_id,correlation_id,occurred_at)
        values(${franchise}::uuid,${prospect}::uuid,${index ? STAGES[index - 1] : null},${STAGES[index]},${REASONS[STAGES[index]]},'[]'::jsonb,${`demo:${STAGES[index]}`},${user}::uuid,${key(`event:${contact.key}:${index}`)}::uuid,${at(index)})`;
    }
    await tx`insert into public.franchise_crm_activities(franchise_id,prospect_id,activity_type,occurred_at,summary,evidence_refs,next_followup_at,actor_user_id,correlation_id,created_at)
      values(${franchise}::uuid,${prospect}::uuid,${contact.note[0]},${at(reached + 0.5)},${contact.note[1]},'[]'::jsonb,${contact.next === undefined ? null : daysFromNow(contact.next)},${user}::uuid,${key(`activity:${contact.key}`)}::uuid,${at(reached + 0.5)})`;
    await tx`insert into public.franchise_followup_preference_versions(id,franchise_id,prospect_id,version,contact_allowed,email_allowed,locale,time_zone,quiet_hours_start,quiet_hours_end,maximum_reminders_per_7_days,effective_from,change_reason,content_hash,created_by,created_at)
      values(${key(`preference:${contact.key}`)}::uuid,${franchise}::uuid,${prospect}::uuid,1,true,true,'fr','Africa/Casablanca','20:00','08:00',2,${sent},'Accord recueilli à l’invitation',${digest(`${prospect}:preference`)},${user}::uuid,${sent})`;
  }
}

async function seedPerformance(tx, { id: franchise, user_id: user, admin, key }) {
  // The measured axes are shared by every franchise: create them only when the database has none.
  let active = await tx`select id, axis_code from public.franchise_performance_metric_versions where status='ACTIVE'`;
  if (!active.length) {
    for (const item of metrics) {
      await tx`insert into public.franchise_performance_metric_versions(id,metric_code,version,axis_code,label_fr,label_ar,weight_basis_points,warning_below_basis_points,status,source_contract,effective_from,content_hash,created_by)
        values(${demoUuid(`metric:${item.code}`)}::uuid,${item.code},1,${item.axis},${item.fr},${item.ar},${item.weight},6500,'ACTIVE','{"origin":"local-demo"}'::jsonb,${daysFromNow(-120)},${digest(item.code)},${admin}::uuid)`;
    }
    active = metrics.map((item) => ({ id: demoUuid(`metric:${item.code}`), axis_code: item.axis }));
  }
  const months = lastTwoMonths();
  for (const [index, month] of months.entries()) {
    const axis = Object.fromEntries(metrics.map((item) => [item.axis, item.scores[index]]));
    const global = Math.trunc(metrics.reduce((total, item) => total + item.weight * item.scores[index], 0) / 10_000);
    const measurements = metrics.flatMap((item) => {
      const metric = active.find((value) => value.axis_code === item.axis);
      return metric ? [{ metric_version_id: metric.id, numerator: String(item.scores[index]), denominator: "10000", evidence_refs: [] }] : [];
    });
    await tx`insert into public.franchise_performance_score_snapshots(id,franchise_id,period_start,period_end,model_version,global_score_basis_points,library_quality_score_basis_points,axis_scores,measurements_snapshot,source_evidence_hash,health_suggestion,previous_snapshot_id,created_by,created_at)
      values(${key(`score:${index}`)}::uuid,${franchise}::uuid,${month.start},${month.end},${POLICY},${global},${axis.LIBRARY_QUALITY},${tx.json(axis)},${tx.json(measurements)},${digest(`${franchise}:score:${index}`)},${global >= 7500 ? "HEALTHY" : "ATTENTION"},${index ? key("score:0") : null}::uuid,${admin}::uuid,${`${month.next}T09:00:00Z`})`;
  }
  await tx`insert into public.franchise_performance_alerts(id,franchise_id,snapshot_id,alert_type,severity,status,explanation_fr,explanation_ar,evidence_refs,rule_version,created_at)
    values(${key("alert:providers")}::uuid,${franchise}::uuid,${key("score:1")}::uuid,'KPI_THRESHOLD','WARNING','OPEN','Le réseau de sous-traitants est sous le seuil de 65 % : invitez deux professionnels vérifiés.','شبكة المقاولين تحت عتبة 65 %: ادعوا مهنيَّين موثَّقَين.','[]'::jsonb,${POLICY},${`${months[1].next}T09:00:00Z`})`;
  for (const item of [
    { code: "DEMO_VERIFIED_PROVIDERS", fr: "Sous-traitants vérifiés dans le réseau", ar: "مقاولون موثَّقون في الشبكة", target: 4, current: 1, due: 45 },
    { code: "DEMO_PUBLISHED_SERVICES", fr: "Nouveaux services publiés", ar: "خدمات جديدة منشورة", target: 3, current: 1, due: 60 },
  ]) await tx`insert into public.franchise_performance_objective_versions(id,franchise_id,objective_code,version,title_fr,title_ar,target_value,current_value,unit_code,status,owner_user_id,starts_on,due_on,rule_version,evidence_refs,created_by,created_at)
    values(${key(`objective:${item.code}`)}::uuid,${franchise}::uuid,${item.code},1,${item.fr},${item.ar},${item.target},${item.current},'COUNT','ACTIVE',${user}::uuid,${DAY(-20)},${DAY(item.due)},${POLICY},'[]'::jsonb,${admin}::uuid,${daysFromNow(-20)})`;
  const objectives = [{ code: "DEMO_VERIFIED_PROVIDERS", target: 4 }], actions = [{ title_fr: "Inviter deux professionnels vérifiés", title_ar: "دعوة مهنيَّين موثَّقَين", due_on: DAY(20) }];
  await tx`insert into public.franchise_corrective_plan_versions(id,franchise_id,plan_key,version,status,objectives,actions,due_on,content_hash,created_by,approved_by,created_at)
    values(${key("plan")}::uuid,${franchise}::uuid,'DEMO_PROVIDER_NETWORK',1,'ACTIVE',${tx.json(objectives)},${tx.json(actions)},${DAY(20)},${digest(JSON.stringify([objectives, actions]))},${user}::uuid,${admin}::uuid,${daysFromNow(-18)})`;
}

/** A finance book must be bound to an approved mandate with an entry fee; the demo mandate starts without one. */
async function seedFinance(tx, { id: franchise, library_id: library, organization_id: organization, user_id: user, admin, key }, mandate) {
  const [rule] = await tx`select * from public.franchise_finance_rule_versions where franchise_type='STANDARD' and status='ACTIVE' order by version desc limit 1`;
  if (!rule || mandate.contract_snapshot?.mode !== "NON_CONTRACTUAL_DEMO") return;
  const months = lastTwoMonths(), from = `${months[0].start}T09:00:00Z`, approved = mandate.id, book = key("book"), fee = key("entry-fee");
  const hash = digest(`${franchise}:mandate:entry-fee`);
  // Only one mandate may be active and the application puts it back on every click, so the fictitious one is completed in place.
  await tx`update public.franchise_mandate_versions set entry_fee_minor=${ENTRY_FEE},entry_fee_mode='REVENUE_WITHHOLDING',entry_fee_term_months=6,effective_from=${from},content_hash=${hash},
      franchisee_share_bps=${rule.franchisee_share_bps},neoxa_share_bps=${rule.neoxa_share_bps},matricia_share_bps=${rule.asma_matricia_share_bps}
    where id=${approved}::uuid and contract_snapshot->>'mode'='NON_CONTRACTUAL_DEMO'`;
  await tx`insert into public.franchise_approval_requests(id,franchise_id,mandate_version_id,request_type,status,change_reason,requested_by,requested_at,decided_at)
    values(${key("approval")}::uuid,${franchise}::uuid,${approved}::uuid,'INITIAL_ACTIVATION','APPROVED','Droit d’entrée de démonstration retenu sur la part du franchisé',${user}::uuid,${from},${from})`;
  await tx`insert into public.franchise_approval_decisions(id,approval_request_id,decision,reason,mandate_content_hash,decided_by,decided_at)
    values(${key("approval-decision")}::uuid,${key("approval")}::uuid,'APPROVE','Mandat de démonstration accepté',${hash},${admin}::uuid,${from})`;
  await tx`insert into public.franchise_pnl_books(id,library_id,franchise_organization_id,franchise_type,operator_code,currency,opened_under_rule_version_id,status,created_by,created_at)
    values(${book}::uuid,${library}::uuid,${organization}::uuid,'STANDARD','FRANCHISEE','MAD',${rule.id}::uuid,'OPEN',${admin}::uuid,${from})`;
  await tx`with source as (select private.franchise_book_basis_source_v1(${franchise}::uuid,${approved}::uuid,${rule.id}::uuid) as basis)
    insert into public.franchise_pnl_book_bindings_v1(book_id,franchise_id,approved_mandate_version_id,finance_rule_version_id,currency,basis_snapshot,basis_hash,created_by,created_at)
    select ${book}::uuid,${franchise}::uuid,${approved}::uuid,${rule.id}::uuid,'MAD',basis,private.canonical_request_hash(basis),${admin}::uuid,${from} from source`;
  await tx`insert into public.franchise_entry_fee_schedules(id,book_id,rule_version_id,mode,principal_minor,deposit_minor,withholding_bps,starts_on,due_on,terms_snapshot,content_hash,created_by,created_at,execution_mode,execution_environment)
    values(${fee}::uuid,${book}::uuid,${rule.id}::uuid,'REVENUE_WITHHOLDING',${ENTRY_FEE},0,${WITHHOLDING_BPS},${months[0].start},(${months[0].start}::date + interval '6 months')::date,'{"origin":"local-demo"}'::jsonb,${digest(`${book}:fee`)},${admin}::uuid,${from},'NON_CONTRACTUAL_DEMO','DEVELOPMENT')`;
  await feeEntry("DUE", ENTRY_FEE, "ENTRY_FEE_SCHEDULE", fee, from);

  for (const [index, month] of months.entries()) {
    const closure = key(`closure:${index}`), closed = `${month.next}T10:00:00Z`, { revenue, costs } = periods[index], profit = revenue - costs;
    await tx`insert into public.franchise_profit_closure_versions(id,book_id,period_start,period_end,version,rule_version_id,rule_snapshot,formula_snapshot,entry_cutoff_at,gross_revenue_ex_tax_minor,costs_and_refunds_minor,distributable_profit_minor,content_hash,closed_by,closed_at)
      values(${closure}::uuid,${book}::uuid,${month.start},${month.end},1,${rule.id}::uuid,'{"origin":"local-demo"}'::jsonb,${tx.json(rule.formula_snapshot)},${closed},${revenue},${costs},${profit},${digest(`${book}:closure:${index}`)},${admin}::uuid,${closed})`;
    const franchisee = Math.trunc((profit * rule.franchisee_share_bps) / 10_000), neoxa = Math.trunc((profit * rule.neoxa_share_bps) / 10_000);
    for (const [beneficiary, share, amount] of [
      ["FRANCHISEE", rule.franchisee_share_bps, franchisee],
      ["NEOXA_JALIL", rule.neoxa_share_bps, neoxa],
      // The last beneficiary takes the rounding remainder, as the finance rule says.
      ["ASMA_MATRICIA", rule.asma_matricia_share_bps, profit - franchisee - neoxa],
    ]) {
      const allocation = key(`allocation:${index}:${beneficiary}`);
      await tx`insert into public.franchise_profit_allocations(id,closure_version_id,beneficiary_code,share_bps,amount_minor,currency,rights_snapshot,created_at)
        values(${allocation}::uuid,${closure}::uuid,${beneficiary},${share},${amount},'MAD','{"origin":"local-demo"}'::jsonb,${closed})`;
      await tx`insert into public.franchise_distribution_ledger_entries(book_id,closure_version_id,allocation_id,beneficiary_code,entry_type,amount_minor,currency,reference_type,reference_id,correlation_id,created_by,created_at)
        values(${book}::uuid,${closure}::uuid,${allocation}::uuid,${beneficiary},'ACCRUAL',${amount},'MAD','PROFIT_CLOSURE',${closure},${closure}::uuid,${admin}::uuid,${closed})`;
    }
    const withheld = Math.trunc((franchisee * WITHHOLDING_BPS) / 10_000);
    await feeEntry("WITHHOLDING", -withheld, "PROFIT_CLOSURE", closure, closed);
    await tx`insert into public.franchise_distribution_ledger_entries(book_id,closure_version_id,beneficiary_code,entry_type,amount_minor,currency,reference_type,reference_id,correlation_id,created_by,created_at)
      values(${book}::uuid,${closure}::uuid,'FRANCHISEE','ADJUSTMENT',${-withheld},'MAD','ENTRY_FEE_WITHHOLDING',${closure},${closure}::uuid,${admin}::uuid,${closed})`;
  }

  function feeEntry(type, amount, reference, referenceId, at) {
    return tx`insert into public.franchise_entry_fee_ledger_entries(schedule_id,entry_type,amount_minor,reference_type,reference_id,correlation_id,created_by,created_at)
      values(${fee}::uuid,${type},${amount},${reference},${referenceId},${key(`fee-entry:${referenceId}`)}::uuid,${admin}::uuid,${at})`;
  }
}

/** The two last full calendar months, oldest first; `next` is the first day after the month. */
function lastTwoMonths() {
  const today = new Date(), day = (offset, date) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, date)).toISOString().slice(0, 10);
  return [-2, -1].map((offset) => ({ start: day(offset, 1), end: day(offset + 1, 0), next: day(offset + 1, 1) }));
}
