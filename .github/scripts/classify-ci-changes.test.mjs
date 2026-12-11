import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyChanges } from './classify-ci-changes.mjs';

const classify = (files, event = 'pull_request', ref = 'refs/pull/12/merge') =>
  classifyChanges({ files, event, ref });

test('Markdown-only changes run whitespace validation and skip builds/tests', () => {
  assert.deepEqual(classify(['daftar/docs/ROADMAP.md', 'README.md']), {
    docs_only: true, run_web: false, run_web_e2e: false, run_web_build: false,
    run_windows: false, run_android: false, run_linux: false,
  });
});

test('Web-only pull requests run web checks and build, while native packaging is deferred to main', () => {
  const result = classify(['daftar/src/pages/Dashboard.tsx']);
  assert.equal(result.run_web, true);
  assert.equal(result.run_web_e2e, true);
  assert.equal(result.run_web_build, true);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, false);
  assert.equal(result.run_linux, false);
  const mainPush = classify(['daftar/src/pages/Dashboard.tsx'], 'push', 'refs/heads/main');
  assert.equal(mainPush.run_windows, true);
  assert.equal(mainPush.run_android, true);
  assert.equal(mainPush.run_linux, true);
});

test('Android-only changes skip web and Windows work', () => {
  const result = classify(['daftar/android-e2e/app.android.ts', 'daftar/src-tauri/gen/android/app/build.gradle.kts']);
  assert.equal(result.run_web, false);
  assert.equal(result.run_web_e2e, false);
  assert.equal(result.run_web_build, false);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, true);
  assert.equal(result.run_linux, false);
});

test('Desktop E2E-only changes skip web and Android work', () => {
  const result = classify(['daftar/desktop-e2e/app.desktop.ts']);
  assert.equal(result.run_web, false);
  assert.equal(result.run_web_build, false);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, false);
  assert.equal(result.run_linux, true);
});

test('Linux-config-only changes skip Windows and Android packaging', () => {
  const result = classify(['daftar/src-tauri/tauri.linux.conf.json']);
  assert.equal(result.run_web, false);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, false);
  assert.equal(result.run_linux, true);
});

test('Rust-only changes skip web artifact but validate native platforms', () => {
  const result = classify(['daftar/src-tauri/src/lib.rs']);
  assert.equal(result.run_web, false);
  assert.equal(result.run_web_build, false);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, true);
  assert.equal(result.run_linux, true);
});

test('Mixed documentation and application changes retain relevant checks', () => {
  const result = classify(['daftar/docs/ROADMAP.md', 'daftar/src/App.tsx']);
  assert.equal(result.docs_only, false);
  assert.equal(result.run_web, true);
  assert.equal(result.run_web_build, true);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, false);
  assert.equal(result.run_linux, false);
});

test('Dependency, configuration and CI changes fail closed to full validation', () => {
  for (const path of ['.github/workflows/daftar.yml', 'daftar/package-lock.json', 'daftar/src-tauri/tauri.conf.json']) {
    const result = classify([path]);
    assert.equal(result.run_web, true, path);
    assert.equal(result.run_web_e2e, true, path);
    assert.equal(result.run_web_build, true, path);
    assert.equal(result.run_windows, true, path);
    assert.equal(result.run_android, true, path);
    assert.equal(result.run_linux, true, path);
    assert.equal(result.run_linux, true, path);
  }
});

test('Ordinary development pushes run shared web checks but skip platform packages', () => {
  const push = classify(['daftar/src/App.tsx'], 'push', 'refs/heads/development');
  assert.equal(push.run_web, true);
  assert.equal(push.run_web_build, true);
  assert.equal(push.run_windows, false);
  assert.equal(push.run_android, false);
  assert.equal(push.run_linux, false);
  const pr = classify(['daftar/src/App.tsx'], 'pull_request', 'refs/pull/12/merge');
  assert.equal(pr.run_windows, false);
  assert.equal(pr.run_android, false);
  assert.equal(pr.run_linux, false);
});

test('Feature and main pushes retain platform validation', () => {
  for (const ref of ['refs/heads/feature/android-app', 'refs/heads/main']) {
    const result = classify(['daftar/src/App.tsx'], 'push', ref);
    assert.equal(result.run_windows, true);
    assert.equal(result.run_android, true);
    assert.equal(result.run_linux, true);
  }
});

test('Manual dispatch, empty diff, unknown paths and workflow changes fail closed', () => {
  for (const event of ['workflow_dispatch', 'pull_request']) {
    const result = classify([], event, 'refs/heads/development');
    assert.equal(result.run_web, true);
    assert.equal(result.run_windows, true);
    assert.equal(result.run_android, true);
    assert.equal(result.run_linux, true);
  }
  for (const path of ['unexpected/root/path.txt', '.github/workflows/daftar.yml']) {
    const result = classify([path], 'push', 'refs/heads/development');
    assert.equal(result.run_web, true, path);
    assert.equal(result.run_windows, true, path);
    assert.equal(result.run_android, true, path);
  }
});
