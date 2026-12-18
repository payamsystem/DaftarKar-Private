import { expect, test } from '@playwright/test';
import { ROUTES, trackErrors } from '../helpers';

test('production Web/PWA has no CSP violations across routes and offline reload', async ({ page, context }) => {
  test.skip(process.env.CSP_TEST !== '1', 'Runs only with the isolated CSP preview server.');
  const errors = trackErrors(page);
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      if (url.origin !== 'http://127.0.0.1:4175') externalRequests.push(request.url());
    }
  });
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) errors.push(`CSP console: ${message.text()}`);
  });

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
  const headerName = process.env.CSP_ENFORCE === '1' ? 'content-security-policy' : 'content-security-policy-report-only';
  expect(response?.headers()[headerName]).toContain("script-src 'self'");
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

  // Exercise Argon2id + Web Crypto AES-GCM under both Report-Only and enforced CSP.
  await page.goto('/settings#backup');
  await page.getByRole('tab', { name: 'پشتیبان‌گیری' }).click();
  const passphrase = 'عبارت عبور امن و منحصربه‌فرد برای تست';
  await page.getByRole('button', { name: 'تهیه پشتیبان رمزگذاری‌شده' }).click();
  await page.getByLabel('گذرواژه پشتیبان (حداقل ۱۲ نویسه)').fill(passphrase);
  await page.getByLabel('تکرار گذرواژه').fill(passphrase);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'رمزگذاری و دانلود' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-encrypted\.json$/);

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
  expect(externalRequests).toEqual([]);
  expect(errors).toEqual([]);
});
