export const referenceTimeMs = Date.parse('2026-12-01T10:00:00+07:00');
export const reference = { source: 'COMPLETED_ATTEMPT', coordinates: { latitude: 0, longitude: 0 } };
const sequences = [9, 7, 6, 6, 1, 8, 5, 4, 4, 2];
const withinKnown = ['00', '02', '03', '01', '04', '05', '07', '08', '06', '09'];
const unknownHigh = ['8-00', '9-00', '8-02', '8-03', '8-01', '9-02', '9-03', '9-01', '8-04', '9-04'];
const unknownNormal = ['8-05', '9-05', '8-07', '8-08', '8-06', '9-07', '9-08', '9-06', '8-09', '9-09'];
const longitude = [0.001, 0.002, 0.002, 0.002, null];
const blocks = Array.from({ length: 10 }, (_, block) => Array.from({ length: 10 }, (_, suffix) => {
  const window = block < 4 ? 10 * 60 + block * 15 : block < 8 ? 8 * 60 + (block - 4) * 15 : null;
  return {
    stopId: `stop-B${block}-${String(suffix).padStart(2, '0')}`,
    sequence: sequences[suffix] + block * 10,
    windowEndMs: window === null ? null : Date.parse(`2026-12-01T${String(Math.floor(window / 60)).padStart(2, '0')}:${String(window % 60).padStart(2, '0')}:00+07:00`),
    priority: suffix < 5 ? 'HIGH' : 'NORMAL',
    coordinates: longitude[suffix % 5] === null ? null : { latitude: 0, longitude: longitude[suffix % 5] },
  };
}));
const orderedIds = [];
for (let block = 0; block < 8; block++) for (const suffix of withinKnown) orderedIds.push(`stop-B${block}-${suffix}`);
for (const suffix of [...unknownHigh, ...unknownNormal]) orderedIds.push(`stop-B${suffix}`);
// Deterministic shuffle keeps the oracle independent of input order.
export const candidates = blocks.flat().sort((a, b) => ((parseInt(a.stopId.replace(/\D/g, ''), 10) * 37) % 101) - ((parseInt(b.stopId.replace(/\D/g, ''), 10) * 37) % 101));
export const expectedIds = orderedIds;
export const expectedReasonCode = 'DISTANCE';
