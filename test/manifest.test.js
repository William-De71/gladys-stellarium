import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { TRIGGERS, SCENE_ACTIONS } from '../src/events.js';
import { ACTIONS } from '../src/app.js';
import { WIDGETS, WIDGET_ACTIONS } from '../src/widgets.js';
import { SPEEDS, MESSAGE_SIZES, MESSAGE_COLORS } from '../src/stellarium.js';
import { DEFAULT_PORT } from '../src/stellarium-api.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const manifest = read('../gladys-assistant-integration.json');
const pkg = read('../package.json');
const byKey = (list) => new Map(list.map((entry) => [entry.key, entry]));
const values = (field) => field.options.map((option) => option.value);
const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const REPO = 'William-De71/gladys-stellarium';

test('a device integration, in lockstep with package.json, at 0.x until 1.0.0 is decided', () => {
  assert.equal(manifest.type, 'device');
  assert.equal(manifest.name, 'Stellarium');
  assert.equal(manifest.version, pkg.version);
  assert.match(pkg.version, /^0\./);
  assert.equal(manifest.docker_image, `ghcr.io/william-de71/gladys-stellarium:${pkg.version}`);
  assert.equal(manifest.cover_image, `https://raw.githubusercontent.com/${REPO}/main/cover.jpg`);
  assert.equal(pkg.license, 'Apache-2.0');
  assert.equal(pkg.name, 'gladys-stellarium');
});

test('local transport; the only permission is the location of the houses', () => {
  assert.deepEqual(manifest.transports, ['local']);
  assert.equal(manifest.location, true);
  for (const key of ['network_discovery', 'network_wake', 'containers', 'webhooks'])
    assert.equal(manifest[key], undefined, key);
  // getHouses only in the set_location action, which the user fills.
  const app = source('../src/app.js');
  assert.equal((app.match(/getHouses\(/g) ?? []).length, 1);
  for (const file of ['app', 'device', 'events', 'widgets', 'stellarium', 'config', 'i18n']) {
    assert.doesNotMatch(
      source(`../src/${file}.js`),
      /fetch\(|node:https?|node:net|node:dgram/,
      file,
    );
  }
  // node:http only in the client: the header names must keep their case.
  assert.match(source('../src/stellarium-api.js'), /from 'node:http'/);
  assert.doesNotMatch(source('../src/stellarium-api.js'), /fetch\(/);
  assert.doesNotMatch(app, /publishTransports|GLADYS_PREFER_LOCAL|scanNetwork/);
});

test('Gladys 5.3.0, categories, keywords; no countries', () => {
  assert.equal(manifest.gladys_version, '>=5.3.0');
  assert.deepEqual(manifest.categories, ['leisure', 'multimedia', 'environment']);
  const keywords = manifest.keywords.map((keyword) => keyword.trim().toLowerCase());
  assert.ok(keywords.length >= 1 && keywords.length <= 10);
  keywords.forEach((keyword) => assert.ok(keyword.length >= 2 && keyword.length <= 30, keyword));
  assert.equal(new Set(keywords).size, keywords.length);
  assert.equal(manifest.countries, undefined);
});

test('declares exactly the scene triggers, actions and widgets the code handles', () => {
  const app = source('../src/app.js');
  assert.deepEqual(
    manifest.scene_triggers.map((t) => t.key),
    Object.values(TRIGGERS),
  );
  assert.deepEqual(
    manifest.scene_actions.map((a) => a.key),
    Object.values(SCENE_ACTIONS),
  );
  assert.deepEqual(
    manifest.widgets.map((w) => w.key),
    Object.values(WIDGETS),
  );
  for (const key of Object.keys(WIDGETS))
    assert.match(app, new RegExp(`onWidgetGet\\(WIDGETS\\.${key}`), key);
  assert.match(
    app,
    /Object\.values\(WIDGETS\)\.forEach\(\(key\) => gladys\.onWidgetAction\(key, widgetAction\)\)/,
  );
  assert.deepEqual(Object.values(WIDGET_ACTIONS), ['now', 'pause', 'play', 'stop_script', 'moon']);
  for (const key of Object.keys(SCENE_ACTIONS))
    assert.match(app, new RegExp(`onSceneAction\\(SCENE_ACTIONS\\.${key}`), key);
  assert.deepEqual(
    manifest.actions.map((a) => a.key),
    Object.values(ACTIONS),
  );
  for (const key of Object.keys(ACTIONS))
    assert.match(app, new RegExp(`onAction\\(ACTIONS\\.${key}`), key);
  // Every trigger field is a key of the event data, never required (empty = any).
  for (const trigger of manifest.scene_triggers) {
    const variables = trigger.variables.map((v) => v.key);
    for (const field of trigger.fields) {
      assert.ok(variables.includes(field.key), `${trigger.key}.${field.key}`);
      assert.ok(!field.required, `${trigger.key}: empty = every one`);
    }
  }
  const state = byKey(byKey(manifest.scene_triggers).get('connection_changed').fields).get('state');
  assert.deepEqual(values(state), ['online', 'offline']);
});

test('the scene actions and the configuration mirror the code', () => {
  const actions = byKey(manifest.scene_actions);
  const fields = (key) => byKey(actions.get(key).fields ?? []);
  assert.deepEqual(values(fields('point_at').get('mode')), ['center', 'zoom', 'mark']);
  assert.deepEqual(values(fields('set_time').get('speed')), ['keep', ...Object.keys(SPEEDS)]);
  assert.deepEqual(values(fields('show_message').get('size')), Object.keys(MESSAGE_SIZES));
  assert.deepEqual(
    [...values(fields('show_message').get('color'))].sort(),
    Object.keys(MESSAGE_COLORS).sort(),
  );
  assert.equal(fields('set_location').get('house').source, 'houses');
  assert.deepEqual(
    actions.get('object_info').outputs.map((o) => o.key),
    [
      'found',
      'object',
      'above_horizon',
      'altitude',
      'azimuth',
      'type',
      'magnitude',
      'rise',
      'transit',
      'set',
      'constellation',
    ],
  );
  // A required field has no default; every other field is optional.
  for (const action of manifest.scene_actions) {
    for (const field of action.fields ?? []) {
      if (field.required) assert.equal(field.default, undefined, `${action.key}.${field.key}`);
    }
  }
  const config = byKey(manifest.config_schema);
  assert.deepEqual([config.get('host').type, config.get('host').required], ['string', true]);
  assert.deepEqual([config.get('port').type, config.get('port').default], ['number', DEFAULT_PORT]);
  assert.equal(config.get('password').type, 'secret');
  assert.ok(config.get('intro').links.every((link) => link.url.startsWith('https://')));
});

test('limits of the store: counts, timeouts, sizes', () => {
  assert.ok(manifest.widgets.length >= 1 && manifest.widgets.length <= 5);
  assert.ok(manifest.scene_triggers.length <= 20 && manifest.scene_actions.length <= 20);
  for (const trigger of manifest.scene_triggers) {
    assert.ok((trigger.fields ?? []).length <= 10 && trigger.variables.length <= 20, trigger.key);
  }
  for (const action of [...manifest.scene_actions, ...manifest.actions]) {
    assert.ok(action.timeout_seconds >= 5 && action.timeout_seconds <= 120, action.key);
  }
  for (const widget of manifest.widgets) assert.ok((widget.action_timeout_seconds ?? 30) <= 120);
  const size = statSync(new URL('../gladys-assistant-integration.json', import.meta.url)).size;
  assert.ok(size < 100 * 1024, `${size} bytes`);
  const cover = readFileSync(new URL('../cover.jpg', import.meta.url));
  assert.ok(cover.length < 150 * 1024, `cover.jpg: ${cover.length} bytes`);
  assert.equal(cover.readUInt16BE(0), 0xffd8, 'cover.jpg is a JPEG');
});
