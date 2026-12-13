import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { test, type Browser, type Page } from "@playwright/test";
import { visualRouteInventory } from "../../scripts/visual/route-inventory.mjs";

type Locale = "fr" | "ar";
type Space = "public" | "shared" | "client" | "provider" | "franchise" | "admin";
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";
if (!["localhost", "127.0.0.1", "::1"].includes(new URL(baseURL).hostname)) {
  throw new Error("Visual route matrix requires a local application URL");
}
const states: Partial<Record<Space, string | undefined>> = {
  shared: process.env.E2E_CLIENT_STORAGE_STATE,
  client: process.env.E2E_CLIENT_STORAGE_STATE,
  provider: process.env.E2E_PROVIDER_STORAGE_STATE,
  franchise: process.env.E2E_FRANCHISE_STORAGE_STATE,
  admin: process.env.E2E_ADMIN_STORAGE_STATE,
};
const spaces = (process.env.E2E_VISUAL_MATRIX_SPACES ?? "public,shared,client,provider,franchise,admin")
  .split(",").map((value) => value.trim()) as Space[];
const locales = (process.env.E2E_VISUAL_MATRIX_LOCALES ?? "fr,ar")
  .split(",").map((value) => value.trim()) as Locale[];
const routeFilter = (process.env.E2E_VISUAL_MATRIX_ROUTES ?? "").split(",").map((value) => value.trim()).filter(Boolean);
const inventory = visualRouteInventory();
const evidenceRoot = resolve(".tmp/visual-route-matrix", process.env.E2E_VISUAL_MATRIX_RUN_ID ?? "manual");
const checkedLinks = new Map<string, string>();

/** Legacy URLs kept only as server redirects (provider menu merges). */
const legacyRedirects: Record<string, string> = {
  "sous-traitant/achats": "sous-traitant/mode-client",
  "sous-traitant/questionnaires": "sous-traitant/qualification",
  // Former client action page: the inbox now lives on the home page (#a-traiter).
  "client/actions": "tableau-de-bord",
  // Former franchise network page: providers now live under fournisseurs.
  "franchise/reseau": "franchise/fournisseurs",
};

async function capture(page: Page, locale: Locale, space: Space, route: string, screenshotPath: string, query: Record<string, string> = {}) {
  const url = new URL(`/${locale}/${route}`, baseURL);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  if (space === "provider" || space === "franchise") {
    const organizationId = process.env.E2E_ROLE_ORGANIZATION_ID;
    if (organizationId) url.searchParams.set("organizationId", organizationId);
  }
  if (space === "franchise") {
    const franchiseId = process.env.E2E_FRANCHISE_ID;
    if (franchiseId) url.searchParams.set("franchiseId", franchiseId);
  }
  const errors: string[] = [];
  const onError = (error: Error) => errors.push(error.message.replace(/\s+/gu, " ").slice(0, 700) || "page error");
  page.on("pageerror", onError);
  try {
    const response = await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const redirectTarget = route === "administration" ? `/${locale}/administration/command-center`
      : route === "administration/gouvernance-franchise" ? `/${locale}/administration/gouvernance`
      : route === "client/boxes" ? `/${locale}/client/boxes/mon-enveloppe`
      : route in legacyRedirects ? `/${locale}/${legacyRedirects[route]}` : null;
    if (redirectTarget) await page.waitForURL(new RegExp(`${redirectTarget}(?:[/?#]|$)`, "u"), { timeout: 15_000 }).catch(() => undefined);
    await page.locator("body").waitFor({ state: "visible", timeout: 15_000 });
    await page.locator('main[aria-busy="true"]').first().waitFor({ state: "hidden", timeout: 20_000 }).catch(() => undefined);
    await page.locator("h1").first().waitFor({ state: "visible", timeout: 5_000 }).catch(() => undefined);
    const readObserved = () => page.evaluate(() => ({
      pathname: location.pathname.replace(/\/$/u, ""),
      heading: document.querySelector("h1")?.textContent?.trim() ?? null,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      bodyLength: document.body.innerText.trim().length,
      loading: Boolean(document.querySelector('main[aria-busy="true"]')),
      fatal: /Application error|Internal Server Error|ChunkLoadError/u.test(document.body.innerText),
    }));
    const observed = await readObserved().catch(async () => {
      await page.waitForLoadState("domcontentloaded");
      return readObserved();
    });
    const expectedRedirect = redirectTarget !== null && observed.pathname === redirectTarget;
    const rendered = (observed.pathname === url.pathname.replace(/\/$/u, "") || expectedRedirect) && (response?.status() ?? 500) < 400;
    const issues = [
      !rendered && !expectedRedirect && "not-rendered",
      rendered && !observed.heading && "missing-h1",
      rendered && observed.loading && "loading-timeout",
      rendered && observed.bodyLength < 30 && "empty-content",
      rendered && observed.overflow && "horizontal-overflow",
      rendered && observed.lang !== locale && "wrong-language",
      rendered && observed.dir !== (locale === "ar" ? "rtl" : "ltr") && "wrong-direction",
      rendered && observed.fatal && "fatal-error",
      ...errors.map((message) => `page-error:${message}`),
    ].filter(Boolean);
    let accessibility: Array<{ id: string; impact: string | null; targets: string[] }> = [];
    let axeExecuted = false;
    const controls: Array<{ kind: "button" | "link"; name: string; target: string | null; disabled: boolean }> = [];
    let actionCandidates: Array<{ name: string; target: string | null }> = [];
    let text = "";
    const actionResults: Array<{ name: string; destination: string; passed: boolean; failure: string | null }> = [];
    if (rendered) {
      // Controls and axe must read the settled page, not a redirect or fade-in frame.
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
      await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running"), undefined, { timeout: 5_000 }).catch(() => undefined);
      for (const control of await page.locator("button:visible, a[href]:visible").all()) {
        const kind = await control.evaluate((element) => element.tagName.toLowerCase() === "button" ? "button" : "link");
        const name = (await control.ariaSnapshot().catch(() => "")).split("\n")[0] ?? "";
        const target = await control.getAttribute(kind === "button" ? "type" : "href");
        const disabled = kind === "button" && !(await control.isEnabled());
        controls.push({ kind, name, target, disabled });
        if (!/^-[ ]+[^ ]+[ ]+".+"/u.test(name)) issues.push(`unnamed-${kind}`);
        if (kind === "link" && (!target || /^(?:#$|javascript:|undefined$|null$)/iu.test(target))) issues.push("inert-link");
      }
      if (process.env.E2E_VISUAL_LINK_PROBE === "1") {
        // Every internal destination must answer; sign-out links are skipped so the probe never ends the session.
        for (const { kind, target } of controls) {
          if (kind !== "link" || !target?.startsWith("/") || target.startsWith("//")) continue;
          const path = target.split("#")[0] ?? "";
          if (!path || /deconnexion|logout|sign-?out/iu.test(path)) continue;
          let verdict = checkedLinks.get(path);
          if (verdict === undefined) {
            const response = await page.request.get(new URL(path, baseURL).href, { maxRedirects: 5, timeout: 30_000 }).catch(() => null);
            const status = response?.status() ?? 599;
            // API errors answer {code}; keep it so a failure names its cause without opening the server log.
            const code = status >= 400 && response ? (await response.text().catch(() => "")).match(/"code":"([A-Z0-9_]+)"/u)?.[1] ?? "" : "";
            verdict = status >= 400 ? `${status}${code ? `/${code}` : ""}` : "ok";
            checkedLinks.set(path, verdict);
          }
          if (verdict !== "ok") issues.push(`broken-link:${verdict}:${path}`);
        }
      }
      // Visible copy feeds the comprehension lint (raw codes, untranslated or empty text).
      text = await page.locator("main").first().innerText({ timeout: 5_000 }).then((value) => value.replace(/[ \t]+\n/gu, "\n").slice(0, 6_000)).catch(() => "");
      actionCandidates = await page.locator("main a[href], main button").evaluateAll((elements) => elements
        .filter((element) => element.getClientRects().length > 0)
        .slice(0, 8)
        .map((element) => ({
          name: element.getAttribute("aria-label")?.trim() || element.textContent?.trim().replace(/\s+/gu, " ").slice(0, 120) || "",
          target: element.getAttribute("href") ?? element.getAttribute("type"),
        })));
      await page.screenshot({ path: screenshotPath, fullPage: true, animations: "disabled", timeout: 30_000 });
      if (process.env.E2E_VISUAL_MATRIX_AXE === "1") {
        axeExecuted = true;
        const audit = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        accessibility = audit.violations.map(({ id, impact, nodes }) => ({ id, impact: impact ?? null, targets: nodes.flatMap((node) => node.target).map(String) }));
        if (accessibility.length) issues.push("accessibility");
      }
      if (process.env.E2E_VISUAL_ACTION_PROBE === "1" && route === "client/finances") {
        const destinations = [
          { name: locale === "fr" ? "Voir mon abonnement" : "عرض اشتراكي", destination: `/${locale}/client/abonnement` },
          { name: locale === "fr" ? "Voir mes missions" : "عرض مهامي", destination: `/${locale}/client/missions` },
          { name: locale === "fr" ? "Voir mes crédits" : "عرض رصيدي", destination: `/${locale}/client/credits` },
        ];
        for (const action of destinations) {
          let passed = false;
          let failure: string | null = null;
          try {
            await page.getByRole("link", { name: action.name, exact: true }).click();
            await page.waitForURL((current) => current.pathname === action.destination, { timeout: 15_000 });
            await page.locator('main[aria-busy="true"]').first().waitFor({ state: "hidden", timeout: 20_000 }).catch(() => undefined);
            await page.locator("h1").first().waitFor({ state: "visible", timeout: 15_000 });
            passed = true;
          } catch (error) {
            failure = String(error).split("\n")[0]?.slice(0, 200) ?? "action-error";
          }
          actionResults.push({ ...action, passed, failure });
          if (!passed) issues.push(`action-failed:${action.destination}`);
          await page.goto(url.href, { waitUntil: "domcontentloaded" });
        }
      }
    }
    return { route, status: response?.status() ?? null, rendered, expectedRedirect, heading: observed.heading,
      lang: observed.lang, dir: observed.dir, issues, accessibility, axeExecuted, controls, actionCandidates, actionResults, text, screenshot: rendered ? screenshotPath : null };
  } catch (error) {
    return { route, status: null, rendered: false, heading: null, lang: null, dir: null,
      issues: [String(error).split("\n")[0]?.slice(0, 180) ?? "capture-error"], accessibility: [], axeExecuted: false, screenshot: null };
  } finally {
    page.off("pageerror", onError);
  }
}

async function contextFor(browser: Browser, space: Space, locale: Locale, width: number) {
  const state = states[space];
  if (space !== "public" && (!state || !existsSync(state))) throw new Error(`MISSING_SANDBOX_AUTH_STATE_${space.toUpperCase()}`);
  return browser.newContext({ baseURL, ...(state ? { storageState: state } : {}),
    locale: locale === "ar" ? "ar-MA" : "fr-MA", timezoneId: "Africa/Casablanca",
    viewport: { width, height: width === 360 ? 800 : 900 } });
}

if (process.env.E2E_VISUAL_MATRIX_RUN_ID) for (const space of spaces) for (const locale of locales) {
  test(`${space} ${locale} visual route matrix`, async ({ browser }, testInfo) => {
    test.setTimeout(45 * 60_000);
    const width = Number(testInfo.project.name.match(/(?:360|768|1440)$/u)?.[0] ?? 1280);
    const context = await contextFor(browser, space, locale, width);
    const routes = inventory.filter((entry) => entry.space === space && (!routeFilter.length || routeFilter.includes(entry.route)));
    const rows = [];
    try {
      for (const entry of routes) {
        if (entry.dynamic) {
          rows.push({ route: entry.route, status: null, rendered: false, issues: ["dynamic-id-required"], screenshot: null });
          continue;
        }
        const variant = "query" in entry && entry.query ? `-${Object.values(entry.query).join("-")}`.replace(/[^A-Za-z0-9_-]+/gu, "-") : "";
        const screenshotPath = resolve(evidenceRoot, "screenshots", `${space}-${locale}-${width}-${entry.route.replaceAll("/", "-") || "home"}${variant}.png`);
        mkdirSync(resolve(evidenceRoot, "screenshots"), { recursive: true });
        const page = await context.newPage();
        try {
          rows.push(await capture(page, locale, space, entry.route, screenshotPath, "query" in entry && entry.query ? entry.query : {}));
        } finally {
          await page.close();
        }
      }
    } finally {
      await context.close();
    }
    const report = { schemaVersion: 1, space, locale, viewport: width, axeExecuted: process.env.E2E_VISUAL_MATRIX_AXE === "1",
      total: rows.length, rendered: rows.filter((row) => row.rendered).length,
      dynamicUnresolved: rows.filter((row) => row.issues.includes("dynamic-id-required")).length,
      issues: rows.filter((row) => row.issues.some((issue) => issue !== "dynamic-id-required")).length, rows };
    mkdirSync(resolve(evidenceRoot, "reports"), { recursive: true });
    const reportPath = resolve(evidenceRoot, "reports", `${space}-${locale}-${width}.json`);
    writeFileSync(reportPath, JSON.stringify(report, null, 2));
    await testInfo.attach("visual-route-matrix.json", { path: reportPath, contentType: "application/json" });
    if (report.issues) throw new Error(`VISUAL_MATRIX_INCOMPLETE ${space}/${locale}/${report.viewport}: ${report.rendered}/${report.total} rendered, ${report.issues} issues; see attached report`);
  });
}
