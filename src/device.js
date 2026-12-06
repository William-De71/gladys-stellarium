// -----------------------------------------------------------------------------
// One Gladys device: the Stellarium planetarium, with the features it has.
//
//   key                    category / type     what
//   atmosphere … night_mode switch / binary    a display switch (StelProperty,
//                                              see SWITCHES in stellarium.js)
//   time_running           switch / binary     0 pauses the time, 1 runs it
//                                              at real speed
//   landscape              text / select       the landscape (its ids)
//   sky_culture            text / select       the sky culture (its ids)
//   script                 text / select       the script running; choosing
//                                              one runs it, "none" stops it
//   selected_object        text / text         the object selected in
//                                              Stellarium (read only)
//
// A switch whose StelProperty Stellarium does not have (a module turned off)
// is left out; the lists appear once Stellarium has given their choices. The
// external ids, feature keys, categories, types and bounds are forever (the
// Discovery "Update" button compares them): see test/structure.test.js.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
} from '@gladysassistant/integration-sdk';
import { SWITCHES, LIST_PROPERTIES, NO_SCRIPT, rateName, scriptLabel } from './stellarium.js';
import { t } from './i18n.js';

const DEVICE_TYPE = 'planetarium';
const DEVICE_ID = 'stellarium';
const DEVICE_NAME = 'Stellarium';

const binary = {
  category: CATEGORIES.SWITCH,
  type: TYPES.SWITCH.BINARY,
  min: 0,
  max: 1,
  read_only: false,
  has_feedback: true,
};
const select = {
  category: CATEGORIES.TEXT,
  type: TYPES.TEXT.SELECT,
  min: 0,
  max: 0,
  read_only: false,
  has_feedback: true,
  keep_history: false,
};
const text = {
  category: CATEGORIES.TEXT,
  type: TYPES.TEXT.TEXT,
  min: 0,
  max: 0,
  read_only: true,
  has_feedback: false,
  keep_history: false,
};

const isBoolean = (value) => value === true || value === false;

/**
 * @description The supported_options of a list ({ id: name }), sorted by name.
 * @param {object} names - `{ id: name }`.
 * @returns {object[]} `[{ value, label, sort_order }]`.
 */
function optionsOf(names) {
  return Object.entries(names ?? {})
    .filter(([id]) => String(id).trim())
    .map(([id, name]) => ({ value: String(id), label: String(name || id).slice(0, 100) }))
    .sort((a, b) => a.label.localeCompare(b.label))
    .map((option, index) => ({ ...option, sort_order: index }));
}

/**
 * @description The choices of the script list: "No script", then the scripts.
 * @param {object[]} scripts - `[{ id, name }]`.
 * @param {string} language - The language.
 * @returns {object[]} The supported_options.
 */
function scriptOptions(scripts, language) {
  const list = optionsOf(
    Object.fromEntries(
      (scripts ?? []).map((script) => [script.id, script.name || scriptLabel(script.id)]),
    ),
  );
  return [
    { value: NO_SCRIPT, label: t('noScript', language), sort_order: 0 },
    ...list.map((option) => ({ ...option, sort_order: option.sort_order + 1 })),
  ];
}

/**
 * @description The features of the planetarium:
 * `{ key, value(model, language), ...fields }`.
 * @param {object} model - `{ properties, status, landscapes, skyCultures, scripts, script }`.
 * @param {string} language - The language of the choices.
 * @returns {object[]} The features, in order.
 */
function featuresOf(model, language = 'en') {
  const properties = model.properties ?? {};
  const features = Object.entries(SWITCHES)
    .filter(([, property]) => isBoolean(properties[property]))
    .map(([key, property]) => ({
      key,
      ...binary,
      value: (m) => (isBoolean(m.properties?.[property]) ? Number(m.properties[property]) : null),
    }));
  features.push({
    key: 'time_running',
    ...binary,
    value: (m) =>
      Number.isFinite(m.status?.time?.rate)
        ? Number(rateName(m.status.time.rate) !== 'paused')
        : null,
  });
  if (
    Object.keys(model.landscapes ?? {}).length > 0 &&
    properties[LIST_PROPERTIES.landscape] !== undefined
  ) {
    features.push({
      key: 'landscape',
      ...select,
      supported_options: optionsOf(model.landscapes),
      value: (m) => String(m.properties?.[LIST_PROPERTIES.landscape] ?? '') || null,
    });
  }
  if (
    Object.keys(model.skyCultures ?? {}).length > 0 &&
    properties[LIST_PROPERTIES.sky_culture] !== undefined
  ) {
    features.push({
      key: 'sky_culture',
      ...select,
      supported_options: optionsOf(model.skyCultures),
      value: (m) => String(m.properties?.[LIST_PROPERTIES.sky_culture] ?? '') || null,
    });
  }
  if (Array.isArray(model.scripts)) {
    const ids = new Set(model.scripts.map((script) => script.id));
    features.push({
      key: 'script',
      ...select,
      supported_options: scriptOptions(model.scripts, language),
      value: (m) =>
        m.script?.running && ids.has(m.script.id) ? m.script.id : m.script ? NO_SCRIPT : null,
    });
  }
  features.push({
    key: 'selected_object',
    ...text,
    value: (m, lang) => (m.status ? m.status.selected || t('nothingSelected', lang) : null),
  });
  return features;
}

/**
 * @description The ids of the device.
 * @param {object} gladys - The Gladys client (externalIds).
 * @returns {{ device: string, feature: Function }} The ids.
 */
const idsOf = (gladys) => gladys.externalIds(DEVICE_TYPE, DEVICE_ID);

/**
 * @description The feature key of a feature external id.
 * @param {string} externalId - The feature external id.
 * @returns {string} The key.
 */
const featureKey = (externalId) => String(externalId).split(':').pop();

/**
 * @description The Discovery payload of the device.
 * @param {object} gladys - The Gladys client.
 * @param {object} model - The model.
 * @param {string} language - Language of the feature names.
 * @returns {object} The device.
 */
function buildDevice(gladys, model, language = 'en') {
  const ids = idsOf(gladys);
  return {
    name: DEVICE_NAME,
    external_id: ids.device,
    model: `Stellarium ${model.version || ''}`.trim().slice(0, 100),
    should_poll: false,
    params: [
      { name: 'STELLARIUM_HOST', value: model.server?.host ?? '' },
      { name: 'STELLARIUM_PORT', value: String(model.server?.port ?? '') },
    ],
    features: featuresOf(model, language).map((feature) => {
      // eslint-disable-next-line no-unused-vars
      const { key, value, ...fields } = feature;
      return {
        ...fields,
        name: t(`feature_${key}`, language).slice(0, 100),
        external_id: ids.feature(key),
      };
    }),
  };
}

/**
 * @description The states of the device.
 * @param {object} gladys - The Gladys client.
 * @param {object} model - The model.
 * @param {string} language - Language of the text features.
 * @returns {Array<{device_feature_external_id: string, state?: number, text?: string}>} The states.
 */
function buildStates(gladys, model, language = 'en') {
  if (!model.status) return [];
  const ids = idsOf(gladys);
  return featuresOf(model, language).flatMap((feature) => {
    const state = feature.value(model, language);
    if (state === null || state === undefined) return [];
    const id = ids.feature(feature.key);
    return [
      typeof state === 'string'
        ? { device_feature_external_id: id, text: state.slice(0, 200) }
        : { device_feature_external_id: id, state },
    ];
  });
}

export {
  DEVICE_TYPE,
  DEVICE_ID,
  DEVICE_NAME,
  optionsOf,
  scriptOptions,
  featuresOf,
  idsOf,
  featureKey,
  buildDevice,
  buildStates,
};
