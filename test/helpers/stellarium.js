// -----------------------------------------------------------------------------
// A fake Stellarium answering like the Remote Control plug-in of Stellarium
// 26.3 (the answers of test/fixtures/stellarium.json were captured on a real
// one), as a `transport` for createStellariumApi: no network.
//
// Like the real one: errors are HTTP 200 "error: …", an unknown object is 404,
// a wrong password 401, a POST whose header names are not capitalized loses
// its form body, the property feed sends everything for propId -2 and then the
// changes only, a script cannot start while another runs.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';

const FIXTURE = JSON.parse(
  readFileSync(new URL('../fixtures/stellarium.json', import.meta.url), 'utf8'),
);
const DIRECT = '<Direct script input>';

/**
 * @description Create a fake Stellarium.
 * @param {object} [options] - Options.
 * @param {string} [options.password] - The password ('' : none).
 * @returns {object} `{ transport, state, requests, posts(path), setSelection(name) }`.
 */
function createFakeStellarium({ password = '' } = {}) {
  const state = {
    down: false,
    properties: structuredClone(FIXTURE.properties),
    changes: [],
    selected: '',
    jday: 2461381.4305,
    rate: 1 / 86400,
    isNow: true,
    fov: 60,
    location: { name: 'Sky Town', latitude: 45.5, longitude: 4.8, altitude: 200, planet: 'Earth' },
    script: '',
    lastDirect: null,
    lastView: null,
  };
  const requests = [];

  const setProperty = (id, value) => {
    state.properties[id] = value;
    state.changes.push([id, value]);
  };
  const ok = (text = 'ok', status = 200) => ({
    status,
    headers: { server: `Stellarium RemoteControl ${FIXTURE.version}` },
    text,
  });
  const json = (value) => ok(JSON.stringify(value));

  const objectMap = (name) => {
    const key = Object.keys(FIXTURE.objects).find((k) => k.toLowerCase() === name.toLowerCase());
    return key ? FIXTURE.objects[key] : null;
  };

  /**
   * @description The status answer.
   * @param {number} propId - The id the client gives.
   * @returns {object} The JSON.
   */
  function status(propId) {
    // Like MainService: -2 (or an id it does not know) = everything; -1 =
    // the state after the first full list; n = the changes after n.
    const count = state.changes.length;
    const id = count === 0 ? -1 : count;
    let changes = {};
    if (propId === -2 || propId > count || propId < -1) {
      changes = { ...state.properties };
    } else {
      for (const [key, value] of state.changes.slice(Math.max(0, propId))) changes[key] = value;
    }
    return {
      location: { ...state.location, landscapeKey: '', region: 'Europe', role: 'X', state: '' },
      selectioninfo: state.selected
        ? `<h2 dir="ltr">${state.selected}</h2>Type: <b>planet</b>`
        : '',
      time: {
        jday: state.jday,
        deltaT: 0.00079,
        gmtShift: 1 / 24,
        timeZone: 'UTC+01:00',
        utc: '2026-12-06T22:20:00.157Z',
        local: '2026-12-06T23:20:00.157',
        isTimeNow: state.isNow,
        timerate: state.rate,
      },
      view: { fov: state.fov },
      propertyChanges: { id, changes },
    };
  }

  /**
   * @description Answer one request (the transport of createStellariumApi).
   * @param {object} req - `{ host, port, method, path, headers, body }`.
   * @returns {Promise<object>} `{ status, headers, text }`.
   */
  async function transport(req) {
    requests.push(req);
    if (state.down)
      throw Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    if (password) {
      const expected = `Basic ${Buffer.from(`:${password}`).toString('base64')}`;
      if (req.headers.Authorization !== expected) return ok('HTTP 401 Not Authorized', 401);
    }
    const [pathname, query = ''] = req.path.split('?');
    const path = pathname.replace(/^\/api\//, '');
    // QtWebApp reads "Content-Length" with its case: otherwise no form.
    const form =
      req.method === 'POST' && req.headers['Content-Length']
        ? new URLSearchParams(req.body?.toString('utf8') ?? '')
        : new URLSearchParams();
    const params = req.method === 'GET' ? new URLSearchParams(query) : form;

    switch (`${req.method} ${path}`) {
      case 'GET main/status':
        return json(status(Number(params.get('propId') ?? -2)));
      case 'GET scripts/status':
        return json({ scriptIsRunning: Boolean(state.script), runningScriptId: state.script });
      case 'GET scripts/list':
        return json(Object.keys(FIXTURE.scripts));
      case 'GET scripts/info': {
        const id = params.get('id');
        if (!FIXTURE.scripts[id]) return ok('error: unknown script');
        return json({ id, name: FIXTURE.scripts[id], name_localized: FIXTURE.scripts[id] });
      }
      case 'GET view/listlandscape':
        return json(FIXTURE.landscapes);
      case 'GET view/listskyculture':
        return json(FIXTURE.skyCultures);
      case 'GET objects/info': {
        const name = params.get('name') ?? state.selected;
        if (!name) return ok('no current selection, and no name parameter given', 404);
        const map = objectMap(name);
        return map ? json(map) : ok('object name not found', 404);
      }
      case 'POST stelproperty/set': {
        const id = params.get('id');
        if (!id || !(id in state.properties)) return ok('error: unknown property');
        const value = params.get('value');
        setProperty(
          id,
          typeof state.properties[id] === 'boolean' ? value !== 'false' && value !== '' : value,
        );
        return ok();
      }
      case 'POST main/focus': {
        const target = params.get('target');
        if (!target) {
          state.selected = '';
          return ok('true');
        }
        const map = objectMap(target);
        if (!map) return ok('false');
        state.selected = map['localized-name'];
        return ok('true');
      }
      case 'POST main/time': {
        const time = params.get('time');
        const rate = params.get('timerate');
        if (time === null && rate === null)
          return ok('error: invalid parameters, use time/timerate as double values');
        if (time !== null) {
          state.jday = Number(time);
          state.isNow = false;
        }
        if (rate !== null) state.rate = Number(rate);
        return ok();
      }
      case 'POST stelaction/do':
        if (params.get('id') !== 'actionReturn_To_Current_Time')
          return ok('error: invalid id parameter');
        state.isNow = true;
        return ok();
      case 'POST main/view':
        if (!params.has('az') && !params.has('alt'))
          return ok('requires at least one of az,alt,j2000,jNow,altAz parameters', 400);
        state.lastView = { az: Number(params.get('az')), alt: Number(params.get('alt')) };
        return ok();
      case 'POST main/fov':
        if (!params.get('fov')) return ok('requires fov parameter', 400);
        state.fov = Number(params.get('fov'));
        return ok();
      case 'POST scripts/run': {
        const id = params.get('id');
        if (state.script) return ok('error: a script is already running');
        if (!FIXTURE.scripts[id]) return ok('error: could not prepare script, wrong id?');
        state.script = id;
        return ok();
      }
      case 'POST scripts/direct':
        if (!params.get('code')) return ok('need parameter: code', 400);
        if (state.script) return ok('error: a script is already running');
        state.script = DIRECT;
        state.lastDirect = params.get('code');
        return ok();
      case 'POST scripts/stop':
        state.script = '';
        return ok();
      case 'POST location/setlocationfields':
        Object.assign(state.location, {
          name: params.get('name') ?? state.location.name,
          latitude: Number(params.get('latitude')),
          longitude: Number(params.get('longitude')),
        });
        return ok();
      default:
        return ok(`Method ${req.method} not allowed for service ${path}`, 405);
    }
  }

  return {
    transport,
    state,
    requests,
    fixture: FIXTURE,
    posts: (path) =>
      requests
        .filter((req) => req.method === 'POST' && req.path === `/api/${path}`)
        .map((req) => Object.fromEntries(new URLSearchParams(req.body?.toString('utf8') ?? ''))),
    /** @param {string} id - A property. @param {*} value - Set by the user in Stellarium. */
    setProperty,
  };
}

export { FIXTURE, DIRECT, createFakeStellarium };
