import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isDocumentationOnly, requiresWebCspAudit } from './classify-ci-changes.mjs';

test('classifies Markdown-only changes as documentation-only', () => {
  assert.equal(isDocumentationOnly(['README.md', 'daftar/README.md']), true);
});

test('classifies files under documentation directories as documentation-only', () => {
  assert.equal(isDocumentationOnly(['docs/engineering/policy.md', 'daftar/docs/ROADMAP.md']), true);
});

test('classifies the static download information site as documentation-only', () => {
  assert.equal(isDocumentationOnly(['site/downloads/index.html']), true);
});

test('does not classify workflow or application code changes as documentation-only', () => {
  assert.equal(isDocumentationOnly(['.github/workflows/shared-validation.yml']), false);
  assert.equal(isDocumentationOnly(['daftar/src/App.tsx']), false);
});

test('runs the web CSP audit only for relevant web build, runtime, or audit inputs', () => {
  assert.equal(requiresWebCspAudit(['daftar/src/App.tsx']), true);
  assert.equal(requiresWebCspAudit(['daftar/public/theme-init.js']), true);
  assert.equal(requiresWebCspAudit(['daftar/package-lock.json']), true);
  assert.equal(requiresWebCspAudit(['daftar/e2e/csp/report-only.spec.ts']), true);
  assert.equal(requiresWebCspAudit(['.github/workflows/web-csp-artifact.yml']), true);
  assert.equal(requiresWebCspAudit(['server/src/Sync/SyncService.php']), false);
  assert.equal(requiresWebCspAudit(['daftar/docs/ROADMAP.md']), false);
  assert.equal(requiresWebCspAudit([]), false);
});

test('CLI prints true for a documentation-only diff', () => {
  const directory = mkdtempSync(join(tmpdir(), 'daftarkar-classifier-'));
  try {
    const input = join(directory, 'changed-files.txt');
    writeFileSync(input, 'daftar/docs/ROADMAP.md\n');
    const script = fileURLToPath(new URL('./classify-ci-changes.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [script, input], { encoding: 'utf8' });
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), 'true');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('CLI prints true for web-relevant diffs', () => {
  const directory = mkdtempSync(join(tmpdir(), 'daftarkar-classifier-'));
  try {
    const input = join(directory, 'changed-files.txt');
    writeFileSync(input, 'daftar/src/App.tsx\n');
    const script = fileURLToPath(new URL('./classify-ci-changes.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [script, input, 'web'], { encoding: 'utf8' });
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), 'true');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('fails closed for mixed and empty documentation diffs', () => {
  assert.equal(isDocumentationOnly(['README.md', 'daftar/src/App.tsx']), false);
  assert.equal(isDocumentationOnly([]), false);
});
