import test from 'node:test';
import assert from 'node:assert/strict';
import { rankNextStops } from '../lib/rider/recommendation.ts';
import { candidates as fixture, expectedIds, expectedReasonCode, reference, referenceTimeMs } from './fixtures/next-stop-100.mjs';

const c = (stopId, options = {}) => ({ stopId, sequence: 1, windowEndMs: null, priority: 'NORMAL', coordinates: null, ...options });
const rank = (rows, ref = null, time = 1000) => rankNextStops(rows, time, ref);
const ids = (result) => result.ranked.map((stop) => stop.stopId);

test('fixed 100 candidate oracle agrees on complete ranking and deciding reason', () => {
  const result = rankNextStops(fixture, referenceTimeMs, reference);
  assert.deepEqual(ids(result), expectedIds);
  assert.equal(result.suggestedStopId, 'stop-B0-00');
  assert.equal(result.reason.code, expectedReasonCode);
  assert.deepEqual(result.reason.missing, []);
});

test('window boundaries, known groups, priority and distance ordering', () => {
  const rows = [c('unknown', { priority: 'HIGH' }), c('overdue', { windowEndMs: 999 }), c('boundary', { windowEndMs: 1000 }), c('future', { windowEndMs: 2000 })];
  assert.deepEqual(ids(rank(rows)), ['boundary', 'future', 'overdue', 'unknown']);
  assert.equal(rank([c('a', { windowEndMs: 1000 }), c('b', { windowEndMs: 1000, priority: 'HIGH' })]).reason.code, 'PRIORITY');
  const ref = { source: 'HUB', coordinates: { latitude: 0, longitude: 0 } };
  assert.equal(rank([c('far', { coordinates: { latitude: 0, longitude: 0.002 } }), c('near', { coordinates: { latitude: 0, longitude: 0.001 } })], ref).reason.code, 'DISTANCE');
  assert.equal(rank([c('known', { coordinates: { latitude: 0, longitude: 0 } }), c('missing')], ref).reason.code, 'DISTANCE_AVAILABLE');
  assert.equal(rank([c('a', { sequence: 2 }), c('b', { sequence: 1 })]).reason.code, 'SEQUENCE');
  assert.equal(rank([c('stop-b', { sequence: 1 }), c('stop-a', { sequence: 1 })]).reason.code, 'STOP_ID');
  assert.equal(rank([c('overdue', { windowEndMs: 900 }), c('unknown')]).reason.code, 'WINDOW_GROUP');
  assert.equal(rank([c('late', { windowEndMs: 900 }), c('early', { windowEndMs: 800 })]).reason.code, 'WINDOW_END');
});

test('empty, sole, missing fields and invalid coordinates are explicit', () => {
  assert.deepEqual(rank([]), { ranked: [], suggestedStopId: null, reason: null, referenceSource: 'UNAVAILABLE' });
  const one = rank([c('only')]);
  assert.equal(one.reason.code, 'ONLY_ELIGIBLE');
  assert.deepEqual(one.reason.missing, ['WINDOW', 'DISTANCE']);
  const invalids = [
    { latitude: 0 }, { latitude: NaN, longitude: 0 }, { latitude: 91, longitude: 0 }, { latitude: 0, longitude: 181 },
  ];
  for (const coordinates of invalids) assert.equal(rank([c('x', { coordinates })], { source: 'HUB', coordinates: { latitude: 0, longitude: 0 } }).ranked[0].distanceMeters, null);
  assert.equal(rank([c('zero', { coordinates: { latitude: 0, longitude: 0 } })], { source: 'HUB', coordinates: { latitude: 0, longitude: 0 } }).ranked[0].distanceMeters, 0);
  const acrossDateLine = rank([c('across', { coordinates: { latitude: 0, longitude: -179 } }), c('sameSide', { coordinates: { latitude: 0, longitude: 176 } })], { source: 'HUB', coordinates: { latitude: 0, longitude: 179 } });
  assert.deepEqual(ids(acrossDateLine), ['across', 'sameSide']);
  assert.ok(Math.abs(acrossDateLine.ranked[0].distanceMeters - 2 * Math.PI / 180 * 6_371_000) < 0.001);
  assert.equal(rank([c('pole', { coordinates: { latitude: 90, longitude: 180 } })], { source: 'HUB', coordinates: { latitude: -90, longitude: -180 } }).ranked[0].distanceMeters, Math.PI * 6_371_000);
});

test('contract rejects invalid identity/order/time and does not mutate input', () => {
  for (const [rows, time] of [[[], NaN], [[c('')], 1], [[c('a'), c('a')], 1], [[c('a', { sequence: 0 })], 1]]) assert.throws(() => rank(rows, null, time), TypeError);
  const original = [c('b', { sequence: 2 }), c('a', { sequence: 1 })];
  const snapshot = structuredClone(original);
  const first = rank(original);
  assert.deepEqual(original, snapshot);
  assert.deepEqual(rank([...original].reverse()), first);
});
