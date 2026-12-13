import test from 'node:test';
import assert from 'node:assert/strict';
import { isDocumentationOnly } from './classify-ci-changes.mjs';

test('classifies Markdown-only changes as documentation-only', () => {
  assert.equal(isDocumentationOnly(['README.md', 'daftar/README.md']), true);
});

test('classifies files under documentation directories as documentation-only', () => {
  assert.equal(isDocumentationOnly(['docs/engineering/policy.md', 'daftar/docs/ROADMAP.md']), true);
});

test('classifies the static download information site as documentation-only', () => {\n  assert.equal(isDocumentationOnly(['site/downloads/index.html']), true);\n});\n\ntest('does not classify workflow or application code changes as documentation-only', () => {
  assert.equal(isDocumentationOnly(['.github/workflows/shared-validation.yml']), false);
  assert.equal(isDocumentationOnly(['daftar/src/App.tsx']), false);
});

test('CLI prints true for a documentation-only diff', () => {\n  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');\n  const { tmpdir } = await import('node:os');\n  const { join } = await import('node:path');\n  const { spawnSync } = await import('node:child_process');\n  const { fileURLToPath } = await import('node:url');\n  const directory = mkdtempSync(join(tmpdir(), 'daftarkar-classifier-'));\n  try {\n    const input = join(directory, 'changed-files.txt');\n    writeFileSync(input, 'daftar/docs/ROADMAP.md\\n');\n    const script = fileURLToPath(new URL('./classify-ci-changes.mjs', import.meta.url));\n    const result = spawnSync(process.execPath, [script, input], { encoding: 'utf8' });\n    assert.equal(result.status, 0);\n    assert.equal(result.stdout.trim(), 'true');\n  } finally {\n    rmSync(directory, { recursive: true, force: true });\n  }\n});\n\ntest('fails closed for mixed and empty diffs', () => {
  assert.equal(isDocumentationOnly(['README.md', 'daftar/src/App.tsx']), false);
  assert.equal(isDocumentationOnly([]), false);
});
