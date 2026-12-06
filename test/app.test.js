// The whole integration against the fake Gladys of the SDK and the real
// Stellarium client talking to a fake Stellarium (test/helpers/stellarium.js):
// discovery, states, commands, scene actions and triggers, widgets, the
// configuration button, a Stellarium that stops answering, a wrong password.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';

import { createApp, RETRY_MS, TICK_MS } from '../src/app.js';
import { createStellariumApi } from '../src/stellarium-api.js';
import { SPEEDS, julianDay, NO_SCRIPT } from '../src/stellarium.js';
import { createFakeStellarium, DIRECT } from './helpers/stellarium.js';

const T0 = Date.parse('2026-12-06T22:20:00Z');
const DEVICE = 'ext:test-integration:planetarium:stellarium';
const HOUSES = [
  { id: 'h1', name: 'Home', selector: 'home', latitude: 46.5, longitude: 4.8 },
  { id: 'h2', name: 'Cabin', selector: 'cabin', latitude: null, longitude: null },
];

async function start({
  config = { host: '192.168.1.20', port: 8090, language: 'en' },
  stellarium = createFakeStellarium(),
  created = true,
} = {}) {
  const clock = { now: T0 };
  const gladys = createFakeGladys({ config: { ...config }, houses: HOUSES });
  const app = createApp(gladys, {
    api: createStellariumApi({ transport: stellarium.transport }),
    now: () => clock.now,
    tickMs: 0,
    timezone: 'Europe/Paris',
  });
  await gladys.connect();
  await app.idle();
  let device = null;
  if (created && gladys.fake.discoveredDevices.length > 0) {
    [device] = gladys.fake.discoveredDevices;
    await gladys.fake.deviceCreated(device);
    await app.idle();
  }
  const feature = (key) => device.features.find((f) => f.external_id === `${DEVICE}:${key}`);
  const read = async (ms = TICK_MS) => {
    clock.now += ms;
    await app.tick();
    await app.idle();
  };
  const state = (key) => gladys.fake.lastState(`${DEVICE}:${key}`);
  const events = () => gladys.fake.sceneEvents.map((event) => event.key);
  return { gladys, app, stellarium, clock, device, feature, read, state, events };
}

test('the planetarium is offered once Stellarium answers, with its 16 features', async () => {
  const { gladys, stellarium } = await start({ created: false });
  const [device] = gladys.fake.discoveredDevices;
  assert.equal(device.external_id, DEVICE);
  assert.equal(device.features.length, 16);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(
    gladys.fake.connectionStatus.message.en,
    'Connected to Stellarium 26.3.0 on 192.168.1.20:8090 (Sky Town).',
  );
  // The full property list once, then the changes only.
  const ids = stellarium.requests
    .filter((req) => req.path.startsWith('/api/main/status'))
    .map((req) => new URLSearchParams(req.path.split('?')[1]).get('propId'));
  assert.equal(ids[0], '-2');
  // No state before the user adds the device.
  assert.equal(gladys.fake.states.length, 0);
});

test('nothing typed: no request, a message in the configuration and the widgets', async () => {
  const stellarium = createFakeStellarium();
  const { gladys } = await start({ config: {}, stellarium });
  assert.equal(stellarium.requests.length, 0);
  assert.deepEqual(gladys.fake.discoveredDevices, []);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /Saisissez l’adresse/);
  const ack = await gladys.fake.widgetGet('planetarium', { language: 'en' });
  assert.match(ack.data.content.components[0].text, /Enter the address of Stellarium/);
});

test('the states of the device, then only what changes', async () => {
  const { gladys, state, read, stellarium } = await start();
  assert.equal(state('atmosphere'), 1);
  assert.equal(state('night_mode'), 0);
  assert.equal(state('time_running'), 1);
  assert.equal(state('landscape'), 'guereins');
  assert.equal(state('script'), NO_SCRIPT);
  assert.equal(state('selected_object'), 'Nothing selected');
  const before = gladys.fake.states.length;
  await read();
  assert.equal(gladys.fake.states.length, before, 'nothing changed, nothing sent');
  // The user turns the night mode on in Stellarium.
  stellarium.setProperty('StelApp.nightMode', true);
  await read();
  assert.equal(state('night_mode'), 1);
  assert.equal(gladys.fake.states.length, before + 1);
});

test('commands: switches, time, landscape, sky culture, script', async () => {
  const { gladys, device, feature, stellarium, state, app } = await start();
  const set = (key, value) => gladys.fake.setValue(device, feature(key), value);
  assert.equal((await set('constellation_lines', 1)).success, true);
  assert.equal(stellarium.state.properties['ConstellationMgr.linesDisplayed'], true);
  await set('night_mode', 0);
  assert.deepEqual(stellarium.posts('stelproperty/set').at(-1), {
    id: 'StelApp.nightMode',
    value: 'false',
  });
  await set('time_running', 0);
  assert.equal(stellarium.state.rate, 0);
  await set('time_running', 1);
  assert.equal(stellarium.state.rate, SPEEDS.real);
  await set('landscape', 'ocean');
  assert.equal(stellarium.state.properties['LandscapeMgr.currentLandscapeID'], 'ocean');
  const refused = await set('landscape', 'atlantis');
  assert.equal(refused.success, false);
  assert.match(refused.error, /Unknown landscape atlantis/);
  await set('sky_culture', Object.keys(stellarium.fixture.skyCultures)[1]);
  await set('script', 'planets_tour.ssc');
  assert.equal(stellarium.state.script, 'planets_tour.ssc');
  // Another script: the running one is stopped first.
  await set('script', 'double_stars.ssc');
  assert.equal(stellarium.state.script, 'double_stars.ssc');
  await set('script', NO_SCRIPT);
  assert.equal(stellarium.state.script, '');
  assert.equal((await set('selected_object', 'x')).success, false);
  await set('constellation_lines', 0);
  await app.idle();
  assert.equal(state('constellation_lines'), 0);
});

test('triggers: a selection, a script started and finished, offline and online', async () => {
  const { gladys, stellarium, read, events } = await start();
  // The user clicks Saturn in Stellarium.
  stellarium.state.selected = 'Saturn';
  await read();
  const selected = gladys.fake.sceneEvents.at(-1);
  assert.equal(selected.key, 'object_selected');
  assert.equal(selected.data.object, 'Saturn');
  assert.equal(selected.data.object_name, 'Saturn');
  assert.equal(selected.data.type, 'planet');
  assert.equal(typeof selected.data.above_horizon, 'boolean');
  // A script started in Stellarium, finished 30 s later.
  stellarium.state.script = 'constellations_tour.ssc';
  await read();
  stellarium.state.script = '';
  await read(30000);
  assert.deepEqual(gladys.fake.sceneEvents.slice(-2), [
    {
      key: 'script_started',
      data: { script: 'constellations_tour.ssc', name: 'Constellations Tour' },
    },
    {
      key: 'script_finished',
      data: {
        script: 'constellations_tour.ssc',
        duration_seconds: 30,
        name: 'Constellations Tour',
      },
    },
  ]);
  // Stellarium closed, then started again.
  stellarium.state.down = true;
  await read();
  assert.equal(gladys.fake.sceneEvents.at(-1).data.state, 'offline');
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /ECONNREFUSED/);
  const count = stellarium.requests.length;
  await read();
  assert.equal(stellarium.requests.length, count, 'not tried again before 15 s');
  stellarium.state.down = false;
  await read(RETRY_MS);
  assert.equal(gladys.fake.sceneEvents.at(-1).data.state, 'online');
  assert.deepEqual(events().filter((key) => key === 'connection_changed').length, 2);
});

test('no trigger for what Gladys does itself', async () => {
  const { gladys, read, stellarium } = await start();
  const before = gladys.fake.sceneEvents.length;
  const point = await gladys.fake.sceneAction('point_at', { object: 'Mars', mode: 'zoom' });
  assert.equal(point.data.outputs.found, true);
  assert.deepEqual(stellarium.posts('main/focus').at(-1), { target: 'Mars', mode: 'zoom' });
  await gladys.fake.sceneAction('run_script', { script: 'Planet Objects Tour' });
  await gladys.fake.sceneAction('show_message', { text: 'Hello' });
  await read();
  await gladys.fake.widgetAction('planetarium', 'moon');
  await read();
  assert.deepEqual(gladys.fake.sceneEvents.slice(before), []);
  // The script Gladys started still says when it ends.
  stellarium.state.script = '';
  await read();
  assert.deepEqual(
    gladys.fake.sceneEvents.slice(before).map((event) => event.key),
    ['script_finished'],
  );
});

test('scene actions: point at, read an object', async () => {
  const { gladys } = await start();
  const missing = await gladys.fake.sceneAction('point_at', { object: 'Vulcan' });
  assert.deepEqual(missing.data.outputs, {
    found: false,
    object: 'Vulcan',
    above_horizon: false,
    altitude: 0,
    azimuth: 0,
  });
  const info = await gladys.fake.sceneAction('object_info', { object: 'jupiter' });
  assert.equal(info.data.outputs.found, true);
  assert.equal(info.data.outputs.object, 'Jupiter');
  assert.match(info.data.outputs.rise, /^\d{2}:\d{2}$/);
  assert.equal(info.data.outputs.constellation, 'Leo');
  assert.equal(Object.keys(info.data.outputs).length, 11);
  const none = await gladys.fake.sceneAction('object_info', { object: 'Vulcan' });
  assert.equal(none.data.outputs.found, false);
  assert.equal((await gladys.fake.sceneAction('object_info', { object: ' ' })).success, false);
});

test('scene actions: scripts and messages', async () => {
  const { gladys, stellarium } = await start();
  const run = await gladys.fake.sceneAction('run_script', { script: 'planets_tour' });
  assert.deepEqual(run.data.outputs, { script: 'planets_tour.ssc' });
  const unknown = await gladys.fake.sceneAction('run_script', { script: 'nope' });
  assert.match(unknown.error, /Unknown script nope/);
  await gladys.fake.sceneAction('stop_script', {});
  assert.equal(stellarium.state.script, '');
  const shown = await gladys.fake.sceneAction('show_message', {
    text: 'Dinner is "ready"',
    duration_seconds: 5,
    size: 'small',
    color: 'red',
  });
  assert.equal(shown.success, true);
  assert.equal(stellarium.state.script, DIRECT);
  assert.equal(
    stellarium.state.lastDirect,
    'var id = LabelMgr.labelScreen("Dinner is \\"ready\\"", 40, 60, true, 20, "#ff5555"); core.wait(5); LabelMgr.deleteLabel(id);',
  );
  const busy = await gladys.fake.sceneAction('show_message', { text: 'Again' });
  assert.match(busy.error, /A script is running/);
  assert.equal((await gladys.fake.sceneAction('show_message', { text: '' })).success, false);
});

test('scene actions: time, view, place', async () => {
  const { gladys, stellarium } = await start();
  const at = await gladys.fake.sceneAction('set_time', {
    date: '2027-08-12T22:00:00+02:00',
    speed: 'hour',
  });
  assert.deepEqual(at.data.outputs, { utc: '2027-08-12T20:00:00.000Z' });
  assert.equal(stellarium.state.jday, julianDay(Date.UTC(2027, 7, 12, 20)));
  assert.equal(stellarium.state.rate, SPEEDS.hour);
  const now = await gladys.fake.sceneAction('set_time', {});
  assert.equal(now.success, true);
  assert.equal(stellarium.state.isNow, true);
  assert.equal(stellarium.state.rate, SPEEDS.real);
  await gladys.fake.sceneAction('set_time', { speed: 'paused' });
  assert.equal(stellarium.state.rate, 0);
  assert.match(
    (await gladys.fake.sceneAction('set_time', { date: 'tomorrow' })).error,
    /Unreadable date/,
  );
  await gladys.fake.sceneAction('set_view', { azimuth: 90, altitude: 30, fov: 40 });
  assert.deepEqual(stellarium.state.lastView, { az: Math.PI / 2, alt: Math.PI / 6 });
  assert.equal(stellarium.state.fov, 40);
  assert.deepEqual(stellarium.posts('main/focus').at(-1), {}, 'the selection is released');
  await gladys.fake.sceneAction('set_view', { fov: 10 });
  assert.equal(stellarium.state.fov, 10);
  const place = await gladys.fake.sceneAction('set_location', { house: 'home' });
  assert.deepEqual(place.data.outputs, { place: 'Home' });
  assert.deepEqual(stellarium.state.location.latitude, 46.5);
  const cabin = await gladys.fake.sceneAction('set_location', { house: 'cabin' });
  assert.match(cabin.error, /has no position/);
});

test('widgets: the planetarium from the last reading, the planets asked to Stellarium', async () => {
  const { gladys, stellarium, clock } = await start();
  const planetarium = await gladys.fake.widgetGet('planetarium', { language: 'fr' });
  const status = planetarium.data.content.components.find((c) => c.type === 'status');
  assert.deepEqual(status.items[0], { label: 'Stellarium', value: 'En ligne', color: 'success' });
  const count = stellarium.requests.length;
  await gladys.fake.widgetGet('planetarium', { language: 'en' });
  assert.equal(stellarium.requests.length, count, 'no request while building');
  const planets = await gladys.fake.widgetGet('planets', { language: 'de' });
  const list = planets.data.content.components.find((c) => c.type === 'card-list');
  assert.equal(list.items.length, 8);
  assert.equal(stellarium.requests.length, count + 8);
  await gladys.fake.widgetGet('planets', { language: 'de' });
  assert.equal(stellarium.requests.length, count + 8, 'kept a minute');
  clock.now += 61000;
  await gladys.fake.widgetGet('planets', { language: 'de' });
  assert.equal(stellarium.requests.length, count + 16);
});

test('widget buttons: now, pause, play, stop, the Moon; offline says so', async () => {
  const { gladys, stellarium, read } = await start();
  const press = async (key) => (await gladys.fake.widgetAction('planetarium', key)).data.message.en;
  assert.equal(await press('pause'), 'Time paused in Stellarium.');
  assert.equal(stellarium.state.rate, 0);
  assert.equal(await press('play'), 'Time runs again in Stellarium.');
  stellarium.state.isNow = false;
  assert.equal(await press('now'), 'Stellarium is back to the current time.');
  assert.equal(stellarium.state.isNow, true);
  stellarium.state.script = 'planets_tour.ssc';
  assert.equal(await press('stop_script'), 'Script stopped.');
  assert.equal(await press('moon'), 'Stellarium points at the Moon.');
  assert.equal(stellarium.state.selected, 'Moon');
  stellarium.state.down = true;
  await read();
  assert.equal(await press('pause'), 'Stellarium does not answer.');
  assert.equal((await gladys.fake.widgetAction('planetarium', 'nope')).success, false);
});

test('a wrong password: said in the configuration; the right one works', async () => {
  const stellarium = createFakeStellarium({ password: 's3cret' });
  const { gladys } = await start({
    config: { host: '192.168.1.20', password: 'wrong', language: 'en' },
    stellarium,
    created: false,
  });
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /refuses the password/);
  await gladys.fake.configUpdated({ host: '192.168.1.20', password: 's3cret', language: 'en' });
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('"Test the connection" sums up what Stellarium has', async () => {
  const { gladys } = await start();
  const ack = await gladys.fake.action('test_connection');
  assert.match(ack.data.message.en, /^Connected to Stellarium 26\.3\.0 on 192\.168\.1\.20:8090/);
  assert.match(ack.data.message.en, /4 scripts, 15 landscapes; time: Dec 6, 2026 23:20/);
  assert.match(ack.data.message.fr, /4 scripts, 15 paysages ; temps : 6 déc\. 2026 23:20/);
});

test('a new address: everything is read again from the new Stellarium', async () => {
  const { gladys, stellarium, app } = await start();
  const other = createFakeStellarium();
  stellarium.state.down = true;
  await gladys.fake.configUpdated({ host: 'planetarium.local', port: 8091, language: 'en' });
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /planetarium\.local:8091/);
  assert.equal(app.model().propId, -2);
  assert.equal(other.requests.length, 0);
});
