import { spawn, execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { validateBrowserReport, summarizeBrowserReport } from "../release/browser-report.mjs";

if (process.versions.node.split(".")[0] !== "22") throw new Error("E2E_CONTROL_MATRIX_REQUIRES_NODE_22");
const suite = process.argv[2] ?? "all";
const suites = {
  public: ["tests/e2e/public-control-inventory.spec.ts"],
  diagnostic: ["tests/e2e/public/diagnostic-need-integrity.spec.ts"],
  journeys: [
    "tests/e2e/public-experience.spec.ts",
    "tests/e2e/cookie-preferences.spec.ts",
    "tests/e2e/public-forms-runtime.spec.ts",
    "tests/e2e/public/diagnostic-need-integrity.spec.ts",
  ],
  anonymous: ["tests/e2e/anonymous-route-boundaries.spec.ts"],
  shared: ["tests/e2e/anonymous-route-boundaries.spec.ts"],
  all: ["tests/e2e/public-control-inventory.spec.ts", "tests/e2e/anonymous-route-boundaries.spec.ts"],
};
if (!Object.hasOwn(suites, suite)) throw new Error("E2E_CONTROL_MATRIX_SUITE_INVALID");
const baseURL = new URL(process.env.E2E_BASE_URL ?? "http://localhost:5173");
if (!["localhost", "127.0.0.1", "[::1]"].includes(baseURL.hostname) || baseURL.protocol !== "http:"
    || baseURL.port !== "5173" || baseURL.pathname !== "/" || baseURL.search || baseURL.hash
    || process.env.APP_ENV !== "development") {
  throw new Error("E2E_CONTROL_MATRIX_LOCAL_DEVELOPMENT_REQUIRED");
}

const root = resolve(import.meta.dirname, "../..");
const runId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "")}-${process.pid}`;
const output = resolve(root, "artifacts/test-results/control-matrix", runId);
const reportPath = resolve(output, "playwright.json");
await mkdir(output, { recursive: true });
const startedAt = new Date().toISOString();
const safeEnv = {
  ...process.env,
  E2E_CONTROL_MATRIX: "1",
  E2E_EXTERNAL_SERVER: "",
  E2E_LOCAL_ISOLATED: "0",
  E2E_BOUNDARY_SPACE: suite === "shared" ? "shared" : "",
  NEXT_PUBLIC_APP_URL: baseURL.origin,
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-test-key",
  SUPABASE_SERVICE_ROLE_KEY: "test-only",
  SUPABASE_DB_POOLER_URL: "",
  DIRECT_URL: "postgresql://invalid:invalid@127.0.0.1:1/test",
  DATABASE_URL: "postgresql://invalid:invalid@127.0.0.1:1/test",
  PAYMENT_PROVIDER: "DEMO",
  PAYMENT_LIVE_ENABLED: "false",
  EMAIL_DELIVERY_MODE: "DEMO",
  EMAIL_LIVE_DELIVERY_ENABLED: "false",
};
const child = spawn(process.execPath, [resolve(root, "node_modules/@playwright/test/cli.js"), "test", ...suites[suite], "--retries=0", "--workers=1", "--reporter=line,json"], {
  cwd: root, stdio: "inherit", windowsHide: true,
  env: { ...safeEnv, PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath, PLAYWRIGHT_VIDEO: "off" },
});
const exitCode = await new Promise((done, reject) => {
  child.once("error", reject);
  child.once("exit", (code, signal) => signal ? reject(new Error("E2E_CONTROL_MATRIX_INTERRUPTED")) : done(code ?? 1));
});

let counts = { executed: 0, passed: 0, failed: 0, skipped: 0, flaky: 0, failures: [] };
let validated = false;
try {
  const report = JSON.parse(await readFile(reportPath, "utf8"));
  counts = summarizeBrowserReport(report);
  validated = validateBrowserReport(report) > 0;
} catch {
  validated = false;
}
const summary = {
  schemaVersion: 1, suite, commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(),
  startedAt, finishedAt: new Date().toISOString(), status: exitCode === 0 && validated ? "passed" : "failed", exitCode,
  ...counts, report: reportPath,
};
await writeFile(resolve(output, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
console.log(`E2E control matrix ${suite}: ${summary.passed} passed, ${summary.failed} failed, ${summary.skipped} skipped; ${output}`);
if (summary.status !== "passed") process.exitCode = 1;
