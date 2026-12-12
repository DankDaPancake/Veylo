import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const fixturePath = new URL("../../docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json", import.meta.url);
const data = JSON.parse(await readFile(fixturePath, "utf8"));
const byId = (records) => new Map(records.map((row) => [row.id, row]));
const hasValidUtcTime = (value) =>
  typeof value === "string" && value.endsWith("Z") && Number.isFinite(Date.parse(value));
const inWindow = (time, { fromInclusive, toExclusive }) =>
  hasValidUtcTime(time) && Date.parse(time) >= Date.parse(fromInclusive)
    && Date.parse(time) < Date.parse(toExclusive);

function summarizeWindow(observations, window, { shiftId, riderId } = {}) {
  const distinct = [...byId(observations).values()];
  const firstStarts = new Map();
  for (const attempt of distinct) {
    if (!attempt.orderId || !hasValidUtcTime(attempt.startedAt)) continue;
    const first = firstStarts.get(attempt.orderId);
    if (!first || Date.parse(attempt.startedAt) < Date.parse(first.startedAt)) {
      firstStarts.set(attempt.orderId, attempt);
    }
  }
  const matchesScope = (attempt) =>
    (shiftId === undefined || attempt.shiftId === shiftId)
    && (riderId === undefined || attempt.riderId === riderId);
  const cohort = [...firstStarts.values()].filter((attempt) =>
    matchesScope(attempt) && inWindow(attempt.startedAt, window));
  const deliveredByCutoff = new Set(distinct.filter(({ state, finishedAt }) =>
    state === "SUCCESSFUL" && hasValidUtcTime(finishedAt)
      && Date.parse(finishedAt) < Date.parse(window.toExclusive)).map(({ orderId }) => orderId));
  const deliveredOrders = cohort.filter(({ orderId }) => deliveredByCutoff.has(orderId)).length;
  const outcomes = distinct.filter((attempt) =>
    matchesScope(attempt) && inWindow(attempt.finishedAt, window)
      && ["SUCCESSFUL", "FAILED"].includes(attempt.state));
  const successful = outcomes.filter(({ state }) => state === "SUCCESSFUL").length;
  const failed = outcomes.length - successful;
  const durations = outcomes
    .filter(({ startedAt, finishedAt }) => hasValidUtcTime(startedAt) && Date.parse(startedAt) <= Date.parse(finishedAt))
    .map(({ startedAt, finishedAt }) => (Date.parse(finishedAt) - Date.parse(startedAt)) / 60_000);
  return {
    orders: cohort.length,
    deliveredOrders,
    orderSuccessRate: cohort.length ? deliveredOrders / cohort.length : null,
    attempts: outcomes.length,
    successful,
    failed,
    attemptSuccessRate: outcomes.length ? successful / outcomes.length : null,
    averageDurationMinutes: durations.length
      ? durations.reduce((sum, item) => sum + item, 0) / durations.length
      : null,
  };
}

test("BOOYAH-47 fixture keys are versioned, unique and synthetic", () => {
  assert.equal(data.contractVersion, "0.1.1");
  assert.equal(data.baselineSha, "00556691af0f452676cb9c3e1e127d00807b80d1");
  const collections = [
    data.hubs, data.users, data.notes, data.preparations, data.publishedGuides, data.auditEvents,
    data.reporting.orders, data.reporting.shifts, data.reporting.stops,
    data.reporting.attempts, data.reporting.proofs, data.reporting.legacyProjection,
    [data.stopTransfer.order, ...data.stopTransfer.stops],
  ];
  for (const records of collections) {
    assert.ok(records.length > 0);
    assert.equal(byId(records).size, records.length);
    assert.ok(records.every(({ id }) => /^pa5-[a-z0-9-]+$/.test(id)));
  }
  assert.deepEqual(new Set(data.users.map(({ role }) => role)), new Set(["ADMIN", "DISPATCHER", "RIDER"]));
  const hubs = byId(data.hubs);
  for (const person of data.users) {
    assert.ok(person.hubId === null || hubs.has(person.hubId), person.id);
  }
});

test("BOOYAH-47 guide policy examples preserve hub, activity and publication boundaries", () => {
  const users = byId(data.users);
  const hubs = byId(data.hubs);
  assert.equal(data.guideReads.length, 5);
  for (const example of data.guideReads) {
    const actor = users.get(example.actorId);
    assert.ok(actor && hubs.has(example.hubId));
    const canRead = actor.isActive && actor.role === "RIDER"
      && actor.hubId === example.hubId && example.publication === "published";
    assert.equal(example.expectedAccess, canRead ? "allow" : "deny", example.case);
  }
  for (const example of data.staffAdministration) {
    const actor = users.get(example.actorId);
    assert.ok(actor && hubs.has(example.targetHubId));
    const canManage = actor.isActive && actor.role === "ADMIN";
    assert.equal(example.expectedAccess, canManage ? "allow" : "deny", example.case);
  }
  assert.deepEqual(new Set(data.staffAdministration.map(({ expectedAccess }) => expectedAccess)), new Set(["allow", "deny"]));
  const inactiveAdminCase = data.staffAdministration.find(({ actorId }) =>
    users.get(actorId)?.role === "ADMIN" && !users.get(actorId).isActive);
  assert.equal(inactiveAdminCase?.expectedAccess, "deny");
  for (const example of data.dispatcherOperations) {
    const actor = users.get(example.actorId);
    assert.ok(actor && hubs.has(example.targetHubId));
    const canDispatch = actor.isActive && actor.role === "DISPATCHER" && actor.hubId === example.targetHubId;
    assert.equal(example.expectedAccess, canDispatch ? "allow" : "deny", example.case);
  }
  for (const [role, outcome] of [["ADMIN", "deny"], ["DISPATCHER", "allow"]]) {
    const example = data.dispatcherOperations.find(({ actorId }) =>
      users.get(actorId)?.role === role && users.get(actorId).isActive);
    assert.equal(example?.expectedAccess, outcome);
  }
});

test("BOOYAH-47 preparation outcomes retain source facts and keep publication separate", () => {
  const notes = byId(data.notes);
  const users = byId(data.users);
  assert.deepEqual(data.preparations.map(({ outcome }) => outcome), ["success", "missing-fact", "timeout"]);
  for (const note of data.notes) {
    const author = users.get(note.authorId);
    assert.equal(author.role, "RIDER");
    assert.equal(author.hubId, note.hubId);
    assert.ok(note.rawText.length > 0 && note.addressKey.length > 0);
  }
  for (const example of data.preparations) {
    const source = notes.get(example.noteId);
    assert.ok(source);
    assert.equal(example.expected.rawNoteRetained, true);
    assert.equal(example.expected.publicationChanged, false);
    if (example.outcome === "timeout") {
      assert.equal(example.draft, null);
      assert.equal(example.expected.manualFallback, true);
      continue;
    }
    assert.equal(example.expected.manualFallback, false);
    assert.equal(example.draft.visibility, "dispatcher-review");
    assert.ok(example.draft.facts.length > 0);
    for (const fact of example.draft.facts) {
      assert.ok(source.rawText.includes(fact.sourceExcerpt), fact.field);
    }
    assert.equal(example.draft.uncertainty.length > 0, example.outcome === "missing-fact");
  }

  const { draft, decision, before, expected } = data.rejectedDraft;
  const source = notes.get(draft.noteId);
  const reviewer = users.get(decision.reviewerId);
  const published = byId(data.publishedGuides).get(before.publishedGuideId);
  assert.match(draft.id, /^pa5-[a-z0-9-]+$/);
  assert.ok(Number.isInteger(draft.revision) && draft.revision > 0);
  assert.equal(draft.hubId, source.hubId);
  assert.equal(draft.hubId, reviewer.hubId);
  assert.equal(reviewer.role, "DISPATCHER");
  assert.equal(reviewer.isActive, true);
  assert.equal(decision.draftId, draft.id);
  assert.equal(decision.draftRevision, draft.revision);
  assert.equal(decision.outcome, "rejected");
  assert.ok(decision.reason.trim() && hasValidUtcTime(decision.decidedAt));
  assert.equal(published.hubId, source.hubId);
  assert.equal(published.addressKey, source.addressKey);
  assert.deepEqual(before, {
    rawNoteId: source.id,
    rawText: source.rawText,
    publishedGuideId: published.id,
    publishedGuideVersion: published.version,
  });
  assert.deepEqual(expected.retained, before);
  assert.equal(expected.draftVisibility, "dispatcher-review");
  const riderRead = data.guideReads.find(({ draftId }) => draftId === draft.id);
  assert.equal(riderRead?.publication, "rejected");
  const rider = users.get(riderRead.actorId);
  assert.equal(rider.role, "RIDER");
  assert.equal(rider.isActive, true);
  assert.equal(rider.hubId, draft.hubId);
  assert.equal(riderRead.hubId, draft.hubId);
  assert.equal(riderRead.expectedAccess, "deny");
});

test("BOOYAH-47 audit examples identify the actor, action, resource and UTC instant", () => {
  const users = byId(data.users);
  assert.deepEqual(data.auditEvents.map(({ action }) => action), ["guide-publication", "shift-reassignment", "attempt-recorded"]);
  const attempts = byId(data.reporting.attempts);
  const { order, stops } = data.stopTransfer;
  const guides = byId(data.publishedGuides);
  const sources = [guides, byId(stops), attempts];
  data.auditEvents.forEach((event, index) => {
    const actor = users.get(event.actorId);
    assert.equal(actor.hubId, event.hubId);
    assert.equal(actor.role, index === 2 ? "RIDER" : "DISPATCHER");
    assert.ok(sources[index].has(event.resourceId), event.resourceId);
    assert.ok(hasValidUtcTime(event.occurredAt));
  });
  const publication = data.auditEvents[0];
  const guide = guides.get(publication.resourceId);
  const note = byId(data.notes).get(guide.sourceNoteId);
  assert.equal(guide.hubId, publication.hubId);
  assert.equal(guide.hubId, note.hubId);
  assert.equal(guide.addressKey, note.addressKey);
  const attemptEvent = data.auditEvents[2];
  const recordedAttempt = attempts.get(attemptEvent.resourceId);
  assert.equal(attemptEvent.actorId, recordedAttempt.riderId);
  assert.equal(attemptEvent.occurredAt, recordedAttempt.finishedAt);

  const transfer = data.auditEvents[1];
  const [source, destination] = stops;
  const shifts = byId(data.reporting.shifts);
  assert.equal(order.status, "NEW");
  assert.equal(order.hubId, transfer.hubId);
  assert.equal(source.orderId, order.id);
  assert.equal(destination.orderId, order.id);
  assert.notEqual(source.shiftId, destination.shiftId);
  for (const stop of stops) {
    const shift = shifts.get(stop.shiftId);
    assert.equal(shift.hubId, order.hubId);
    assert.equal(shift.state, "PUBLISHED");
  }
  assert.equal(source.releasedAt, transfer.occurredAt);
  assert.equal(destination.releasedAt, null);
  assert.equal(transfer.resourceId, destination.id);
  assert.ok(data.reporting.orders.every(({ id }) => id !== order.id));
  assert.ok(data.reporting.attempts.every(({ orderId }) => orderId !== order.id));
});

test("BOOYAH-47 counts one Order and two distinct attempts across shifts, including replay", () => {
  const { orders, attempts, shifts, stops, redispatch, proofs, fullWindow, beforeRetryWindow, expected } = data.reporting;
  const ordersById = byId(orders);
  const shiftsById = byId(shifts);
  const stopsById = byId(stops);
  const proofsById = byId(proofs);
  const users = byId(data.users);
  assert.equal(orders.length, 1);
  assert.equal(orders[0].status, "DELIVERED");
  assert.equal(attempts.length, 2);
  assert.equal(new Set(attempts.map(({ shiftId }) => shiftId)).size, 2);
  assert.equal(new Set(attempts.map(({ riderId }) => riderId)).size, 2);

  for (const attempt of attempts) {
    const stop = stopsById.get(attempt.stopId);
    const shift = shiftsById.get(stop.shiftId);
    const order = ordersById.get(stop.orderId);
    assert.equal(stop.shiftId, attempt.shiftId);
    assert.equal(stop.orderId, attempt.orderId);
    assert.equal(shift.hubId, order.hubId);
    assert.equal(shift.riderId, attempt.riderId);
    const rider = users.get(shift.riderId);
    assert.equal(rider.hubId, shift.hubId);
    assert.equal(rider.role, "RIDER");
    assert.equal(rider.isActive, true);
    assert.ok(hasValidUtcTime(attempt.startedAt) && hasValidUtcTime(attempt.arrivedAt) && hasValidUtcTime(attempt.finishedAt));
    assert.ok(Date.parse(attempt.startedAt) >= Date.parse(shift.startsAt));
    assert.ok(Date.parse(attempt.finishedAt) <= Date.parse(shift.endsAt));
    assert.ok(Date.parse(attempt.arrivedAt) >= Date.parse(attempt.startedAt));
    assert.ok(Date.parse(attempt.finishedAt) >= Date.parse(attempt.arrivedAt));
    if (attempt.state === "SUCCESSFUL") {
      const proof = proofsById.get(attempt.proofId);
      assert.equal(proof.attemptId, attempt.id);
      assert.equal(proof.mediaType, "image/png");
    } else {
      assert.equal(attempt.proofId, null);
    }
  }
  const first = stopsById.get(attempts[0].stopId);
  assert.ok(hasValidUtcTime(first.releasedAt));
  assert.equal(stopsById.get(attempts[1].stopId).releasedAt, null);
  assert.ok(Date.parse(first.releasedAt) >= Date.parse(attempts[0].finishedAt));
  assert.ok(Date.parse(first.releasedAt) < Date.parse(attempts[1].startedAt));
  assert.deepEqual(redispatch, {
    attemptId: attempts[0].id,
    destinationStopId: attempts[1].stopId,
    decision: "REDISPATCH",
    decidedAt: first.releasedAt,
  });

  assert.equal(attempts[0].failureReason, "UNREACHABLE");
  assert.deepEqual(summarizeWindow(attempts, fullWindow), expected.fullWindow);
  assert.deepEqual(summarizeWindow([...attempts, ...attempts], fullWindow), expected.fullWindow);
  assert.deepEqual(summarizeWindow(attempts, beforeRetryWindow), expected.beforeRetryWindow);
  assert.deepEqual(summarizeWindow(attempts, fullWindow, { shiftId: attempts[0].shiftId }), expected.firstShiftOnly);
  assert.deepEqual(summarizeWindow(attempts, fullWindow, { shiftId: attempts[1].shiftId }), expected.retryShiftOnly);
  assert.deepEqual(summarizeWindow(attempts, fullWindow, { riderId: attempts[0].riderId }), expected.firstShiftOnly);
  assert.deepEqual(summarizeWindow(attempts, fullWindow, { riderId: attempts[1].riderId }), expected.retryShiftOnly);
});

test("BOOYAH-47 empty scope and incomplete legacy observations retain unavailable values", () => {
  const { attempts, legacyProjection, fullWindow, emptyWindow, expected } = data.reporting;
  assert.deepEqual(summarizeWindow(attempts, emptyWindow), expected.emptyWindow);
  assert.equal(inWindow(fullWindow.fromInclusive, fullWindow), true);
  assert.equal(inWindow(fullWindow.toExclusive, fullWindow), false);
  assert.equal(legacyProjection.length, 1);
  const legacy = legacyProjection[0];
  assert.ok(hasValidUtcTime(legacy.startedAt));
  assert.equal(legacy.finishedAt, null);
  assert.equal(legacy.seedable, false);
  const legacySummary = summarizeWindow(legacyProjection, fullWindow);
  assert.equal(legacySummary.attempts > 0, legacy.expected.includedInOutcomeWindow);
  assert.equal(legacySummary.averageDurationMinutes !== null, legacy.expected.includedInDurationAverage);
});
