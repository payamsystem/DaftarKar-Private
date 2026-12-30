import { expect, test } from '@playwright/test';
import { openApp, ROUTES, trackErrors } from './helpers';

test('app opens on the account welcome page and keeps offline work available, in Persian RTL with Vazirmatn', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page).toHaveURL(/\\/welcome$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await expect(page.getByRole('heading', { name: 'به دفتر کار خوش آمدید' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'ورود یا ساخت حساب' })).toBeVisible();
  const offlineLink = page.getByRole('link', { name: /ادامه به‌صورت آفلاین/ });
  await expect(offlineLink).toHaveAttribute('href', '/dashboard');
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(font).toContain('Vazirmatn');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('16px "Vazirmatn Variable"'))).toBe(true);
  await offlineLink.click();
  await expect(page).toHaveURL(/\\/dashboard$/);
  await expect(page.locator('main h1').first()).toBeVisible();
  expect(errors).toEqual([]);
});;

test('every major route renders without runtime errors (demo data)', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, 'demo');
  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page.locator('main h1').first(), route).toBeVisible();
    await expect(page.getByText('مشکلی پیش آمد'), route).toHaveCount(0);
  }
  // detail pages
  await page.goto('/customers');
  await page.locator('main tbody tr').first().click();
  await expect(page).toHaveURL(/\/customers\/.+/);
  await expect(page.getByText('مجموع پرداختی مشتری')).toBeVisible();
  await page.goto('/projects');
  await page.locator('main tbody tr').first().click();
  await expect(page).toHaveURL(/\/projects\/.+/);
  await expect(page.getByText('سود تخمینی')).toBeVisible();
  await page.goto('/advertising/campaigns');
  await page.locator('main tbody tr').first().click();
  await expect(page.getByRole('heading', { name: 'نتایج' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('unknown routes show a Persian 404 page', async ({ page }) => {
  await openApp(page, 'real', '/does-not-exist');
  await expect(page.getByText('صفحه پیدا نشد').first()).toBeVisible();
});
