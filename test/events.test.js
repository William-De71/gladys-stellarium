import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectEvents, TRIGGERS, ANY } from '../src/events.js';
import { DIRECT_SCRIPT_ID } from '../src/stellarium.js';

const reading = (overrides = {}) => ({ online: true, selected: '', script: '', ...overrides });
const keys = (result) => result.events.map((event) => event.key);

test('the first reading is the baseline: nothing fires', () => {
  const result = detectEvents(null, reading({ selected: 'Mars', script: 'a.ssc' }), { now: 5 });
  assert.deepEqual(result.events, []);
  assert.deepEqual(result.snapshot, {
    online: true,
    selected: 'Mars',
    script: 'a.ssc',
    scriptSince: 5,
  });
});

test('online / offline: one event per transition; the rest is kept while offline', () => {
  const first = detectEvents(null, reading({ selected: 'Mars' })).snapshot;
  const down = detectEvents(first, { online: false });
  assert.deepEqual(down.events, [{ key: TRIGGERS.CONNECTION_CHANGED, data: { state: 'offline' } }]);
  assert.equal(down.snapshot.selected, 'Mars');
  assert.deepEqual(detectEvents(down.snapshot, { online: false }).events, []);
  const up = detectEvents(down.snapshot, reading({ selected: 'Mars' }));
  assert.deepEqual(up.events, [{ key: TRIGGERS.CONNECTION_CHANGED, data: { state: 'online' } }]);
});

test('an object selected in Stellarium fires; a cleared selection or one Gladys made does not', () => {
  const base = detectEvents(null, reading()).snapshot;
  const mars = detectEvents(base, reading({ selected: 'Mars' }));
  assert.deepEqual(mars.events, [{ key: TRIGGERS.OBJECT_SELECTED, data: { object: 'Mars' } }]);
  assert.deepEqual(detectEvents(mars.snapshot, reading({ selected: 'Mars' })).events, []);
  assert.deepEqual(detectEvents(mars.snapshot, reading({ selected: '' })).events, []);
  const expected = { selected: ANY, scripts: new Map() };
  assert.deepEqual(detectEvents(base, reading({ selected: 'Moon' }), { expected }).events, []);
  assert.deepEqual(
    keys(detectEvents(base, reading({ selected: 'Moon' }), { expected: { selected: 'Mars' } })),
    [TRIGGERS.OBJECT_SELECTED],
  );
});

test('scripts: started (unless Gladys started it), finished with its duration; never a message', () => {
  const base = detectEvents(null, reading(), { now: 1000 }).snapshot;
  const started = detectEvents(base, reading({ script: 'a.ssc' }), { now: 2000 });
  assert.deepEqual(started.events, [{ key: TRIGGERS.SCRIPT_STARTED, data: { script: 'a.ssc' } }]);
  const finished = detectEvents(started.snapshot, reading(), { now: 47000 });
  assert.deepEqual(finished.events, [
    { key: TRIGGERS.SCRIPT_FINISHED, data: { script: 'a.ssc', duration_seconds: 45 } },
  ]);
  const ours = detectEvents(base, reading({ script: 'b.ssc' }), {
    expected: { scripts: new Map([['b.ssc', 1]]) },
  });
  assert.deepEqual(ours.events, []);
  // One script after another: the first finishes, the second starts.
  const next = detectEvents(started.snapshot, reading({ script: 'c.ssc' }), { now: 3000 });
  assert.deepEqual(keys(next), [TRIGGERS.SCRIPT_FINISHED, TRIGGERS.SCRIPT_STARTED]);
  // The messages on the sky are direct scripts: silent both ways.
  const message = detectEvents(base, reading({ script: DIRECT_SCRIPT_ID }));
  assert.deepEqual(message.events, []);
  assert.deepEqual(detectEvents(message.snapshot, reading()).events, []);
});
