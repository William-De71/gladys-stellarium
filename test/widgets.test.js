import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import {
  buildPlanetariumWidget,
  buildPlanetsWidget,
  timeText,
  scriptText,
  WIDGET_ACTIONS,
} from '../src/widgets.js';
import { objectFacts, PLANETS, SPEEDS, DIRECT_SCRIPT_ID } from '../src/stellarium.js';
import { LANGUAGES } from '../src/i18n.js';
import { planetariumModel } from './helpers/models.js';
import { FIXTURE } from './helpers/stellarium.js';

const valid = (content, label) => {
  const result = validateWidgetContent(content);
  assert.deepEqual(result.errors ?? [], [], label);
  assert.deepEqual(result.warnings ?? [], [], label);
  assert.ok(content.components.length <= 8, label);
};
const buttons = (content) =>
  content.components.filter((c) => c.type === 'button').map((c) => c.action.key);
const planets = PLANETS.map((key) => ({ key, ...objectFacts(FIXTURE.objects[key]) }));

test('planetarium: every state, every language, valid and within the budget', () => {
  for (const language of LANGUAGES) {
    const model = planetariumModel();
    const cases = {
      unconfigured: { configured: false, online: false, status: null, script: null },
      offline: { configured: true, online: false, status: null, script: null },
      now: { configured: true, online: true, status: model.status, script: model.script },
      running: {
        configured: true,
        online: true,
        status: { ...model.status, time: { ...model.status.time, rate: 0, isNow: false } },
        script: { running: true, id: 'planets_tour.ssc' },
        scripts: model.scripts,
      },
    };
    for (const [name, options] of Object.entries(cases)) {
      valid(buildPlanetariumWidget({ ...options, language }), `${name}.${language}`);
    }
  }
});

test('planetarium: the buttons follow the state', () => {
  const model = planetariumModel();
  const now = buildPlanetariumWidget({
    configured: true,
    online: true,
    status: model.status,
    script: model.script,
    language: 'en',
  });
  assert.deepEqual(buttons(now), [WIDGET_ACTIONS.PAUSE, WIDGET_ACTIONS.MOON]);
  const paused = buildPlanetariumWidget({
    configured: true,
    online: true,
    status: { ...model.status, time: { ...model.status.time, rate: 0, isNow: false } },
    script: { running: true, id: 'planets_tour.ssc' },
    language: 'en',
  });
  assert.deepEqual(buttons(paused), [
    WIDGET_ACTIONS.NOW,
    WIDGET_ACTIONS.PLAY,
    WIDGET_ACTIONS.STOP_SCRIPT,
    WIDGET_ACTIONS.MOON,
  ]);
  const offline = buildPlanetariumWidget({ configured: true, online: false, language: 'fr' });
  assert.deepEqual(buttons(offline), []);
  assert.equal(offline.components[0].items[0].value, 'Hors ligne');
});

test('the time in a few words; the script by its name', () => {
  const local = '2027-08-13T00:00:39.600';
  assert.equal(
    timeText({ isNow: true, rate: SPEEDS.real, local }, 'fr').text,
    'Maintenant · 00:00',
  );
  assert.match(
    timeText({ isNow: false, rate: 0, local }, 'en').text,
    /^Paused · Aug 13, 2027 00:00$/,
  );
  assert.match(timeText({ isNow: false, rate: SPEEDS.hour, local }, 'de').text, /^×3\.600 · /);
  assert.match(timeText({ isNow: false, rate: -SPEEDS.real, local }, 'es').text, /^Hacia atrás · /);
  assert.match(timeText({ isNow: false, rate: SPEEDS.real, local }, 'en').text, /^Not now · /);
  const scripts = [{ id: 'planets_tour.ssc', name: 'Planet Objects Tour' }];
  assert.equal(
    scriptText({ running: true, id: 'planets_tour.ssc' }, scripts, 'en'),
    'Planet Objects Tour',
  );
  assert.equal(scriptText({ running: true, id: 'other_one.ssc' }, scripts, 'en'), 'Other one');
  assert.equal(
    scriptText({ running: true, id: DIRECT_SCRIPT_ID }, scripts, 'fr'),
    'Message dans le ciel',
  );
  assert.equal(scriptText(null, scripts, 'de'), 'Kein Skript');
});

test('planets: up first and highest first, the Moon not counted, valid in every language', () => {
  const model = planetariumModel();
  for (const language of LANGUAGES) {
    const content = buildPlanetsWidget({
      configured: true,
      online: true,
      planets,
      status: model.status,
      language,
    });
    valid(content, language);
    const items = content.components.find((c) => c.type === 'card-list').items;
    assert.equal(items.length, 8);
    const up = planets.filter((p) => p.aboveHorizon);
    assert.equal(
      content.components[0].value,
      up.filter((p) => p.key !== 'Moon').length,
      'planets up',
    );
    const order = items.map((item) => item.badge.color);
    assert.deepEqual(
      order,
      [...order].sort((a, b) => (a === 'success' ? -1 : b === 'success' ? 1 : 0)),
    );
  }
  for (const options of [
    { configured: false, online: false },
    { configured: true, online: false },
    { configured: true, online: true, status: model.status },
  ]) {
    const content = buildPlanetsWidget({ planets: [], status: null, language: 'en', ...options });
    valid(content, JSON.stringify(options));
    assert.equal(content.components[0].type, 'text');
  }
});
