/**
 * Copies the APK built by npm run android:build into daftar/android-release/ and writes its SHA-256.
 *
 *   node scripts/collect-android-release.mjs            release profile
 *   node scripts/collect-android-release.mjs --debug    debug profile
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const androidProject = join(root, 'src-tauri', 'gen', 'android');
const profile = process.argv.includes('--debug') ? 'debug' : 'release';
const outputs = join(androidProject, 'app', 'build', 'outputs', 'apk');

function apksIn(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? apksIn(join(dir, entry.name))
      : entry.name.endsWith('.apk') ? [join(dir, entry.name)] : [],
  );
}

function readReleaseSigning() {
  const envSigning = {
    storePassword: process.env.ANDROID_KEYSTORE_PASSWORD,
    keyAlias: process.env.ANDROID_KEY_ALIAS,
    keyPassword: process.env.ANDROID_KEY_PASSWORD,
  };
  const envHasAny = Object.values(envSigning).some(Boolean);
  if (!envHasAny) return { configured: false };

  const missing = Object.entries(envSigning).filter(([, value]) => !value).map(([key]) => key);
  if (missing.length) {
    throw new Error('Android signing environment is incomplete; missing: ' + missing.join(', '));
  }
  const storeFile = join(homedir(), '.android', 'daftar-release.jks');
  if (!existsSync(storeFile)) throw new Error('Production Android keystore is missing from the secure user profile location.');
  return { configured: true, storeFile };
}

const built = apksIn(outputs).filter((path) => path.replaceAll('\\', '/').includes('/' + profile + '/'));
if (built.length === 0) {
  console.error('No ' + profile + ' APK found under ' + outputs + '. Build it first: npm run android:build');
  process.exit(1);
}
const source = built.find((path) => path.includes('universal')) ?? built[0];
if (/unsigned/i.test(source)) {
  console.error(source + ' is unsigned and cannot be installed.');
  process.exit(1);
}

const conf = JSON.parse(readFileSync(join(root, 'src-tauri', 'tauri.android.conf.json'), 'utf8'));
const version = conf.version ?? JSON.parse(readFileSync(join(root, 'src-tauri', 'tauri.conf.json'), 'utf8')).version;
const signing = profile === 'release' ? readReleaseSigning() : { configured: false };
if (profile === 'release' && !signing.configured) {
  console.error('Release APK collection requires a valid production keystore and all signing environment variables. Refusing to label an unverified APK as production-signed.');
  process.exit(1);
}
const suffix = profile === 'debug' ? '-debug' : '-unverified';
const name = 'Daftar-' + version + '-android' + suffix + '.apk';
const runId = process.env.DAFTAR_ANDROID_RUN_ID;
if (!runId || runId === '.' || runId === '..' || !/^[A-Za-z0-9._-]{1,100}$/.test(runId)) {
  console.error('DAFTAR_ANDROID_RUN_ID must be set to a unique, filesystem-safe value for this collect/verify run.');
  process.exit(1);
}
const canonicalRunId = runId.toLowerCase();
const releaseRoot = join(root, 'android-release');
mkdirSync(releaseRoot, { recursive: true });
const outDir = join(releaseRoot, canonicalRunId);
try {
  mkdirSync(outDir);
} catch (error) {
  if (error.code === 'EEXIST') {
    console.error('This Android run ID already has an output directory. Use a new unique DAFTAR_ANDROID_RUN_ID; existing files were not changed.');
    process.exit(1);
  }
  throw error;
}
const target = join(outDir, name);
copyFileSync(source, target);
const sha256 = createHash('sha256').update(readFileSync(target)).digest('hex');
writeFileSync(join(outDir, name.replace(/\.apk$/, '.sha256')), sha256 + '  ' + name + '\n');

console.log('APK      ' + target);
console.log('from     ' + source);
console.log('size     ' + (statSync(target).size / 1024 / 1024).toFixed(1) + ' MB');
console.log('SHA-256  ' + sha256);
console.log('signing  ' + (profile === 'debug' ? 'debug profile' : 'production key configured; APK remains UNVERIFIED until certificate fingerprint verification'));
