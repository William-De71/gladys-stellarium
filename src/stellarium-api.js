// -----------------------------------------------------------------------------
// HTTP client of the Stellarium Remote Control plugin.
//
// Facts from the plugin's documentation (plugins/RemoteControl/doc/
// remoteControlApi.doxygen, webroot/docs/stelOpenAPI.yaml, GPL-2.0) and checked
// on a real Stellarium 26.3:
//   - every operation lives under http://host:8090/api/<service>/<operation>;
//   - GET parameters go in the query string, POST parameters in a form body
//     (application/x-www-form-urlencoded);
//   - with "Use password" on, HTTP Basic with an EMPTY user name (":secret");
//     a wrong password or another user name gets 401;
//   - most errors come back as HTTP 200 with a plain-text body starting with
//     "error: " ("error: unknown property", "error: a script is already
//     running"); an unknown object is HTTP 404 "object name not found";
//   - a boolean StelProperty takes the strings "true" / "false" (any other
//     non-empty string becomes true);
//   - the embedded web server (QtWebApp) reads the header names with their
//     case: "content-length" in lower case (what fetch/undici sends) leaves
//     the form body unread ("requires fov parameter"). The requests go
//     through node:http with "Content-Type", "Content-Length" and
//     "Authorization" written as such.
// -----------------------------------------------------------------------------

import http from 'node:http';

const DEFAULT_PORT = 8090;
const TIMEOUT_MS = 8000;

/** An answer of Stellarium that says the request failed. */
class StellariumError extends Error {
  /**
   * @param {string} message - The message.
   * @param {object} [details] - `{ status, kind }`; kind: auth, network, refused, not_found.
   */
  constructor(message, { status = 0, kind = 'refused' } = {}) {
    super(message);
    this.name = 'StellariumError';
    this.status = status;
    this.kind = kind;
  }
}

/**
 * @description The address typed in the configuration: "192.168.1.20",
 * "planetarium.local:8091", "http://pc:8090/".
 * @param {string} host - The host field.
 * @param {number|string} [port] - The port field.
 * @returns {{host: string, port: number}|null} The server, or null when empty
 * or invalid.
 * @example
 * parseServer('pc.local:8091'); // -> { host: 'pc.local', port: 8091 }
 */
function parseServer(host, port) {
  let text = String(host ?? '').trim();
  if (!text) return null;
  text = text.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  let name = text;
  let typedPort = null;
  const bracketed = text.match(/^\[([0-9a-f:.]+)\](?::(\d+))?$/i);
  if (bracketed) {
    name = bracketed[1];
    typedPort = bracketed[2] ?? null;
  } else if ((text.match(/:/g) ?? []).length === 1) {
    [name, typedPort] = text.split(':');
  }
  if (!/^[a-z0-9.\-_:]+$/i.test(name)) return null;
  const value = Number(typedPort ?? port ?? DEFAULT_PORT);
  const finalPort = Number.isInteger(value) && value > 0 && value < 65536 ? value : DEFAULT_PORT;
  return { host: name.toLowerCase(), port: finalPort };
}

/**
 * @description One HTTP exchange with node:http (header names kept as written).
 * @param {object} options - `{ host, port, method, path, headers, body, timeoutMs }`.
 * @returns {Promise<{status: number, headers: object, text: string}>} The answer.
 */
function httpTransport({ host, port, method, path, headers, body, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host, port, method, path, headers, timeout: timeoutMs }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () =>
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          text: Buffer.concat(chunks).toString('utf8'),
        }),
      );
      res.on('error', reject);
    });
    req.on('timeout', () =>
      req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })),
    );
    req.on('error', reject);
    req.end(body);
  });
}

/**
 * @description Create the client.
 * @param {object} [options] - Options.
 * @param {Function} [options.transport] - The HTTP exchange (tests).
 * @param {string} [options.userAgent] - User-Agent.
 * @param {number} [options.timeoutMs] - Timeout of a request.
 * @returns {object} The client: `status`, `json`, `post`.
 */
function createStellariumApi({
  transport = httpTransport,
  userAgent = 'gladys-stellarium',
  timeoutMs = TIMEOUT_MS,
} = {}) {
  /**
   * @description One request.
   * @param {object} server - `{ host, port, password }`.
   * @param {string} method - GET or POST.
   * @param {string} path - "main/status".
   * @param {object} [params] - Query or form parameters.
   * @returns {Promise<{status: number, text: string, software: string}>} The answer.
   */
  async function request(server, method, path, params = {}) {
    if (!server?.host) throw new StellariumError('No Stellarium address', { kind: 'network' });
    const query = new URLSearchParams(
      Object.entries(params)
        .filter(([, value]) => value !== undefined && value !== null)
        .map(([key, value]) => [key, String(value)]),
    ).toString();
    const headers = { 'User-Agent': userAgent, Accept: 'application/json, text/plain' };
    if (server.password) {
      headers.Authorization = `Basic ${Buffer.from(`:${server.password}`).toString('base64')}`;
    }
    const body = method === 'POST' ? Buffer.from(query, 'utf8') : undefined;
    if (body) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      headers['Content-Length'] = String(body.length);
    }
    let response;
    try {
      response = await transport({
        host: server.host,
        port: server.port,
        method,
        path: `/api/${path}${method === 'GET' && query ? `?${query}` : ''}`,
        headers,
        body,
        timeoutMs,
      });
    } catch (err) {
      const reason = err?.code ?? err?.cause?.code ?? 'network';
      throw new StellariumError(`Stellarium does not answer (${reason})`, { kind: 'network' });
    }
    const text = String(response.text ?? '');
    const status = Number(response.status);
    if (status === 401) {
      throw new StellariumError('Wrong password', { status, kind: 'auth' });
    }
    if (status === 404) {
      throw new StellariumError(text.trim().slice(0, 200) || 'not found', {
        status,
        kind: 'not_found',
      });
    }
    if (status < 200 || status >= 300) {
      throw new StellariumError(`HTTP ${status}: ${text.trim().slice(0, 200)}`, { status });
    }
    if (/^error:/i.test(text.trim())) {
      throw new StellariumError(
        text
          .trim()
          .replace(/^error:\s*/i, '')
          .slice(0, 200),
        { status },
      );
    }
    return { status, text, software: String(response.headers?.server ?? '') };
  }

  const parse = (text, path) => {
    try {
      return JSON.parse(text);
    } catch {
      throw new StellariumError(`Not a Stellarium answer on ${path}`, { kind: 'refused' });
    }
  };

  return {
    /**
     * @description /api/main/status, with the version of Stellarium.
     * @param {object} server - The server.
     * @param {object} [params] - `{ propId }`.
     * @returns {Promise<{data: object, version: string}>} The status.
     */
    async status(server, params) {
      const { text, software } = await request(server, 'GET', 'main/status', params);
      const version = software.match(/RemoteControl\s+([\d.]+)/i)?.[1] ?? '';
      return { data: parse(text, 'main/status'), version };
    },
    /**
     * @description A GET answering JSON.
     * @param {object} server - The server.
     * @param {string} path - The operation.
     * @param {object} [params] - The query.
     * @returns {Promise<any>} The parsed answer.
     */
    async json(server, path, params) {
      const { text } = await request(server, 'GET', path, params);
      return parse(text, path);
    },
    /**
     * @description A POST; the plain-text answer ("ok", "true", "false").
     * @param {object} server - The server.
     * @param {string} path - The operation.
     * @param {object} [params] - The form.
     * @returns {Promise<string>} The answer, trimmed.
     */
    async post(server, path, params) {
      const { text } = await request(server, 'POST', path, params);
      return text.trim();
    },
  };
}

export { DEFAULT_PORT, StellariumError, parseServer, httpTransport, createStellariumApi };
