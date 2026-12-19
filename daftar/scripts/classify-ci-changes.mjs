import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const WEB_AUDIT_PATHS = [
  (path) => path.startsWith('daftar/src/'),
  (path) => path.startsWith('daftar/public/'),
  (path) => path === 'daftar/index.html',
  (path) => /^daftar\/vite\.config\./.test(path),
  (path) => path === 'daftar/package.json' || path === 'daftar/package-lock.json',
  (path) => /^daftar\/tsconfig[^/]*\.json$/.test(path),
  (path) => path.startsWith('daftar/e2e/csp/'),
  (path) => path === 'daftar/scripts/csp-report-only-server.mjs',
  (path) => path === 'daftar/playwright.csp.config.ts',
  (path) => path === '.github/workflows/web-csp-artifact.yml',
];

export function isDocumentationOnly(paths) {
  return Array.isArray(paths) &&
    paths.length > 0 &&
    paths.every((path) =>
      typeof path === 'string' &&
      path.length > 0 &&
      (path.endsWith('.md') || path.startsWith('docs/') || path.startsWith('daftar/docs/') || path.startsWith('site/')),
    );
}

export function requiresWebCspAudit(paths) {
  return Array.isArray(paths) &&
    paths.length > 0 &&
    paths.every((path) => typeof path === 'string' && path.length > 0) &&
    paths.some((path) => WEB_AUDIT_PATHS.some((matches) => matches(path)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const file = process.argv[2];
  const mode = process.argv[3] ?? 'docs';
  if (!file || !['docs', 'web'].includes(mode)) {
    console.error('Usage: node classify-ci-changes.mjs <changed-files-list> [docs|web]');
    process.exit(2);
  }
  const paths = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
  process.stdout.write(String(mode === 'web' ? requiresWebCspAudit(paths) : isDocumentationOnly(paths)) + '\n');
}
