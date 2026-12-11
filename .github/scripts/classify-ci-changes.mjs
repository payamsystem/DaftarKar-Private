import { appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const full = () => ({
  docs_only: false, run_web: true, run_web_e2e: true, run_web_build: true,
  run_windows: true, run_android: true, run_linux: true, run_macos: true, run_ios: true,
});

const noProductBuilds = () => ({
  docs_only: false, run_web: false, run_web_e2e: false, run_web_build: false,
  run_windows: false, run_android: false, run_linux: false, run_macos: false, run_ios: false,
});

export function classifyChanges({ files, event, ref, platform }) {
  if (event === 'workflow_dispatch') {
    if (!['web', 'windows', 'linux', 'android', 'macos', 'ios'].includes(platform)) return full();
    return {
      // Every explicit platform sync gets shared typecheck/lint/unit verification.
      // Only a Web sync runs browser E2E and produces a Web/PWA artifact.
      docs_only: false, run_web: true,
      run_web_e2e: platform === 'web',
      run_web_build: platform === 'web',
      run_windows: platform === 'windows',
      run_android: platform === 'android',
      run_linux: platform === 'linux',
      run_macos: platform === 'macos',
      run_ios: platform === 'ios',
    };
  }

  if (files.length === 0) return full();

  const isMarkdown = path => /\.(md|mdx|markdown)$/i.test(path) && !path.startsWith('.github/');
  const isCiControl = path =>
    path.startsWith('.github/workflows/') || path.startsWith('.github/scripts/');

  // CI control-plane changes and documentation can be reviewed without building
  // product artifacts. Keep whitespace validation enabled when docs are included.
  const ciControlAndDocs = files.every(path => isCiControl(path) || isMarkdown(path));
  if (ciControlAndDocs) {
    return { ...noProductBuilds(), docs_only: files.some(isMarkdown) };
  }
  const isAndroid = path =>
    path.startsWith('daftar/src-tauri/gen/android/') ||
    path === 'daftar/src-tauri/tauri.android.conf.json' ||
    path.startsWith('daftar/android-e2e/');
  const isDesktop = path => path.startsWith('daftar/desktop-e2e/');
  const isLinux = path => path === 'daftar/src-tauri/tauri.linux.conf.json' || path.startsWith('daftar/linux-e2e/');
  const isMacos = path => path === 'daftar/src-tauri/tauri.macos.conf.json' || path.startsWith('daftar/macos-e2e/') || path.startsWith('daftar/apple-e2e/');
  const isIos = path => path === 'daftar/src-tauri/tauri.ios.conf.json' || path.startsWith('daftar/ios-e2e/') || path.startsWith('daftar/apple-e2e/');
  const isRust = path =>
    path.startsWith('daftar/src-tauri/src/') ||
    path.startsWith('daftar/src-tauri/capabilities/') ||
    path === 'daftar/src-tauri/Cargo.toml' ||
    path === 'daftar/src-tauri/Cargo.lock' ||
    path === 'daftar/src-tauri/build.rs';
  const isWeb = path =>
    path.startsWith('daftar/src/') ||
    path.startsWith('daftar/public/') ||
    path === 'daftar/index.html' ||
    /^daftar\/(package\.json|package-lock\.json|tsconfig[^/]*\.json|vite\.config\.[^/]+|playwright\.config\.[^/]+|eslint\.config\.[^/]+|postcss\.config\.[^/]+|tailwind\.config\.[^/]+)$/.test(path);
  const known = path => isMarkdown(path) || isAndroid(path) || isDesktop(path) || isLinux(path) || isMacos(path) || isIos(path) || isRust(path) || isWeb(path);

  // Unknown paths fail closed to full validation.
  if (!files.every(known)) return full();

  const docsOnly = files.every(isMarkdown);
  const androidOnly = files.every(path => isAndroid(path) || isMarkdown(path));
  const desktopOnly = files.every(path => isDesktop(path) || isMarkdown(path));
  const linuxOnly = files.every(path => isLinux(path) || isMarkdown(path));
  const macosOnly = files.every(path => isMacos(path) || isMarkdown(path));
  const iosOnly = files.every(path => isIos(path) || isMarkdown(path));
  const webOnly = files.every(path => path.startsWith('daftar/src/') || path.startsWith('daftar/public/') || path === 'daftar/index.html' || isMarkdown(path));
  const webTouched = files.some(isWeb);
  const webE2E = webTouched || files.some(path => path.startsWith('daftar/e2e/') || path.startsWith('daftar/tests/'));
  const platformPushAllowed = event !== 'push' || ref !== 'refs/heads/main';
  const skipNativeForWebPullRequest = event === 'pull_request' && webOnly;
  const targetedMacosPush = event === 'push' && ref === 'refs/heads/main' && files.some(isMacos);
  const targetedIosPush = event === 'push' && ref === 'refs/heads/main' && files.some(isIos);
  const applePlatformChange = files.some(isMacos) || files.some(isIos);
  const sharedAppleChange = files.some(path => path.startsWith('daftar/apple-e2e/'));

  return {
    docs_only: docsOnly,
    run_web: !docsOnly && (webTouched || applePlatformChange),
    run_web_e2e: !docsOnly && webE2E,
    run_web_build: !docsOnly && webTouched,
    run_windows: !docsOnly && !androidOnly && !linuxOnly && !macosOnly && !iosOnly && platformPushAllowed && !skipNativeForWebPullRequest,
    run_android: !docsOnly && !desktopOnly && !linuxOnly && !macosOnly && !iosOnly && platformPushAllowed && !skipNativeForWebPullRequest,
    run_linux: !docsOnly && !androidOnly && !macosOnly && !iosOnly && platformPushAllowed && !skipNativeForWebPullRequest,
    run_macos: !docsOnly && (targetedMacosPush || sharedAppleChange || (!iosOnly && platformPushAllowed && !androidOnly && !linuxOnly && !desktopOnly && !skipNativeForWebPullRequest)),
    run_ios: !docsOnly && (targetedIosPush || sharedAppleChange || (!macosOnly && platformPushAllowed && !androidOnly && !linuxOnly && !desktopOnly && !skipNativeForWebPullRequest)),
  };
}

function fullRun(reason) {
  console.log(`Full validation selected: ${reason}`);
  return full();
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (import.meta.url === invokedPath) {
  const event = process.env.EVENT_NAME ?? '';
  const ref = process.env.GITHUB_REF ?? '';
  const platform = process.env.INPUT_PLATFORM ?? '';
  const base = process.env.BASE_SHA ?? '';
  const head = process.env.HEAD_SHA ?? '';
  let result;

  if (event === 'workflow_dispatch') {
    result = classifyChanges({ files: [], event, ref, platform });
    if (result.run_web || result.run_windows || result.run_linux || result.run_android || result.run_macos || result.run_ios) {
      console.log(`Manual platform build selected: ${platform}`);
    } else {
      result = fullRun('missing or unsupported manual platform input; fail closed');
    }
  } else if (!base || !head || /^0+$/.test(base) || /^0+$/.test(head)) {
    result = fullRun('missing/initial base or head SHA; fail closed');
  } else {
    try {
      const diffRefs = event === 'pull_request' ? [`${base}...${head}`] : [base, head];
      const raw = execFileSync('git', ['diff', '--name-only', '--no-renames', '--diff-filter=ACDMRT', ...diffRefs], { encoding: 'utf8' });
      const files = raw.split(/\r?\n/).map(path => path.trim()).filter(Boolean);
      if (!files.length) {
        result = fullRun('empty diff; fail closed');
      } else {
        console.log(`Changed files (${files.length}):\n${files.join('\n')}\nClassification:`);
        result = classifyChanges({ files, event, ref, platform });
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
