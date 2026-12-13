import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isDocumentationOnly } from './classify-ci-changes.mjs';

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

test('CLI prints true for a documentation-only diff', () => {
  const directory = mkdtempSync(join(tmpdir(), 'daftarkar-classifier-'));
  try {
    const input = join(directory, 'changed-files.txt');
    writeFileSync(input, 'daftar/docs/ROADMAP.md\\n');
    const script = fileURLToPath(new URL('./classify-ci-changes.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [script, input], { encoding: 'utf8' });
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), 'true');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('fails closed for mixed and empty diffs', () => {
  assert.equal(isDocumentationOnly(['README.md', 'daftar/src/App.tsx']), false);
  assert.equal(isDocumentationOnly([]), false);
});
