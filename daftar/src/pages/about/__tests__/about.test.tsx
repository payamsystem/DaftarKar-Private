/**
 * «درباره ما» and the privacy policy render the published developer identity without inventing external
 * contact details; policy statements are checked against the project files they depend on.
 */
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { installedVersion } from '@/platform/app';
import { NOTIFICATION_HORIZON_DAYS } from '@/domain/notificationPlan';
import { listSnapshots, takeSnapshot } from '@/services/backup';
import { freshDb } from '@/test/helpers';
import About from '../About';
import Privacy from '../Privacy';
import Licenses from '../Licenses';
// the project files the policy's statements depend on, read as text
import manifest from '../../../../src-tauri/gen/android/app/src/main/AndroidManifest.xml?raw';
import extractionRules from '../../../../src-tauri/gen/android/app/src/main/res/xml/data_extraction_rules.xml?raw';
import gradle from '../../../../src-tauri/gen/android/app/build.gradle.kts?raw';
import cargo from '../../../../src-tauri/Cargo.toml?raw';
import tauriConf from '../../../../src-tauri/tauri.conf.json?raw';
import packageJson from '../../../../package.json?raw';

function renderAt(path: '/about' | '/privacy' | '/licenses') {
  const router = createMemoryRouter(
    [
      { path: '/about', element: <About /> },
      { path: '/privacy', element: <Privacy /> },
      { path: '/licenses', element: <Licenses /> },
    ],
    { initialEntries: [path] },
  );
  return render(<RouterProvider router={router} />);
}

describe('browser version', () => {
  it('reports no installed version in a browser', async () => {
    expect(await installedVersion()).toBeNull();
  });
});

describe('about page', () => {
  it('names the app and developer and links the privacy policy', () => {
    const { container } = renderAt('/about');
    expect(screen.getByRole('heading', { level: 1, name: 'درباره دفتر کار' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'دفتر کار چیست؟' })).toBeInTheDocument();
    expect(container).toHaveTextContent('پیام سیستم (Payam System) طراحی و توسعه داده شده است');
    expect(container.querySelectorAll('a[href^="http"]')).toHaveLength(0);
    expect(screen.getByRole('link', { name: /سیاست حریم خصوصی/ })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: /مشاهده مجوز نرم‌افزار/ })).toHaveAttribute('href', '/licenses');
    // nothing invented: no e-mail, phone or other site
    expect(container.querySelectorAll('a[href^="mailto:"], a[href^="tel:"]')).toHaveLength(0);
    // the browser build has no installed package version to show
    expect(screen.queryByTestId('app-version')).toBeNull();
  });

  it('opens the project license and links back', () => {
    renderAt('/about');
    fireEvent.click(screen.getByRole('link', { name: /مشاهده مجوز نرم‌افزار/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'مجوز نرم‌افزار' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'GNU Affero General Public License' })).toBeInTheDocument();
    expect(screen.getByText(/فهرست کامل و قابل توزیع اعلان‌های آن اجزا هنوز در حال تکمیل است/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'درباره دفتر کار' }));
    expect(screen.getByRole('heading', { level: 1, name: 'درباره دفتر کار' })).toBeInTheDocument();
  });

  it('opens the privacy policy and links back', () => {
    renderAt('/about');
    fireEvent.click(screen.getByRole('link', { name: /سیاست حریم خصوصی/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'سیاست حریم خصوصی دفتر کار' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'درباره دفتر کار' }));
    expect(screen.getByRole('heading', { level: 1, name: 'درباره دفتر کار' })).toBeInTheDocument();
  });
});

describe('privacy policy page', () => {
  it('has every required section, a dated header and only the public policy link', () => {
    const { container } = renderAt('/privacy');
    const sections = screen.getAllByRole('region').map((r) => within(r).getByRole('heading', { level: 2 }).textContent);
    expect(sections).toEqual([
      '۱. اطلاعاتی که در برنامه ذخیره می‌شود',
      '۲. محل ذخیره اطلاعات',
      '۳. حساب کاربری و ثبت‌نام',
      '۴. اینترنت و سرویس‌های دیگران',
      '۵. اعلان‌ها و یادآوری‌ها',
      '۶. پشتیبان‌گیری و از دست رفتن اطلاعات',
      '۷. اشتراک‌گذاری اطلاعات و تبلیغات',
      '۸. حریم خصوصی کودکان',
      '۹. امنیت',
      '۱۰. اختیارات شما و راه تماس',
      '۱۱. تغییرات این سیاست',
    ]);
    expect(container).toHaveTextContent('آخرین به‌روزرسانی');
    const publicLinks = [...container.querySelectorAll<HTMLAnchorElement>('a[href^="http"]')];
    expect(publicLinks.map((link) => link.href)).toEqual(['https://psqh.ir/privacy/']);
    expect(container.querySelectorAll('a[href^="mailto:"], a[href^="tel:"]')).toHaveLength(0);
  });
});

/** Each test pins one statement of the policy to the code or configuration that makes it true. */
describe('the policy matches the implementation', () => {
  it('«only the INTERNET and notification permissions», with no other permissions', () => {
    const requested = [...manifest.matchAll(/<uses-permission\s+android:name="([^"]+)"(?![^>]*tools:node="remove")/g)].map((m) => m[1]);
    expect(requested).toEqual(['android.permission.INTERNET']); // POST_NOTIFICATIONS comes from the notification plugin
    expect(manifest).toMatch(/android:name="android\.permission\.INTERNET"/);
    expect(gradle).not.toMatch(/firebase|play-services|gms|analytics|crashlytics|sentry|ads/i);
  });

  it('«system cloud backup and device transfer are off»', () => {
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).toContain('android:dataExtractionRules="@xml/data_extraction_rules"');
    for (const part of ['cloud-backup', 'device-transfer']) {
      const block = new RegExp(`<${part}>([\\s\\S]*?)</${part}>`).exec(extractionRules)?.[1] ?? '';
      for (const domain of ['root', 'file', 'database', 'sharedpref', 'external']) expect(block, `${part}/${domain}`).toContain(`<exclude domain="${domain}" />`);
    }
  });

  it('«no analytics, advertising or tracking libraries» and only the official API origin', () => {
    const pkg = JSON.parse(packageJson) as { dependencies: Record<string, string> };
    const deps = Object.keys(pkg.dependencies);
    expect(deps.filter((d) => /analytic|firebase|sentry|bugsnag|datadog|mixpanel|amplitude|segment|posthog|gtag|ads|track|axios|socket/i.test(d))).toEqual([]);
    expect(cargo).not.toMatch(/reqwest|ureq|hyper|tauri-plugin-(http|upload|websocket|opener|shell)/);
    const csp = (JSON.parse(tauriConf) as { app: { security: { csp: string } } }).app.security.csp;
    expect(/connect-src ([^;]*)/.exec(csp)?.[1]).toBe("'self' ipc: http://ipc.localhost https://api.psqh.ir");
  });

  it('«notifications are off until you turn them on» and «up to 90 days ahead»', async () => {
    const db = await freshDb();
    expect((await db.app_settings.toArray())[0]?.systemNotifications).toBe(false);
    expect(NOTIFICATION_HORIZON_DAYS).toBe(90);
  });

  it('«only the last three automatic copies are kept»', async () => {
    await freshDb();
    for (let i = 0; i < 5; i++) await takeSnapshot(`آزمون ${i}`);
    expect(await listSnapshots()).toHaveLength(3);
  });
});
