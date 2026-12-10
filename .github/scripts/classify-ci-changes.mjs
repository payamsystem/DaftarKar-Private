import { appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export function classifyChanges({ files, event, ref }) {
  if (event === 'workflow_dispatch' || files.length === 0) {
    return { docs_only: false, run_windows: true, run_android: true };
  }

  const isMarkdown = path => /\.(md|mdx|markdown)$/i.test(path) && !path.startsWith('.github/');
  const isAndroid = path =>
    path.startsWith('daftar/src-tauri/gen/android/') ||
    path === 'daftar/src-tauri/tauri.android.conf.json' ||
    path.startsWith('daftar/android-e2e/');
  const isDesktop = path => path.startsWith('daftar/desktop-e2e/');
  const isShared = path =>
    path.startsWith('daftar/src/') ||
    path.startsWith('daftar/src-tauri/src/') ||
    path.startsWith('daftar/src-tauri/capabilities/') ||
    path.startsWith('daftar/public/') ||
    path === 'daftar/index.html' ||
    /^daftar\/(package\.json|package-lock\.json|tsconfig[^/]*\.json|vite\.config\.[^/]+|playwright\.config\.[^/]+|eslint\.config\.[^/]+|postcss\.config\.[^/]+|tailwind\.config\.[^/]+|src-tauri\/(Cargo\.toml|Cargo\.lock|build\.rs|tauri\.conf\.json))$/.test(path);

  // Workflow changes and unrecognized paths always force full validation,
  // including on development pushes. Never silently skip an unknown surface.
  if (files.some(path => path.startsWith('.github/')) || !files.every(path => isMarkdown(path) || isAndroid(path) || isDesktop(path) || isShared(path))) {
    return { docs_only: false, run_windows: true, run_android: true };
  }

  const docsOnly = files.every(isMarkdown);
  const androidOnly = files.every(isAndroid);
  const desktopOnly = files.every(isDesktop);
  // A development push gets shared verification; the PR to main runs platform suites.
  // All other pushes, pull requests and manual runs retain platform validation.
  const platformPushAllowed = event !== 'push' || ref !== 'refs/heads/development';

  return {
    docs_only: docsOnly,
    run_windows: !docsOnly && !androidOnly && platformPushAllowed,
    run_android: !docsOnly && !desktopOnly && platformPushAllowed,
  };
}

function fullRun(reason) {
  console.log(`Full validation selected: ${reason}`);
  return { docs_only: false, run_windows: true, run_android: true };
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
  } else if (!base || !head || /^0+$/.test(base) || /^0+$/.test(head)) {
    result = fullRun('missing/initial base or head SHA; fail closed');
  } else {
    try {
      const range = event === 'pull_request' ? `${base}...${head}` : `${base} ${head}`;
      const raw = execFileSync('git', ['diff', '--name-only', '--no-renames', '--diff-filter=ACDMRT', range], { encoding: 'utf8' });
      const files = raw.split(/\r?\n/).map(path => path.trim()).filter(Boolean);
      if (!files.length) {
        result = fullRun('empty diff; fail closed');
      } else {
        console.log(`Changed files (${files.length}):\n${files.join('\n')}\nClassification:`);
        result = classifyChanges({ files, event, ref });
      }
    } catch (error) {
      console.error('Unable to calculate changed paths; selecting full validation.', error);
      result = fullRun('git diff failed; fail closed');
    }
  }

  const outputs = Object.fromEntries(Object.entries(result).map(([key, value]) => [key, String(value)]));
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(outputs).map(([key, value]) => `${key}=${value}\n`).join(''));
  console.log(outputs);
}
