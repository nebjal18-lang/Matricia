import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
const files = [
  '0010_p04_identity_workflows.test.sql',
  '0021_p05_compliance_questions.test.sql',
  '0022_p05_document_security_hardening.test.sql',
  '0023_p05_compliance_anomaly_matrix.test.sql',
  '0043_p07_rfq_matching_foundation.test.sql',
  '0048_p11_disputes_reassignment.test.sql',
  '0050_p13_franchise_governance.test.sql',
  '0051_p15_franchise_finance.test.sql',
  '0068_provider_feedback_privacy_hardening.test.sql',
  '0160_select_quote_and_notify.test.sql',
  '0162_admin_boxes_pnl_closure_exceptions.test.sql',
  '0163_admin_volume_activate_pool.test.sql',
  '0211_organization_join_owner_decisions.test.sql',
  '0356_provider_dispute_economic_authority.test.sql',
  '0360_provider_finance_close_to_payment.test.sql',
  '0362_franchise_operational_financial_integrity.test.sql',
  '0372_franchise_book_mandate_basis.test.sql',
  '0411_audit_volume_replay.test.sql',
];
const container = 'supabase_db_Matricia';

function docker(args, input) {
  return spawnSync('docker', args, {
    cwd: root,
    input,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
    timeout: 180_000,
    windowsHide: true,
  });
}

const inspect = docker([
  'inspect', '--format',
  '{{json .State.Running}}|{{index .Config.Labels "com.supabase.cli.project"}}|{{index .Config.Labels "com.docker.compose.project"}}|{{.Config.Image}}|{{json .NetworkSettings.Ports}}',
  container,
]);
if (inspect.status !== 0) throw new Error('LOCAL_SUPABASE_CONTAINER_NOT_VERIFIED');
const [running, project, composeProject, image, portsText] = inspect.stdout.trim().split('|');
const ports = JSON.parse(portsText ?? '{}');
if (running !== 'true' || project !== 'Matricia' || composeProject !== 'Matricia'
    || !['ghcr.io/supabase/', 'public.ecr.aws/supabase/'].some(prefix => image?.startsWith(prefix))
    || !ports['5432/tcp']?.some(entry => entry.HostPort === '54322')) {
  throw new Error('LOCAL_SUPABASE_CONTAINER_IDENTITY_MISMATCH');
}

const results = [];
let failed = false;
for (const file of files) {
  const sql = await readFile(resolve(root, 'supabase', 'tests', file), 'utf8');
  const executableSql = sql.replace(/^\uFEFF/u, '');
  const hasBegin = /^begin\s*;/im.test(executableSql);
  const hasRollback = /select\s*\*\s*from\s+finish\s*\(\s*\)\s*;\s*rollback\s*;\s*$/i.test(executableSql.trim());
  if (!hasBegin || !hasRollback) {
    throw new Error(`SQL_TEST_TRANSACTION_BOUNDARY_MISSING:${file}:begin=${hasBegin}:rollback=${hasRollback}`);
  }
  const run = docker(['exec', '-i', container, 'psql', '-X', '-q', '-A', '-t', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-f', '-'], executableSql);
  const lines = (run.stdout ?? '').split(/\r?\n/).map(line => line.trim());
  const plans = lines.filter(line => /^1\.\.\d+$/.test(line));
  const checks = lines.filter(line => /^(?:not )?ok\s+\d+\s*-/.test(line));
  const expected = Number(plans[0]?.slice(3));
  const passed = checks.filter(line => /^ok\s+\d+\s*-/.test(line)).length;
  const sequential = checks.every((line, index) => Number(/^(?:not )?ok\s+(\d+)/.exec(line)?.[1]) === index + 1);
  const ok = run.status === 0 && plans.length === 1 && Number.isSafeInteger(expected)
    && expected > 0 && checks.length === expected && passed === expected && sequential
    && !lines.some(line => /^Bail out!|^# Looks like you failed|# SKIP|# TODO/i.test(line));
  results.push({
    file,
    sha256: createHash('sha256').update(sql).digest('hex'),
    expected,
    passed,
    rollback: true,
    status: ok ? 'PASSED' : 'FAILED',
    ...(ok ? {} : {
      exitCode: run.status,
      failedChecks: checks.filter(line => line.startsWith('not ok ')),
      diagnostics: lines.filter(line => /^# |^Bail out!|^psql:/i.test(line)).slice(-12),
      stderr: (run.stderr ?? '').slice(-2000),
    }),
  });
  if (!ok) failed = true;
}

const receipt = {
  schemaVersion: 1,
  scope: 'GOLD_MASTER_25_2_SQL_PARTIAL_PROOFS',
  environment: 'development-local-docker',
  containerIdentityVerified: true,
  transactionRollbackRequired: true,
  completedAt: new Date().toISOString(),
  status: failed ? 'FAILED' : 'PASSED',
  assertions: results.reduce((total, item) => total + item.passed, 0),
  files: results,
  limits: 'SQL assertions prove domain commands and guards; they do not replace browser, external provider, or frozen-candidate release evidence.',
};
const directory = resolve(root, 'artifacts', 'test-results', 'local-acceptance');
await mkdir(directory, { recursive: true });
const path = resolve(directory, `gold-master-sql-lot-${randomUUID()}.json`);
await writeFile(path, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
console.log(`${receipt.status} ${receipt.assertions} SQL assertions in ${results.length} rollback-only files; receipt: ${path}`);
if (failed) process.exitCode = 1;
