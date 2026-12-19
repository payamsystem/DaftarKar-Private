import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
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

const runId = process.env.DAFTAR_ANDROID_RUN_ID;
if (!runId || runId === '.' || runId === '..' || !/^[A-Za-z0-9._-]{1,100}$/.test(runId)) {
  fail('DAFTAR_ANDROID_RUN_ID must match the unique value used by the collector.');
}
const apkDir = join('android-release', runId.toLowerCase());
if (!existsSync(apkDir)) fail('Run-specific Android output directory is missing.');
const apks = readdirSync(apkDir).filter((file) => file.endsWith('.apk'));
if (apks.length !== 1) fail('Expected exactly one collected APK; found ' + apks.length + '.');
const apk = join(apkDir, apks[0]);
if (mode === 'test' && !apk.endsWith('-debug.apk')) {
  fail('Test mode must produce a clearly marked Debug APK.');
}
if (mode === 'market' && !apk.endsWith('-unverified.apk')) {
  fail('Market mode must validate an explicitly unverified Release APK before assigning a production filename.');
}

const sdkRoot = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
if (!sdkRoot) fail('ANDROID_HOME or ANDROID_SDK_ROOT must point to the Android SDK.');
const buildToolsRoot = join(sdkRoot, 'build-tools');
let buildToolsDir;
try {
  buildToolsDir = readdirSync(buildToolsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(buildToolsRoot, entry.name, 'lib', 'apksigner.jar')))
    .map((entry) => join(buildToolsRoot, entry.name))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
} catch {
  fail('Android SDK Build-Tools with apksigner.jar could not be located.');
}
if (!buildToolsDir) fail('Android SDK Build-Tools with apksigner.jar could not be located.');
const aaptPath = join(buildToolsDir, process.platform === 'win32' ? 'aapt.exe' : 'aapt');
const apksignerJar = join(buildToolsDir, 'lib', 'apksigner.jar');
const javaExecutable = process.env.JAVA_HOME
  ? join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
  : 'java';
function runApksigner(args) {
  return execFileSync(javaExecutable, ['-jar', apksignerJar, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

let metadata;
try {
  metadata = execFileSync(aaptPath, ['dump', 'badging', apk], { encoding: 'utf8' });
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

let permissionMetadata;
try {
  permissionMetadata = execFileSync(aaptPath, ['dump', 'permissions', apk], { encoding: 'utf8' });
} catch {
  fail('aapt could not read the merged APK permission inventory.');
}
const requestedPermissions = [...permissionMetadata.matchAll(/^\\s*uses-permission(?:-sdk-\\d+)?:\\s+name='([^']+)'/gm)]
  .map((match) => match[1])
  .sort();
const expectedPermissions = ['android.permission.POST_NOTIFICATIONS'];
if (JSON.stringify(requestedPermissions) !== JSON.stringify(expectedPermissions)) {
  fail(
    'APK permission inventory does not match the approved local-first allowlist. Expected ' +
    JSON.stringify(expectedPermissions) + '; found ' + JSON.stringify(requestedPermissions) + '.'
  );
}

try {
  runApksigner(['verify', '--verbose', apk]);
} catch {
  fail('APK signature verification failed.');
}
let certificateOutput;
try {
  certificateOutput = runApksigner(['verify', '--print-certs', apk]);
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
  writeFileSync(join(apkDir, 'APK-CERTIFICATE-SHA256.txt'), certificateDigest + '\n', { flag: 'wx' });
  const finalName = 'Daftar-' + expectedVersion + '-android.apk';
  const finalPath = join(apkDir, finalName);
  if (readdirSync(apkDir).includes(finalName)) fail('A production-named APK already exists in this run directory.');
  const finalChecksumPath = join(apkDir, finalName.replace(/\.apk$/, '.sha256'));
  const tempApkPath = finalPath + '.tmp';
  const tempChecksumPath = finalChecksumPath + '.tmp';
  const finalDigest = createHash('sha256').update(readFileSync(apk)).digest('hex');
  try {
    writeFileSync(tempChecksumPath, finalDigest + '  ' + finalName + '\n', { flag: 'wx' });
    renameSync(apk, tempApkPath);
    renameSync(tempApkPath, finalPath);
    renameSync(tempChecksumPath, finalChecksumPath);
    rmSync(join(apkDir, basename(apk).replace(/\.apk$/, '.sha256')), { force: true });
    writeFileSync(join(apkDir, '.verified'), 'verified\n', { flag: 'wx' });
  } catch (error) {
    rmSync(tempApkPath, { force: true });
    rmSync(tempChecksumPath, { force: true });
    fail('Could not complete the atomic APK/checksum promotion: ' + error.message);
  }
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
  '- Requested permissions: ' + requestedPermissions.join(', '),
  '- Certificate SHA-256: ' + certificateDigest,
  mode === 'market'
    ? '- Status: production-signing checks passed; manual device QA is still required. No marketplace upload was performed.'
    : '- Status: TEST ONLY — do not upload this Debug APK to a marketplace.',
].join('\n') + '\n';

console.log(summary);

