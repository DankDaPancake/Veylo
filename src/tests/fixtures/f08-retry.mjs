const date = (iso) => new Date(iso);

export const failure = {
  id: "attempt-failed",
  orderId: "order-retry",
  shiftId: "shift-first",
  stopId: "stop-first",
  riderId: "rider-a",
  riderName: "Rider A",
  state: "FAILED",
  startedAt: date("2026-12-21T02:00:00Z"),
  finishedAt: date("2026-12-21T02:20:00Z"),
  failureReason: "UNREACHABLE",
  resolution: { decision: "REDISPATCH", decidedAt: date("2026-12-21T03:00:00Z") },
};

export const retry = {
  id: "attempt-success",
  orderId: "order-retry",
  shiftId: "shift-retry",
  stopId: "stop-retry",
  riderId: "rider-b",
  riderName: "Rider B",
  state: "SUCCESSFUL",
  startedAt: date("2026-12-22T07:00:00Z"),
  finishedAt: date("2026-12-22T07:10:00Z"),
  failureReason: null,
  resolution: null,
};

export const firstShift = {
  id: failure.shiftId,
  riderName: failure.riderName,
  startsAt: date("2026-12-21T01:00:00Z"),
  endsAt: date("2026-12-21T12:00:00Z"),
  stops: [{
    id: failure.stopId,
    releasedAt: date("2026-12-21T03:00:00Z"),
    attempts: [failure],
  }],
};

export const observedAt = date("2026-12-24T00:00:00Z");