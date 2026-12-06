// -----------------------------------------------------------------------------
// Scene triggers (one event per transition) and the keys of the scene actions.
//
// The snapshot compared from one reading to the next:
//   { online: boolean, selected: string, script: string, scriptSince: ms }
// The first reading after a start is the baseline: nothing fires. A change
// Gladys caused itself never fires: the app passes what it expects
// (`expected.selected`, `expected.scripts`), so "point at Jupiter" from a
// scene does not trigger "an object is selected", and a script started by a
// scene does not trigger "a script starts". The messages written on the sky
// (a direct script) never fire.
// -----------------------------------------------------------------------------

import { DIRECT_SCRIPT_ID } from './stellarium.js';

const TRIGGERS = {
  OBJECT_SELECTED: 'object_selected',
  SCRIPT_STARTED: 'script_started',
  SCRIPT_FINISHED: 'script_finished',
  CONNECTION_CHANGED: 'connection_changed',
};

const SCENE_ACTIONS = {
  POINT_AT: 'point_at',
  OBJECT_INFO: 'object_info',
  RUN_SCRIPT: 'run_script',
  STOP_SCRIPT: 'stop_script',
  SHOW_MESSAGE: 'show_message',
  SET_TIME: 'set_time',
  SET_VIEW: 'set_view',
  SET_LOCATION: 'set_location',
};

const isDirect = (id) => !id || id === DIRECT_SCRIPT_ID;
/** `expected.selected`: the next selection, whatever it is, comes from Gladys. */
const ANY = '*';

/**
 * @description The events between two readings.
 * @param {object|null} previous - The last snapshot (null: first reading).
 * @param {object} current - `{ online, selected, script }` now.
 * @param {object} [options] - Options.
 * @param {number} [options.now] - Now, in ms.
 * @param {object} [options.expected] - `{ selected: string|null, scripts: Map|Set }`
 *   (`selected` may be ANY).
 * @returns {{ events: object[], snapshot: object }} The events
 *   (`{ key, data }`, data without the details the app adds) and the new snapshot.
 */
function detectEvents(previous, current, { now = Date.now(), expected = {} } = {}) {
  const snapshot = {
    online: current.online === true,
    selected: current.online ? (current.selected ?? '') : (previous?.selected ?? ''),
    script: current.online ? (current.script ?? '') : (previous?.script ?? ''),
    scriptSince:
      current.online && previous && previous.script !== current.script
        ? now
        : (previous?.scriptSince ?? now),
  };
  if (!previous) return { events: [], snapshot };

  const events = [];
  if (previous.online !== snapshot.online) {
    events.push({
      key: TRIGGERS.CONNECTION_CHANGED,
      data: { state: snapshot.online ? 'online' : 'offline' },
    });
  }
  if (!current.online) return { events, snapshot };

  if (snapshot.selected && snapshot.selected !== previous.selected) {
    if (expected.selected !== ANY && expected.selected !== snapshot.selected) {
      events.push({ key: TRIGGERS.OBJECT_SELECTED, data: { object: snapshot.selected } });
    }
  }
  if (snapshot.script !== previous.script) {
    if (!isDirect(previous.script)) {
      events.push({
        key: TRIGGERS.SCRIPT_FINISHED,
        data: {
          script: previous.script,
          duration_seconds: Math.max(0, Math.round((now - (previous.scriptSince ?? now)) / 1000)),
        },
      });
    }
    if (!isDirect(snapshot.script) && !expected.scripts?.has(snapshot.script)) {
      events.push({ key: TRIGGERS.SCRIPT_STARTED, data: { script: snapshot.script } });
    }
  }
  return { events, snapshot };
}

export { TRIGGERS, SCENE_ACTIONS, ANY, detectEvents };
