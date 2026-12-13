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

test('fails closed for mixed and empty diffs', () => {
  assert.equal(isDocumentationOnly(['README.md', 'daftar/src/App.tsx']), false);
  assert.equal(isDocumentationOnly([]), false);
});
