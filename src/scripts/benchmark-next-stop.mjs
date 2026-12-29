import os from 'node:os';
import { performance } from 'node:perf_hooks';
import { rankNextStops } from '../lib/rider/recommendation.ts';
import { candidates, expectedIds, expectedReasonCode, reference, referenceTimeMs } from '../tests/fixtures/next-stop-100.mjs';

const result = rankNextStops(candidates, referenceTimeMs, reference);
if (JSON.stringify(result.ranked.map(({ stopId }) => stopId)) !== JSON.stringify(expectedIds) || result.reason?.code !== expectedReasonCode) {
  throw new Error('100 candidate independent oracle mismatch');
}
for (let i = 0; i < 100; i++) rankNextStops(candidates, referenceTimeMs, reference);
const samples = [];
for (let i = 0; i < 1000; i++) {
  const start = performance.now();
  rankNextStops(candidates, referenceTimeMs, reference);
  samples.push(performance.now() - start);
}
samples.sort((a, b) => a - b);
const percentile = (p) => samples[Math.ceil(p * samples.length) - 1];
const cpus = os.cpus();
console.log(JSON.stringify({ command: 'node scripts/benchmark-next-stop.mjs', fixture: '100 synthetic candidates; reference 2026-12-01T10:00:00+07:00', warmups: 100, samples: samples.length, p50Ms: percentile(0.5), p95Ms: percentile(0.95), maxMs: samples.at(-1), node: process.version, platform: `${os.platform()} ${os.release()}`, arch: os.arch(), cpu: cpus[0]?.model ?? 'unknown', logicalCpus: cpus.length, totalMemoryBytes: os.totalmem() }, null, 2));
if (percentile(0.95) > 500) process.exitCode = 1;
