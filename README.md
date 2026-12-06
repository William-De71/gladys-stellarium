# Gladys Stellarium

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md)

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/William-De71/gladys-stellarium?sort=semver)](https://github.com/William-De71/gladys-stellarium/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-stellarium/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-stellarium/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Stellarium for Gladys Assistant](cover.jpg)

An external integration of [Gladys Assistant](https://gladysassistant.com) for [Stellarium](https://stellarium.org), the free planetarium. Gladys drives the sky of your living-room PC, TV box or dome projector, writes messages on it, and knows which planets are up tonight.

## Features

- **One device, the planetarium**: eleven display switches (atmosphere, ground, cardinal points, constellation lines, names and art, azimuthal and equatorial grids, planet labels, deep-sky objects, night mode), the time running, the landscape, the sky culture and the script as lists of Stellarium's own choices, the selected object.
- **Scene actions**: point at an object, read an object (above the horizon? altitude, magnitude, rise, transit, set), run or stop a script, **write a message on the sky**, set the time and its speed, set the view, put Stellarium at a house of Gladys.
- **Scene triggers**: an object selected in Stellarium, a script started or finished, Stellarium online or offline.
- **Dashboard widgets**: the planetarium, and the Moon and the planets computed by Stellarium.
- Local only, through the Remote Control plug-in that ships with Stellarium; English, French, German and Spanish everywhere.

## How it works

![Architecture: the integration container reads and drives Stellarium through its Remote Control plug-in, on the local network (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[gladys-stellarium container]
  I -- "the device, changed states, scene events, widgets" --> G
  I -- "GET /api/main/status?propId=n (every 2 s), /api/scripts/status" --> S[Stellarium, Remote Control :8090]
  I -- "POST /api/stelproperty/set, /api/main/focus, /api/scripts/run…" --> S
```

From a scene to a message on the sky:

```mermaid
sequenceDiagram
  participant U as User
  participant G as Gladys
  participant I as Integration
  participant S as Stellarium
  I->>S: GET /api/main/status?propId=-2 (every property once)
  I->>S: landscapes, sky cultures, scripts
  I->>G: discovered device "Stellarium"
  U->>G: Discover, add the planetarium
  I->>G: states (switches, time, lists, selection)
  U->>S: clicks Saturn
  I->>G: scene event object_selected (Saturn, planet, 26°)
  G->>I: scene action show_message "Dinner is ready!"
  I->>S: POST /api/scripts/direct (LabelMgr.labelScreen, core.wait)
```

![A real screenshot of Stellarium 26.3 (test instance) showing the message "Gladys: dinner is ready!" written by the show_message action](docs/assets/stellarium-message.jpg)

### Transport

`transports: ["local"]`: the integration only talks to the Stellarium of your network, over plain HTTP on the port of Remote Control (8090 by default). Nothing leaves your home. The only permission is `location`: the action "Put Stellarium at a house" reads the position of the house you pick and sends it to your Stellarium, nowhere else. The container keeps nothing in `/data`.

## Devices and features

| Feature                                                                                                                                               | Category / type     | Values                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | --------------------------------------------------- |
| Atmosphere, ground, cardinal points, constellation lines, names and art, azimuthal grid, equatorial grid, planet labels, deep-sky objects, night mode | `switch` / `binary` | 0 off, 1 on                                         |
| Time running                                                                                                                                          | `switch` / `binary` | 0 paused, 1 runs (back to real speed)               |
| Landscape, sky culture                                                                                                                                | `text` / `select`   | the ids Stellarium lists                            |
| Script                                                                                                                                                | `text` / `select`   | "No script" (stops it) or a script, which then runs |
| Selected object                                                                                                                                       | `text` / `text`     | the name Stellarium shows, read only                |

A switch whose module is turned off in Stellarium is left out. The lists follow what your Stellarium has (landscapes and scripts you add appear after "Test the connection" or a scan).

## Scene triggers, actions and widgets

![Generated illustration of the two widgets: the planetarium with the field of view, the time, the place, the selection and the script, and the visible planets — not a screenshot](docs/assets/widgets.en.png)

Widgets:

- **Planetarium**: field of view; Stellarium online, time (now, paused, ×3600…), place, selected object, script; **Back to now**, **Pause** or **Play**, **Stop the script**, **Point at the Moon**.
- **Visible planets**: the Moon and the seven planets for the place and time of Stellarium, up first and highest first, with altitude and magnitude; rise, transit, set, azimuth and constellation on tap.

Scene triggers: **An object is selected in Stellarium** (filter: object), **A Stellarium script starts** and **ends** (filter: script file), **Stellarium goes online or offline**. They never fire for what Gladys does itself: pointing at Mars from a scene does not trigger "an object is selected".

Scene actions: **Point Stellarium at an object** (centre, zoom, select only), **Read an object** (outputs: found, above the horizon, altitude, azimuth, type, magnitude, rise, transit, set, constellation), **Run a script** and **Stop the script**, **Write a message on the sky** (duration, size, colour), **Set the time** (a date and a speed, or back to now), **Set the view** (azimuth, altitude, field of view), **Put Stellarium at a house**.

Examples:

- At sunset → put Stellarium at the house, back to now → read Jupiter → send "Jupiter: altitude {altitude}°, sets at {set}" with the outputs of the action.
- When the doorbell rings → write "Someone at the door" on the sky for 15 s.
- When someone selects the Moon in Stellarium → dim the lights of the living room.

## Requirements

- Gladys Assistant **5.3.0** or later (older instances cannot install it).
- Stellarium (tested with 26.3) on a computer of your network, with the **Remote Control** plug-in loaded at startup, its server enabled automatically, and the port reachable from Gladys (8090 by default; allow it in the firewall of that computer).

## Installation

- **From the store**: Integrations → Stellarium → Install.
- **From the repository URL**: Integrations → external integration → `https://github.com/William-De71/gladys-stellarium`.
- **Developer mode**: run `npm start` with the variables given by Gladys (see Development).

## Configuration

| Field or button       | Default | Meaning                                                         |
| --------------------- | ------- | --------------------------------------------------------------- |
| Address of Stellarium | —       | IP address or name of the computer (`192.168.1.20`, `pc.local`) |
| Port                  | 8090    | Port of Remote Control                                          |
| Password (optional)   | —       | Only when "Use password" is ticked in Remote Control            |
| Test the connection   | —       | Version, place, scripts, landscapes, time and selection         |

## Usage

1. In Stellarium: Configuration (F2) → Plugins → Remote Control → "Load at startup", restart, then tick "Server enabled" and "Enable automatically on startup".
2. In Gladys: Integrations → Stellarium → Configuration, enter the address, press **Test the connection**.
3. **Discover**, then add the planetarium.
4. Add the **Planetarium** and **Visible planets** widgets to a dashboard, and write your scenes.

## Development

```bash
npm install
npm test                       # node --test, never touches the network
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

Locally, the SDK reads `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` and `GLADYS_INTEGRATION_SELECTOR` (given by Gladys in developer mode), and the integration reads `TZ` (first guess of the language). `DEBUG=gladys-integration-sdk` shows the SDK logs. Any Stellarium with Remote Control will do; the Swagger page of the API is at `http://<address>:8090/docs/index.html`.

The client uses `node:http`, not `fetch`: the web server of Stellarium reads the header names with their case, and the lower-case `content-length` of `fetch` leaves the form body unread. The tests cover the client (header names, Basic with an empty user, "error:" bodies in HTTP 200, 401, 404), the time, view and script helpers, the device (fields Discovery requires, category / type pairs, states), the scene events, the widgets (`validateWidgetContent`), the manifest, the four languages, the release script, and the whole integration against the fake Gladys of the SDK and a fake Stellarium built on answers captured from Stellarium 26.3. `test/structure.test.js` freezes every key users store.

## Release process

![Release pipeline (illustration)](docs/assets/release-pipeline.svg)

Every merge on `main` runs the CI, then computes the version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag: `feat` → minor, `fix` / `perf` → patch, `!` or `BREAKING CHANGE` → major (a minor below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` alone publish nothing. The changelog section is generated, the tag pushed, the multi-architecture image built, then `main` receives the release commit, the GitHub Release is created and a last job checks the public image, the store validator and the topic.

- The pull request title becomes the squash commit, then the changelog line: write it in English, for the user (`pr-title.yml` checks it). Never edit `CHANGELOG.md` by hand.
- 1.0.0 is a decision: Actions → Release → Run workflow with `release-as: 1.0.0`. `dry-run` shows the version and the notes without publishing.
- **Protected branch**: rulesets require a pull request on `main` and lock the `v*` tags; only the maintainer and deploy keys get through. The release pushes with the deploy key of the `release` environment (secret `RELEASE_DEPLOY_KEY`, `main` only): a run from another branch never gets it. `build.yml` and `github-release.yml` do not start on a tag: the release calls them, or run them by hand (Actions → Run workflow, with `version` for the image) to finish a release.
- After the first release, make the `ghcr.io` package public (Package settings → Change visibility), or Gladys cannot pull it.

## Troubleshooting

See [docs/en.md](docs/en.md#troubleshooting). Report issues with the versions of Gladys, of the integration and of Stellarium, the result of "Test the connection" and the logs of the integration.

## Contributing

Issues and pull requests are welcome. Run `npm run format:check && npm run lint && npm test` before opening a pull request, and keep every external id and stored key unchanged (see [CLAUDE.md](CLAUDE.md)).

## Security

See [SECURITY.md](SECURITY.md): report vulnerabilities privately. Remote Control has no encryption, and without a password anyone on your network can drive your Stellarium, with or without Gladys: set a password if your network is shared, and never open its port to the Internet. The messages written on the sky are built by the integration as plain strings: no code typed in a scene runs in Stellarium.

## Screenshots to come

The widget images are illustrations, not screenshots; the sky with the message is a real screenshot of a test Stellarium. Real Gladys screenshots will go in `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (address, port, "Test the connection"), `discovery.png` (the planetarium), `device.png` (its switches and lists), `scene.png` (the "Write a message on the sky" action).

## License

[Apache License 2.0](LICENSE) — see also [NOTICE](NOTICE). Stellarium is free software (GPL-2.0) of the Stellarium developers; this integration is not affiliated with the Stellarium project, the protocol facts come from the documentation of Remote Control, no code was copied. Thanks to the Gladys documentation and SDK.
