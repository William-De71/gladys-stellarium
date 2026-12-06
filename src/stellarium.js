// -----------------------------------------------------------------------------
// What the integration knows of Stellarium, as plain functions over the
// answers of the Remote Control API (checked on a real Stellarium 26.3):
//
//   - the display switches are StelProperties (`LandscapeMgr.atmosphereDisplayed`…),
//     read from the change feed of /api/main/status (propId) and written with
//     /api/stelproperty/set;
//   - the time is a Julian day (UTC) and a rate in Julian days per second
//     (1/86400 = real time, 0 = paused);
//   - the view direction of /api/main/view takes `az` in radians counted from
//     the SOUTH towards the east (Stellarium's Az' = 180° - compass azimuth),
//     `alt` in radians;
//   - the selected object is the <h2> title of `selectioninfo`; its details
//     come from /api/objects/info?format=map (english `name`, `localized-name`,
//     `object-type`, `above-horizon`, `altitude`, `azimuth`, `vmag`, `rise`,
//     `set`, `transit` as "23h13m", `iauConstellation`);
//   - a message on the sky is a one-line script run with /api/scripts/direct:
//     LabelMgr.labelScreen, then core.wait and LabelMgr.deleteLabel.
// -----------------------------------------------------------------------------

/** The display switches: feature key -> StelProperty. Forever (feature keys). */
const SWITCHES = {
  atmosphere: 'LandscapeMgr.atmosphereDisplayed',
  ground: 'LandscapeMgr.landscapeDisplayed',
  cardinal_points: 'LandscapeMgr.cardinalPointsDisplayed',
  constellation_lines: 'ConstellationMgr.linesDisplayed',
  constellation_names: 'ConstellationMgr.namesDisplayed',
  constellation_art: 'ConstellationMgr.artDisplayed',
  azimuthal_grid: 'GridLinesMgr.azimuthalGridDisplayed',
  equatorial_grid: 'GridLinesMgr.equatorGridDisplayed',
  planet_labels: 'SolarSystem.labelsDisplayed',
  deep_sky: 'NebulaMgr.flagHintDisplayed',
  night_mode: 'StelApp.nightMode',
};

/** The lists: feature key -> StelProperty. */
const LIST_PROPERTIES = {
  landscape: 'LandscapeMgr.currentLandscapeID',
  sky_culture: 'StelSkyCultureMgr.currentSkyCultureID',
};

/** The value of the script list when no script runs (stop). */
const NO_SCRIPT = 'none';
/** The id Stellarium gives a script sent with /api/scripts/direct. */
const DIRECT_SCRIPT_ID = '<Direct script input>';

/** The objects of the "visible planets" widget, by their english names. */
const PLANETS = ['Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];

/** The speeds of the set_time action, in Julian days per second. */
const SPEEDS = {
  paused: 0,
  real: 1 / 86400,
  minute: 60 / 86400,
  hour: 3600 / 86400,
  day: 1,
};

const JD_UNIX_EPOCH = 2440587.5;
const MS_PER_DAY = 86400000;

/**
 * @description The Julian day of an instant.
 * @param {number} ms - Unix time in ms.
 * @returns {number} The Julian day (UTC).
 * @example
 * julianDay(Date.UTC(2000, 0, 1, 12)); // -> 2451545
 */
const julianDay = (ms) => ms / MS_PER_DAY + JD_UNIX_EPOCH;

/**
 * @description The instant of a Julian day.
 * @param {number} jd - The Julian day.
 * @returns {number} Unix time in ms.
 */
const fromJulianDay = (jd) => Math.round((jd - JD_UNIX_EPOCH) * MS_PER_DAY);

/**
 * @description The name of a time rate.
 * @param {number} rate - Julian days per second.
 * @returns {string} paused, real, reverse, faster or slower.
 */
function rateName(rate) {
  if (!Number.isFinite(rate)) return 'real';
  if (rate === 0) return 'paused';
  if (rate < 0) return 'reverse';
  if (Math.abs(rate - SPEEDS.real) < 1e-9) return 'real';
  return rate > SPEEDS.real ? 'faster' : 'slower';
}

/**
 * @description How many times faster than real time ("x60").
 * @param {number} rate - Julian days per second.
 * @returns {number} The factor, rounded.
 */
const speedFactor = (rate) => Math.round((rate / SPEEDS.real) * 10) / 10;

/**
 * @description The `az` parameter of /api/main/view for a compass azimuth.
 * @param {number} degrees - Azimuth, 0 north, 90 east.
 * @returns {number} Radians, counted from the south towards the east.
 * @example
 * viewAzimuth(0); // -> Math.PI (north)
 */
const viewAzimuth = (degrees) => ((((180 - degrees) % 360) + 360) % 360) * (Math.PI / 180);

/**
 * @description Plain text of a bit of HTML (the title of selectioninfo).
 * @param {string} html - The HTML.
 * @returns {string} The text.
 */
function plainText(html) {
  return String(html ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @description The name of the selected object, from `selectioninfo`.
 * @param {string} info - The HTML of /api/main/status.
 * @returns {string} The name ('' when nothing is selected).
 */
function selectedName(info) {
  const match = String(info ?? '').match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
  return match ? plainText(match[1]).slice(0, 100) : '';
}

/**
 * @description "23h13m" -> "23:13"; anything else -> null.
 * @param {string} value - A time of objects/info.
 * @returns {string|null} The time.
 */
function clockTime(value) {
  const match = String(value ?? '').match(/^(\d{1,2})h(\d{2})m/);
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : null;
}

const round = (n, digits = 1) =>
  Number.isFinite(n) ? Math.round(n * 10 ** digits) / 10 ** digits : null;

/**
 * @description The facts of objects/info?format=map the integration uses.
 * @param {object} map - The answer.
 * @returns {object} `{ name, localizedName, type, aboveHorizon, altitude,
 *   azimuth, magnitude, rise, set, transit, constellation, illumination }`.
 */
function objectFacts(map) {
  const info = map ?? {};
  const number = (key) => (Number.isFinite(Number(info[key])) ? Number(info[key]) : null);
  return {
    name: String(info.name ?? '').slice(0, 100),
    localizedName: String(info['localized-name'] || info.name || '').slice(0, 100),
    type: String(info['object-type'] ?? info.type ?? '')
      .toLowerCase()
      .slice(0, 60),
    aboveHorizon: info['above-horizon'] === true,
    altitude: round(number('altitude')),
    azimuth: round(number('azimuth')),
    magnitude: round(number('vmag'), 2),
    rise: clockTime(info.rise),
    set: clockTime(info.set),
    transit: clockTime(info.transit),
    constellation: String(info.iauConstellation ?? '').slice(0, 40),
    illumination: round(number('illumination'), 0),
  };
}

/**
 * @description Read the parts of /api/main/status the integration uses and
 * merge the property changes into the known properties.
 * @param {object} status - The answer.
 * @param {object} properties - The properties known so far (mutated).
 * @returns {object} `{ propId, time, location, fov, selected }`.
 */
function readStatus(status, properties) {
  const changes = status?.propertyChanges?.changes ?? {};
  Object.assign(properties, changes);
  const time = status?.time ?? {};
  const location = status?.location ?? {};
  return {
    propId: Number.isInteger(status?.propertyChanges?.id) ? status.propertyChanges.id : null,
    time: {
      jday: Number(time.jday),
      utc: typeof time.utc === 'string' ? time.utc : null,
      local: typeof time.local === 'string' ? time.local : null,
      timeZone: typeof time.timeZone === 'string' ? time.timeZone : '',
      isNow: time.isTimeNow === true,
      rate: Number(time.timerate),
    },
    location: {
      name: String(location.name ?? '').slice(0, 100),
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
      planet: String(location.planet ?? ''),
    },
    fov: Number(status?.view?.fov),
    selected: selectedName(status?.selectioninfo),
  };
}

/**
 * @description A string for a script, safe inside JavaScript source.
 * @param {string} text - The text.
 * @returns {string} The literal, quotes included.
 */
const scriptString = (text) =>
  JSON.stringify(String(text))
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const MESSAGE_SIZES = { small: 20, medium: 30, large: 48 };
const MESSAGE_COLORS = {
  white: '#ffffff',
  yellow: '#ffcc66',
  red: '#ff5555',
  green: '#66dd88',
  blue: '#66aaff',
};

/**
 * @description The script that writes a message on the sky for a while.
 * @param {object} options - Options.
 * @param {string} options.text - The message (one line, 200 characters at most).
 * @param {number} options.seconds - How long, 1 to 600.
 * @param {string} [options.size] - small, medium or large.
 * @param {string} [options.color] - white, yellow, red, green or blue.
 * @returns {string} The script.
 */
function messageScript({ text, seconds, size = 'medium', color = 'yellow' }) {
  const line = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
  const duration = Math.min(600, Math.max(1, Math.round(Number(seconds) || 10)));
  const fontSize = MESSAGE_SIZES[size] ?? MESSAGE_SIZES.medium;
  const hex = MESSAGE_COLORS[color] ?? MESSAGE_COLORS.yellow;
  return (
    `var id = LabelMgr.labelScreen(${scriptString(line)}, 40, 60, true, ${fontSize}, ${scriptString(hex)});` +
    ` core.wait(${duration}); LabelMgr.deleteLabel(id);`
  );
}

/**
 * @description The id of a script typed by a user: "planets_tour",
 * "planets_tour.ssc" or its name ("Planet Objects Tour").
 * @param {string} typed - What was typed.
 * @param {object[]} scripts - `[{ id, name }]` known.
 * @returns {string|null} The id, or null.
 */
function findScript(typed, scripts) {
  const wanted = String(typed ?? '')
    .trim()
    .toLowerCase();
  if (!wanted) return null;
  const found =
    scripts.find((script) => script.id.toLowerCase() === wanted) ??
    scripts.find((script) => script.id.toLowerCase() === `${wanted}.ssc`) ??
    scripts.find((script) => script.name.toLowerCase() === wanted);
  return found ? found.id : null;
}

/**
 * @description A readable name of a script id ("planets_tour.ssc" -> "Planets tour").
 * @param {string} id - The id.
 * @returns {string} The name.
 */
function scriptLabel(id) {
  const base = String(id ?? '')
    .replace(/\.ssc$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : String(id ?? '');
}

export {
  SWITCHES,
  LIST_PROPERTIES,
  NO_SCRIPT,
  DIRECT_SCRIPT_ID,
  PLANETS,
  SPEEDS,
  MESSAGE_SIZES,
  MESSAGE_COLORS,
  julianDay,
  fromJulianDay,
  rateName,
  speedFactor,
  viewAzimuth,
  plainText,
  selectedName,
  clockTime,
  objectFacts,
  readStatus,
  scriptString,
  messageScript,
  findScript,
  scriptLabel,
};
