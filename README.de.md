# Gladys Stellarium

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/Lizenz-Apache--2.0-blue.svg)](LICENSE)
[![Neueste Version](https://img.shields.io/github/v/release/William-De71/gladys-stellarium?sort=semver)](https://github.com/William-De71/gladys-stellarium/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-stellarium/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-stellarium/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Stellarium für Gladys Assistant](cover.jpg)

Eine externe Integration von [Gladys Assistant](https://gladysassistant.com) für [Stellarium](https://stellarium.org), das freie Planetarium. Gladys steuert den Himmel deines Wohnzimmer-PCs, deiner TV-Box oder deines Kuppelprojektors, schreibt Nachrichten an ihn und weiß, welche Planeten heute Abend zu sehen sind.

## Funktionen

- **Ein Gerät, das Planetarium**: elf Anzeigeschalter (Atmosphäre, Boden, Himmelsrichtungen, Sternbildlinien, -namen und -figuren, azimutales und äquatoriales Gitter, Planetennamen, Deep-Sky-Objekte, Nachtmodus), die laufende Zeit, die Landschaft, die Himmelskultur und das Skript als Listen mit den Auswahlmöglichkeiten von Stellarium, das ausgewählte Objekt.
- **Szenenaktionen**: auf ein Objekt zeigen, ein Objekt lesen (über dem Horizont? Höhe, Helligkeit, Auf- und Untergang, Kulmination), ein Skript starten oder stoppen, **eine Nachricht an den Himmel schreiben**, Zeit und Geschwindigkeit einstellen, die Ansicht einstellen, Stellarium an ein Haus von Gladys setzen.
- **Szenenauslöser**: ein in Stellarium ausgewähltes Objekt, ein Skript, das startet oder endet, Stellarium erreichbar oder nicht.
- **Dashboard-Widgets**: das Planetarium, sowie Mond und Planeten, von Stellarium berechnet.
- Nur lokal, über das Plug-in Remote Control, das mit Stellarium geliefert wird; Englisch, Französisch, Deutsch und Spanisch überall.

## Funktionsweise

![Architektur: der Container der Integration liest und steuert Stellarium über sein Plug-in Remote Control im lokalen Netzwerk (Illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[Container gladys-stellarium]
  I -- "das Gerät, geänderte Zustände, Szenenereignisse, Widgets" --> G
  I -- "GET /api/main/status?propId=n (alle 2 s), /api/scripts/status" --> S[Stellarium, Remote Control :8090]
  I -- "POST /api/stelproperty/set, /api/main/focus, /api/scripts/run…" --> S
```

Von einer Szene zu einer Nachricht am Himmel:

```mermaid
sequenceDiagram
  participant U as Nutzer
  participant G as Gladys
  participant I as Integration
  participant S as Stellarium
  I->>S: GET /api/main/status?propId=-2 (alle Eigenschaften einmal)
  I->>S: Landschaften, Himmelskulturen, Skripte
  I->>G: erkanntes Gerät „Stellarium“
  U->>G: Erkennung, Planetarium hinzufügen
  I->>G: Zustände (Schalter, Zeit, Listen, Auswahl)
  U->>S: klickt auf Saturn
  I->>G: Szenenereignis object_selected (Saturn, Planet, 26°)
  G->>I: Szenenaktion show_message „Das Essen ist fertig!“
  I->>S: POST /api/scripts/direct (LabelMgr.labelScreen, core.wait)
```

![Ein echter Screenshot von Stellarium 26.3 (Testinstanz) mit der Nachricht „Gladys: dinner is ready!“, geschrieben von der Aktion show_message](docs/assets/stellarium-message.jpg)

### Transport

`transports: ["local"]`: Die Integration spricht nur mit dem Stellarium deines Netzwerks, per einfachem HTTP auf dem Port von Remote Control (standardmäßig 8090). Nichts verlässt dein Zuhause. Die einzige Berechtigung ist `location`: Die Aktion „Stellarium an ein Haus setzen“ liest die Position des gewählten Hauses und sendet sie an dein Stellarium, nirgendwohin sonst. Der Container speichert nichts in `/data`.

## Geräte und Funktionen

| Funktion                                                                                                                                                        | Kategorie / Typ     | Werte                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------- |
| Atmosphäre, Boden, Himmelsrichtungen, Sternbildlinien, -namen und -figuren, azimutales Gitter, äquatoriales Gitter, Planetennamen, Deep-Sky-Objekte, Nachtmodus | `switch` / `binary` | 0 aus, 1 an                                                 |
| Zeit läuft                                                                                                                                                      | `switch` / `binary` | 0 angehalten, 1 läuft (zurück zur Echtzeit)                 |
| Landschaft, Himmelskultur                                                                                                                                       | `text` / `select`   | die IDs, die Stellarium auflistet                           |
| Skript                                                                                                                                                          | `text` / `select`   | „Kein Skript“ (stoppt es) oder ein Skript, das dann startet |
| Ausgewähltes Objekt                                                                                                                                             | `text` / `text`     | der Name, den Stellarium zeigt, nur lesbar                  |

Ein Schalter, dessen Modul in Stellarium ausgeschaltet ist, wird weggelassen. Die Listen folgen dem, was dein Stellarium hat (hinzugefügte Landschaften und Skripte erscheinen nach „Verbindung testen“ oder einer Suche).

## Szenenauslöser, Aktionen und Widgets

![Generierte Illustration der zwei Widgets: das Planetarium mit Sichtfeld, Zeit, Ort, Auswahl und Skript, und die sichtbaren Planeten — kein Screenshot](docs/assets/widgets.de.png)

Widgets:

- **Planetarium**: Sichtfeld; Stellarium online, Zeit (jetzt, angehalten, ×3600…), Ort, ausgewähltes Objekt, Skript; **Zurück zu jetzt**, **Anhalten** oder **Weiter**, **Skript stoppen**, **Zum Mond**.
- **Sichtbare Planeten**: der Mond und die sieben Planeten für Ort und Zeit von Stellarium, sichtbare zuerst und die höchsten vorn, mit Höhe und Helligkeit; Aufgang, Kulmination, Untergang, Azimut und Sternbild beim Antippen.

Auslöser: **Ein Objekt wird in Stellarium ausgewählt** (Filter: Objekt), **Ein Stellarium-Skript startet** und **endet** (Filter: Skriptdatei), **Stellarium ist erreichbar oder nicht mehr**. Sie lösen nie für das aus, was Gladys selbst tut: Zeigt eine Szene auf Mars, löst das nicht „ein Objekt wird ausgewählt“ aus.

Aktionen: **Stellarium auf ein Objekt richten** (zentrieren, hineinzoomen, nur auswählen), **Ein Objekt lesen** (Ausgaben: gefunden, über dem Horizont, Höhe, Azimut, Typ, Helligkeit, Aufgang, Kulmination, Untergang, Sternbild), **Ein Skript starten** und **Skript stoppen**, **Nachricht an den Himmel schreiben** (Dauer, Größe, Farbe), **Zeit einstellen** (ein Datum und eine Geschwindigkeit, oder zurück zu jetzt), **Ansicht einstellen** (Azimut, Höhe, Sichtfeld), **Stellarium an ein Haus setzen**.

Beispiele:

- Bei Sonnenuntergang → Stellarium an das Haus setzen, zurück zu jetzt → Jupiter lesen → „Jupiter: Höhe {altitude}°, geht um {set} unter“ mit den Ausgaben der Aktion senden.
- Wenn es klingelt → „Jemand an der Tür“ 15 s lang an den Himmel schreiben.
- Wenn jemand in Stellarium den Mond auswählt → das Licht im Wohnzimmer dimmen.

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (ältere Instanzen können sie nicht installieren).
- Stellarium (getestet mit 26.3) auf einem Computer deines Netzwerks, mit dem Plug-in **Remote Control**, beim Start geladen, Server automatisch aktiviert, und dem Port von Gladys aus erreichbar (standardmäßig 8090; in der Firewall dieses Computers freigeben).

## Installation

- **Aus dem Store**: Integrationen → Stellarium → Installieren.
- **Über die URL des Repositorys**: Integrationen → externe Integration → `https://github.com/William-De71/gladys-stellarium`.
- **Entwicklermodus**: `npm start` mit den Variablen von Gladys ausführen (siehe Entwicklung).

## Konfiguration

| Feld oder Schaltfläche | Standard | Bedeutung                                                       |
| ---------------------- | -------- | --------------------------------------------------------------- |
| Adresse von Stellarium | —        | IP-Adresse oder Name des Computers (`192.168.1.20`, `pc.local`) |
| Port                   | 8090     | Port von Remote Control                                         |
| Passwort (optional)    | —        | Nur wenn „Passwort verwenden“ in Remote Control aktiv ist       |
| Verbindung testen      | —        | Version, Ort, Skripte, Landschaften, Zeit und Auswahl           |

## Verwendung

1. In Stellarium: Konfiguration (F2) → Plugins → Remote Control → „Beim Start laden“, neu starten, dann „Server aktiviert“ und „Beim Start automatisch aktivieren“ ankreuzen.
2. In Gladys: Integrationen → Stellarium → Konfiguration, Adresse eingeben, **Verbindung testen** klicken.
3. **Erkennung**, dann das Planetarium hinzufügen.
4. Die Widgets **Planetarium** und **Sichtbare Planeten** einem Dashboard hinzufügen und Szenen schreiben.

## Entwicklung

```bash
npm install
npm test                       # node --test, berührt nie das Netzwerk
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg aus docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

Lokal liest das SDK `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` und `GLADYS_INTEGRATION_SELECTOR` (von Gladys im Entwicklermodus vorgegeben), und die Integration liest `TZ` (erste Vermutung der Sprache). `DEBUG=gladys-integration-sdk` zeigt die Logs des SDK. Jedes Stellarium mit Remote Control eignet sich; die Swagger-Seite der API liegt unter `http://<Adresse>:8090/docs/index.html`.

Der Client nutzt `node:http`, nicht `fetch`: Der Webserver von Stellarium liest die Header-Namen mit ihrer Schreibweise, und das kleingeschriebene `content-length` von `fetch` lässt den Formularinhalt ungelesen. Die Tests decken den Client ab (Header-Namen, Basic mit leerem Benutzer, „error:“-Antworten mit HTTP 200, 401, 404), die Zeit-, Ansichts- und Skriptfunktionen, das Gerät (von der Erkennung verlangte Felder, Kategorie-/Typ-Paare, Zustände), die Szenenereignisse, die Widgets (`validateWidgetContent`), das Manifest, die vier Sprachen, das Release-Skript und die ganze Integration gegen das falsche Gladys des SDK und ein falsches Stellarium, gebaut aus Antworten von Stellarium 26.3. `test/structure.test.js` friert alle Schlüssel ein, die Nutzer speichern.

## Release-Prozess

![Release-Pipeline (Illustration)](docs/assets/release-pipeline.svg)

Jeder Merge auf `main` startet die CI und berechnet dann die Version aus den [Conventional Commits](https://www.conventionalcommits.org/) seit dem letzten Tag: `feat` → Minor, `fix` / `perf` → Patch, `!` oder `BREAKING CHANGE` → Major (ein Minor unter 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` allein veröffentlichen nichts. Der Changelog-Abschnitt wird erzeugt, das Tag gepusht, das Multi-Architektur-Image gebaut, dann erhält `main` den Release-Commit, das GitHub Release wird erstellt und ein letzter Job prüft das öffentliche Image, den Store-Validator und das Topic.

- Der Titel des Pull Requests wird zum Squash-Commit und dann zur Changelog-Zeile: auf Englisch, für den Nutzer schreiben (`pr-title.yml` prüft ihn). `CHANGELOG.md` nie von Hand bearbeiten.
- 1.0.0 ist eine Entscheidung: Actions → Release → Run workflow mit `release-as: 1.0.0`. `dry-run` zeigt Version und Notizen ohne Veröffentlichung.
- **Geschützter Branch**: Rulesets verlangen einen Pull Request auf `main` und sperren die Tags `v*`; nur der Maintainer und Deploy Keys kommen durch. Das Release pusht mit dem Deploy Key der Umgebung `release` (Secret `RELEASE_DEPLOY_KEY`, nur `main`): ein Lauf von einem anderen Branch erhält ihn nie. `build.yml` und `github-release.yml` starten nicht bei einem Tag: das Release ruft sie auf, oder man startet sie von Hand (Actions → Run workflow, mit `version` für das Image), um ein Release abzuschließen.
- Nach dem ersten Release das Paket `ghcr.io` öffentlich machen (Package settings → Change visibility), sonst kann Gladys es nicht laden.

## Fehlerbehebung

Siehe [docs/de.md](docs/de.md#fehlerbehebung). Probleme mit den Versionen von Gladys, der Integration und Stellarium, dem Ergebnis von „Verbindung testen“ und den Logs der Integration melden.

## Mitwirken

Issues und Pull Requests sind willkommen. Vor einem Pull Request `npm run format:check && npm run lint && npm test` ausführen und alle externen IDs und gespeicherten Schlüssel unverändert lassen (siehe [CLAUDE.md](CLAUDE.md)).

## Sicherheit

Siehe [SECURITY.md](SECURITY.md): Schwachstellen vertraulich melden. Remote Control verschlüsselt nichts, und ohne Passwort kann jeder in deinem Netzwerk dein Stellarium steuern, mit oder ohne Gladys: Setze ein Passwort, wenn dein Netzwerk geteilt ist, und öffne den Port nie zum Internet. Die Nachrichten am Himmel baut die Integration als einfache Zeichenketten: Kein in einer Szene getippter Code läuft in Stellarium.

## Kommende Screenshots

Die Widget-Bilder sind Illustrationen, keine Screenshots; der Himmel mit der Nachricht ist ein echter Screenshot eines Test-Stellariums. Echte Screenshots von Gladys kommen nach `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (Adresse, Port, „Verbindung testen“), `discovery.png` (das Planetarium), `device.png` (seine Schalter und Listen), `scene.png` (die Aktion „Nachricht an den Himmel schreiben“).

## Lizenz

[Apache-Lizenz 2.0](LICENSE) — siehe auch [NOTICE](NOTICE). Stellarium ist freie Software (GPL-2.0) der Stellarium-Entwickler; diese Integration ist nicht mit dem Stellarium-Projekt verbunden, die Protokollfakten stammen aus der Dokumentation von Remote Control, kein Code wurde kopiert. Danke an die Dokumentation und das SDK von Gladys.
