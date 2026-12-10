import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyChanges } from './classify-ci-changes.mjs';

const classify = (files, event = 'pull_request', ref = 'refs/pull/12/merge') =>
  classifyChanges({ files, event, ref });

test('Markdown-only changes run documentation validation and skip platform builds', () => {
  assert.deepEqual(classify(['daftar/docs/ROADMAP.md', 'README.md']), {
    docs_only: true, android_only: false, desktop_only: false, run_windows: false, run_android: false,
  });
});

test('Android-only changes skip Windows but retain Android build and device validation', () => {
  const result = classify(['daftar/android-e2e/app.android.ts', 'daftar/src-tauri/gen/android/app/build.gradle.kts']);
  assert.equal(result.android_only, true);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, true);
});

test('Desktop E2E-only changes retain Windows and skip Android', () => {
  const result = classify(['daftar/desktop-e2e/app.desktop.ts']);
  assert.equal(result.desktop_only, true);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, false);
});

test('Shared application and Rust changes run both platform suites', () => {
  const result = classify(['daftar/src/pages/Dashboard.tsx', 'daftar/src-tauri/src/lib.rs']);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, true);
});

test('Mixed documentation and application changes run full validation', () => {
  const result = classify(['daftar/docs/ROADMAP.md', 'daftar/src/App.tsx']);
  assert.equal(result.docs_only, false);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, true);
});

test('Workflow changes on development still force platform validation', () => {
  const result = classify(['.github/workflows/daftar.yml'], 'push', 'refs/heads/development');
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, true);
});

test('Ordinary development pushes run shared verification without duplicate platform builds', () => {
  const result = classify(['daftar/src/App.tsx'], 'push', 'refs/heads/development');
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, false);
});

test('Manual dispatch always runs the full suite, regardless of changed paths', () => {
  const result = classify(['daftar/docs/ROADMAP.md'], 'workflow_dispatch', 'refs/heads/development');
  assert.equal(result.docs_only, false);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, true);
});

test('Unknown paths fail closed to both platform suites', () => {
  const result = classify(['some-unexpected/path.txt']);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, true);
});
