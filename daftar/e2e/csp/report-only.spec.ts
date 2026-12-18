import { expect, test } from '@playwright/test';
import { ROUTES, trackErrors } from '../helpers';

test('production Web/PWA has no CSP Report-Only violations across routes and offline reload', async ({ page, context }) => {
  const errors = trackErrors(page);

  await page.addInitScript(() => {
    const key = '__daftarCspReportOnlyViolations';
    if (sessionStorage.getItem(key) === null) sessionStorage.setItem(key, '[]');
    document.addEventListener('securitypolicyviolation', (event) => {
      const current = JSON.parse(sessionStorage.getItem(key) ?? '[]') as unknown[];
      current.push({
        directive: event.violatedDirective,
        effectiveDirective: event.effectiveDirective,
        blockedURI: event.blockedURI,
        disposition: event.disposition,
        sourceFile: event.sourceFile,
        lineNumber: event.lineNumber,
      });
      sessionStorage.setItem(key, JSON.stringify(current));
    });
  });

  const response = await page.goto('/dashboard');
  expect(response?.headers()['content-security-policy-report-only']).toContain("script-src 'self'");
  await page.evaluate(() => localStorage.setItem('daftar.mode', 'demo'));
  await page.goto('/dashboard');
  await expect(page.locator('main h1').first()).toBeVisible();

  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page.locator('main h1').first(), route).toBeVisible();
  }

  // The production build must register its same-origin service worker and keep the SPA usable offline.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto('/dashboard');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30_000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('main h1').first()).toBeVisible();
  await context.setOffline(false);

  const violations = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('__daftarCspReportOnlyViolations') ?? '[]') as Array<{
      directive: string;
      effectiveDirective: string;
      blockedURI: string;
      disposition: string;
      sourceFile: string;
      lineNumber: number;
    }>,
  );

  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  expect(errors).toEqual([]);
});
