import type { Locator, Page } from "@playwright/test";

/**
 * Long lists show one page at a time. Turns the pages of every list until the row is on screen.
 * When the row is nowhere, every page has been read: an absence checked after this call is a real one.
 */
export async function turnPagesUntil(page: Page, row: Locator): Promise<void> {
  if (await row.first().isVisible()) return;
  const pagers = page.locator("nav.workspace-pager:visible");
  for (let index = 0; index < await pagers.count(); index += 1) {
    const previous = pagers.nth(index).getByRole("button").first();
    const next = pagers.nth(index).getByRole("button").last();
    // A list refreshed since the last call shows its new rows on page one.
    while (await previous.isEnabled()) await previous.click();
    if (await row.first().isVisible()) return;
    while (await next.isEnabled()) {
      await next.click();
      if (await row.first().isVisible()) return;
    }
  }
}
