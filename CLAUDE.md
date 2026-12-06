# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for **Stellarium**, the free
planetarium: a Node.js service (Node 22+, ESM, no build step) that runs in its
own sandboxed Docker container and talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
its only runtime dependency. It reads and drives one Stellarium of the user's
network through the **Remote Control** plug-in (HTTP, port 8090 by default,
optional Basic password with an empty user name), after the plug-in's
documentation (plugins/RemoteControl/doc/remoteControlApi.doxygen and
webroot/docs/stelOpenAPI.yaml in the Stellarium repository), checked on a real
Stellarium 26.3. Transport: local. No discovery (Stellarium announces nothing).

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
DEBUG=gladys-integration-sdk npm test     # with the SDK debug logs
npm run coverage                          # tests with the coverage of node --test
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store . --skip-image-check   # store checks
scripts/build-cover.sh                    # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh              # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next     # the version the next release would get
```

A real Stellarium runs headless in Docker for manual checks: the Linux
AppImage extracted in an Ubuntu image, under `xvfb-run`, with
`[plugins_load_at_startup] RemoteControl = true` and `[RemoteControl]
autostart = true` in `~/.stellarium/config.ini` (the first start rewrites the
file: patch it after one run).

## Architecture

```
index.js                SDK wiring only (new GladysIntegration + createApp)
src/app.js              every handler, registered before connect(); the 2 s
                        clock (15 s while Stellarium does not answer), one
                        reading at a time, the lists read when Stellarium
                        comes back, commands, scene actions, widgets
src/stellarium-api.js   the HTTP client over node:http (header names keep
                        their case), Basic with an empty user, "error:" bodies,
                        401 / 404, the address typed by the user
src/stellarium.js       the switches (StelProperties), Julian days, time rates,
                        the view azimuth (from the south), selection, objects,
                        the message script, script lookup
src/device.js           the one Gladys device and its features and states
src/events.js           scene trigger detection (transitions) and action keys
src/widgets.js          planetarium and planets widgets
src/config.js           configuration (host, port, password, language)
src/i18n.js             runtime texts, en / fr / de / es
gladys-assistant-integration.json   manifest
docs/{en,fr,de,es}.md   user documentation, re-hosted by the store
docs/illustrations/     generated widget images (render.sh, gen.mjs, render.js)
test/helpers/stellarium.js   a fake Stellarium answering like Remote Control
test/fixtures/stellarium.json   answers captured on Stellarium 26.3 (made-up place)
.github/scripts/release.mjs   version, changelog, bump (tested in test/)
```

## Rules

- **Never `fetch` towards Stellarium.** Its web server (QtWebApp) reads the
  header names with their case: the lower-case `content-length` of undici
  leaves every POST form unread ("requires fov parameter", "unknown
  property"). `src/stellarium-api.js` uses `node:http` with `Content-Type`,
  `Content-Length` and `Authorization` written as such; the CI smoke test and
  `test/stellarium-api.test.js` check it.
- **Stellarium's errors are often HTTP 200** with a body starting with
  `error:`; an unknown object is 404; a wrong password 401. A boolean
  StelProperty takes "true" / "false" (anything else non-empty is true).
- **The view azimuth** of `/api/main/view` is in radians counted from the
  SOUTH towards the east (`viewAzimuth`); altitude in radians.
- **Messages on the sky** are a script built by `messageScript` with the text
  as a JSON string literal (U+2028 / U+2029 escaped): never put user text in a
  script any other way. A direct script blocks any other script while it runs.
- **External ids are forever**, and so is every key users store: the device
  external id `ext:<selector>:planetarium:stellarium`, the feature keys
  (`atmosphere`, `ground`, `cardinal_points`, `constellation_lines`,
  `constellation_names`, `constellation_art`, `azimuthal_grid`,
  `equatorial_grid`, `planet_labels`, `deep_sky`, `night_mode`,
  `time_running`, `landscape`, `sky_culture`, `script`, `selected_object`),
  the value `none` of the script list, feature `category` / `type` / `unit` /
  `min` / `max` / `step`, the keys of `config_schema`, `actions`, the widgets,
  the widget button actions (`now`, `pause`, `play`, `stop_script`, `moon`),
  the scene triggers (fields, options, variables) and scene actions (fields,
  options, outputs). `test/structure.test.js` compares them to
  `test/fixtures/discovery.baseline.json`: never update the baseline to make a
  test pass without a documented migration.
- **Category / type pairs**: `switch` / `binary` for the display switches and
  the time running; `text` / `select` with `supported_options` for the
  landscape, the sky culture and the script (the choices come from the user's
  Stellarium, re-published silently); `text` / `text` read only for the
  selected object.
- **`should_poll` stays false**: the integration's own 2 s clock reads
  `/api/main/status?propId=n` (the full property list only for -2) and
  `/api/scripts/status`.
- **Scene events**: one per transition; the first reading after a start is
  the baseline; only once the device is created; never for what Gladys did
  itself (`expected` in app.js: the next selection after a point-at, the
  scripts it started), never for a message (direct script).
- **The only permission is `location`**, used by `set_location` alone (the
  house the user picks, sent only to Stellarium).
- **Gladys does not pass DEBUG / LOG_LEVEL to the container**: never tell a
  store user to set them; "Test the connection" is the diagnostic button.
- **The container rootfs is read-only.** The integration writes nothing.
- **Four languages.** Every user-facing text (manifest, runtime messages in
  `src/i18n.js`, `docs/*.md`, README) exists in English, French, German and
  Spanish. `test/i18n.test.js` checks it.
- **Widget budget**: 8 components, 4 buttons, 1 status, 1 focal.
- **Widget images.** After any change to the content of a widget, run
  `docs/illustrations/render.sh` again and look at the four PNG files.
- **No copied code.** The protocol facts come from the documentation of
  Remote Control and from answers of a real Stellarium.
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json`, the lockfile or the manifest, nor the `docker_image` tag.
  The version stays below 1.0.0 until the maintainer runs the Release workflow
  with `release-as: 1.0.0`.
- **Changelog.** Never edit CHANGELOG.md by hand, it is generated at the
  release. Write the PR title as the line the user will read.
- **Commits and PR titles** follow Conventional Commits, in English: `feat` ->
  minor, `fix` / `perf` -> patch, `!` or `BREAKING CHANGE:` -> major (minor
  below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build`
  release nothing.
- **Manifest.** Texts are objects `{ "en", "fr", "de", "es" }`; the catalog
  `description` holds 10 to 100 characters per language; the file stays under
  100 KB. `>=5.3.0`; no `countries`. Transport: `["local"]`.
- **CI smoke test.** `ci.yml` counts the features (3) and states (3) of a
  planetarium with only the night mode, and checks the header names of a
  POST in the Docker image: update it with the features.
- **Forum drafts** (`.github/forum-*.md`) are never committed.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network.
