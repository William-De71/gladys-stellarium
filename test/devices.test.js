// The Discovery payload: every field Gladys requires (a single invalid field
// rejects the whole batch; a missing min/max/read_only/has_feedback breaks
// "Add" with a 422), categories and types from the SDK constants.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
} from '@gladysassistant/integration-sdk';
import { buildDevice, buildStates, featuresOf, scriptOptions } from '../src/device.js';
import { SWITCHES, NO_SCRIPT, DIRECT_SCRIPT_ID } from '../src/stellarium.js';
import { LANGUAGES } from '../src/i18n.js';
import { planetariumModel } from './helpers/models.js';

const gladys = {
  externalIds: (type, id) => ({
    device: `ext:test-integration:${type}:${id}`,
    feature: (key) => `ext:test-integration:${type}:${id}:${key}`,
  }),
};
const keyOf = (feature) => feature.external_id.split(':').pop();

test('one device, no polling by Gladys, every required field on every feature', () => {
  for (const language of LANGUAGES) {
    const device = buildDevice(gladys, planetariumModel(), language);
    assert.equal(device.external_id, 'ext:test-integration:planetarium:stellarium');
    assert.equal(device.name, 'Stellarium');
    assert.equal(device.model, 'Stellarium 26.3.0');
    assert.equal(device.should_poll, false);
    assert.equal(device.poll_frequency, undefined);
    assert.deepEqual(device.params, [
      { name: 'STELLARIUM_HOST', value: '192.168.1.20' },
      { name: 'STELLARIUM_PORT', value: '8090' },
    ]);
    assert.equal(device.features.length, 16);
    for (const feature of device.features) {
      for (const field of ['name', 'external_id', 'category', 'type', 'min', 'max']) {
        assert.notEqual(feature[field], undefined, `${keyOf(feature)}.${field}`);
      }
      assert.equal(typeof feature.read_only, 'boolean');
      assert.equal(typeof feature.has_feedback, 'boolean');
      assert.ok(Object.values(CATEGORIES).includes(feature.category), feature.category);
      assert.ok(feature.name.length >= 1 && feature.name.length <= 100);
    }
  }
});

test('category / type pairs: switches, lists (text/select), the selected object (text)', () => {
  const device = buildDevice(gladys, planetariumModel());
  const byKey = new Map(device.features.map((feature) => [keyOf(feature), feature]));
  for (const key of [...Object.keys(SWITCHES), 'time_running']) {
    const feature = byKey.get(key);
    assert.deepEqual(
      [feature.category, feature.type, feature.min, feature.max, feature.read_only],
      [CATEGORIES.SWITCH, TYPES.SWITCH.BINARY, 0, 1, false],
      key,
    );
  }
  for (const key of ['landscape', 'sky_culture', 'script']) {
    const feature = byKey.get(key);
    assert.deepEqual([feature.category, feature.type], [CATEGORIES.TEXT, TYPES.TEXT.SELECT], key);
    const values = feature.supported_options.map((option) => option.value);
    assert.equal(new Set(values).size, values.length, `${key}: unique values`);
    for (const option of feature.supported_options) {
      assert.ok(option.value.trim() && option.label.trim(), key);
      assert.ok(Number.isInteger(option.sort_order));
    }
  }
  assert.equal(byKey.get('script').supported_options[0].value, NO_SCRIPT);
  assert.equal(byKey.get('script').supported_options.length, 5);
  const selected = byKey.get('selected_object');
  assert.deepEqual(
    [selected.category, selected.type, selected.read_only],
    [CATEGORIES.TEXT, TYPES.TEXT.TEXT, true],
  );
});

test('a switch Stellarium does not have, or a list without choices, is left out', () => {
  const model = planetariumModel();
  delete model.properties['NebulaMgr.flagHintDisplayed'];
  model.landscapes = {};
  model.scripts = null;
  const keys = featuresOf(model).map((feature) => feature.key);
  assert.ok(!keys.includes('deep_sky'));
  assert.ok(!keys.includes('landscape'));
  assert.ok(!keys.includes('script'));
  assert.ok(keys.includes('sky_culture'));
});

test('states: switches as 0/1, lists as their ids, the selected object as text', () => {
  const model = planetariumModel();
  model.properties['StelApp.nightMode'] = true;
  const states = new Map(
    buildStates(gladys, model, 'fr').map((state) => [
      state.device_feature_external_id.split(':').pop(),
      state.state ?? state.text,
    ]),
  );
  assert.equal(states.get('night_mode'), 1);
  assert.equal(states.get('constellation_lines'), 0);
  assert.equal(states.get('atmosphere'), 1);
  assert.equal(states.get('time_running'), 1);
  assert.equal(states.get('landscape'), 'guereins');
  assert.equal(states.get('sky_culture'), 'modern');
  assert.equal(states.get('script'), NO_SCRIPT);
  assert.equal(states.get('selected_object'), 'Jupiter');

  const paused = planetariumModel({ script: { running: true, id: 'planets_tour.ssc' } });
  paused.status.time.rate = 0;
  paused.status.selected = '';
  const next = new Map(
    buildStates(gladys, paused, 'de').map((state) => [
      state.device_feature_external_id.split(':').pop(),
      state.state ?? state.text,
    ]),
  );
  assert.equal(next.get('time_running'), 0);
  assert.equal(next.get('script'), 'planets_tour.ssc');
  assert.equal(next.get('selected_object'), 'Nichts ausgewählt');
  // A message on the sky is not a script of the list.
  const direct = planetariumModel({ script: { running: true, id: DIRECT_SCRIPT_ID } });
  const script = buildStates(gladys, direct).find((s) =>
    s.device_feature_external_id.endsWith(':script'),
  );
  assert.equal(script.text, NO_SCRIPT);
  assert.deepEqual(buildStates(gladys, planetariumModel({ status: null })), []);
});

test('the choices of the script list are translated, then sorted by name', () => {
  const options = scriptOptions(
    [
      { id: 'b.ssc', name: 'Zodiac' },
      { id: 'a.ssc', name: '' },
    ],
    'es',
  );
  assert.deepEqual(
    options.map((option) => [option.value, option.label, option.sort_order]),
    [
      [NO_SCRIPT, 'Ningún guion', 0],
      ['a.ssc', 'A', 1],
      ['b.ssc', 'Zodiac', 2],
    ],
  );
});
