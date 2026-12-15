import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, join } from 'node:path';

function fail(message) {
  console.error('::error::' + message);
  process.exit(1);
}

const mode = process.env.DAFTAR_ANDROID_MODE;
if (mode !== 'test' && mode !== 'market') fail('DAFTAR_ANDROID_MODE must be test or market.');

const androidConfig = JSON.parse(readFileSync('src-tauri/tauri.android.conf.json', 'utf8'));
const expectedPackage = androidConfig.identifier;
const expectedVersion = androidConfig.version;
const propertiesPath = join('src-tauri', 'gen', 'android', 'app', 'tauri.properties');
let properties;
try {
  properties = readFileSync(propertiesPath, 'utf8');
} catch {
  fail('Generated Android tauri.properties is missing; versionCode cannot be verified.');
}
const versionCodeMatch = /^tauri\.android\.versionCode\s*=\s*(\d+)\s*$/m.exec(properties);
if (!versionCodeMatch) fail('Generated Android versionCode is missing from tauri.properties.');
const expectedVersionCode = Number(versionCodeMatch[1]);
if (!Number.isSafeInteger(expectedVersionCode) || expectedVersionCode <= 1) {
  fail('Generated Android versionCode is invalid or still using the fallback value.');
}

const apkDir = 'android-release';
const apks = readdirSync(apkDir).filter((file) => file.endsWith('.apk'));
if (apks.length !== 1) fail('Expected exactly one collected APK; found ' + apks.length + '.');
const apk = join(apkDir, apks[0]);
if (mode === 'test' && !apk.endsWith('-debug.apk')) {
  fail('Test mode must produce a clearly marked Debug APK.');
}
if (mode === 'market' && !apk.endsWith('-unverified.apk')) {
  fail('Market mode must validate an explicitly unverified Release APK before assigning a production filename.');
}

let metadata;
try {
  metadata = execFileSync('aapt', ['dump', 'badging', apk], { encoding: 'utf8' });
} catch {
  fail('aapt could not read APK metadata.');
}
const packageLine = metadata.split(/\r?\n/).find((line) => line.startsWith('package:'));
if (!packageLine) fail('APK package metadata is missing.');
const packageName = /name='([^']+)'/.exec(packageLine)?.[1];
const versionCode = Number(/versionCode='(\d+)'/.exec(packageLine)?.[1]);
const versionName = /versionName='([^']+)'/.exec(packageLine)?.[1];
if (packageName !== expectedPackage) fail('Unexpected Android application ID.');
if (versionName !== expectedVersion) fail('APK versionName does not match tauri.android.conf.json.');
if (versionCode !== expectedVersionCode) {
  fail('APK versionCode does not match generated tauri.properties (APK=' + versionCode + ', expected=' + expectedVersionCode + ').');
}

try {
  execFileSync('apksigner', ['verify', '--verbose', apk], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
} catch {
  fail('APK signature verification failed.');
}
let certificateOutput;
try {
  certificateOutput = execFileSync('apksigner', ['verify', '--print-certs', apk], { encoding: 'utf8' });
} catch {
  fail('Could not read APK signing certificate.');
}
const certificateMatch = /certificate SHA-256 digest:\s*([0-9a-fA-F:]+)/i.exec(certificateOutput);
const certificateDigest = certificateMatch?.[1].replace(/:/g, '').toUpperCase();
if (!certificateDigest) fail('APK signing certificate SHA-256 digest is missing.');

if (mode === 'market') {
  const expectedDigest = (process.env.ANDROID_SIGNING_CERT_SHA256 ?? '').replace(/[\s:]/g, '').toUpperCase();
  if (!/^[0-9A-F]{64}$/.test(expectedDigest)) {
    fail('ANDROID_SIGNING_CERT_SHA256 is required for market mode and must be a 64-character SHA-256 fingerprint.');
  }
  if (certificateDigest !== expectedDigest) {
    fail('APK signing certificate fingerprint does not match ANDROID_SIGNING_CERT_SHA256.');
  }
  const finalName = 'Daftar-' + expectedVersion + '-android.apk';
  const finalPath = join(apkDir, finalName);
  if (readdirSync(apkDir).includes(finalName)) fail('A production-named APK already exists; clean the output directory before verification.');
  const unverifiedChecksum = join(apkDir, basename(apk).replace(/\.apk$/, '.sha256'));
  renameSync(apk, finalPath);
  if (readdirSync(apkDir).includes(basename(unverifiedChecksum))) rmSync(unverifiedChecksum);
  const finalDigest = createHash('sha256').update(readFileSync(finalPath)).digest('hex');
  writeFileSync(join(apkDir, finalName.replace(/\.apk$/, '.sha256')), finalDigest + '  ' + finalName + '\n');
  process.env.DAFTAR_VERIFIED_APK_NAME = finalName;
}

const safePackageName = String(packageName).replace(/[\r\n]/g, ' ');
const safeVersionName = String(versionName).replace(/[\r\n]/g, ' ');
const summary = [
  '## Android package verification',
  '- Mode: ' + mode,
  '- APK: ' + (process.env.DAFTAR_VERIFIED_APK_NAME ?? basename(apk)),
  '- Application ID: ' + safePackageName,
  '- Version: ' + safeVersionName,
  '- versionCode: ' + versionCode,
  '- Certificate SHA-256: ' + certificateDigest,
  mode === 'market'
    ? '- Status: production-signing checks passed; manual device QA is still required. No marketplace upload was performed.'
    : '- Status: TEST ONLY — do not upload this Debug APK to a marketplace.',
].join('\n') + '\n';

console.log(summary);

