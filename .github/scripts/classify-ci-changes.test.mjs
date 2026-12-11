import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyChanges } from './classify-ci-changes.mjs';

const classify = (files, event = 'pull_request', ref = 'refs/pull/12/merge') =>
  classifyChanges({ files, event, ref });

test('Markdown-only changes run docs validation and skip both platform builds', () => {
  assert.deepEqual(classify(['daftar/docs/ROADMAP.md', 'README.md']), {
    docs_only: true, run_windows: false, run_android: false,
  });
});

test('Android-only changes skip Windows and keep Android build plus emulator', () => {
  const result = classify(['daftar/android-e2e/app.android.ts', 'daftar/src-tauri/gen/android/app/build.gradle.kts']);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, true);
});

test('Desktop E2E-only changes keep Windows and skip Android', () => {
  const result = classify(['daftar/desktop-e2e/app.desktop.ts']);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, false);
});

test('Shared TypeScript and Rust changes run both platform suites', () => {
  const result = classify(['daftar/src/pages/Dashboard.tsx', 'daftar/src-tauri/src/lib.rs']);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, true);
});

test('Mixed docs and application changes run full validation', () => {
  const result = classify(['daftar/docs/ROADMAP.md', 'daftar/src/App.tsx']);
  assert.equal(result.docs_only, false);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, true);
});

test('Workflow and dependency changes run full validation', () => {
  for (const path of ['.github/workflows/daftar.yml', 'daftar/package-lock.json', 'daftar/src-tauri/tauri.conf.json']) {
    const result = classify([path]);
    assert.equal(result.run_windows, true, path);
    assert.equal(result.run_android, true, path);
  }
});

test('Ordinary development pushes run shared checks only; PRs validate platforms', () => {
  const push = classify(['daftar/src/App.tsx'], 'push', 'refs/heads/development');
  assert.equal(push.run_windows, false);
  assert.equal(push.run_android, false);
  const pr = classify(['daftar/src/App.tsx'], 'pull_request', 'refs/pull/12/merge');
  assert.equal(pr.run_windows, true);
  assert.equal(pr.run_android, true);
});

test('Feature and main pushes retain platform validation', () => {
  for (const ref of ['refs/heads/feature/android-app', 'refs/heads/main']) {
    const result = classify(['daftar/src/App.tsx'], 'push', ref);
    assert.equal(result.run_windows, true);
    assert.equal(result.run_android, true);
  }
});

test('Manual dispatch and empty diff fail closed to full validation', () => {
  for (const event of ['workflow_dispatch', 'pull_request']) {
    const result = classify([], event, 'refs/heads/development');
    assert.equal(result.run_windows, true);
    assert.equal(result.run_android, true);
  }
  const manual = classify(['daftar/docs/ROADMAP.md'], 'workflow_dispatch', 'refs/heads/development');
  assert.equal(manual.docs_only, false);
  assert.equal(manual.run_windows, true);
  assert.equal(manual.run_android, true);
});

test('Unknown paths and workflow changes fail closed, even on development pushes', () => {
  for (const path of ['unexpected/root/path.txt', '.github/workflows/daftar.yml']) {
    const result = classify([path], 'push', 'refs/heads/development');
    assert.equal(result.run_windows, true, path);
    assert.equal(result.run_android, true, path);
  }
});
