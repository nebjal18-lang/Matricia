import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

type Manifest = {
  organizationId: string;
  organizationName: string;
  ice: string;
  ownerState: string;
  requesterState: string;
};

test('Gold Master 25: duplicate ICE requires an explicit owner decision before attachment', async ({ browser }) => {
  const path = process.env.E2E_GM25_MANIFEST;
  if (!path) throw new Error('GM25_LOCAL_MANIFEST_REQUIRED');
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as Manifest;
  const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
  const requester = await browser.newContext({ baseURL, storageState: manifest.requesterState, viewport: { width: 360, height: 800 } });
  const owner = await browser.newContext({ baseURL, storageState: manifest.ownerState, viewport: { width: 1280, height: 900 } });
  try {
    const requestPage = await requester.newPage();
    await requestPage.goto('/fr/organisation/rattachements');
    await requestPage.locator('input[name="ice"]').fill(manifest.ice);
    await requestPage.locator('select[name="role"]').selectOption('CLIENT_VIEWER');
    await requestPage.locator('textarea[name="message"]').first().fill('Demande explicite de lecture de cette entreprise de test.');
    await requestPage.getByRole('button', { name: 'Demander le rattachement' }).click();
    await expect(requestPage.getByRole('status')).toContainText('Aucun accès n’est accordé automatiquement.');
    await expect(requestPage.locator('body')).not.toContainText(manifest.organizationName);

    const decisionPage = await owner.newPage();
    await decisionPage.goto(`/ar/organisation/rattachements?organizationId=${manifest.organizationId}`);
    const card = decisionPage.locator('article').filter({ has: decisionPage.getByRole('heading', { level: 3, name: manifest.organizationName }) });
    await expect(card).toBeVisible();
    await card.locator('textarea[name="reason"]').fill('Demande vérifiée par le propriétaire, lecture uniquement.');
    await card.locator('button[name="accept"][value="yes"]').click();
    await decisionPage.reload();
    await expect(decisionPage.locator('article').filter({ has: decisionPage.getByRole('heading', { level: 3, name: manifest.organizationName }) })).toHaveCount(0);

    await requestPage.goto(`/fr/organisation?organizationId=${manifest.organizationId}`);
    await expect(requestPage.locator('body')).toContainText(manifest.organizationName);
    await expect(requestPage.locator('html')).toHaveAttribute('lang', 'fr');
  } finally {
    await Promise.all([requester.close(), owner.close()]);
  }
});
