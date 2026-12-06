import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStellariumApi, parseServer, StellariumError } from '../src/stellarium-api.js';
import { createFakeStellarium } from './helpers/stellarium.js';

const server = { host: '192.168.1.20', port: 8090, password: '' };

test('parseServer: an address, a name, a port, a URL; nothing else', () => {
  assert.deepEqual(parseServer('192.168.1.20'), { host: '192.168.1.20', port: 8090 });
  assert.deepEqual(parseServer('192.168.1.20', 8091), { host: '192.168.1.20', port: 8091 });
  assert.deepEqual(parseServer('Planetarium.local:8095', 8090), {
    host: 'planetarium.local',
    port: 8095,
  });
  assert.deepEqual(parseServer('http://pc:8090/index.html'), { host: 'pc', port: 8090 });
  assert.deepEqual(parseServer('[fd00::20]:8090'), { host: 'fd00::20', port: 8090 });
  assert.deepEqual(parseServer('fd00::20'), { host: 'fd00::20', port: 8090 });
  assert.deepEqual(parseServer('pc', 'nope'), { host: 'pc', port: 8090 });
  assert.deepEqual(parseServer('pc', 70000), { host: 'pc', port: 8090 });
  assert.equal(parseServer(''), null);
  assert.equal(parseServer('   '), null);
  assert.equal(parseServer(undefined), null);
  assert.equal(parseServer('bad host/with space'), null);
});

test('a POST sends a form with capitalized header names (QtWebApp reads them with their case)', async () => {
  const seen = [];
  const api = createStellariumApi({
    transport: async (req) => {
      seen.push(req);
      return { status: 200, headers: {}, text: 'ok' };
    },
  });
  assert.equal(
    await api.post(server, 'stelproperty/set', { id: 'StelApp.nightMode', value: 'false' }),
    'ok',
  );
  const [req] = seen;
  assert.equal(req.method, 'POST');
  assert.equal(req.path, '/api/stelproperty/set');
  assert.equal(req.headers['Content-Type'], 'application/x-www-form-urlencoded');
  assert.equal(req.headers['Content-Length'], String(req.body.length));
  assert.equal(req.body.toString(), 'id=StelApp.nightMode&value=false');
  assert.equal(req.headers.Authorization, undefined);
  assert.equal(
    Object.keys(req.headers).some((name) => name === name.toLowerCase()),
    false,
  );
});

test('a GET puts its parameters in the query; the password goes as Basic with an empty user', async () => {
  const fake = createFakeStellarium({ password: 's3cret' });
  const api = createStellariumApi({ transport: fake.transport });
  const map = await api.json({ ...server, password: 's3cret' }, 'objects/info', {
    name: 'Mars',
    format: 'map',
  });
  assert.equal(map.name, 'Mars');
  assert.equal(fake.requests[0].path, '/api/objects/info?name=Mars&format=map');
  assert.equal(
    fake.requests[0].headers.Authorization,
    `Basic ${Buffer.from(':s3cret').toString('base64')}`,
  );
  await assert.rejects(
    api.json({ ...server, password: 'wrong' }, 'scripts/list'),
    (err) => err instanceof StellariumError && err.kind === 'auth' && err.status === 401,
  );
});

test('the status gives the version of Stellarium from the Server header', async () => {
  const fake = createFakeStellarium();
  const api = createStellariumApi({ transport: fake.transport });
  const { data, version } = await api.status(server, { propId: -2 });
  assert.equal(version, '26.3.0');
  assert.equal(data.view.fov, 60);
  assert.ok(Object.keys(data.propertyChanges.changes).length > 100);
});

test('errors: "error:" bodies in HTTP 200, 404, other HTTP codes, no answer, not JSON', async () => {
  const answers = {
    '/api/a': { status: 200, text: 'error: a script is already running' },
    '/api/b': { status: 404, text: 'object name not found' },
    '/api/c': { status: 400, text: 'requires fov parameter' },
    '/api/d': { status: 200, text: '<html>' },
  };
  const api = createStellariumApi({
    transport: async (req) => {
      if (req.path === '/api/down') throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' });
      return { headers: {}, ...answers[req.path] };
    },
  });
  await assert.rejects(api.post(server, 'a'), {
    name: 'StellariumError',
    message: 'a script is already running',
    kind: 'refused',
  });
  await assert.rejects(api.json(server, 'b'), { kind: 'not_found', status: 404 });
  await assert.rejects(api.post(server, 'c'), { message: 'HTTP 400: requires fov parameter' });
  await assert.rejects(api.json(server, 'd'), { message: 'Not a Stellarium answer on d' });
  await assert.rejects(api.json(server, 'down'), {
    kind: 'network',
    message: 'Stellarium does not answer (ECONNREFUSED)',
  });
  await assert.rejects(api.json(null, 'x'), { kind: 'network' });
});
