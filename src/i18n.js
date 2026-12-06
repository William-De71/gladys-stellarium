// -----------------------------------------------------------------------------
// Texts of the integration, in English, French, German and Spanish (English
// fallback).
//
// The manifest carries its own labels; these are the texts the code writes at
// runtime: feature names, statuses, widget contents, toasts, messages of the
// Configuration screen. Vocabulary of the Gladys interface (appareil / Gerät /
// dispositivo) and of the Stellarium interface in each language (paysage,
// culture du ciel, mode nuit / Landschaft, Himmelskultur, Nachtmodus /
// paisaje, cultura del cielo, modo nocturno).
// -----------------------------------------------------------------------------

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const TEXTS = {
  // --- Features -------------------------------------------------------------------
  feature_atmosphere: { en: 'Atmosphere', fr: 'Atmosphère', de: 'Atmosphäre', es: 'Atmósfera' },
  feature_ground: { en: 'Ground', fr: 'Sol', de: 'Boden', es: 'Suelo' },
  feature_cardinal_points: {
    en: 'Cardinal points',
    fr: 'Points cardinaux',
    de: 'Himmelsrichtungen',
    es: 'Puntos cardinales',
  },
  feature_constellation_lines: {
    en: 'Constellation lines',
    fr: 'Lignes des constellations',
    de: 'Sternbildlinien',
    es: 'Líneas de constelaciones',
  },
  feature_constellation_names: {
    en: 'Constellation names',
    fr: 'Noms des constellations',
    de: 'Sternbildnamen',
    es: 'Nombres de constelaciones',
  },
  feature_constellation_art: {
    en: 'Constellation art',
    fr: 'Dessins des constellations',
    de: 'Sternbildfiguren',
    es: 'Figuras de constelaciones',
  },
  feature_azimuthal_grid: {
    en: 'Azimuthal grid',
    fr: 'Grille azimutale',
    de: 'Azimutales Gitter',
    es: 'Cuadrícula azimutal',
  },
  feature_equatorial_grid: {
    en: 'Equatorial grid',
    fr: 'Grille équatoriale',
    de: 'Äquatoriales Gitter',
    es: 'Cuadrícula ecuatorial',
  },
  feature_planet_labels: {
    en: 'Planet labels',
    fr: 'Noms des planètes',
    de: 'Planetennamen',
    es: 'Nombres de planetas',
  },
  feature_deep_sky: {
    en: 'Deep-sky objects',
    fr: 'Objets du ciel profond',
    de: 'Deep-Sky-Objekte',
    es: 'Objetos de cielo profundo',
  },
  feature_night_mode: { en: 'Night mode', fr: 'Mode nuit', de: 'Nachtmodus', es: 'Modo nocturno' },
  feature_time_running: {
    en: 'Time running',
    fr: 'Écoulement du temps',
    de: 'Zeit läuft',
    es: 'Tiempo en marcha',
  },
  feature_landscape: { en: 'Landscape', fr: 'Paysage', de: 'Landschaft', es: 'Paisaje' },
  feature_sky_culture: {
    en: 'Sky culture',
    fr: 'Culture du ciel',
    de: 'Himmelskultur',
    es: 'Cultura del cielo',
  },
  feature_script: { en: 'Script', fr: 'Script', de: 'Skript', es: 'Guion' },
  feature_selected_object: {
    en: 'Selected object',
    fr: 'Objet sélectionné',
    de: 'Ausgewähltes Objekt',
    es: 'Objeto seleccionado',
  },
  noScript: { en: 'No script', fr: 'Aucun script', de: 'Kein Skript', es: 'Ningún guion' },
  directScript: {
    en: 'Message on the sky',
    fr: 'Message dans le ciel',
    de: 'Nachricht am Himmel',
    es: 'Mensaje en el cielo',
  },
  nothingSelected: {
    en: 'Nothing selected',
    fr: 'Rien de sélectionné',
    de: 'Nichts ausgewählt',
    es: 'Nada seleccionado',
  },

  // --- Objects --------------------------------------------------------------------
  planet_Moon: { en: 'Moon', fr: 'Lune', de: 'Mond', es: 'Luna' },
  planet_Mercury: { en: 'Mercury', fr: 'Mercure', de: 'Merkur', es: 'Mercurio' },
  planet_Venus: { en: 'Venus', fr: 'Vénus', de: 'Venus', es: 'Venus' },
  planet_Mars: { en: 'Mars', fr: 'Mars', de: 'Mars', es: 'Marte' },
  planet_Jupiter: { en: 'Jupiter', fr: 'Jupiter', de: 'Jupiter', es: 'Júpiter' },
  planet_Saturn: { en: 'Saturn', fr: 'Saturne', de: 'Saturn', es: 'Saturno' },
  planet_Uranus: { en: 'Uranus', fr: 'Uranus', de: 'Uranus', es: 'Urano' },
  planet_Neptune: { en: 'Neptune', fr: 'Neptune', de: 'Neptun', es: 'Neptuno' },

  // --- Configuration screen ----------------------------------------------------------
  statusNoAddress: {
    en: 'Enter the address of the computer running Stellarium.',
    fr: 'Saisissez l’adresse de l’ordinateur où tourne Stellarium.',
    de: 'Gib die Adresse des Computers ein, auf dem Stellarium läuft.',
    es: 'Introduce la dirección del ordenador donde se ejecuta Stellarium.',
  },
  statusOk: {
    en: 'Connected to Stellarium {version} on {server} ({place}).',
    fr: 'Connecté à Stellarium {version} sur {server} ({place}).',
    de: 'Verbunden mit Stellarium {version} auf {server} ({place}).',
    es: 'Conectado a Stellarium {version} en {server} ({place}).',
  },
  statusAuth: {
    en: 'Stellarium refuses the password: check “Password” here and in the Remote Control settings.',
    fr: 'Stellarium refuse le mot de passe : vérifiez « Mot de passe » ici et dans les réglages de Remote Control.',
    de: 'Stellarium lehnt das Passwort ab: prüfe „Passwort“ hier und in den Einstellungen von Remote Control.',
    es: 'Stellarium rechaza la contraseña: revisa «Contraseña» aquí y en los ajustes de Remote Control.',
  },
  statusDown: {
    en: 'Stellarium does not answer on {server} ({error}): is it running, with the Remote Control plug-in started?',
    fr: 'Stellarium ne répond pas sur {server} ({error}) : est-il lancé, avec le plug-in Remote Control démarré ?',
    de: 'Stellarium antwortet nicht auf {server} ({error}): Läuft es, mit gestartetem Plug-in Remote Control?',
    es: 'Stellarium no responde en {server} ({error}): ¿está abierto, con el complemento Remote Control iniciado?',
  },
  testDetails: {
    en: '{scripts} scripts, {landscapes} landscapes; time: {time}; selected: {selected}.',
    fr: '{scripts} scripts, {landscapes} paysages ; temps : {time} ; sélection : {selected}.',
    de: '{scripts} Skripte, {landscapes} Landschaften; Zeit: {time}; Auswahl: {selected}.',
    es: '{scripts} guiones, {landscapes} paisajes; tiempo: {time}; selección: {selected}.',
  },

  // --- Widgets ----------------------------------------------------------------------
  rowStellarium: { en: 'Stellarium', fr: 'Stellarium', de: 'Stellarium', es: 'Stellarium' },
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
  rowTime: { en: 'Time', fr: 'Temps', de: 'Zeit', es: 'Tiempo' },
  rowScript: { en: 'Script', fr: 'Script', de: 'Skript', es: 'Guion' },
  rowSelected: { en: 'Selected', fr: 'Sélection', de: 'Auswahl', es: 'Selección' },
  rowPlace: { en: 'Place', fr: 'Lieu', de: 'Ort', es: 'Lugar' },
  timeNow: { en: 'Now', fr: 'Maintenant', de: 'Jetzt', es: 'Ahora' },
  timePaused: { en: 'Paused', fr: 'En pause', de: 'Angehalten', es: 'En pausa' },
  timeFaster: { en: '×{n}', fr: '×{n}', de: '×{n}', es: '×{n}' },
  timeReverse: { en: 'Backwards', fr: 'À rebours', de: 'Rückwärts', es: 'Hacia atrás' },
  timeOther: { en: 'Not now', fr: 'Autre date', de: 'Anderes Datum', es: 'Otra fecha' },
  tileFov: { en: 'Field of view', fr: 'Champ de vision', de: 'Sichtfeld', es: 'Campo de visión' },
  tileVisible: {
    en: 'Planets up',
    fr: 'Planètes levées',
    de: 'Planeten sichtbar',
    es: 'Planetas visibles',
  },
  buttonNow: {
    en: 'Back to now',
    fr: 'Revenir à maintenant',
    de: 'Zurück zu jetzt',
    es: 'Volver a ahora',
  },
  buttonPause: { en: 'Pause', fr: 'Pause', de: 'Anhalten', es: 'Pausa' },
  buttonPlay: { en: 'Play', fr: 'Lecture', de: 'Weiter', es: 'Reanudar' },
  buttonStopScript: {
    en: 'Stop the script',
    fr: 'Arrêter le script',
    de: 'Skript stoppen',
    es: 'Detener el guion',
  },
  buttonMoon: {
    en: 'Point at the Moon',
    fr: 'Viser la Lune',
    de: 'Zum Mond',
    es: 'Apuntar a la Luna',
  },
  unreachableBody: {
    en: 'Stellarium does not answer. Start it, with the Remote Control plug-in, then wait a few seconds.',
    fr: 'Stellarium ne répond pas. Lancez-le, avec le plug-in Remote Control, puis patientez quelques secondes.',
    de: 'Stellarium antwortet nicht. Starte es mit dem Plug-in Remote Control und warte ein paar Sekunden.',
    es: 'Stellarium no responde. Ábrelo, con el complemento Remote Control, y espera unos segundos.',
  },
  noAddressBody: {
    en: 'Enter the address of Stellarium in the configuration of the integration.',
    fr: 'Saisissez l’adresse de Stellarium dans la configuration de l’intégration.',
    de: 'Gib die Adresse von Stellarium in der Konfiguration der Integration ein.',
    es: 'Introduce la dirección de Stellarium en la configuración de la integración.',
  },
  badgeUp: { en: 'Up', fr: 'Levée', de: 'Sichtbar', es: 'Visible' },
  badgeDown: {
    en: 'Below horizon',
    fr: 'Sous l’horizon',
    de: 'Unter Horizont',
    es: 'Bajo horizonte',
  },
  planetSubtitle: {
    en: 'Altitude {alt}° · magnitude {mag}',
    fr: 'Hauteur {alt}° · magnitude {mag}',
    de: 'Höhe {alt}° · Helligkeit {mag} mag',
    es: 'Altura {alt}° · magnitud {mag}',
  },
  planetSubtitleDown: {
    en: 'Rises at {time}',
    fr: 'Se lève à {time}',
    de: 'Geht um {time} auf',
    es: 'Sale a las {time}',
  },
  detailRise: { en: 'Rise', fr: 'Lever', de: 'Aufgang', es: 'Salida' },
  detailTransit: { en: 'Transit', fr: 'Passage au méridien', de: 'Kulmination', es: 'Tránsito' },
  detailSet: { en: 'Set', fr: 'Coucher', de: 'Untergang', es: 'Puesta' },
  detailAzimuth: { en: 'Azimuth', fr: 'Azimut', de: 'Azimut', es: 'Acimut' },
  detailConstellation: {
    en: 'Constellation',
    fr: 'Constellation',
    de: 'Sternbild',
    es: 'Constelación',
  },
  detailIllumination: { en: 'Illuminated', fr: 'Éclairée', de: 'Beleuchtet', es: 'Iluminada' },
  captionComputed: {
    en: 'Seen from {place}, {time}',
    fr: 'Vu depuis {place}, {time}',
    de: 'Von {place} aus, {time}',
    es: 'Visto desde {place}, {time}',
  },

  // --- Toasts -------------------------------------------------------------------------
  toastNow: {
    en: 'Stellarium is back to the current time.',
    fr: 'Stellarium est revenu à l’heure actuelle.',
    de: 'Stellarium ist zurück bei der aktuellen Zeit.',
    es: 'Stellarium ha vuelto a la hora actual.',
  },
  toastPaused: {
    en: 'Time paused in Stellarium.',
    fr: 'Temps mis en pause dans Stellarium.',
    de: 'Zeit in Stellarium angehalten.',
    es: 'Tiempo en pausa en Stellarium.',
  },
  toastPlaying: {
    en: 'Time runs again in Stellarium.',
    fr: 'Le temps s’écoule de nouveau dans Stellarium.',
    de: 'Die Zeit läuft in Stellarium wieder.',
    es: 'El tiempo vuelve a correr en Stellarium.',
  },
  toastStopped: {
    en: 'Script stopped.',
    fr: 'Script arrêté.',
    de: 'Skript gestoppt.',
    es: 'Guion detenido.',
  },
  toastMoon: {
    en: 'Stellarium points at the Moon.',
    fr: 'Stellarium vise la Lune.',
    de: 'Stellarium zeigt auf den Mond.',
    es: 'Stellarium apunta a la Luna.',
  },
  toastOffline: {
    en: 'Stellarium does not answer.',
    fr: 'Stellarium ne répond pas.',
    de: 'Stellarium antwortet nicht.',
    es: 'Stellarium no responde.',
  },
  toastFailed: {
    en: 'Stellarium refused: {error}',
    fr: 'Stellarium a refusé : {error}',
    de: 'Stellarium hat abgelehnt: {error}',
    es: 'Stellarium lo rechazó: {error}',
  },
};

const isLanguage = (language) => LANGUAGES.includes(language);

/**
 * @description A text in a language (English fallback), with its
 * substitutions.
 * @param {string} key - The TEXTS key.
 * @param {string} language - The language.
 * @param {object} [values] - The substitutions.
 * @returns {string} The text.
 * @example
 * t('timeFaster', 'fr', { n: 60 }); // -> '×60'
 */
function t(key, language, values = {}) {
  const entry = TEXTS[key];
  if (!entry) return key;
  const template = entry[language] ?? entry.en;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

/**
 * @description The text in every language, for a multi-language message.
 * @param {string|Function} key - The TEXTS key, or `(language) => string`.
 * @param {object} [values] - The substitutions.
 * @returns {{ en: string, fr: string, de: string, es: string }} The message.
 */
function all(key, values = {}) {
  return Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      typeof key === 'function' ? key(language) : t(key, language, values),
    ]),
  );
}

const locale = (language) => (isLanguage(language) ? language : 'en');

/**
 * @description A number written in a language ("-2,2", "-2.2").
 * @param {number} n - The number.
 * @param {string} language - The language.
 * @param {number} [digits] - Fraction digits at most.
 * @returns {string} The text.
 */
const formatNumber = (n, language, digits = 1) =>
  new Intl.NumberFormat(locale(language), { maximumFractionDigits: digits }).format(n);

/**
 * @description A date and time of Stellarium, written in a language. The
 * local time of Stellarium is kept as is: "2026-12-06T23:20:00.157" is shown
 * as 23:20 whatever the timezone of the container.
 * @param {string} local - The local ISO time of /api/main/status.
 * @param {string} language - The language.
 * @param {object} [options] - `{ date: boolean }` to add the date.
 * @returns {string} The text ('' when unreadable).
 */
function formatLocalTime(local, language, { date = false } = {}) {
  const match = String(local ?? '').match(/^(-?\d{1,6})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return '';
  const [, year, month, day, hour, minute] = match;
  const clock = `${hour}:${minute}`;
  if (!date) return clock;
  const instant = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12));
  if (Number(year) < 1 || Number(year) > 9999) return `${year}-${month}-${day} ${clock}`;
  const day_ = new Intl.DateTimeFormat(locale(language), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(instant);
  return `${day_} ${clock}`;
}

export { LANGUAGES, TEXTS, isLanguage, t, all, formatNumber, formatLocalTime };
