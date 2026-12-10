import { appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export function classifyChanges({ files, event, ref }) {
  if (event === 'workflow_dispatch' || files.length === 0) {
    return { docs_only: false, android_only: false, desktop_only: false, run_windows: true, run_android: true };
  }

  const isMarkdown = path => /\.(md|mdx|markdown)$/i.test(path) && !path.startsWith('.github/');
  const isAndroid = path =>
    path.startsWith('daftar/src-tauri/gen/android/') ||
    path === 'daftar/src-tauri/tauri.android.conf.json' ||
    path.startsWith('daftar/android-e2e/');
  const isDesktop = path => path.startsWith('daftar/desktop-e2e/');

  const docsOnly = files.every(isMarkdown);
  const androidOnly = files.every(isAndroid);
  const desktopOnly = files.every(isDesktop);
  const workflowChanged = files.some(path => path.startsWith('.github/'));
  const platformPushAllowed =
    event === 'pull_request' ||
    event === 'workflow_dispatch' ||
    ref !== 'refs/heads/development' ||
    workflowChanged;

  return {
    docs_only: docsOnly,
    android_only: androidOnly,
    desktop_only: desktopOnly,
    run_windows: !docsOnly && !androidOnly && platformPushAllowed,
    run_android: !docsOnly && !desktopOnly && platformPushAllowed,
  };
}

function fullRun(reason) {
  console.log(`Full validation selected: ${reason}`);
  return { docs_only: false, android_only: false, desktop_only: false, run_windows: true, run_android: true };
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (import.meta.url === invokedPath) {
  const event = process.env.EVENT_NAME ?? '';
  const ref = process.env.GITHUB_REF ?? '';
  const base = process.env.BASE_SHA ?? '';
  const head = process.env.HEAD_SHA ?? '';
  let result;

  if (event === 'workflow_dispatch') {
    result = fullRun('manual workflow dispatch');
  } else if (!base || !head || /^0+$/.test(base)) {
    result = fullRun('missing/initial base SHA; fail closed');
  } else {
    const range = event === 'pull_request' ? `${base}...${head}` : `${base} ${head}`;
    const raw = execFileSync('git', ['diff', '--name-only', '--no-renames', '--diff-filter=ACDMRT', range], { encoding: 'utf8' });
    const files = raw.split(/\r?\n/).map(path => path.trim()).filter(Boolean);
    if (!files.length) {
      result = fullRun('empty diff; fail closed');
    } else {
      console.log(`Changed files (${files.length}):\n${files.join('\n')}\nClassification:`);
      result = classifyChanges({ files, event, ref });
    }
  }

  const outputs = Object.fromEntries(Object.entries(result).map(([key, value]) => [key, String(value)]));
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(outputs).map(([key, value]) => `${key}=${value}\n`).join(''));
  console.log(outputs);
}
