import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyChanges } from './classify-ci-changes.mjs';

const classify = (files, event = 'pull_request', ref = 'refs/pull/12/merge', platform) =>
  classifyChanges({ files, event, ref, platform });

test('Markdown-only changes run whitespace validation and skip builds/tests', () => {
  assert.deepEqual(classify(['daftar/docs/ROADMAP.md', 'README.md']), {
    docs_only: true, run_web: false, run_web_e2e: false, run_web_build: false,
    run_windows: false, run_android: false, run_linux: false, run_macos: false, run_ios: false,
  });
});

test('Web-only pull requests run web checks and defer native packaging', () => {
  const result = classify(['daftar/src/pages/Dashboard.tsx']);
  assert.equal(result.run_web, true);
  assert.equal(result.run_web_e2e, true);
  assert.equal(result.run_web_build, true);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, false);
  assert.equal(result.run_linux, false);
  assert.equal(result.run_macos, false);
  assert.equal(result.run_ios, false);
});

test('Android-only changes skip web and other desktop packaging', () => {
  const result = classify(['daftar/android-e2e/app.android.ts', 'daftar/src-tauri/gen/android/app/build.gradle.kts']);
  assert.equal(result.run_web, false);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, true);
  assert.equal(result.run_linux, false);
  assert.equal(result.run_macos, false);
  assert.equal(result.run_ios, false);
});

test('Desktop E2E-only changes run desktop validation, not Android or web', () => {
  const result = classify(['daftar/desktop-e2e/app.desktop.ts']);
  assert.equal(result.run_web, false);
  assert.equal(result.run_windows, true);
  assert.equal(result.run_android, false);
  assert.equal(result.run_linux, true);
  assert.equal(result.run_macos, false);
  assert.equal(result.run_ios, false);
});

test('Linux-config-only changes select Linux packaging only', () => {
  const result = classify(['daftar/src-tauri/tauri.linux.conf.json']);
  assert.equal(result.run_web, false);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, false);
  assert.equal(result.run_linux, true);
  assert.equal(result.run_macos, false);
  assert.equal(result.run_ios, false);
});

test('Rust-only changes validate native platforms without building Web', () => {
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
  assert.equal(result.run_macos, false);
  assert.equal(result.run_ios, false);
});

test('Dependency and shared Tauri configuration changes fail closed to full validation', () => {
  for (const path of ['daftar/package-lock.json', 'daftar/src-tauri/tauri.conf.json']) {
    const result = classify([path]);
    assert.equal(result.run_web, true, path);
    assert.equal(result.run_web_e2e, true, path);
    assert.equal(result.run_web_build, true, path);
    assert.equal(result.run_windows, true, path);
    assert.equal(result.run_android, true, path);
    assert.equal(result.run_linux, true, path);
    assert.equal(result.run_macos, true, path);
    assert.equal(result.run_ios, true, path);
  }
});

test('Main pushes run shared validation but never publish native platform packages', () => {
  const result = classify(['daftar/src/App.tsx'], 'push', 'refs/heads/main');
  assert.equal(result.run_web, true);
  assert.equal(result.run_web_build, true);
  assert.equal(result.run_windows, false);
  assert.equal(result.run_android, false);
  assert.equal(result.run_linux, false);
});

test('CI control-plane changes test the classifier without triggering product builds', () => {
  const result = classify(['.github/workflows/daftar.yml', '.github/scripts/classify-ci-changes.mjs']);
  assert.deepEqual(result, {
    docs_only: false, run_web: false, run_web_e2e: false, run_web_build: false,
    run_windows: false, run_android: false, run_linux: false, run_macos: false, run_ios: false,
  });
});

test('CI control-plane plus documentation changes skip product builds and retain whitespace validation', () => {
  const result = classify(['.github/workflows/daftar.yml', 'daftar/docs/PROJECT_STATUS.md']);
  assert.deepEqual(result, {
    docs_only: true, run_web: false, run_web_e2e: false, run_web_build: false,
    run_windows: false, run_android: false, run_linux: false, run_macos: false, run_ios: false,
  });
});

test('Manual dispatch builds only the explicitly selected supported platform', () => {
  for (const platform of ['web', 'windows', 'linux', 'android', 'macos', 'ios']) {
    const result = classify([], 'workflow_dispatch', 'refs/heads/main', platform);
    assert.equal(result.run_web, true);
    assert.equal(result.run_web_e2e, platform === 'web');
    assert.equal(result.run_web_build, platform === 'web');
    assert.equal(result.run_windows, platform === 'windows');
    assert.equal(result.run_linux, platform === 'linux');
    assert.equal(result.run_android, platform === 'android');
    assert.equal(result.run_macos, platform === 'macos');
    assert.equal(result.run_ios, platform === 'ios');
  }
});

test('Missing manual selection, empty diffs and unknown paths fail closed', () => {
  for (const event of ['workflow_dispatch', 'pull_request']) {
    const result = classify([], event, 'refs/heads/main');
    assert.equal(result.run_web, true);
    assert.equal(result.run_windows, true);
    assert.equal(result.run_android, true);
    assert.equal(result.run_linux, true);
    assert.equal(result.run_macos, true);
    assert.equal(result.run_ios, true);
  }
  const unknown = classify(['unexpected/root/path.txt']);
  assert.equal(unknown.run_web, true);
  assert.equal(unknown.run_windows, true);
  assert.equal(unknown.run_android, true);
  assert.equal(unknown.run_linux, true);
  assert.equal(unknown.run_macos, true);
  assert.equal(unknown.run_ios, true);
});


test('Platform-specific main pushes trigger only their selected Apple build', () => {
  const mac = classify(['daftar/src-tauri/tauri.macos.conf.json'], 'push', 'refs/heads/main');
  assert.equal(mac.run_web, true);
  assert.equal(mac.run_macos, true);
  assert.equal(mac.run_ios, false);
  const ios = classify(['daftar/src-tauri/tauri.ios.conf.json'], 'push', 'refs/heads/main');
  assert.equal(ios.run_web, true);
  assert.equal(ios.run_ios, true);
  assert.equal(ios.run_macos, false);
});


test('Shared Apple platform matrix changes validate both Apple targets', () => {
  const result = classify(['daftar/apple-e2e/platform-matrix.json'], 'push', 'refs/heads/main');
  assert.equal(result.run_web, true);
  assert.equal(result.run_macos, true);
  assert.equal(result.run_ios, true);
});
