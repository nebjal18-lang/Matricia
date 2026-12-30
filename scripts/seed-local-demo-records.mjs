// Documents and payments for the local demo client, linked to the missions of seed-local-demo-journey.mjs.
// Local Docker database only. An organization that already has documents, or payments, keeps them as they are.
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { daysFromNow, demoUuid, digest, withoutGuards } from "./seed-local-demo-journey.mjs";

const DAY = (days) => daysFromNow(days).slice(0, 10);

/** A one-page PDF. ASCII text only: the built-in font needs no embedding. */
export function pdf(lines) {
  const text = lines.map((line, index) => `BT /F1 ${index === 0 ? 20 : 12} Tf 60 ${760 - index * 32} Td (${line.replace(/[\\()]/gu, "\\$&")}) Tj ET`).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => { const at = body.length; body += `${index + 1} 0 obj\n${object}\nendobj\n`; return at; });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}`;
  return Buffer.from(`${body}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`, "latin1");
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** A blank grey scan: the picture of a page nobody could read. */
function blankScan(width = 420, height = 594) {
  const chunk = (type, data) => {
    const content = Buffer.concat([Buffer.from(type, "latin1"), data]), size = Buffer.alloc(4), crc = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(content));
    return Buffer.concat([size, content, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 0, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width, 0xd8)]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.concat(Array(height).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}

const page = (title, reference) => pdf([title, `Reference : ${reference}`, "Entreprise : Client - Demo Matricia", "Document fictif de demonstration, sans valeur juridique."]);

// The database accepts one validated document per type.
const documents = [
  { key: "registry", type: "REGISTRATION_DOCUMENT", version: 2, name: "Registre de commerce.pdf", number: "RC-DEMO-2026", issuer: "Tribunal de commerce", issued: -120, age: 72, status: "VERIFIED", file: () => page("Registre de commerce", "RC-DEMO-2026"), links: [["CONTRACT_VERSION", "contract-version:site", "Contrat du site vitrine"]] },
  { key: "authority", type: "REPRESENTATIVE_AUTHORITY", version: 1, name: "Pouvoir du représentant.pdf", number: "PV-DEMO-01", issuer: "Assemblée des associés", issued: -110, age: 71, status: "VERIFIED", file: () => page("Pouvoir du representant", "PV-DEMO-01"), links: [["MISSION", "mission:site", "Validation des livrables du site"]] },
  { key: "tax-new", type: "TAX_DOCUMENT", version: 2, name: "Nouvelle attestation fiscale.pdf", number: "AF-DEMO-02", issuer: "Direction générale des impôts", issued: -3, age: 1, status: "PENDING_REVIEW", file: () => page("Attestation fiscale", "AF-DEMO-02") },
  { key: "tax-old", type: "TAX_DOCUMENT", version: 1, name: "Attestation fiscale expirée.pdf", number: "AF-DEMO-01", issuer: "Direction générale des impôts", issued: -390, expires: -5, age: 160, status: "VERIFIED", file: () => page("Attestation fiscale expiree", "AF-DEMO-01"), links: [["SERVICE_REQUEST", "request:brand", "Déploiement de la marque", 20]] },
  { key: "registry-scan", type: "REGISTRATION_DOCUMENT", version: 1, name: "Ancien registre scanné.png", number: "RC-DEMO-2025", issuer: "Tribunal de commerce", issued: -400, age: 165, status: "REJECTED", reason: "Scan illisible : merci de déposer une version nette.", file: () => blankScan() },
];

const receipts = [
  { key: "photo", request: "photo", reference: "VIR-DEMO-0001", age: 112, share: 100n },
  { key: "site-1", request: "site", reference: "VIR-DEMO-0002", age: 66, share: 30n },
  { key: "site-2", request: "site", reference: "VIR-DEMO-0003", age: 38, share: 20n },
];

/** `upload(path, bytes, contentType)` stores the file in the private client bucket. */
export async function seedLocalDemoRecords(sql, { clientEmail, upload }) {
  const clients = await sql`select u.id as user_id, m.organization_id
    from auth.users u
    join public.organization_memberships m on m.user_id=u.id and m.status='ACTIVE'
    join public.organization_member_roles r on r.membership_id=m.id and r.revoked_at is null
    where u.email=${clientEmail} and r.role_code='CLIENT_OWNER' order by m.organization_id`;
  for (const client of clients) {
    const key = (name) => demoUuid(`${client.organization_id}:${name}`);
    // Only next to the demo journey: these rows point at its missions.
    const [journey] = await sql`select provider_organization_id from public.missions where id=${key("mission:site")}::uuid`;
    if (!journey) continue;
    await seedDocuments(sql, { client, key, upload });
    await sql.begin((tx) => seedPayments(tx, { client, key }));
  }
}

async function seedDocuments(sql, { client, key, upload }) {
  const org = client.organization_id;
  const [known] = await sql`select 1 from public.client_compliance_documents where organization_id=${org}::uuid limit 1`;
  if (known) return;
  const [existingCase] = await sql`select id from public.client_compliance_cases where organization_id=${org}::uuid`;
  const caseId = existingCase?.id ?? key("compliance-case");
  // Files first: a failed upload must not leave documents that cannot be opened.
  const files = [];
  for (const item of documents) {
    const extension = item.name.split(".").pop(), mime = extension === "png" ? "image/png" : "application/pdf";
    const id = key(`document:${item.key}`), bytes = item.file(), path = `${org}/${caseId}/${id}.${extension}`;
    await upload(path, bytes, mime);
    files.push({ ...item, id, path, extension, mime, size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
  }
  await sql.begin(async (tx) => {
    if (!existingCase) await tx`insert into public.client_compliance_cases(id,organization_id,created_by) values(${caseId}::uuid,${org}::uuid,${client.user_id}::uuid)`;
    await withoutGuards(tx, async () => {
      for (const file of files) {
        const at = daysFromNow(-file.age), pending = file.status === "PENDING_REVIEW", scan = pending ? null : key(`scan:${file.key}`);
        const [policy] = await tx`select id from public.client_document_policy_versions where document_type=${file.type} and status='ACTIVE' order by version desc limit 1`;
        if (!policy) throw new Error("règles de dépôt des documents absentes");
        await tx`insert into public.client_compliance_documents(id,compliance_case_id,organization_id,document_type,version,policy_version_id,document_number,issuer,issued_on,expires_on,original_file_name,file_extension,declared_mime_type,declared_size_bytes,declared_sha256,storage_object_path,detected_mime_type,detected_size_bytes,status,rejection_reason_public,uploaded_at,reviewed_by,reviewed_at,created_by,created_at,updated_at,scan_status,scanned_at,current_scan_result_id)
          values(${file.id}::uuid,${caseId}::uuid,${org}::uuid,${file.type},${file.version},${policy.id}::uuid,${file.number},${file.issuer},${DAY(file.issued)},${file.expires === undefined ? null : DAY(file.expires)},${file.name},${file.extension},${file.mime},${file.size},${file.sha256},${file.path},${file.mime},${file.size},${file.status},${file.reason ?? null},${at},${pending ? null : client.user_id}::uuid,${pending ? null : at},${client.user_id}::uuid,${at},${at},${pending ? "PENDING" : "CLEAN"},${pending ? null : at},${scan}::uuid)`;
        if (scan) await tx`insert into private.client_document_scan_results(id,document_id,organization_id,sequence,result,engine_code,engine_version,computed_sha256,detected_mime_type,detected_size_bytes,scanner_principal,correlation_id,recorded_at)
          values(${scan}::uuid,${file.id}::uuid,${org}::uuid,1,'CLEAN','LOCAL_DEMO','1',${file.sha256},${file.mime},${file.size},'SUPABASE_SERVICE_ROLE',${key(`scan-correlation:${file.key}`)}::uuid,${at})`;
        for (const [type, target, purpose, age = file.age] of file.links ?? []) await tx`insert into public.client_document_bindings(id,organization_id,document_id,target_type,target_id,purpose,document_version,document_sha256,consented_by,correlation_id,created_at)
          values(${key(`binding:${file.key}:${target}`)}::uuid,${org}::uuid,${file.id}::uuid,${type},${key(target)}::uuid,${purpose},${file.version},${file.sha256},${client.user_id}::uuid,${key(`binding-correlation:${file.key}:${target}`)}::uuid,${daysFromNow(-age)})`;
      }
    });
  });
}

async function seedPayments(tx, { client, key }) {
  const org = client.organization_id;
  const [receipt] = await tx`select 1 from public.provider_payable_events where client_organization_id=${org}::uuid limit 1`;
  const [intent] = await tx`select 1 from public.subscription_payment_intents where organization_id=${org}::uuid limit 1`;
  await withoutGuards(tx, async () => {
    // On every start, so that a database seeded earlier also gets the offers.
    await ensureDemoPlans(tx, client.user_id);
    if (!receipt) {
      const [tax] = await tx`select id, rate_basis_points from public.tax_rule_versions where category_code='PROVIDER_COMMISSION' order by version desc limit 1`;
      if (!tax) throw new Error("règle fiscale de démonstration absente");
      for (const item of receipts) {
        const [mission] = await tx`select m.id, m.provider_organization_id, m.contract_version_id, m.created_by, v.price_minor, v.currency
          from public.missions m join public.contract_versions v on v.id=m.contract_version_id where m.id=${key(`mission:${item.request}`)}::uuid`;
        const gross = BigInt(mission.price_minor) * item.share / 100n, rounded = (amount, points) => (amount * BigInt(points) + 5000n) / 10_000n;
        const commission = rounded(gross, 2000);
        // A receipt reference is unique per provider, and several demo clients share the same one.
        const reference = `${item.reference}-${org.slice(0, 4).toUpperCase()}`;
        await tx`insert into public.provider_payable_events(id,provider_organization_id,client_organization_id,mission_id,contract_version_id,event_type,occurred_on,currency,gross_amount_minor,commission_basis_points,commission_amount_minor,tax_rule_version_id,tax_rate_basis_points,tax_amount_minor,commission_rule_snapshot,client_receipt_reference,proof_hash,correlation_id,created_by,created_at)
          values(${key(`receipt:${item.key}`)}::uuid,${mission.provider_organization_id}::uuid,${org}::uuid,${mission.id}::uuid,${mission.contract_version_id}::uuid,'CLIENT_RECEIPT_CONFIRMED',${DAY(-item.age)},${mission.currency},${gross.toString()},2000,${commission.toString()},${tax.id}::uuid,${tax.rate_basis_points},${rounded(commission, tax.rate_basis_points).toString()},'{"basis_points":2000,"source":"LOCAL_DEMO"}'::jsonb,${reference},${digest(reference)},${key(`receipt-correlation:${item.key}`)}::uuid,${mission.created_by}::uuid,${daysFromNow(-item.age)})`;
      }
    }
    // Still waiting for its confirmation: a confirmed one would need an active subscription, whose quotas would limit the demo.
    if (!intent) await tx`insert into public.subscription_payment_intents(id,organization_id,plan_version_id,billing_interval,gateway,provider_intent_id,amount_minor,currency,idempotency_key,request_hash,correlation_id,created_by,created_at,provider_environment,deployment_environment)
      select ${key("intent")}::uuid,${org}::uuid,v.id,'MONTHLY','DEMO',${`DEMO-ABO-${org.slice(0, 8).toUpperCase()}`},v.monthly_price_minor,v.currency,${`local-demo-${org}`},${digest(`intent:${org}`)},${key("intent-correlation")}::uuid,${client.user_id}::uuid,${daysFromNow(-2)},'DEMO','DEVELOPMENT'
      from public.subscription_plan_versions v where v.id=${await resolvePlanVersion(tx)}::uuid`;
  });
}

// Gold Master §12.1 demo prices, in centimes. Administrable data, for the local database only.
const DEMO_PLANS = [
  { code: "PREMIUM", monthly: 49000, annual: 490000, credits: 250 },
  { code: "GOLD", monthly: 99000, annual: 990000, credits: 700 },
  { code: "PLATINUM", monthly: 199000, annual: 1990000, credits: 1600 },
];

/** Gives each plan without an offer on sale an active demo version. Existing versions are never modified. */
async function ensureDemoPlans(tx, createdBy) {
  for (const { code, monthly, annual, credits } of DEMO_PLANS) {
    await tx`insert into public.subscription_plans(id,code,status,created_by) values(${demoUuid(`plan:${code}`)}::uuid,${code},'ACTIVE',${createdBy}::uuid) on conflict (code) do nothing`;
    const [plan] = await tx`select p.id, coalesce(max(v.version), 0) + 1 as next, coalesce(bool_or(v.status='ACTIVE'), false) as on_sale
      from public.subscription_plans p left join public.subscription_plan_versions v on v.plan_id=p.id where p.code=${code} group by p.id`;
    // A plan is only readable by a client once the plan itself is active.
    await tx`update public.subscription_plans set status='ACTIVE' where id=${plan.id}::uuid and status='DRAFT'`;
    if (plan.on_sale) continue;
    await tx`insert into public.subscription_plan_versions(id,plan_id,version,status,currency,monthly_price_minor,annual_price_minor,monthly_credit_grant,core_allocation_basis_points,benefit_pool_allocation_basis_points,limits_snapshot,valid_from,content_hash,created_by)
      values(${demoUuid(`plan-version:${code}:${plan.next}`)}::uuid,${plan.id}::uuid,${plan.next},'ACTIVE','MAD',${monthly},${annual},${credits},10000,0,'{}'::jsonb,${DAY(0)},${digest(`${code}:${plan.next}`)},${createdBy}::uuid)`;
  }
}

/** The Premium version the demo payment refers to. */
async function resolvePlanVersion(tx) {
  const [known] = await tx`select v.id from public.subscription_plan_versions v join public.subscription_plans p on p.id=v.plan_id
    where p.code='PREMIUM' order by (v.status='ACTIVE') desc, v.version desc limit 1`;
  return known.id;
}
