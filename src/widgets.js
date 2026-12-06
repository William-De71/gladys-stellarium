// -----------------------------------------------------------------------------
// Dashboard widgets:
//
//   - planetarium: Stellarium at a glance, from the last reading (no request
//                  while building): online or not, the time of the
//                  simulation, the place, the selected object, the script,
//                  the field of view; "Back to now", "Pause" / "Play",
//                  "Stop the script", "Point at the Moon";
//   - planets:     the Moon and the planets for the place and the time of
//                  Stellarium, computed by Stellarium itself (the app asks
//                  it, 8 local requests, kept for a minute): up first, highest
//                  first, with rise, transit and set.
//
// The content stays within the budget of the core (8 components, 1 focal,
// 2 texts, 1 status, 4 buttons) and every text exists in the four languages
// (test/widgets.test.js runs validateWidgetContent on them).
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { rateName, speedFactor, scriptLabel, NO_SCRIPT, DIRECT_SCRIPT_ID } from './stellarium.js';
import { t, formatNumber, formatLocalTime } from './i18n.js';

const WIDGETS = { PLANETARIUM: 'planetarium', PLANETS: 'planets' };
const WIDGET_ACTIONS = {
  NOW: 'now',
  PAUSE: 'pause',
  PLAY: 'play',
  STOP_SCRIPT: 'stop_script',
  MOON: 'moon',
};
const PLANETARIUM_TTL = 10;
const PLANETS_TTL = 300;

const sep = (language) => (language === 'fr' ? ' : ' : ': ');

/**
 * @description The time of the simulation in a few words.
 * @param {object} time - `{ isNow, rate, local }`.
 * @param {string} language - The language.
 * @returns {{ text: string, color: string }} The status value.
 */
function timeText(time, language) {
  const rate = rateName(time.rate);
  const clock = formatLocalTime(time.local, language);
  const dated = formatLocalTime(time.local, language, { date: true });
  if (rate === 'real' && time.isNow) {
    return { text: `${t('timeNow', language)} · ${clock}`, color: WIDGET_COLORS.SUCCESS };
  }
  if (rate === 'paused') {
    return { text: `${t('timePaused', language)} · ${dated}`, color: WIDGET_COLORS.WARNING };
  }
  if (rate === 'reverse') {
    return { text: `${t('timeReverse', language)} · ${dated}`, color: WIDGET_COLORS.INFO };
  }
  if (rate === 'faster' || rate === 'slower') {
    const n = formatNumber(speedFactor(time.rate), language);
    return {
      text: `${t('timeFaster', language, { n })} · ${dated}`,
      color: WIDGET_COLORS.INFO,
    };
  }
  return { text: `${t('timeOther', language)} · ${dated}`, color: WIDGET_COLORS.INFO };
}

/**
 * @description The name of the running script.
 * @param {object|null} script - `{ running, id }`.
 * @param {object[]} scripts - `[{ id, name }]`.
 * @param {string} language - The language.
 * @returns {string} The name.
 */
function scriptText(script, scripts, language) {
  if (!script?.running || !script.id || script.id === NO_SCRIPT) return t('noScript', language);
  if (script.id === DIRECT_SCRIPT_ID) return t('directScript', language);
  const known = (scripts ?? []).find((item) => item.id === script.id);
  return (known?.name || scriptLabel(script.id)).slice(0, 40);
}

/**
 * @description The planetarium widget.
 * @param {object} options - Options.
 * @param {boolean} options.configured - An address is typed.
 * @param {boolean} options.online - Stellarium answers.
 * @param {object|null} options.status - The last reading (readStatus).
 * @param {object|null} options.script - `{ running, id }`.
 * @param {object[]} [options.scripts] - `[{ id, name }]`.
 * @param {string} options.language - The language.
 * @returns {object} The content.
 */
function buildPlanetariumWidget({ configured, online, status, script, scripts = [], language }) {
  if (!configured) {
    return {
      ttl_seconds: PLANETARIUM_TTL,
      components: [{ type: 'text', variant: 'body', text: t('noAddressBody', language) }],
    };
  }
  if (!online || !status) {
    return {
      ttl_seconds: PLANETARIUM_TTL,
      components: [
        {
          type: 'status',
          items: [
            {
              label: t('rowStellarium', language),
              value: t('offline', language),
              color: WIDGET_COLORS.DANGER,
            },
          ],
        },
        { type: 'text', variant: 'body', text: t('unreachableBody', language) },
      ],
    };
  }
  const time = timeText(status.time, language);
  const running = Boolean(script?.running);
  const items = [
    {
      label: t('rowStellarium', language),
      value: t('online', language),
      color: WIDGET_COLORS.SUCCESS,
    },
    { label: t('rowTime', language), value: time.text.slice(0, 40), color: time.color },
  ];
  if (status.location?.name) {
    items.push({ label: t('rowPlace', language), value: status.location.name.slice(0, 40) });
  }
  items.push({
    label: t('rowSelected', language),
    value: (status.selected || t('nothingSelected', language)).slice(0, 40),
    color: status.selected ? WIDGET_COLORS.PRIMARY : WIDGET_COLORS.NEUTRAL,
  });
  items.push({
    label: t('rowScript', language),
    value: scriptText(script, scripts, language),
    color: running ? WIDGET_COLORS.INFO : WIDGET_COLORS.NEUTRAL,
  });

  const components = [];
  if (Number.isFinite(status.fov)) {
    components.push({
      type: 'value',
      value: Math.round(status.fov * 10) / 10,
      unit: '°',
      label: t('tileFov', language),
      icon: 'maximize',
    });
  }
  components.push({ type: 'status', items });

  const rate = rateName(status.time.rate);
  if (!(status.time.isNow && rate === 'real')) {
    components.push({
      type: 'button',
      label: t('buttonNow', language),
      icon: 'clock',
      style: 'primary',
      action: { key: WIDGET_ACTIONS.NOW },
    });
  }
  components.push(
    rate === 'paused'
      ? {
          type: 'button',
          label: t('buttonPlay', language),
          icon: 'play',
          style: 'secondary',
          action: { key: WIDGET_ACTIONS.PLAY },
        }
      : {
          type: 'button',
          label: t('buttonPause', language),
          icon: 'pause',
          style: 'secondary',
          action: { key: WIDGET_ACTIONS.PAUSE },
        },
  );
  if (running) {
    components.push({
      type: 'button',
      label: t('buttonStopScript', language),
      icon: 'square',
      style: 'danger',
      action: { key: WIDGET_ACTIONS.STOP_SCRIPT },
    });
  }
  components.push({
    type: 'button',
    label: t('buttonMoon', language),
    icon: 'moon',
    style: 'secondary',
    action: { key: WIDGET_ACTIONS.MOON },
  });
  return { ttl_seconds: PLANETARIUM_TTL, components };
}

/**
 * @description The detail lines of a planet.
 * @param {object} facts - objectFacts().
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function planetDetails(facts, language) {
  const line = (key, value) => `${t(key, language)}${sep(language)}${value}`;
  const lines = [];
  if (facts.rise) lines.push(line('detailRise', facts.rise));
  if (facts.transit) lines.push(line('detailTransit', facts.transit));
  if (facts.set) lines.push(line('detailSet', facts.set));
  if (Number.isFinite(facts.azimuth))
    lines.push(line('detailAzimuth', `${formatNumber(facts.azimuth, language, 0)}°`));
  if (facts.constellation) lines.push(line('detailConstellation', facts.constellation));
  if (facts.key === 'Moon' && Number.isFinite(facts.illumination))
    lines.push(line('detailIllumination', `${facts.illumination} %`));
  return lines.join('\n').slice(0, 2000);
}

/**
 * @description The planets widget.
 * @param {object} options - Options.
 * @param {boolean} options.configured - An address is typed.
 * @param {boolean} options.online - Stellarium answers.
 * @param {object[]} options.planets - `[{ key, ...objectFacts }]` (key: english name).
 * @param {object|null} options.status - The last reading (place and time).
 * @param {string} options.language - The language.
 * @returns {object} The content.
 */
function buildPlanetsWidget({ configured, online, planets, status, language }) {
  if (!configured || !online || !status || planets.length === 0) {
    return {
      ttl_seconds: PLANETARIUM_TTL,
      components: [
        {
          type: 'text',
          variant: 'body',
          text: t(configured ? 'unreachableBody' : 'noAddressBody', language),
        },
      ],
    };
  }
  const sorted = [...planets].sort(
    (a, b) =>
      Number(b.aboveHorizon) - Number(a.aboveHorizon) || (b.altitude ?? -90) - (a.altitude ?? -90),
  );
  const up = planets.filter((planet) => planet.key !== 'Moon' && planet.aboveHorizon).length;
  const components = [
    {
      type: 'value',
      value: up,
      label: t('tileVisible', language),
      icon: 'globe',
      color: up > 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
    },
    {
      type: 'card-list',
      display: 'list',
      items: sorted.slice(0, 8).map((planet) => ({
        title: t(`planet_${planet.key}`, language),
        subtitle: (planet.aboveHorizon
          ? t('planetSubtitle', language, {
              alt: formatNumber(planet.altitude ?? 0, language, 0),
              mag: formatNumber(planet.magnitude ?? 0, language, 1),
            })
          : planet.rise
            ? t('planetSubtitleDown', language, { time: planet.rise })
            : t('badgeDown', language)
        ).slice(0, 60),
        badge: planet.aboveHorizon
          ? { text: t('badgeUp', language), color: WIDGET_COLORS.SUCCESS }
          : { text: t('badgeDown', language), color: WIDGET_COLORS.NEUTRAL },
        description: planetDetails(planet, language),
      })),
    },
    {
      type: 'text',
      variant: 'caption',
      text: t('captionComputed', language, {
        place: status.location?.name || '—',
        time: formatLocalTime(status.time?.local, language, { date: true }),
      }).slice(0, 80),
    },
  ];
  return { ttl_seconds: PLANETS_TTL, components };
}

export {
  WIDGETS,
  WIDGET_ACTIONS,
  PLANETARIUM_TTL,
  PLANETS_TTL,
  timeText,
  scriptText,
  planetDetails,
  buildPlanetariumWidget,
  buildPlanetsWidget,
};
