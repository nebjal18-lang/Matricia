// Company file and two assessments for the local demo client, linked to the service of seed-local-demo-journey.mjs.
// Local Docker database only. An organization that already has a company file, or an assessment, keeps it as it is.
import { daysFromNow, demoUuid, digest, withoutGuards } from "./seed-local-demo-journey.mjs";

const profile = {
  legal_form: "SARL", incorporation_date: "2021-03-15", activity: "Conseil en communication et production de contenus", sector: "Communication", employee_count: 12,
  registered_city: "Agadir", registered_address: { line1: "Avenue de démonstration, local 7", postal_code: "80000", country_code: "MA" },
  contact: { phone: "+212 500 000 000", email: "contact@demo-client.invalid" },
  representative: { first_name: "Prénom", last_name: "Démo", title: "Gérance", email: "gerance@demo-client.invalid", phone: "+212 500 000 001", power: "Signature des contrats de démonstration" },
  declarations: { accuracy_confirmed: true, representation_authorized: true }, if_number: "IF-DEMO-01", rc_number: "RC-DEMO-2026",
};

const findings = [
  { key: "ORGANISATION", severity: "HIGH", blocking: true, priority: 90, level: "ASSISTED", opportunity: true,
    fr: ["Structurer votre organisation", "Les responsabilités de chacun ne sont pas écrites.", "Formaliser les rôles et les validations", "Des rôles clairs accélèrent vos décisions et évitent les oublis."],
    ar: ["هيكلة مؤسستكم", "مسؤوليات كل شخص غير مكتوبة.", "توثيق الأدوار والمصادقات", "الأدوار الواضحة تسرّع قراراتكم وتمنع النسيان."] },
  { key: "DEMARCHES", severity: "WARNING", blocking: false, priority: 70, level: "GUIDANCE", opportunity: true,
    fr: ["Sécuriser vos démarches", "Certaines échéances administratives ne sont pas suivies.", "Mettre en place un calendrier des échéances", "Un suivi régulier limite les retards et les pénalités."],
    ar: ["تأمين مساطركم", "بعض الآجال الإدارية غير متابعة.", "إعداد جدول للآجال", "المتابعة المنتظمة تقلل التأخير والغرامات."] },
  { key: "OPPORTUNITES", severity: "WARNING", blocking: false, priority: 50, level: "GUIDANCE",
    fr: ["Développer vos opportunités", "Votre offre est peu visible en ligne.", "Clarifier l’offre et la présenter sur votre site", "Une offre lisible aide vos clients à vous choisir."],
    ar: ["تطوير فرصكم", "عرضكم قليل الظهور على الإنترنت.", "توضيح العرض وتقديمه على موقعكم", "العرض الواضح يساعد زبناءكم على اختياركم."] },
  { key: "ARCHIVES", severity: "WARNING", blocking: false, priority: 30, level: "GUIDANCE",
    fr: ["Mieux classer vos documents", "Les documents importants sont dispersés.", "Regrouper les pièces dans un seul espace", "Vous retrouvez plus vite ce qu’on vous demande."],
    ar: ["ترتيب أفضل لوثائقكم", "الوثائق المهمة متفرقة.", "جمع الوثائق في فضاء واحد", "تجدون بسرعة ما يُطلب منكم."] },
];

const assessments = [
  { key: "current", age: 9, score: "62.00", rating: "ATTENTION", findings },
  { key: "previous", age: 128, score: "48.50", rating: "IMPORTANT", findings: findings.slice(0, 2) },
];

export async function seedLocalDemoDiagnostics(sql, { clientEmail }) {
  const clients = await sql`select u.id as user_id, m.organization_id
    from auth.users u
    join public.organization_memberships m on m.user_id=u.id and m.status='ACTIVE'
    join public.organization_member_roles r on r.membership_id=m.id and r.revoked_at is null
    where u.email=${clientEmail} and r.role_code='CLIENT_OWNER' order by m.organization_id`;
  for (const client of clients) {
    const key = (name) => demoUuid(`${client.organization_id}:${name}`);
    // Only next to the demo journey, whose service the opportunities point at.
    const [journey] = await sql`select library_id, service_id from public.service_requests where id=${key("request:site")}::uuid`;
    if (!journey) continue;
    await sql.begin(async (tx) => {
      await withoutGuards(tx, async () => {
        await seedProfile(tx, { client, key });
        await seedAssessments(tx, { client, key, library: journey.library_id, service: journey.service_id });
      });
    });
  }
}

async function seedProfile(tx, { client, key }) {
  const org = client.organization_id;
  const [record] = await tx`select id, current_profile_version from public.client_compliance_cases where organization_id=${org}::uuid`;
  if (!record || record.current_profile_version !== null) return;
  await tx`insert into public.client_profile_versions(id,compliance_case_id,organization_id,version,profile_data,organization_snapshot,source_organization_row_version,created_by,created_at)
    select ${key("profile")}::uuid,${record.id}::uuid,o.id,1,${tx.json(profile)},jsonb_build_object('legal_name',o.legal_name,'display_name',o.display_name),o.row_version,${client.user_id}::uuid,${daysFromNow(-150)}
    from public.organizations o where o.id=${org}::uuid`;
  await tx`update public.client_compliance_cases set current_profile_version=1 where id=${record.id}::uuid`;
}

/** The questionnaire stays a draft: it only carries the two demo assessments and is never offered. */
async function seedAssessments(tx, { client, key, library, service }) {
  const org = client.organization_id, user = client.user_id;
  const [known] = await tx`select 1 from public.diagnostic_runs where organization_id=${org}::uuid limit 1`;
  if (known) return;
  const release = demoUuid("diagnostic-release"), questionnaire = demoUuid("questionnaire"), version = demoUuid("questionnaire-version");
  await tx`insert into public.catalog_releases(id,library_id,release_key,source_bundle_hash,created_by)
    values(${release}::uuid,${library}::uuid,'LOCAL-DEMO-DIAGNOSTIC',${digest("diagnostic-release")},${user}::uuid) on conflict do nothing`;
  await tx`insert into public.questionnaires(id,library_id,code,current_draft_version_id,created_by)
    values(${questionnaire}::uuid,${library}::uuid,'LOCAL_DEMO',${version}::uuid,${user}::uuid) on conflict do nothing`;
  await tx`insert into public.questionnaire_versions(id,questionnaire_id,library_id,catalog_release_id,version,title_fr,title_ar,description_fr,description_ar,audience,engine_version,policy_version,snapshot_hash,change_reason,created_by)
    values(${version}::uuid,${questionnaire}::uuid,${library}::uuid,${release}::uuid,1,'Bilan de démonstration','تحليل تجريبي','Bilan fictif de la démo locale.','تحليل وهمي للعرض المحلي.','CLIENT','LOCAL-DEMO','LOCAL-DEMO',${digest("questionnaire-version")},'Démonstration locale',${user}::uuid) on conflict do nothing`;
  for (const item of assessments) {
    const session = key(`diagnostic-session:${item.key}`), run = key(`diagnostic-run:${item.key}`), at = daysFromNow(-item.age), manifest = digest(session);
    await tx`insert into public.questionnaire_sessions(id,organization_id,actor_user_id,library_id,catalog_release_id,questionnaire_version_id,audience,locale,status,is_simulation,started_at,updated_at,submitted_at,answer_manifest,answer_manifest_hash)
      values(${session}::uuid,${org}::uuid,${user}::uuid,${library}::uuid,${release}::uuid,${version}::uuid,'CLIENT','fr-MA','SUBMITTED',false,${at},${at},${at},'{}'::jsonb,${manifest})`;
    const current = item.key === "current";
    await tx`insert into public.diagnostic_runs(id,organization_id,questionnaire_session_id,library_id,status,input_manifest_hash,scoring_policy_snapshot,overall_score,rating,explanation,completed_by,completed_at,superseded_at,correlation_id)
      values(${run}::uuid,${org}::uuid,${session}::uuid,${library}::uuid,${current ? "COMPLETED" : "SUPERSEDED"},${manifest},${tx.json({ version: "LOCAL-DEMO", content_hash: digest("policy"), thresholds: { good: 80, attention: 60, important: 40 } })},${item.score},${item.rating},'{"source":"LOCAL_DEMO"}'::jsonb,${user}::uuid,${at},${current ? null : daysFromNow(-assessments[0].age)},${key(`diagnostic-correlation:${item.key}`)}::uuid)`;
    await tx`insert into public.diagnostic_subscores(id,diagnostic_run_id,dimension_key,score,weighted_points,maximum_points,explanation)
      values(${key(`diagnostic-score:${item.key}`)}::uuid,${run}::uuid,'OVERALL',${item.score},${item.score},100,'{"source":"LOCAL_DEMO"}'::jsonb)`;
    for (const finding of item.findings) {
      const id = (kind) => key(`diagnostic-${kind}:${item.key}:${finding.key}`);
      const rule = { source: "LOCAL_DEMO" };
      await tx`insert into public.diagnostic_anomalies(id,diagnostic_run_id,organization_id,anomaly_code,severity,blocking,title_fr,title_ar,explanation,rule_snapshot,created_at)
        values(${id("finding")}::uuid,${run}::uuid,${org}::uuid,${`DEMO_${finding.key}`},${finding.severity},${finding.blocking},${finding.fr[0]},${finding.ar[0]},${tx.json({ summary: finding.fr[1], metadata: { client_text_fr: finding.fr[1], client_text_ar: finding.ar[1] } })},${tx.json(rule)},${at})`;
      await tx`insert into public.diagnostic_recommendations(id,diagnostic_run_id,organization_id,anomaly_id,recommendation_key,priority,title_fr,title_ar,client_text_fr,client_text_ar,solution_level,rule_snapshot,created_at)
        values(${id("recommendation")}::uuid,${run}::uuid,${org}::uuid,${id("finding")}::uuid,${`DEMO_${finding.key}`},${finding.priority},${finding.fr[2]},${finding.ar[2]},${finding.fr[3]},${finding.ar[3]},${finding.level},${tx.json(rule)},${at})`;
      if (finding.opportunity && current) await tx`insert into public.diagnostic_opportunities(id,organization_id,diagnostic_run_id,anomaly_id,recommendation_id,service_id,solution_level,priority,known_data,missing_fields,status,created_at,updated_at)
        values(${id("opportunity")}::uuid,${org}::uuid,${run}::uuid,${id("finding")}::uuid,${id("recommendation")}::uuid,${service}::uuid,${finding.level},${finding.priority},'{}'::jsonb,'[]'::jsonb,'DETECTED',${at},${at})`;
    }
  }
}
