// -----------------------------------------------------------------------------
// Entry point of the Stellarium external integration.
//
// The Stellarium planetarium, through its Remote Control plug-in (HTTP on
// the local network):
//   - one device: display switches, time running, landscape, sky culture,
//     script, selected object (see src/device.js);
//   - scene actions: point at an object, read an object, run or stop a
//     script, write a message on the sky, set the time, the view, the place;
//   - scene triggers: an object selected, a script started or finished,
//     Stellarium online or offline;
//   - dashboard widgets: the planetarium, the visible planets.
//
// This file only wires the SDK client: the handlers are in src/app.js.
//
// Environment variables provided by the Gladys supervisor:
//   GLADYS_HOST_API_URL / GLADYS_INTEGRATION_TOKEN / GLADYS_INTEGRATION_SELECTOR
//   TZ (the timezone of Gladys: the first guess of the language)
// The SDK reads the first three: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';
import { createStellariumApi } from './src/stellarium-api.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const gladys = new GladysIntegration();
createApp(gladys, { api: createStellariumApi({ userAgent: `gladys-stellarium/${version}` }) });

// --- Startup -----------------------------------------------------------------------
logger.info(`Starting the Stellarium integration ${version}...`);
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
