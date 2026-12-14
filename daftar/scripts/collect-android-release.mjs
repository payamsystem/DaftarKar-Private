/**
 * Copies the APK built by npm run android:build into daftar/android-release/ and writes its SHA-256.
 *
 *   node scripts/collect-android-release.mjs            release profile
 *   node scripts/collect-android-release.mjs --debug    debug profile
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
    storeFile: process.env.ANDROID_KEYSTORE_FILE,
    storePassword: process.env.ANDROID_KEYSTORE_PASSWORD,
    keyAlias: process.env.ANDROID_KEY_ALIAS,
    keyPassword: process.env.ANDROID_KEY_PASSWORD,
  };
  const envHasAny = Object.values(envSigning).some(Boolean);
  if (envHasAny) {
    const missing = Object.entries(envSigning).filter(([, value]) => !value).map(([key]) => key);
    if (missing.length) {
      throw new Error('Android signing environment is incomplete; missing: ' + missing.join(', '));
    }
    const storeFile = resolve(envSigning.storeFile);
    if (!existsSync(storeFile)) throw new Error('Configured release keystore does not exist: ' + storeFile);
    return { configured: true, storeFile };
  }

  const propertiesPath = join(androidProject, 'keystore.properties');
  if (!existsSync(propertiesPath)) return { configured: false };
  const properties = Object.fromEntries(
    readFileSync(propertiesPath, 'utf8')
      .split(/\\r?\\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#') && !line.startsWith('!'))
      .map((line) => {
        const separator = line.indexOf('=');
        return separator < 0 ? [line, ''] : [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
      }),
  );
  const required = ['storeFile', 'storePassword', 'keyAlias', 'keyPassword'];
  const missing = required.filter((key) => !properties[key]);
  if (missing.length) {
    throw new Error('keystore.properties exists but is incomplete; missing: ' + missing.join(', '));
  }
  const storeFile = resolve(androidProject, properties.storeFile);
  if (!existsSync(storeFile)) throw new Error('Configured release keystore does not exist: ' + storeFile);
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
const signing = readReleaseSigning();
const suffix = profile === 'debug' ? '-debug' : signing.configured ? '' : '-test-signed';
const name = 'Daftar-' + version + '-android' + suffix + '.apk';
const outDir = join(root, 'android-release');
mkdirSync(outDir, { recursive: true });
const target = join(outDir, name);
copyFileSync(source, target);
const sha256 = createHash('sha256').update(readFileSync(target)).digest('hex');
writeFileSync(join(outDir, name.replace(/\.apk$/, '.sha256')), sha256 + '  ' + name + '\n');

console.log('APK      ' + target);
console.log('from     ' + source);
console.log('size     ' + (statSync(target).size / 1024 / 1024).toFixed(1) + ' MB');
console.log('SHA-256  ' + sha256);
console.log('signing  ' + (profile === 'debug' ? 'debug profile' : signing.configured ? 'production keystore configured (certificate verification remains mandatory)' : 'debug key — TEST ONLY, NOT FOR PUBLISHING'));
