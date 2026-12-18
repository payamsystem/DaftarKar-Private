import { randomBytes } from 'node:crypto';
import { cpus, totalmem } from 'node:os';
import { appendFile, writeFile } from 'node:fs/promises';
import { argon2idAsync } from '@noble/hashes/argon2.js';

const profiles = [
  { name: 'OWASP baseline', memoryKiB: 19_456, iterations: 2, parallelism: 1 },
  { name: 'OWASP low-memory alternative', memoryKiB: 12_288, iterations: 3, parallelism: 1 },
  { name: 'OWASP higher-memory alternative', memoryKiB: 47_104, iterations: 1, parallelism: 1 },
];
const samplesPerProfile = 3;
const password = new TextEncoder().encode('DaftarKar KDF benchmark only - not a user secret');
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const results = [];

for (const profile of profiles) {
  const samplesMs = [];
  for (let sample = 0; sample < samplesPerProfile; sample += 1) {
    global.gc?.();
    const salt = randomBytes(16);
    const started = performance.now();
    const derived = await argon2idAsync(password, salt, {
      m: profile.memoryKiB,
      t: profile.iterations,
      p: profile.parallelism,
      dkLen: 32,
      version: 0x13,
      maxmem: 128 * 1024 * 1024,
      asyncTick: 10,
    });
    samplesMs.push(Number((performance.now() - started).toFixed(1)));
    derived.fill(0);
    salt.fill(0);
  }
  results.push({ ...profile, samplesMs, medianMs: median(samplesMs) });
}

password.fill(0);
const report = {
  package: '@noble/hashes',
  packageVersion: '2.5.0',
  algorithm: 'Argon2id v1.3',
  runtime: process.version,
  platform: process.platform,
  arch: process.arch,
  cpuModel: cpus()[0]?.model ?? 'unknown',
  logicalCpus: cpus().length,
  totalMemoryBytes: totalmem(),
  peakRssKiB: process.resourceUsage().maxRSS,
  samplesPerProfile,
  results,
  limitations: [
    'GitHub-hosted runner benchmark only; not a substitute for minimum Android/iOS device measurements.',
    'The benchmark uses a dummy passphrase and random per-sample salts.',
    'No application backup data is read, written, or encrypted.',
  ],
};

const json = JSON.stringify(report, null, 2);
const output = process.env.BENCHMARK_OUTPUT;
if (output) await writeFile(output, json + '\n');
const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) {
  const rows = results.map((r) =>
    '| ' + r.name + ' | ' + r.memoryKiB + ' KiB | ' + r.iterations + ' | ' + r.parallelism + ' | ' + r.samplesMs.join(', ') + ' | ' + r.medianMs + ' |',
  ).join('\n');
  await appendFile(summary, [
    '## Argon2id benchmark (GitHub-hosted runner)',
    '',
    'Runtime: ' + process.version + '; CPU: ' + report.cpuModel + '; logical CPUs: ' + report.logicalCpus + '; peak RSS: ' + report.peakRssKiB + ' KiB.',
    '',
    '| Profile | Memory | t | p | Samples (ms) | Median (ms) |',
    '|---|---:|---:|---:|---:|---:|',
    rows,
    '',
    'This result is not a substitute for testing the lowest supported Android/iOS devices.',
  ].join('\n') + '\n');
}
process.stdout.write(json + '\n');
