// The planetarium as the app knows it after a first reading of the fake
// Stellarium (test/fixtures/stellarium.json): every switch, the three lists.

import { FIXTURE } from './stellarium.js';
import { readStatus } from '../../src/stellarium.js';

/**
 * @description A model of the planetarium.
 * @param {object} [overrides] - Fields to replace.
 * @returns {object} The model.
 */
function planetariumModel(overrides = {}) {
  const properties = { ...FIXTURE.properties };
  const status = readStatus(
    {
      location: { name: 'Sky Town', latitude: 45.5, longitude: 4.8, planet: 'Earth' },
      selectioninfo: FIXTURE.selectioninfo,
      time: {
        jday: 2461381.4305,
        timeZone: 'UTC+01:00',
        utc: '2026-12-06T22:20:00.157Z',
        local: '2026-12-06T23:20:00.157',
        isTimeNow: true,
        timerate: 1 / 86400,
      },
      view: { fov: 60 },
    },
    properties,
  );
  return {
    server: { host: '192.168.1.20', port: 8090, password: '' },
    version: FIXTURE.version,
    properties,
    propId: -1,
    status,
    landscapes: FIXTURE.landscapes,
    skyCultures: FIXTURE.skyCultures,
    scripts: Object.entries(FIXTURE.scripts).map(([id, name]) => ({ id, name })),
    script: { running: false, id: '' },
    ...overrides,
  };
}

export { planetariumModel };
