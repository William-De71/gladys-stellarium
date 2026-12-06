import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  julianDay,
  fromJulianDay,
  rateName,
  speedFactor,
  viewAzimuth,
  selectedName,
  clockTime,
  objectFacts,
  readStatus,
  messageScript,
  findScript,
  scriptLabel,
  SPEEDS,
} from '../src/stellarium.js';
import { FIXTURE } from './helpers/stellarium.js';

test('Julian days: J2000.0, and back', () => {
  assert.equal(julianDay(Date.UTC(2000, 0, 1, 12)), 2451545);
  assert.equal(julianDay(0), 2440587.5);
  const at = Date.UTC(2027, 7, 12, 22, 0, 0);
  assert.equal(fromJulianDay(julianDay(at)), at);
});

test('time rates: paused, real, faster, slower, backwards', () => {
  assert.equal(rateName(0), 'paused');
  assert.equal(rateName(1.1574074074074073e-5), 'real');
  assert.equal(rateName(SPEEDS.hour), 'faster');
  assert.equal(rateName(SPEEDS.real / 10), 'slower');
  assert.equal(rateName(-SPEEDS.real), 'reverse');
  assert.equal(rateName(Number.NaN), 'real');
  assert.equal(speedFactor(SPEEDS.hour), 3600);
  assert.equal(speedFactor(SPEEDS.minute), 60);
});

test('the view azimuth of Stellarium counts from the south towards the east', () => {
  // Checked on Stellarium 26.3: az = π points north ([-0.88, 0, 0.48] for alt 0.5).
  assert.equal(viewAzimuth(0), Math.PI);
  assert.equal(viewAzimuth(90), Math.PI / 2);
  assert.equal(viewAzimuth(180), 0);
  assert.equal(viewAzimuth(270), (3 * Math.PI) / 2);
  assert.equal(viewAzimuth(360), Math.PI);
});

test('the selected object is the title of selectioninfo', () => {
  assert.equal(selectedName(FIXTURE.selectioninfo), 'Jupiter');
  assert.equal(
    selectedName('<h2 dir="ltr">M31 &amp; <i>Andromeda</i></h2>Type'),
    'M31 & Andromeda',
  );
  assert.equal(selectedName(''), '');
  assert.equal(selectedName(undefined), '');
});

test('objects/info: the facts the integration uses', () => {
  const mars = objectFacts(FIXTURE.objects.Mars);
  assert.equal(mars.name, 'Mars');
  assert.equal(mars.type, 'planet');
  assert.equal(typeof mars.aboveHorizon, 'boolean');
  assert.ok(Number.isFinite(mars.altitude) && Number.isFinite(mars.magnitude));
  assert.match(mars.rise, /^\d{2}:\d{2}$/);
  assert.equal(clockTime('23h13m'), '23:13');
  assert.equal(clockTime('6h17m'), '06:17');
  assert.equal(clockTime('—'), null);
  const empty = objectFacts(null);
  assert.deepEqual(
    [empty.name, empty.aboveHorizon, empty.altitude, empty.rise],
    ['', false, null, null],
  );
  assert.equal(objectFacts(FIXTURE.objects.Moon).illumination > 0, true);
});

test('the status: the property changes are merged, the rest is read', () => {
  const properties = { 'StelApp.nightMode': false, 'LandscapeMgr.fogDisplayed': true };
  const status = readStatus(
    {
      propertyChanges: { id: 46, changes: { 'StelApp.nightMode': true } },
      selectioninfo: FIXTURE.selectioninfo,
      time: {
        jday: 2461381.43,
        isTimeNow: false,
        timerate: 0,
        local: '2026-12-06T23:20:00',
        utc: 'x',
      },
      location: { name: 'Sky Town', latitude: 45.5, longitude: 4.8, planet: 'Earth' },
      view: { fov: 12.5 },
    },
    properties,
  );
  assert.deepEqual(properties, { 'StelApp.nightMode': true, 'LandscapeMgr.fogDisplayed': true });
  assert.equal(status.propId, 46);
  assert.equal(status.selected, 'Jupiter');
  assert.deepEqual([status.time.isNow, status.time.rate, status.fov], [false, 0, 12.5]);
  assert.equal(status.location.name, 'Sky Town');
  assert.equal(readStatus({}, {}).propId, null);
});

test('a message on the sky stays a string whatever the text: no code from the user runs', () => {
  const nasty = 'Dîner "prêt" \\ \u2028 "); core.quit(); ("\n</script>';
  const code = messageScript({ text: nasty, seconds: 9999, size: 'large', color: 'green' });
  const calls = [];
  const sandbox = {
    LabelMgr: {
      labelScreen: (...args) => calls.push(['label', ...args]) && 7,
      deleteLabel: (id) => calls.push(['delete', id]),
    },
    core: { wait: (s) => calls.push(['wait', s]), quit: () => calls.push(['quit']) },
  };
  vm.runInNewContext(code, sandbox);
  assert.equal(calls.length, 3);
  assert.equal(calls[0][1], 'Dîner "prêt" \\ "); core.quit(); (" </script>');
  assert.deepEqual(calls[0].slice(2), [40, 60, true, 48, '#66dd88']);
  assert.deepEqual(calls[1], ['wait', 600]);
  assert.equal(calls[2][0], 'delete');
  assert.doesNotMatch(code, /\u2028/);
  const plain = messageScript({ text: 'Hi', seconds: 'x', size: 'huge', color: 'pink' });
  assert.match(plain, /labelScreen\("Hi", 40, 60, true, 30, "#ffcc66"\); core\.wait\(10\);/);
});

test('scripts: by id, by id without .ssc, by name; a label from the id', () => {
  const scripts = [
    { id: 'planets_tour.ssc', name: 'Planet Objects Tour' },
    { id: 'double_stars.ssc', name: 'Double Stars' },
  ];
  assert.equal(findScript('planets_tour.ssc', scripts), 'planets_tour.ssc');
  assert.equal(findScript(' Planets_Tour ', scripts), 'planets_tour.ssc');
  assert.equal(findScript('double stars', scripts), 'double_stars.ssc');
  assert.equal(findScript('nope', scripts), null);
  assert.equal(findScript('', scripts), null);
  assert.equal(scriptLabel('martian_analemma.ssc'), 'Martian analemma');
});
