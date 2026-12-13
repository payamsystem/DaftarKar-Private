import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function isDocumentationOnly(paths) {
  return Array.isArray(paths) &&
    paths.length > 0 &&
    paths.every((path) =>
      typeof path === 'string' &&
      path.length > 0 &&
      (path.endsWith('.md') || path.startsWith('docs/') || path.startsWith('daftar/docs/') || path.startsWith('site/')),
    );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node classify-ci-changes.mjs <changed-files-list>');
    process.exit(2);
  }
  const paths = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
  process.stdout.write(String(isDocumentationOnly(paths)) + '\n');
}
