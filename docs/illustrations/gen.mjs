// Widget contents for the generated illustrations, built by the real code of
// the integration: the app itself (src/app.js) and the real Stellarium
// client, wired to the fake Gladys of the SDK and the fake Stellarium of the
// tests (test/helpers/stellarium.js, answers captured on a Stellarium 26.3
// set to a made-up place, "Sky Town"): Jupiter selected, the planet tour
// running. Never real data of a user.
// Written as JSON for render.js: node gen.mjs <repo> <out.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, out] = process.argv.slice(2);
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { createApp } = await load('src/app.js');
const { createStellariumApi } = await load('src/stellarium-api.js');
const { LANGUAGES } = await load('src/i18n.js');
const { createFakeStellarium } = await load('test/helpers/stellarium.js');
const { createFakeGladys } = await import(
  pathToFileURL(join(repo, 'node_modules/@gladysassistant/integration-sdk/lib/testing.js')).href
);

const manifest = JSON.parse(readFileSync(join(repo, 'gladys-assistant-integration.json'), 'utf8'));
const WIDGET_KEYS = ['planetarium', 'planets'];
const T0 = Date.parse('2026-12-06T22:20:00Z');

/**
 * @description One language: the two widgets.
 * @param {string} language - Language.
 * @returns {Promise<object>} The widget contents.
 */
async function contents(language) {
  const stellarium = createFakeStellarium();
  stellarium.state.selected = 'Jupiter';
  stellarium.state.script = 'planets_tour.ssc';
  stellarium.state.fov = 24.5;
  const gladys = createFakeGladys({ config: { host: '192.168.1.20', port: 8090, language } });
  const app = createApp(gladys, {
    api: createStellariumApi({ transport: stellarium.transport }),
    now: () => T0,
    tickMs: 0,
    timezone: 'Europe/Paris',
  });
  await gladys.connect();
  await app.idle();
  const result = {};
  for (const key of WIDGET_KEYS) {
    result[key] = (await gladys.fake.widgetGet(key, { language, settings: {} })).data.content;
  }
  await gladys.fake.shutdown();
  return result;
}

const all = {};
for (const language of LANGUAGES) {
  all[language] = await contents(language);
}

const card = (key) => {
  const widget = manifest.widgets.find((item) => item.key === key);
  return { icon: widget.icon, label: widget.label };
};
writeFileSync(
  out,
  JSON.stringify({
    contents: all,
    images: {},
    cards: Object.fromEntries(WIDGET_KEYS.map((key) => [key, card(key)])),
  }),
);
