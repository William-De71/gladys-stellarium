// -----------------------------------------------------------------------------
// The Stellarium integration: every handler, registered on a Gladys client.
//
//   - one device, the planetarium, offered as soon as Stellarium answers;
//   - a 2 s clock reads /api/main/status with the change feed of the
//     StelProperties (propId: the full list once, then the changes only) and
//     /api/scripts/status; a Stellarium that does not answer is tried every
//     15 s; the lists (landscapes, sky cultures, scripts) are read when it
//     comes back;
//   - only the changed states are published (publishChangedStates); the scene
//     triggers fire on transitions (events.js), never for a change Gladys
//     made itself;
//   - commands: the switches, the time, the lists, the scene actions, the
//     widget buttons. Everything stays on the local network.
//
// index.js only creates the SDK client; the tests drive this module with the
// fake Gladys of the SDK and a fake Stellarium.
// -----------------------------------------------------------------------------

import { logger as sdkLogger } from '@gladysassistant/integration-sdk';
import {
  normalizeConfig,
  readLanguage,
  guessLanguage,
  resolveTimezone,
  INTERNAL_KEYS,
  AUTO_LANGUAGE,
} from './config.js';
import { createStellariumApi, StellariumError } from './stellarium-api.js';
import {
  SWITCHES,
  LIST_PROPERTIES,
  NO_SCRIPT,
  DIRECT_SCRIPT_ID,
  PLANETS,
  SPEEDS,
  julianDay,
  fromJulianDay,
  rateName,
  viewAzimuth,
  objectFacts,
  readStatus,
  messageScript,
  findScript,
  scriptLabel,
} from './stellarium.js';
import { buildDevice, buildStates, idsOf, featureKey } from './device.js';
import { TRIGGERS, SCENE_ACTIONS, ANY, detectEvents } from './events.js';
import { WIDGETS, WIDGET_ACTIONS, buildPlanetariumWidget, buildPlanetsWidget } from './widgets.js';
import { t, all, isLanguage, formatLocalTime } from './i18n.js';

const ACTIONS = { TEST: 'test_connection' };
const TICK_MS = 2000;
// A Stellarium that does not answer is tried this often.
const RETRY_MS = 15 * 1000;
// The planets widget asks Stellarium 8 times: kept this long.
const PLANETS_CACHE_MS = 60 * 1000;
// requestWidgetRefresh: at most once every 10 s per widget.
const WIDGET_REFRESH_GAP_MS = 10 * 1000;
// publishChangedStates also re-sends an unchanged value this old.
const HEARTBEAT_MS = 30 * 60 * 1000;
// A change Gladys made is expected in the next readings for this long.
const EXPECT_MS = 15 * 1000;

const round = (n, digits = 1) => Math.round(n * 10 ** digits) / 10 ** digits;

/**
 * @description Register every handler of the integration on a Gladys client.
 * @param {object} gladys - A GladysIntegration (or the fake Gladys of the SDK).
 * @param {object} [options] - Options.
 * @param {object} [options.api] - A Stellarium client (tests).
 * @param {Function} [options.now] - `() => ms` (tests).
 * @param {number} [options.tickMs] - Clock period, 0 for none (tests).
 * @param {string} [options.timezone] - IANA timezone (language guess).
 * @param {object} [options.logger] - Logger.
 * @returns {object} Handles for the tests.
 */
function createApp(
  gladys,
  {
    api = createStellariumApi(),
    now = () => Date.now(),
    tickMs = TICK_MS,
    timezone = resolveTimezone(),
    logger = sdkLogger,
  } = {},
) {
  let config = normalizeConfig({});
  let language = null;
  const model = {
    server: null,
    version: '',
    properties: {},
    propId: -2,
    status: null,
    landscapes: {},
    skyCultures: {},
    scripts: null,
    script: null,
  };
  let online = false;
  let lastError = null;
  let nextReadAt = 0;
  let snapshot = null;
  let lastDiscovery = null;
  let lastStatus = null;
  let lastWidgetSignature = null;
  let listsLoaded = false;
  let reading = null;
  let readAgain = false;
  let timer = null;
  let running = Promise.resolve();
  let planetsCache = null;
  const expected = { selected: null, selectedUntil: 0, scripts: new Map() };
  const widgetRefreshedAt = new Map();

  const textLanguage = () =>
    config.language !== AUTO_LANGUAGE ? config.language : (language ?? guessLanguage(timezone));
  const created = () =>
    (gladys.devices ?? []).some((device) => device.external_id === idsOf(gladys).device);
  const serverText = () => (config.server ? `${config.server.host}:${config.server.port}` : '');

  // --- Publishing ---------------------------------------------------------------

  /** @description Offer the planetarium on the Discovery screen. */
  async function publishDiscovery({ force = false } = {}) {
    if (!gladys.connected) return;
    const devices = model.status ? [buildDevice(gladys, model, textLanguage())] : [];
    const signature = JSON.stringify(devices);
    if (!force && signature === lastDiscovery) return;
    try {
      await gladys.publishDiscoveredDevices(devices);
      lastDiscovery = signature;
    } catch (err) {
      logger.error('Unable to publish the discovered devices', err);
    }
  }

  /** @description Publish the changed states of the planetarium, once created. */
  async function publishStates() {
    if (!gladys.connected || !online || !created()) return;
    const states = buildStates(gladys, model, textLanguage());
    if (states.length === 0) return;
    try {
      await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    } catch (err) {
      logger.error('Unable to publish the states', err);
    }
  }

  /**
   * @description Ask Gladys to fetch widgets again (10 s apart at least).
   * @param {string[]} [keys] - The widgets.
   */
  function refreshWidgets(keys = Object.values(WIDGETS)) {
    if (!gladys.connected) return;
    keys.forEach((key) => {
      const last = widgetRefreshedAt.get(key) ?? -Infinity;
      if (now() - last < WIDGET_REFRESH_GAP_MS) return;
      widgetRefreshedAt.set(key, now());
      try {
        gladys.requestWidgetRefresh(key);
      } catch (err) {
        logger.warn(`Unable to refresh the widget ${key}: ${err.message}`);
      }
    });
  }

  /**
   * @description The message of the current state.
   * @returns {{connected: boolean, message: object}} The status.
   */
  function statusMessage() {
    if (!config.server) return { connected: false, message: all('statusNoAddress') };
    if (online) {
      return {
        connected: true,
        message: all('statusOk', {
          version: model.version,
          server: serverText(),
          place: model.status?.location?.name || '—',
        }),
      };
    }
    if (lastError?.kind === 'auth') return { connected: false, message: all('statusAuth') };
    return {
      connected: false,
      message: all('statusDown', { server: serverText(), error: lastError?.message ?? '…' }),
    };
  }

  /** @description Show the state in the Configuration screen. */
  async function reportStatus() {
    const status = statusMessage();
    const signature = JSON.stringify(status);
    if (!gladys.connected || signature === lastStatus) return;
    lastStatus = signature;
    try {
      await gladys.setConnectionStatus(status.connected, status.message);
    } catch (err) {
      lastStatus = null;
      logger.error('Unable to report the status', err);
    }
  }

  /**
   * @description Fire a scene event; a refusal is logged, never thrown.
   * @param {string} key - The trigger.
   * @param {object} data - Its data.
   */
  async function fire(key, data) {
    try {
      await gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.warn(`Scene event ${key} refused: ${err.message}`);
    }
  }

  // --- Readings ------------------------------------------------------------------

  /** @description The lists of choices: landscapes, sky cultures, scripts and their names. */
  async function loadLists() {
    const server = config.server;
    const [landscapes, skyCultures, ids] = await Promise.all([
      api.json(server, 'view/listlandscape').catch(() => ({})),
      api.json(server, 'view/listskyculture').catch(() => ({})),
      api.json(server, 'scripts/list').catch(() => null),
    ]);
    model.landscapes = landscapes && typeof landscapes === 'object' ? landscapes : {};
    model.skyCultures = skyCultures && typeof skyCultures === 'object' ? skyCultures : {};
    if (Array.isArray(ids)) {
      const known = new Map((model.scripts ?? []).map((script) => [script.id, script.name]));
      const scripts = [];
      // One request per script, once: Stellarium is local and answers fast.
      for (const id of ids.filter((item) => typeof item === 'string' && item.trim())) {
        let name = known.get(id);
        if (!name) {
          const info = await api.json(server, 'scripts/info', { id }).catch(() => null);
          name = String(info?.name_localized || info?.name || '').trim() || scriptLabel(id);
        }
        scripts.push({ id, name: name.slice(0, 100) });
      }
      model.scripts = scripts;
    }
    listsLoaded = true;
  }

  /** @description One reading of Stellarium. */
  async function readOnce() {
    if (!config.server) {
      online = false;
      lastError = null;
      return;
    }
    const wasOnline = online;
    try {
      const { data, version } = await api.status(config.server, { propId: model.propId });
      const status = readStatus(data, model.properties);
      if (status.propId !== null) model.propId = status.propId;
      const scriptStatus = await api.json(config.server, 'scripts/status');
      model.script = {
        running: scriptStatus?.scriptIsRunning === true,
        id: scriptStatus?.scriptIsRunning ? String(scriptStatus.runningScriptId ?? '') : '',
      };
      model.status = status;
      model.version = version || model.version;
      model.server = config.server;
      online = true;
      lastError = null;
      nextReadAt = now() + tickMs;
      if (!wasOnline || !listsLoaded) {
        await loadLists();
        logger.info(`Stellarium ${model.version} answers on ${serverText()}`);
      }
    } catch (err) {
      online = false;
      lastError =
        err instanceof StellariumError
          ? err
          : new StellariumError(err.message, { kind: 'network' });
      // A new connection starts the change feed again.
      model.propId = -2;
      nextReadAt = now() + RETRY_MS;
      if (wasOnline) logger.warn(`Stellarium on ${serverText()}: ${err.message}`);
    }
  }

  /**
   * @description The details of an object (scene events, actions); null when unknown.
   * @param {string} [name] - The object; absent: the selected one.
   * @returns {Promise<object|null>} objectFacts().
   */
  async function objectInfo(name) {
    try {
      const map = await api.json(config.server, 'objects/info', {
        ...(name ? { name } : {}),
        format: 'map',
      });
      return map?.found === false ? null : objectFacts(map);
    } catch (err) {
      if (err instanceof StellariumError && err.kind === 'not_found') return null;
      throw err;
    }
  }

  /** @description Fire the scene events of the last reading. */
  async function fireEvents() {
    if (expected.selectedUntil < now()) expected.selected = null;
    for (const [id, until] of expected.scripts) if (until < now()) expected.scripts.delete(id);
    const result = detectEvents(
      snapshot,
      { online, selected: model.status?.selected ?? '', script: model.script?.id ?? '' },
      { now: now(), expected: { selected: expected.selected, scripts: expected.scripts } },
    );
    if (result.snapshot.selected !== snapshot?.selected) expected.selected = null;
    snapshot = result.snapshot;
    if (!created()) return;
    for (const event of result.events) {
      const data = { ...event.data };
      if (event.key === TRIGGERS.OBJECT_SELECTED) {
        const facts = await objectInfo().catch(() => null);
        Object.assign(data, {
          object_name: facts?.name || data.object,
          type: facts?.type ?? '',
          above_horizon: facts?.aboveHorizon ?? false,
          altitude: facts?.altitude ?? null,
          magnitude: facts?.magnitude ?? null,
        });
      }
      if (event.key === TRIGGERS.SCRIPT_STARTED || event.key === TRIGGERS.SCRIPT_FINISHED) {
        const known = (model.scripts ?? []).find((script) => script.id === data.script);
        data.name = known?.name ?? scriptLabel(data.script);
      }
      await fire(event.key, data);
    }
  }

  /** @description What the planetarium widget shows, to refresh it on a change. */
  function widgetSignature() {
    const status = model.status;
    return JSON.stringify([
      Boolean(config.server),
      online,
      status?.selected,
      status?.location?.name,
      status ? rateName(status.time.rate) : null,
      status?.time?.isNow,
      Number.isFinite(status?.fov) ? round(status.fov) : null,
      model.script?.id,
    ]);
  }

  /**
   * @description Read, publish, fire. One reading at a time: a request
   * during a reading runs again right after it.
   * @returns {Promise<void>} Done.
   */
  function read() {
    if (reading) {
      readAgain = true;
      return reading;
    }
    reading = (async () => {
      do {
        readAgain = false;
        await readOnce();
        await publishDiscovery();
        await publishStates();
        await fireEvents();
        await reportStatus();
        const signature = widgetSignature();
        if (signature !== lastWidgetSignature) {
          lastWidgetSignature = signature;
          refreshWidgets([WIDGETS.PLANETARIUM]);
        }
      } while (readAgain);
    })().finally(() => {
      reading = null;
    });
    return reading;
  }

  /** @description The clock. */
  async function tick() {
    if (!gladys.connected || now() < nextReadAt) return;
    await read();
  }

  // --- Commands ---------------------------------------------------------------------

  /** @description The server, or an error when none is typed or it is down. */
  function requireServer() {
    if (!config.server) throw new Error('Enter the address of Stellarium in the configuration');
    return config.server;
  }

  /**
   * @description Set a StelProperty.
   * @param {string} id - The property.
   * @param {string|number|boolean} value - Its value.
   * @returns {Promise<void>} Done.
   */
  async function setProperty(id, value) {
    await api.post(requireServer(), 'stelproperty/set', { id, value: String(value) });
    model.properties[id] = value;
  }

  /**
   * @description Run a script by its id; a script running is stopped first.
   * @param {string} id - The script.
   * @returns {Promise<void>} Done.
   */
  async function runScript(id) {
    const server = requireServer();
    expected.scripts.set(id, now() + EXPECT_MS);
    try {
      await api.post(server, 'scripts/run', { id });
    } catch (err) {
      if (!/already running/i.test(err.message)) throw err;
      await api.post(server, 'scripts/stop');
      await api.post(server, 'scripts/run', { id });
    }
  }

  /**
   * @description Point Stellarium at an object.
   * @param {string} name - The object.
   * @param {string} [mode] - center, zoom or mark.
   * @returns {Promise<boolean>} Found.
   */
  async function pointAt(name, mode = 'center') {
    const answer = await api.post(requireServer(), 'main/focus', {
      target: name,
      mode: ['center', 'zoom', 'mark'].includes(mode) ? mode : 'center',
    });
    return answer === 'true';
  }

  /**
   * @description Set the time and its speed.
   * @param {object} options - `{ at: ms|null, speed: string }`.
   * @returns {Promise<void>} Done.
   */
  async function setTime({ at = null, speed = 'keep' } = {}) {
    const server = requireServer();
    const params = {};
    if (at !== null) params.time = julianDay(at);
    if (speed in SPEEDS) params.timerate = SPEEDS[speed];
    if (Object.keys(params).length > 0) await api.post(server, 'main/time', params);
  }

  /** @description Back to the current time, at real speed. */
  async function backToNow() {
    await api.post(requireServer(), 'stelaction/do', { id: 'actionReturn_To_Current_Time' });
    await api.post(requireServer(), 'main/time', { timerate: SPEEDS.real });
  }

  /** @description The next selection comes from Gladys: no scene event for it. */
  function expectSelection() {
    expected.selected = ANY;
    expected.selectedUntil = now() + EXPECT_MS;
  }

  /** @description Read again soon (after a command). */
  function readSoon() {
    nextReadAt = 0;
    running = read();
  }

  gladys.onSetValue(async (device, feature, value) => {
    if (device.external_id !== idsOf(gladys).device) throw new Error('Unknown device');
    const key = featureKey(feature.external_id);
    if (key in SWITCHES) {
      await setProperty(SWITCHES[key], Number(value) === 1);
    } else if (key === 'time_running') {
      await api.post(requireServer(), 'main/time', {
        timerate: Number(value) === 1 ? SPEEDS.real : 0,
      });
    } else if (key === 'landscape' || key === 'sky_culture') {
      const names = key === 'landscape' ? model.landscapes : model.skyCultures;
      const id = String(value);
      if (!(id in names)) throw new Error(`Unknown ${key.replace('_', ' ')} ${id}`);
      await setProperty(LIST_PROPERTIES[key], id);
    } else if (key === 'script') {
      const id = String(value);
      if (id === NO_SCRIPT) {
        await api.post(requireServer(), 'scripts/stop');
      } else {
        if (!(model.scripts ?? []).some((script) => script.id === id))
          throw new Error(`Unknown script ${id}`);
        await runScript(id);
      }
    } else {
      throw new Error(`The feature ${key} cannot be set`);
    }
    readSoon();
  });

  // --- Scene actions ----------------------------------------------------------------

  /**
   * @description The outputs of an object.
   * @param {object|null} facts - objectFacts().
   * @param {string} typed - The name asked.
   * @returns {object} The outputs.
   */
  const objectOutputs = (facts, typed) => ({
    found: Boolean(facts),
    object: facts?.localizedName || facts?.name || typed,
    above_horizon: facts?.aboveHorizon ?? false,
    altitude: facts?.altitude ?? 0,
    azimuth: facts?.azimuth ?? 0,
  });

  gladys.onSceneAction(SCENE_ACTIONS.POINT_AT, async (fields = {}) => {
    const name = String(fields.object ?? '').trim();
    if (!name) throw new Error('Enter an object');
    // Expected before the request: a reading in between must not fire.
    expectSelection();
    const found = await pointAt(name, fields.mode);
    if (!found) expected.selected = null;
    const facts = found ? await objectInfo(name).catch(() => null) : null;
    readSoon();
    return objectOutputs(found ? (facts ?? { name }) : null, name);
  });

  gladys.onSceneAction(SCENE_ACTIONS.OBJECT_INFO, async (fields = {}) => {
    const name = String(fields.object ?? '').trim();
    if (!name) throw new Error('Enter an object');
    requireServer();
    const facts = await objectInfo(name);
    return {
      ...objectOutputs(facts, name),
      type: facts?.type ?? '',
      magnitude: facts?.magnitude ?? 0,
      rise: facts?.rise ?? '',
      transit: facts?.transit ?? '',
      set: facts?.set ?? '',
      constellation: facts?.constellation ?? '',
    };
  });

  gladys.onSceneAction(SCENE_ACTIONS.RUN_SCRIPT, async (fields = {}) => {
    requireServer();
    if (!model.scripts) await loadLists();
    const id = findScript(fields.script, model.scripts ?? []);
    if (!id) throw new Error(`Unknown script ${String(fields.script ?? '').slice(0, 100)}`);
    await runScript(id);
    readSoon();
    return { script: id };
  });

  gladys.onSceneAction(SCENE_ACTIONS.STOP_SCRIPT, async () => {
    await api.post(requireServer(), 'scripts/stop');
    readSoon();
    return undefined;
  });

  gladys.onSceneAction(SCENE_ACTIONS.SHOW_MESSAGE, async (fields = {}) => {
    const text = String(fields.text ?? '').trim();
    if (!text) throw new Error('Enter a message');
    const server = requireServer();
    const code = messageScript({
      text,
      seconds: fields.duration_seconds,
      size: fields.size,
      color: fields.color,
    });
    try {
      await api.post(server, 'scripts/direct', { code });
    } catch (err) {
      if (!/already running/i.test(err.message)) throw err;
      throw new Error('A script is running in Stellarium: the message waits for its end', {
        cause: err,
      });
    }
    readSoon();
    return undefined;
  });

  gladys.onSceneAction(SCENE_ACTIONS.SET_TIME, async (fields = {}) => {
    const typed = String(fields.date ?? '').trim();
    let at = null;
    if (typed) {
      at = Date.parse(typed);
      if (!Number.isFinite(at)) throw new Error(`Unreadable date ${typed.slice(0, 40)}`);
    }
    const speed = String(fields.speed ?? 'keep');
    if (!typed && speed === 'keep') {
      await backToNow();
    } else {
      await setTime({ at, speed });
    }
    readSoon();
    const time = at ?? now();
    return { utc: new Date(time).toISOString() };
  });

  gladys.onSceneAction(SCENE_ACTIONS.SET_VIEW, async (fields = {}) => {
    const server = requireServer();
    const azimuth = Number(fields.azimuth);
    const altitude = Number(fields.altitude);
    const fov = Number(fields.fov);
    const has = (key) => fields[key] !== undefined && fields[key] !== null && fields[key] !== '';
    const params = {};
    if (has('azimuth') && Number.isFinite(azimuth)) params.az = viewAzimuth(azimuth);
    if (has('altitude') && Number.isFinite(altitude))
      params.alt = (Math.max(-90, Math.min(90, altitude)) * Math.PI) / 180;
    if (Object.keys(params).length > 0) {
      // A view set by hand would be pulled back to a tracked object.
      await api.post(server, 'main/focus', {});
      await api.post(server, 'main/view', params);
    }
    if (has('fov') && Number.isFinite(fov) && fov > 0) {
      await api.post(server, 'main/fov', { fov: Math.min(360, Math.max(0.001, fov)) });
    }
    readSoon();
    return undefined;
  });

  gladys.onSceneAction(SCENE_ACTIONS.SET_LOCATION, async (fields = {}) => {
    const server = requireServer();
    const houses = await gladys.getHouses();
    const house =
      houses.find((item) => item.selector === fields.house) ??
      (fields.house ? null : houses.find((item) => item.latitude !== null));
    if (!house) throw new Error('Unknown house');
    if (house.latitude === null || house.longitude === null)
      throw new Error(`The house ${house.name} has no position in Gladys`);
    await api.post(server, 'location/setlocationfields', {
      latitude: house.latitude,
      longitude: house.longitude,
      name: house.name.slice(0, 60),
      planet: 'Earth',
    });
    readSoon();
    return { place: house.name };
  });

  // --- Configuration button ----------------------------------------------------------

  gladys.onAction(ACTIONS.TEST, async () => {
    nextReadAt = 0;
    listsLoaded = false;
    await read();
    return all((lang) => {
      const parts = [statusMessage().message[lang]];
      if (online && model.status) {
        const time = model.status.time;
        parts.push(
          t('testDetails', lang, {
            scripts: model.scripts?.length ?? 0,
            landscapes: Object.keys(model.landscapes).length,
            time: `${formatLocalTime(time.local, lang, { date: true })} (${time.timeZone})`,
            selected: model.status.selected || t('nothingSelected', lang),
          }),
        );
      }
      return parts.join(' · ').slice(0, 2000);
    });
  });

  // --- Widgets ------------------------------------------------------------------------

  /**
   * @description Remember the language of the last widget request.
   * @param {string} lang - The language of the request.
   */
  function rememberLanguage(lang) {
    if (!isLanguage(lang) || lang === language) return;
    const before = textLanguage();
    language = lang;
    gladys
      .setConfig({ [INTERNAL_KEYS.language]: lang })
      .catch((err) => logger.warn(`Unable to store the language: ${err.message}`));
    if (textLanguage() !== before) {
      publishDiscovery();
      publishStates();
    }
  }

  gladys.onWidgetGet(WIDGETS.PLANETARIUM, async ({ language: lang } = {}) => {
    rememberLanguage(lang);
    return buildPlanetariumWidget({
      configured: Boolean(config.server),
      online,
      status: model.status,
      script: model.script,
      scripts: model.scripts ?? [],
      language: isLanguage(lang) ? lang : textLanguage(),
    });
  });

  /**
   * @description The Moon and the planets, computed by Stellarium (kept a minute).
   * @returns {Promise<object[]>} `[{ key, ...objectFacts }]`.
   */
  async function planets() {
    if (planetsCache && now() - planetsCache.at < PLANETS_CACHE_MS) return planetsCache.list;
    const list = [];
    for (const key of PLANETS) {
      const facts = await objectInfo(key).catch(() => null);
      if (facts) list.push({ key, ...facts });
    }
    planetsCache = { at: now(), list };
    return list;
  }

  gladys.onWidgetGet(WIDGETS.PLANETS, async ({ language: lang } = {}) => {
    rememberLanguage(lang);
    const list = config.server && online ? await planets() : [];
    return buildPlanetsWidget({
      configured: Boolean(config.server),
      online,
      planets: list,
      status: model.status,
      language: isLanguage(lang) ? lang : textLanguage(),
    });
  });

  /**
   * @description The buttons of the widgets.
   * @param {string} actionKey - The button.
   * @returns {Promise<object>} The toast.
   */
  async function widgetAction(actionKey) {
    if (!Object.values(WIDGET_ACTIONS).includes(actionKey)) {
      throw new Error(`Unknown button ${actionKey}`);
    }
    if (!online) return all('toastOffline');
    try {
      let toast;
      switch (actionKey) {
        case WIDGET_ACTIONS.NOW:
          await backToNow();
          toast = all('toastNow');
          break;
        case WIDGET_ACTIONS.PAUSE:
          await api.post(requireServer(), 'main/time', { timerate: 0 });
          toast = all('toastPaused');
          break;
        case WIDGET_ACTIONS.PLAY:
          await api.post(requireServer(), 'main/time', { timerate: SPEEDS.real });
          toast = all('toastPlaying');
          break;
        case WIDGET_ACTIONS.STOP_SCRIPT:
          await api.post(requireServer(), 'scripts/stop');
          toast = all('toastStopped');
          break;
        default:
          expectSelection();
          await pointAt('Moon', 'center');
          toast = all('toastMoon');
      }
      readSoon();
      return toast;
    } catch (err) {
      logger.warn(`Widget action ${actionKey} failed: ${err.message}`);
      return all((lang) => t('toastFailed', lang, { error: err.message.slice(0, 120) }));
    }
  }
  Object.values(WIDGETS).forEach((key) => gladys.onWidgetAction(key, widgetAction));

  // --- Devices and configuration --------------------------------------------------

  gladys.onScanRequest(async () => {
    nextReadAt = 0;
    listsLoaded = false;
    await read();
    await publishDiscovery({ force: true });
  });

  gladys.onDeviceCreated(async (device) => {
    if (device.external_id !== idsOf(gladys).device) return;
    await publishStates();
    refreshWidgets();
  });

  gladys.onDeviceUpdated(async (device) => {
    if (device.external_id === idsOf(gladys).device) await publishStates();
  });

  /**
   * @description Take a configuration.
   * @param {object} raw - The raw configuration.
   * @returns {boolean} The server changed.
   */
  function applyConfig(raw) {
    const before = JSON.stringify(config.server);
    config = normalizeConfig(raw);
    language = readLanguage(raw, language);
    const changed = JSON.stringify(config.server) !== before;
    if (changed) {
      online = false;
      lastError = null;
      model.propId = -2;
      model.properties = {};
      listsLoaded = false;
      planetsCache = null;
      snapshot = null;
      nextReadAt = 0;
    }
    return changed;
  }

  gladys.onConfigUpdated(async (raw) => {
    const previousLanguage = textLanguage();
    const changed = applyConfig(raw);
    if (changed) {
      await read();
    } else if (textLanguage() !== previousLanguage) {
      await publishDiscovery();
      await publishStates();
    }
    await reportStatus();
    refreshWidgets();
  });

  gladys.on('connected', async () => {
    applyConfig(gladys.config ?? {});
    lastStatus = null;
    lastDiscovery = null;
    nextReadAt = 0;
    running = read();
    await running;
    if (tickMs > 0 && timer === null) {
      timer = setInterval(() => {
        running = tick().catch((err) => logger.error('Tick failed', err));
      }, tickMs);
      timer.unref?.();
    }
  });

  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  gladys.handleShutdown(async (signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    stop();
    await running;
  });

  return {
    tick,
    stop,
    read,
    model: () => model,
    online: () => online,
    idle: async () => {
      let last;
      do {
        last = running;
        await last;
        await reading;
      } while (last !== running);
    },
  };
}

export { ACTIONS, TICK_MS, RETRY_MS, DIRECT_SCRIPT_ID, fromJulianDay, createApp };
