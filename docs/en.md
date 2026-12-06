# Stellarium

## Overview

This integration lets Gladys drive [Stellarium](https://stellarium.org), the free planetarium, on a computer of your network: the PC of the living room, a mini PC behind the TV, the projector of a dome. Gladys shows or hides the constellations, the grids or the atmosphere, runs and stops the time, changes the landscape, starts the shows (scripts), points at a planet, **writes a message on the sky**, and knows which planets are up tonight.

Everything goes through the **Remote Control** plug-in that ships with Stellarium, on your local network. Nothing leaves your home.

## Prerequisites

- Gladys Assistant 5.3.0 or later.
- Stellarium (tested with 26.3) on a computer of your network.
- The **Remote Control** plug-in started:
  1. In Stellarium, open Configuration (F2) → Plugins → Remote Control, tick **Load at startup**, then restart Stellarium.
  2. Back in Configuration → Plugins → Remote Control → **configure**: tick **Server enabled** and **Enable automatically on startup**. Note the port (8090 by default). Tick **Use password** and set one if other people use your network.
- The port reachable from Gladys: allow it in the firewall of the computer running Stellarium.

Check from a browser of your network: `http://<address of the computer>:8090` shows the remote control page of Stellarium.

## Configuration

| Field                 | What to enter                                                  |
| --------------------- | -------------------------------------------------------------- |
| Address of Stellarium | IP address or name of the computer: `192.168.1.20`, `pc.local` |
| Port                  | The port of Remote Control, 8090 by default                    |
| Password (optional)   | Only when "Use password" is ticked in Remote Control           |

Then press **Test the connection**: Gladys shows the version of Stellarium, its place, how many scripts and landscapes it has, its time and the selected object.

## Usage

### Device

Open the **Discover** tab and add **Stellarium**. The device has:

- eleven switches: atmosphere, ground, cardinal points, constellation lines, constellation names, constellation art, azimuthal grid, equatorial grid, planet labels, deep-sky objects, night mode;
- **Time running**: off pauses the time, on runs it again at real speed;
- **Landscape** and **Sky culture**: lists of what your Stellarium has;
- **Script**: choose a show to run it, "No script" to stop it;
- **Selected object**: what is selected in Stellarium, read only.

A switch whose module is turned off in Stellarium does not appear. Added a landscape or a script? Press "Test the connection" again, then update the device from Discover if needed.

### Dashboard widgets

![Generated illustration of the two widgets: the planetarium with the field of view, the time, the place, the selection and the script, and the visible planets — not a screenshot](https://raw.githubusercontent.com/William-De71/gladys-stellarium/main/docs/assets/widgets.en.png)

- **Planetarium**: the field of view, then whether Stellarium answers, its time (now, paused, ×3600…), its place, the selected object and the script; buttons **Back to now**, **Pause** or **Play**, **Stop the script**, **Point at the Moon**.
- **Visible planets**: the Moon and the seven planets for the place and the time of Stellarium, those above the horizon first, the highest first, with their altitude and magnitude; tap one for its rise, transit, set, azimuth and constellation.

### Scenes

Actions:

- **Point Stellarium at an object**: Moon, Jupiter, Sirius, M31…; centre it, zoom in on it or just select it. Outputs: found, object, above the horizon, altitude, azimuth.
- **Read an object in Stellarium**: the same outputs plus type, magnitude, rise, transit, set and constellation, without moving the view.
- **Run a Stellarium script** (file name or name: `planets_tour.ssc`, `Planet Objects Tour`) and **Stop the Stellarium script**.
- **Write a message on the sky**: a line of text over the sky for 1 to 600 seconds, small, medium or large, yellow, white, red, green or blue. Not while a script runs.
- **Set the time in Stellarium**: a date (`2027-08-12T22:00:00+02:00`) and a speed (paused, real time, 1 minute, 1 hour or 1 day per second); both empty: back to now.
- **Set the view in Stellarium**: azimuth (0 north, 90 east), altitude (0 the horizon, 90 the zenith), field of view, in degrees.
- **Put Stellarium at a house**: the sky seen from the house, at its position in Gladys.

Triggers:

- **An object is selected in Stellarium** (filter: the object as Stellarium names it).
- **A Stellarium script starts** and **A Stellarium script ends** (filter: the file name).
- **Stellarium goes online or offline**.

They never fire for what Gladys does itself: a scene that points at Mars does not trigger "an object is selected", a script started by a scene does not trigger "a script starts" (but its end does).

Examples:

- When the doorbell rings → write "Someone at the door" on the sky for 15 seconds.
- At sunset → put Stellarium at the house, set the time back to now → read Jupiter → send a message with its altitude and its set.
- When someone selects the Moon in Stellarium → dim the lights of the living room.

### Transport

Local only: Gladys reads Stellarium every 2 seconds on your network (only what changed), and tries again every 15 seconds when Stellarium is closed. The position of a house is read only by the action "Put Stellarium at a house", and sent only to your Stellarium.

## Troubleshooting

- **"Stellarium does not answer"**: is Stellarium running, with the Remote Control server enabled? Open `http://<address>:8090` from another computer: if it does not load, check the firewall of the computer running Stellarium and the port.
- **"Stellarium refuses the password"**: the password of the integration must be the one of Remote Control; leave it empty when "Use password" is not ticked.
- **A switch is missing**: the module is turned off in Stellarium (Configuration → Plugins, or the view options).
- **"A script is running in Stellarium: the message waits for its end"**: Stellarium runs one script at a time, and the message is one; stop the script first.
- **An object is not found**: use its English name or the name shown by Stellarium (Moon, Jupiter, Sirius, M31).
- Report a problem on [GitHub](https://github.com/William-De71/gladys-stellarium/issues) with the versions of Gladys, of the integration and of Stellarium, and the result of "Test the connection".
