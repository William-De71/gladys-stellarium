# Stellarium

## Überblick

Mit dieser Integration steuert Gladys [Stellarium](https://stellarium.org), das freie Planetarium, auf einem Computer deines Netzwerks: dem Wohnzimmer-PC, einem Mini-PC hinter dem Fernseher, dem Projektor einer Kuppel. Gladys blendet Sternbilder, Gitter oder die Atmosphäre ein und aus, hält die Zeit an und lässt sie weiterlaufen, wechselt die Landschaft, startet Shows (Skripte), zeigt auf einen Planeten, **schreibt eine Nachricht an den Himmel** und weiß, welche Planeten heute Abend zu sehen sind.

Alles läuft über das Plug-in **Remote Control**, das mit Stellarium geliefert wird, in deinem lokalen Netzwerk. Nichts verlässt dein Zuhause.

## Voraussetzungen

- Gladys Assistant 5.3.0 oder neuer.
- Stellarium (getestet mit 26.3) auf einem Computer deines Netzwerks.
- Das Plug-in **Remote Control** gestartet:
  1. Öffne in Stellarium Konfiguration (F2) → Plugins → Remote Control, aktiviere **Beim Start laden** und starte Stellarium neu.
  2. Wieder in Konfiguration → Plugins → Remote Control → **konfigurieren**: aktiviere **Server aktiviert** und **Beim Start automatisch aktivieren**. Notiere den Port (standardmäßig 8090). Aktiviere **Passwort verwenden** und setze eines, wenn andere Personen dein Netzwerk nutzen.
- Der Port von Gladys aus erreichbar: in der Firewall des Computers mit Stellarium freigeben.

Prüfe es mit einem Browser in deinem Netzwerk: `http://<Adresse des Computers>:8090` zeigt die Fernbedienungsseite von Stellarium.

## Konfiguration

| Feld                   | Was eintragen                                                  |
| ---------------------- | -------------------------------------------------------------- |
| Adresse von Stellarium | IP-Adresse oder Name des Computers: `192.168.1.20`, `pc.local` |
| Port                   | Der Port von Remote Control, standardmäßig 8090                |
| Passwort (optional)    | Nur wenn „Passwort verwenden“ in Remote Control aktiviert ist  |

Klicke dann auf **Verbindung testen**: Gladys zeigt die Version von Stellarium, seinen Ort, die Anzahl der Skripte und Landschaften, seine Zeit und das ausgewählte Objekt.

## Verwendung

### Gerät

Öffne den Tab **Erkennung** und füge **Stellarium** hinzu. Das Gerät hat:

- elf Schalter: Atmosphäre, Boden, Himmelsrichtungen, Sternbildlinien, Sternbildnamen, Sternbildfiguren, azimutales Gitter, äquatoriales Gitter, Planetennamen, Deep-Sky-Objekte, Nachtmodus;
- **Zeit läuft**: aus hält die Zeit an, an lässt sie in Echtzeit weiterlaufen;
- **Landschaft** und **Himmelskultur**: Listen dessen, was dein Stellarium hat;
- **Skript**: wähle eine Show, um sie zu starten, „Kein Skript“, um sie zu stoppen;
- **Ausgewähltes Objekt**: was in Stellarium ausgewählt ist, nur lesbar.

Ein Schalter, dessen Modul in Stellarium ausgeschaltet ist, erscheint nicht. Landschaft oder Skript hinzugefügt? Klicke erneut auf „Verbindung testen“ und aktualisiere das Gerät bei Bedarf in der Erkennung.

### Dashboard-Widgets

![Generierte Illustration der zwei Widgets: das Planetarium mit Sichtfeld, Zeit, Ort, Auswahl und Skript, und die sichtbaren Planeten — kein Screenshot](https://raw.githubusercontent.com/William-De71/gladys-stellarium/main/docs/assets/widgets.de.png)

- **Planetarium**: das Sichtfeld, dann ob Stellarium antwortet, seine Zeit (jetzt, angehalten, ×3600…), sein Ort, das ausgewählte Objekt und das Skript; Schaltflächen **Zurück zu jetzt**, **Anhalten** oder **Weiter**, **Skript stoppen**, **Zum Mond**.
- **Sichtbare Planeten**: der Mond und die sieben Planeten für Ort und Zeit von Stellarium, die über dem Horizont zuerst, die höchsten vorn, mit Höhe und Helligkeit; tippe einen an für Aufgang, Kulmination, Untergang, Azimut und Sternbild.

### Szenen

Aktionen:

- **Stellarium auf ein Objekt richten**: Moon, Jupiter, Sirius, M31…; zentrieren, hineinzoomen oder nur auswählen. Ausgaben: gefunden, Objekt, über dem Horizont, Höhe, Azimut.
- **Ein Objekt in Stellarium lesen**: dieselben Ausgaben plus Typ, Helligkeit, Aufgang, Kulmination, Untergang und Sternbild, ohne die Ansicht zu bewegen.
- **Ein Stellarium-Skript starten** (Dateiname oder Name: `planets_tour.ssc`, `Planet Objects Tour`) und **Stellarium-Skript stoppen**.
- **Nachricht an den Himmel schreiben**: eine Textzeile über dem Himmel, 1 bis 600 Sekunden lang, klein, mittel oder groß, gelb, weiß, rot, grün oder blau. Nicht während eines Skripts.
- **Zeit in Stellarium einstellen**: ein Datum (`2027-08-12T22:00:00+02:00`) und eine Geschwindigkeit (angehalten, Echtzeit, 1 Minute, 1 Stunde oder 1 Tag pro Sekunde); beides leer: zurück zu jetzt.
- **Ansicht in Stellarium einstellen**: Azimut (0 Nord, 90 Ost), Höhe (0 der Horizont, 90 der Zenit), Sichtfeld, in Grad.
- **Stellarium an ein Haus setzen**: der Himmel vom Haus aus, an seiner Position in Gladys.

Auslöser:

- **Ein Objekt wird in Stellarium ausgewählt** (Filter: das Objekt, wie Stellarium es nennt).
- **Ein Stellarium-Skript startet** und **Ein Stellarium-Skript endet** (Filter: der Dateiname).
- **Stellarium ist erreichbar oder nicht mehr**.

Sie lösen nie für das aus, was Gladys selbst tut: Eine Szene, die auf Mars zeigt, löst nicht „ein Objekt wird ausgewählt“ aus, ein von einer Szene gestartetes Skript nicht „ein Skript startet“ (sein Ende aber schon).

Beispiele:

- Wenn es klingelt → „Jemand an der Tür“ 15 Sekunden lang an den Himmel schreiben.
- Bei Sonnenuntergang → Stellarium an das Haus setzen, Zeit zurück zu jetzt → Jupiter lesen → eine Nachricht mit Höhe und Untergang senden.
- Wenn jemand in Stellarium den Mond auswählt → das Licht im Wohnzimmer dimmen.

### Transport

Nur lokal: Gladys liest Stellarium alle 2 Sekunden in deinem Netzwerk (nur, was sich geändert hat), und versucht es alle 15 Sekunden erneut, wenn Stellarium geschlossen ist. Die Position eines Hauses liest nur die Aktion „Stellarium an ein Haus setzen“, und sie geht nur an dein Stellarium.

## Fehlerbehebung

- **„Stellarium antwortet nicht“**: Läuft Stellarium mit aktiviertem Server von Remote Control? Öffne `http://<Adresse>:8090` von einem anderen Computer: Lädt die Seite nicht, prüfe die Firewall des Computers mit Stellarium und den Port.
- **„Stellarium lehnt das Passwort ab“**: Das Passwort der Integration muss das von Remote Control sein; leer lassen, wenn „Passwort verwenden“ nicht aktiviert ist.
- **Ein Schalter fehlt**: Das Modul ist in Stellarium ausgeschaltet (Konfiguration → Plugins oder die Anzeigeoptionen).
- **„A script is running in Stellarium: the message waits for its end“**: Stellarium führt ein Skript nach dem anderen aus, und die Nachricht ist eines; stoppe zuerst das Skript.
- **Ein Objekt wird nicht gefunden**: Nutze seinen englischen Namen oder den Namen, den Stellarium zeigt (Moon, Jupiter, Sirius, M31).
- Melde ein Problem auf [GitHub](https://github.com/William-De71/gladys-stellarium/issues) mit den Versionen von Gladys, der Integration und Stellarium und dem Ergebnis von „Verbindung testen“.
