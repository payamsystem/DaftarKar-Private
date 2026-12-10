import { appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const event = process.env.EVENT_NAME ?? '';
const ref = process.env.GITHUB_REF ?? '';
const base = process.env.BASE_SHA ?? '';
const head = process.env.HEAD_SHA ?? '';

function emit(values) {
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join(''));
  console.log(values);
}

function fullRun(reason) {
  console.log(`Full validation selected: ${reason}`);
  emit({ docs_only: 'false', android_only: 'false', desktop_only: 'false', run_windows: 'true', run_android: 'true' });
}

if (event === 'workflow_dispatch') {
  fullRun('manual workflow dispatch');
} else if (!base || !head || /^0+$/.test(base)) {
  fullRun('missing/initial base SHA; fail closed');
} else {
  const range = event === 'pull_request' ? `${base}...${head}` : `${base} ${head}`;
  const raw = execFileSync('git', ['diff', '--name-only', '--diff-filter=ACMRT', range], { encoding: 'utf8' });
  const files = raw.split(/\r?\n/).map(path => path.trim()).filter(Boolean);
  if (!files.length) {
    fullRun('empty diff; fail closed');
  } else {
    const isMarkdown = path => /\.(md|mdx|markdown)$/i.test(path) && !path.startsWith('.github/');
    const isAndroid = path =>
      path.startsWith('daftar/src-tauri/gen/android/') ||
      path === 'daftar/src-tauri/tauri.android.conf.json' ||
      path.startsWith('daftar/android-e2e/');
    const isDesktop = path => path.startsWith('daftar/desktop-e2e/');
    const docsOnly = files.every(isMarkdown);
    const androidOnly = files.every(isAndroid);
    const desktopOnly = files.every(isDesktop);
    const platformPushAllowed = event === 'pull_request' || event === 'workflow_dispatch' || ref !== 'refs/heads/development';
    const result = {
      docs_only: String(docsOnly),
      android_only: String(androidOnly),
      desktop_only: String(desktopOnly),
      run_windows: String(!docsOnly && !androidOnly && platformPushAllowed),
      run_android: String(!docsOnly && !desktopOnly && platformPushAllowed),
    };
    console.log(`Changed files (${files.length}):\n${files.join('\n')}\nClassification:`);
    emit(result);
  }
}
