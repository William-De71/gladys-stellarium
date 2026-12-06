# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/). This file is generated at
each release from the Conventional Commits: do not edit it by hand.

## [0.1.0] - 2026-12-06

### Added

- Stellarium on your own network, through its Remote Control plug-in: the address, the port and the optional password in the configuration, read every 2 seconds (the StelProperty changes only), tried again every 15 seconds when Stellarium is closed, a "Test the connection" button that sums up what Stellarium has.
- One device, the planetarium: eleven display switches (atmosphere, ground, cardinal points, constellation lines, names and art, azimuthal and equatorial grids, planet labels, deep-sky objects, night mode), the time running, the landscape, the sky culture and the script as lists of Stellarium's own choices, the selected object.
- Scene actions: point at an object (centre, zoom or select), read an object (above the horizon, altitude, azimuth, magnitude, rise, transit, set, constellation), run or stop a script, write a message on the sky, set the time and its speed, set the view and the field of view, put Stellarium at a house of Gladys.
- Scene triggers: an object selected in Stellarium, a script started or finished, Stellarium online or offline; never for a change Gladys made itself.
- Dashboard widgets: the planetarium (time, place, selection, script, field of view; back to now, pause or play, stop the script, point at the Moon) and the Moon and the planets computed by Stellarium (altitude, magnitude, rise, transit, set).
- English, French, German and Spanish everywhere: settings, device, widgets, scenes and documentation.

[0.1.0]: https://github.com/William-De71/gladys-stellarium/releases/tag/v0.1.0
