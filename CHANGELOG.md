# Änderungen · NIGIN Vegetation Lab

Alle nennenswerten Änderungen an diesem Repository stehen hier. Die Form folgt [Keep a Changelog](https://keepachangelog.com/de/1.1.0/); das Datum ist das Datum des Release-Tags im Git-Verlauf.

## [Unreleased]

### Hinzugefügt

- README: Bildschirmfoto aus dem Spiel, englische Kurzfassung, Bedientabelle für Tastatur und Maus/Touch sowie ein Abschnitt Barrierefreiheit.
- Prüfungen unter `tests/` und `tools/csp.mjs`, dazu ein Prüflauf in Chromium, Firefox und WebKit bei jedem Pull Request.

### R18.4.2 · neue Spieldatei `NIGIN_VegetationLab_R18_4_2.html`

R18.4 bleibt unverändert liegen. R18.4.1 war ein Zwischenstand und wurde hier nicht veröffentlicht. Das Austauschformat für Proben ist gleich geblieben.

**Behoben**

- 2.5D: Erde und Halme wurden von vorn nach hinten gezeichnet, dadurch lagen hintere Kanten und Halme über den vorderen.
- Windregler: Je länger die Szene lief, desto stärker sprang das ganze Feld beim Verstellen. Die Windphasen laufen jetzt stetig weiter.
- Windrichtung: Ein Teil der Böen hing an den Weltachsen statt an der Windrichtung.
- Halme wurden im Wind länger (3D bis rund 26 %, 2.5D bis rund 15 %). Sie biegen jetzt als Kreisbogen mit fester Länge und frieren in starken Böen nicht mehr ein.
- 3D: dunkle Säume an den Halmkanten entfernt; Blattflächen werden von beiden Seiten richtig beleuchtet; Farbtöne verschieben sich in hellen Bereichen nicht mehr.
- Bildstudie: zeigt bei 24 und 216 Hex dieselbe Feldform wie 3D und 2.5D, ohne sichtbare Tafelkante.
- Kamera: Das Feld passt auch im Hochformat ganz ins Bild und liegt in allen drei Darstellungen frei neben Titelkarte, Lichtleiste und Knöpfen. Der PNG-Export zeigt es mittig.
- 3D-Ansicht: Unterbricht das Gerät die Grafik (etwa im Hintergrund), kehrt die Ansicht danach von selbst zurück.
- Weizenhalme schwingen mit 1 Hz statt 0,54 Hz; das entspricht dem in der Fachliteratur genannten Wert für Winterweizen (Berry u. a. 2004).
- Firefox: Windregler sieht aus wie in den anderen Browsern.
- Geräteprüfung: „GPU-Prüfung“ und „Haupt-Renderer prüfen“ meldeten in Chromium einen Fehler bei der Wiederherstellung, obwohl der Renderer in Ordnung war.
- **F** und **Esc** wirkten nicht, solange die 2.5D-Szene angewählt war, und **Esc** verliess die Fokusansicht nicht.
- Der Knopf „Prüflabor“ lag über anderen Knöpfen. Er sitzt jetzt fest in der Kopfzeile neben dem Namen und verdeckt weder Knöpfe noch Szene; in der Fokusansicht ist er ausgeblendet. Auf Telefonen bleibt er auch bei breiterer Systemschrift neben dem Namen. Mehrere Texte lagen übereinander.

**Hinzugefügt**

- 3D-Szene mit der Tastatur steuerbar; Einzeltasten in der Hilfe abschaltbar; Windregler mindestens 24 Pixel hoch.
- Ähren in 3D mit Körnerreihen.

**Geändert**

- Laufende Messwerte stehen im Feld „Diagnostik“ statt über der Szene; die Versionsnummer steht im Kopf.

## [R18.4] - 2026-11-22

### Geändert

- Die Bildstudie zeichnet ihre sechs Bildtafeln (Wiese und Kornfeld auf 1, 24 und 216 Hexfeldern) jetzt selbst im Browser; die Datei enthält keine eingebetteten Bilder mehr und ist rund 235 KB statt 5 MB gross.
