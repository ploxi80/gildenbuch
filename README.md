# Gildenbuch — Backpack Brawl Clan-Verwaltung

Eine komplett eigenständige **HTML / CSS / JS** Clan- und Gildenverwaltung für **Backpack Brawl**.  
Kein Server, kein Node.js und kein Build-Prozess nötig — einfach **`index.html`** direkt im Browser öffnen!

## Direkt starten

1. Doppelklick auf **`index.html`** (oder per Rechtsklick → *Öffnen mit* → Browser).
2. Alle Änderungen werden automatisch lokal im Browser (`localStorage`) gespeichert.

## Projektstruktur

- `index.html` — Startdatei (direkt im Browser öffnen)
- `css/styles.css` — Tavern-Grimoire Designsystem (Leder, Messing, Pergament, Responsive & Druckansicht)
- `js/icons.js` — Integrierte Offline-SVG-Icons (Rollen, Backpack-Brawl-Helden, Status & UI)
- `js/data.js` — Rollen, Helden-Klassen, Status (inkl. Probezeit), Auszeichnungen & Beispieldaten
- `js/storage.js` — Lokale Speicherung, JSON-Backup (kompatibel mit alten v1-Backups) & Excel/CSV-Export
- `js/messages.js` — Nachrichten-Generator für Discord & In-Game-Chat (5 Vorlagen)
- `js/render.js` — Modulare UI-Komponenten inkl. kompakter „Auf einen Blick“-Icon-Liste
- `js/app.js` — Interaktive Steuerung, Filter, Sortierung, Modals & Massenaktionen
- `assets/` — Gildenwappen, Holz-Banner und App-Icons

## Highlights & Clan-Funktionen

- **Mitglieder-Karten**: Übersichtliche Pergament-Karten mit Rollen-Emblem, Helden-Icon, Status, Verwarnungskarten, Truhenpunkte-Stepper (`+/-`) und „Heute aktiv“-Button.
- **Extra-Übersicht „Auf einen Blick“**: Kompakte 1- bis 2-Zeiler-Liste aller Mitglieder untereinander mit allen wichtigen Icons (Rolle, Held, Status, Aktivitäts-Ampel, Verwarnungen, Truhenpunkte, Auszeichnungen) + Rollen-Filterleiste, Schnellaktionen und Druckfunktion.
- **Erweitertes Clan-System**: Clan-Tag, Motto, Liga/Stufe, Region, Discord-Link, Gesamt-Truhenziel-Fortschrittsbalken, Status *Probezeit*, Inaktivitäts-Schwelle, Schnellaufnahme mehrerer Mitglieder auf einmal, Pinnwand & Gilden-Regeln, Wochen-Archiv (mit MVP & Saison-Gesamtpunkten) sowie Clan-Chronik.
- **Chat- & Discord-Generator**: 5 fertige Vorlagen (*Abmeldungen*, *Rauswurf & Inaktivität*, *Rekrutierung*, *Wochen-Bilanz*, *Regeln & Pinnwand*) für Discord und In-Game-Chat.
- **Backup & Export**: JSON-Download, JSON Copy & Paste, JSON-Import und CSV/Excel-Export.
