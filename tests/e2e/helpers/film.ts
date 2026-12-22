import type { Browser, BrowserContext, Locator, Page } from "@playwright/test";

/**
 * "Film" display for the full-cycle run, so that a person can follow it without touching anything.
 * Enabled with FULL_CYCLE_FILM=1 (use it with FULL_CYCLE_HEADED=1). It changes only what is shown:
 * every action still goes through the real interface.
 *  - a banner over every open page names the current step;
 *  - before each action, the browser window comes to the front, scrolls to the field and outlines it;
 *  - text is typed one character at a time.
 * FULL_CYCLE_BANNER_MS (default 6000) is how long a step banner is read before the step starts,
 * FULL_CYCLE_TYPING_DELAY_MS (default 70) is the delay between two typed characters.
 */
export const filmMode = process.env.FULL_CYCLE_FILM === "1";
export const bannerMs = Math.max(0, Number.parseInt(process.env.FULL_CYCLE_BANNER_MS ?? "6000", 10) || 0);
const typingDelayMs = Math.max(0, Number.parseInt(process.env.FULL_CYCLE_TYPING_DELAY_MS ?? "70", 10) || 0);
const actionPauseMs = Math.max(0, Number.parseInt(process.env.FULL_CYCLE_ACTION_PAUSE_MS ?? "700", 10) || 0);
/** Longest text typed one character at a time; a longer value is typed in part, then set whole. */
const maxTypedCharacters = 90;

type Banner = { title: string; detail: string; done: boolean };
let banner: Banner = { title: "", detail: "", done: false };

export function setBanner(title: string, detail = "", done = false) {
  banner = { title, detail, done };
}

const bannerScript = `(() => {
  if (window.top !== window || window.__filmInstalled) return;
  window.__filmInstalled = true;
  const render = (state) => {
    let node = document.getElementById("__film_banner");
    if (!state || !state.title) { if (node) node.remove(); return; }
    if (!node) {
      node = document.createElement("div");
      node.id = "__film_banner";
      node.setAttribute("aria-hidden", "true");
      node.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:14px 22px;font:600 22px/1.3 system-ui,sans-serif;color:#fff;pointer-events:none;box-shadow:0 4px 18px rgba(0,0,0,.35)";
      (document.documentElement || document.body).appendChild(node);
    }
    node.style.background = state.done ? "#15803d" : "#1d4ed8";
    node.textContent = (state.done ? "\\u2714 " : "\\u25B6 ") + state.title + (state.detail ? " \\u2014 " + state.detail : "");
  };
  const tick = () => { window.__filmBanner().then(render).catch(() => {}); };
  tick();
  setInterval(tick, 400);
})();`;

let patched = false;

async function showField(locator: Locator) {
  try {
    const page = locator.page();
    await page.bringToFront();
    await locator.evaluate((element) => {
      element.scrollIntoView({ block: "center", behavior: "smooth" });
      const style = (element as HTMLElement).style;
      style.outline = "4px solid #f59e0b";
      style.outlineOffset = "3px";
      window.setTimeout(() => { style.outline = ""; style.outlineOffset = ""; }, 2500);
    }, undefined, { timeout: 3_000 });
    await page.waitForTimeout(actionPauseMs);
  } catch {
    // The field may not be visible yet: the real action below waits for it and reports the error if any.
  }
}

function patchLocators(page: Page) {
  if (patched) return;
  patched = true;
  const proto = Object.getPrototypeOf(page.locator("body")) as Record<string, (...args: unknown[]) => Promise<unknown>>;
  const originalFill = proto.fill;
  const originalClick = proto.click;
  const originalSelect = proto.selectOption;
  const originalCheck = proto.check;
  proto.fill = async function (this: Locator, value: unknown, options?: unknown) {
    await showField(this);
    if (typeof value === "string" && value.length > 0) {
      try {
        await originalFill.call(this, "", options);
        await (this as unknown as { pressSequentially(text: string, options?: unknown): Promise<void> }).pressSequentially(value.slice(0, maxTypedCharacters), { delay: typingDelayMs });
      } catch {
        // Fall through: the exact value is set below in any case.
      }
    }
    return originalFill.call(this, value, options);
  };
  proto.click = async function (this: Locator, ...args: unknown[]) { await showField(this); return originalClick.apply(this, args); };
  proto.selectOption = async function (this: Locator, ...args: unknown[]) { await showField(this); return originalSelect.apply(this, args); };
  proto.check = async function (this: Locator, ...args: unknown[]) { await showField(this); return originalCheck.apply(this, args); };
}

async function dress(context: BrowserContext) {
  await context.exposeFunction("__filmBanner", () => banner).catch(() => undefined);
  await context.addInitScript(bannerScript);
  context.on("page", (page) => patchLocators(page));
  for (const page of context.pages()) patchLocators(page);
}

/** Wraps `browser.newContext` so that every context of the run carries the banner and the field-following display. */
export function installFilm(browser: Browser) {
  if (!filmMode) return;
  const original = browser.newContext.bind(browser);
  (browser as unknown as { newContext: Browser["newContext"] }).newContext = async (options) => {
    const context = await original(options);
    await dress(context);
    return context;
  };
}
