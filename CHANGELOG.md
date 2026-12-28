# Changelog

Alle Versionen des Organizers. Format: `## [Version] – Datum`, danach Neu / Geändert / Behoben.
Ein Eintrag ist die Beschreibung des GitHub Releases.

## [2.8.0] – 2026-12-28

### Neu
- Einstellungen → „🗺️ Wohnungsübersicht“: Mindmap der Wohnung im Glas-Look. Die Räume stehen als Sonnen rund um die Wohnung, ihre Aufgaben als Strahlen darum herum. Am PC nutzt die Karte die Breite, am Handy die Höhe
- Umschalten zwischen „Aktive Aufgaben“ (heute oder früher dran, laufende Zeiträume, Daueraufgaben) und „Alle Aufgaben“. Eine Checkbox blendet Fälligkeiten und Intervalle ein oder aus
- Die Karte lässt sich verschieben und zoomen. Ein Tipp auf einen Raum klappt seine Aufgaben ein, ein Tipp auf eine Aufgabe öffnet sie

## [2.7.0] – 2026-12-27

### Neu
- Essen: Im Rezept bringt „🛒 Zutaten einkaufen“ nur die Zutaten dieses Gerichts (samt verknüpfter Grundrezepte) auf den Einkaufszettel. Vorher lässt sich abwählen, was schon zu Hause ist. Geht auch bei Grundrezepten
- Kalender: In Monat, Woche und Tag blättert Wischen nach links oder rechts vor und zurück. Einträge verschiebt man weiterhin mit langem Drücken
- Einkauf: Vorschläge beim Tippen lassen sich mit ✕ löschen, z. B. bei Schreibfehlern. Der Artikel verschwindet dann auch aus „Erledigt“, mit „Rückgängig“. Wird er später wieder eingetippt, wird er auch wieder vorgeschlagen

## [2.6.0] – 2026-12-27

### Neu
- Neues App-Logo im Glas-Look: Haus mit Haken in Türkis, für Homescreen, Browser-Tab, Seitenleiste und das Statusleisten-Symbol der Benachrichtigungen (Android). Auf dem iPhone erscheint es erst, wenn die App vom Homescreen gelöscht und neu hinzugefügt wird. Dafür wird der Token noch einmal gebraucht

## [2.5.1] – 2026-12-26

### Geändert
- Essen, Tag planen: Die Auswahl „Ohne Gericht“ enthält jetzt Auswärts, Kindergarten-Essen, Bestellen, Reste und „Anderes …“ (vorher „Eigener Text …“). „Essen gehen“ und „Jeder für sich“ sind entfallen, bereits geplante Tage bleiben unverändert

## [2.5.0] – 2026-12-26

### Neu
- Einstellungen → „Dieses Gerät“: Farbschema wählen (Standard, Algengrün, Bordeaux, Blau). Die drei neuen Farben haben einen Glas-Look mit Hintergrundmuster (Verlauf, Wellen, Seidenlinien, Facetten). Hell, Dunkel und System funktionieren mit allen Farben. Die Auswahl gilt pro Gerät, voreingestellt bleibt das bisherige Design

### Geändert
- Kalender: Ein Klick auf einen Tag führt vom Monat in die Woche und von der Woche in den Tag. Erst in der Tagesansicht wird ein Termin oder eine Aufgabe zur angeklickten Uhrzeit angelegt. Auch die Tageszahl im Monat und der Spaltenkopf in der Woche sind anklickbar

## [2.4.0] – 2026-12-18

### Neu
- Aufgaben: Nach dem Abhaken erscheint unten für 5 Sekunden ein Hinweis mit „Rückgängig“, falls man sich vertippt hat. Das gilt für alle Arten von Aufgaben, auch in Heute und in der Aufgabe selbst

### Geändert
- Aufgaben: Am Reiter „Erledigt“ steht keine Anzahl mehr

## [2.3.0] – 2026-12-18

### Neu
- Aufgaben → Zeitraum: Die Bereiche Dauerhaft, Überfällig, Jetzt aktiv und Kommt später lassen sich ein- und ausklappen. Jedes Gerät merkt sich die Auswahl, die Anzahl steht in der Überschrift

### Behoben
- Einkauf: Beim Sortieren sprang die Seite, sobald sie etwas gescrollt war, und man landete ungewollt am Ende der Liste. Jetzt wird nur noch am oberen und unteren Rand gleichmäßig gescrollt, in beide Richtungen und höchstens bis zum Anfang bzw. Ende der Liste

## [2.2.0] – 2026-12-18

### Geändert
- Aufgaben mit Zeitraum: Wiederkehrende Aufgaben zählen jetzt ab dem Tag, an dem sie erledigt wurden. Wird „Bad putzen“ (monatlich) am 15.01. erledigt, ist es ab dem 15.02. wieder offen und bis zum 14.03. zu erledigen. Alle bestehenden Aufgaben werden automatisch umgestellt
- Nicht rechtzeitig Erledigtes verfällt nicht mehr, sondern wird als überfällig markiert
- Aufgaben → Zeitraum ist in Bereiche geteilt: Überfällig, Jetzt aktiv und Kommt später. Heute zeigt nur, was gerade aktiv oder überfällig ist

### Neu
- Beim Anlegen und Bearbeiten lässt sich zwischen „Ab Erledigung“ und „Fester Kalender“ (z. B. immer vom 1. bis zum Monatsende) wählen. Über „Offen ab“ lässt sich der Beginn anpassen

### Hinweis
- Benachrichtigungen: `scripts/notify.mjs` ist neu gebaut und muss ins Daten-Repo kopiert werden
- Das Datenformat bleibt kompatibel (`schemaVersion` 2)

## [2.1.0] – 2026-12-16

### Neu
- Aufgaben: Daueraufgaben und Aufgaben mit Zeitraum lassen sich mit „🛒 Das ist ein Einkauf“ markieren. Nimmt man sie für heute vor, fragt die App „Wohin geht es heute?“, und man kreuzt die Einkaufslisten an. Dabei steht, wie viele Artikel auf jeder Liste offen sind. Die Auswahl gilt nur für diesen Tag
- Heute: Die gewählten Listen stehen direkt an der Aufgabe (z. B. „Lidl 12 · Rewe 2“). Ein Tipp öffnet die Liste, ✓ bedeutet fertig, über „Ändern“ lässt sich die Auswahl anpassen
- Einkauf: Ist eine der heutigen Listen abgearbeitet, zeigt der Einkaufszettel, wo heute noch etwas offen ist, und springt auf Tipp dorthin
- Beim Abhaken des Einkaufs fragt die App nach, wenn auf einer gewählten Liste noch Artikel offen sind

### Hinweis
- Das Datenformat bleibt kompatibel (`schemaVersion` 2), das Daten-Repo braucht keine Änderung

## [2.0.0] – 2026-12-12

### Neu
- Essen: neuer Reiter „🧊 TK-Fach“. Dort steht, was im Tiefkühlfach liegt: Name, Anzahl Essen, Datum des Einfrierens und Notiz (z. B. „ohne Beilage“). Mit − und + zählt man ganze Essen herunter oder hoch, beim letzten verschwindet der Eintrag (mit „Rückgängig“). Neue Einträge über „+“
- Essensplan: Beim geplanten Mittagessen lässt sich unter „🧊 Davon einfrieren“ einstellen, wie viele Essen ins Tiefkühlfach kommen. Sie erscheinen dort am geplanten Tag, vorher unter „Wird eingefroren“
- Essensplan: Beim Planen eines Tages lässt sich unter „🧊 Aus dem Tiefkühlfach“ (einklappbar, unter „Was essen wir?“) ein Essen auftauen. Wählt man ein Gericht, das noch im Tiefkühlfach liegt, fragt die App, ob es aufgetaut oder frisch gekocht wird. Dabei wird eins abgezogen, wird der Tag wieder geändert oder geleert, kommt es zurück ins Fach
- Wiedervorlage: Liegt etwas seit 2 Monaten im Tiefkühlfach, steht es im Reiter oben unter „⏰ Liegt schon länger drin“, im Wochenplan erscheint ein Hinweis, und um 9 Uhr kommt eine Benachrichtigung (abschaltbar unter Benachrichtigungen → Tiefkühlfach). „In einem Monat wieder erinnern“ verschiebt die Wiedervorlage
- Suche: findet auch Einträge im Tiefkühlfach

### Hinweis
- Benachrichtigungen: `scripts/notify.mjs` ist neu gebaut und muss ins Daten-Repo kopiert werden
- Das Datenformat bleibt kompatibel (`schemaVersion` 2), ältere App-Versionen lassen das Tiefkühlfach unverändert stehen

## [1.21.0] – 2026-12-11

### Neu
- Aufgaben: „Inbox“ ist beim Anlegen und Bearbeiten eine eigene Auswahl neben „Festes Datum“, „Zeitraum“ und „Dauerhaft“. Inbox = Aufgabe ohne Datum

### Geändert
- Aufgaben: Bei „Festes Datum“ ist das Datum Pflicht, ohne Eintrag wird heute vorgeschlagen. Der Knopf „Datum entfernen (in die Inbox)“ entfällt

## [1.20.0] – 2026-12-11

### Geändert
- Heute am PC/Mac: Jede Kategorie ist eine eigene Kachel, verteilt über die ganze Bildschirmbreite (2 bis 4 Spalten je nach Fenstergröße). Das Handy bleibt unverändert
- Heute am PC/Mac: Kacheln lassen sich per Drag and Drop frei anordnen (an der Kopfzeile ziehen). Die Anordnung merkt sich das Gerät, „↺ Anordnung zurücksetzen“ stellt die automatische Verteilung wieder her
- Heute am PC/Mac: Essensplan der ganzen Woche statt nur heute und morgen
- Heute am PC/Mac: neue Kacheln „Einkauf“ (offene Artikel je Liste, direkt abhakbar) und „Notizen“ (angeheftete und zuletzt geänderte)
- Heute am PC/Mac: „Termine heute“ ist immer zu sehen, mit Link zum Kalender, „Inbox & Morgen“ ist einklappbar

## [1.19.1] – 2026-12-11

### Neu
- Räume: Einkaufswagen 🛒 in der Symbolauswahl, z. B. für einen Bereich „Einkaufen“

## [1.19.0] – 2026-12-11

### Neu
- Daueraufgaben: Aufgaben ohne Termin und ohne Frist. Beim Anlegen „Dauerhaft“ wählen, sie stehen dann immer ganz oben unter Aufgaben → Zeitraum
- Daueraufgaben lassen sich wie Zeitraum-Aufgaben für heute vornehmen (nach rechts wischen, am PC 📌) und stehen dann in Heute unter „Aufgaben heute“
- Abhaken gilt nur für den Tag: Am nächsten Tag ist die Daueraufgabe wieder offen, die erledigten Male stehen unter „Erledigt“

## [1.18.1] – 2026-12-11

### Behoben
- Aufgaben, Termine und alle anderen Seiten öffnen sich immer ganz oben, auch wenn man vorher in einer Liste weit nach unten gescrollt hatte. „Zurück“ führt wieder an die alte Stelle in der Liste

## [1.18.0] – 2026-12-11

### Neu
- Einkauf: Reihenfolge der Listen ändern mit „⇅ Listen sortieren“ unter der Liste (gilt für alle Geräte)
- Einkauf: Artikel auf eine andere Liste verschieben: Artikel antippen, dann unter „Verschieben nach“ die Liste wählen, mit „Rückgängig“. Steht er dort schon, werden die Mengen zusammengefasst
- Notizen: Tabellen mit Kopfzeile. Zeilen und Spalten lassen sich einfügen, verschieben und löschen, Enter springt in die nächste Zelle. Tabellen erscheinen auf der Kachel und in der Suche

## [1.17.0] – 2026-12-04

### Neu
- Zahl am App-Symbol (iPhone ab iOS 16.4, App vom Homescreen, Benachrichtigungen erlaubt): offene Aufgaben von heute plus überfällige, die mir, Erina oder niemandem zugeordnet sind, ohne Zeitraum-Aufgaben. Sie wird beim Öffnen der App und mit jeder Benachrichtigung aktualisiert
- Schalter „Zahl am App-Symbol“ pro Gerät unter Einstellungen → Benachrichtigungen

### Geändert
- Android: Benachrichtigungen zeigen in der Statusleiste jetzt das Haus-Symbol des Organizers statt eines leeren Quadrats

## [1.16.1] – 2026-12-03

### Geändert
- Heute: Die Sortierung steht jetzt ganz unten, direkt über „Reihenfolge anpassen“
- Aufgaben: Filter nach Personen und Räumen sowie die Sortierung stehen jetzt unter den Aufgaben

## [1.16.0] – 2026-12-03

### Neu
- Aufgaben sortieren: Unter den Filtern „Sortieren“ mit Standard, 🏠 Raum, 👤 Person, ⏱ Kurz zuerst und ⏱ Lang zuerst. Sortiert wird innerhalb jedes Tages bzw. Zeitraums, die Wahl merkt sich das Gerät. Auch in Heute (oben, eigene Wahl): gilt für alle Aufgaben-Abschnitte
- Personen als „Kind ohne eigenes Gerät“ markieren (Einstellungen → Personen): Aufgaben und Termine des Kindes stehen bei allen unter „Meine“ (Heute, Aufgaben) und kommen auch in deren Benachrichtigungen, Erinnerungen und Tageszusammenfassung

### Behoben
- Benachrichtigungen in Samsung Internet: Die Berechtigungsabfrage hing. Die App fragt jetzt auf beide Arten an, erkennt eine anderweitig erteilte Erlaubnis von selbst und zeigt eine Anleitung für Samsung Internet statt für Chrome

## [1.15.1] – 2026-12-02

### Behoben
- Einkauf: Vorschläge beim Tippen ließen sich auf dem Handy nicht antippen (die Liste verschwand, bevor der Tipp ankam)
- Benachrichtigungen: „Wird aktiviert …“ blieb auf manchen Android-Handys für immer stehen. Antwortet die Berechtigungsabfrage oder der Push-Dienst nicht, erscheint jetzt nach kurzer Zeit ein Hinweis, was zu prüfen ist

## [1.15.0] – 2026-11-29

### Neu
- Zeitraum-Aufgaben für heute vornehmen: Nach rechts wischen (am PC: 📌 rechts an der Aufgabe), dann steht die Aufgabe unter „Aufgaben heute“, ohne festen Termin. Wird sie nicht abgehakt, steht sie am nächsten Tag wieder ganz normal im Zeitraum. Nochmal wischen nimmt es zurück
- Wird zwischen den Geräten abgeglichen: Die andere Person sieht an der Aufgabe „📌 Name: heute“

### Geändert
- Zeitraum-Aufgaben zeigen ihren Turnus an, z. B. „↻ Jede Woche“ oder „↻ Alle 3 Monate“

## [1.14.3] – 2026-11-29

### Behoben
- Essen: Verknüpfte Grundrezepte mit langem Namen standen im Gericht auf dem Handy über den Rand. Lange Namen brechen jetzt um
- Zutatenfelder: Beim Ergänzen am Anfang eines ausgefüllten Felds sprang der Cursor nach dem ersten Buchstaben ans Ende
- Zutatenfelder: Der erste Buchstabe wird nicht mehr zwangsweise groß geschrieben. Die Handy-Tastatur beginnt weiter groß, lässt sich aber auf klein umschalten

## [1.14.2] – 2026-11-28

### Geändert
- Essen, Tag planen: Die Auswahl ohne Gericht (Auswärts, Reste, Bestellen …) ist jetzt ein kleines Dropdown direkt unter dem Datum statt eines Bereichs ganz unten. „✏️ Eigener Text …“ öffnet ein Eingabefeld

## [1.14.1] – 2026-11-28

### Neu
- Essen: Schnellwahl „Auswärts“ beim Planen eines Tages, als Hinweis, dass an dem Tag kein Mittagessen zu Hause nötig ist

## [1.14.0] – 2026-11-28

### Neu
- Essen: neuer Reiter „🥣 Grundrezepte“ für Saucen, Dressings und Ähnliches, mit Zutaten, Zubereitung und Link
- Gerichte lassen sich mit Grundrezepten verknüpfen (im Gericht unter „Grundrezepte“). Deren Zutaten kommen bei „Zutaten einkaufen“ automatisch mit dazu
- Im Grundrezept steht, in welchen Gerichten es verwendet wird

### Geändert
- Reiter im Essensplaner heißen jetzt „Woche · Gerichte · Grundrezepte“, die Kopfzeile beim Bearbeiten „Rezept“

## [1.13.2] – 2026-11-28

### Neu
- Raum-Symbol 📦 (Keller)

## [1.13.1] – 2026-11-28

### Geändert
- Aufgaben: Das Raum-Symbol steht jetzt direkt links neben den Personen. Am PC steht der Raumname links daneben, auf dem Handy (wenig Platz für den Titel) bleibt der Name in der Zeile darunter

## [1.13.0] – 2026-11-28

### Neu
- Räume: In der Farbauswahl sind Farben, die schon ein anderer Raum hat, mit dessen Symbol markiert (Name beim Darüberfahren). Sie lassen sich trotzdem wählen. Ein neuer Raum startet mit der ersten freien Farbe
- Aufgaben: Dauer jetzt auch 5 und 6 Stunden
- Raum-Symbol 📋 (To-Do)

## [1.12.0] – 2026-11-28

### Neu
- Doppelt so viele Farben zur Auswahl (24 statt 12), nach Farbton sortiert: u. a. Weinrot, Rosa, Orange, Sand, Limette, Smaragd, Himmelblau, Indigo, Fuchsia, Schiefergrau. Gilt für Räume, Personen und Notizen

## [1.11.1] – 2026-11-27

### Geändert
- Kalender: Woche und Tag öffnen jetzt bei 15 Uhr statt bei 7 Uhr (nach oben scrollen zeigt weiterhin den Vormittag)

## [1.11.0] – 2026-11-27

### Neu
- PC-Ansicht: Ab einer Fensterbreite von 1024 px steht die Navigation als Seitenleiste links, der Inhalt nutzt die Breite. Auf dem Handy bleibt alles wie bisher. Daten und Synchronisation sind dieselben
- Kalender am PC: volle Breite und höher, die Inbox steht als Spalte rechts daneben und lässt sich mit der Maus in den Kalender ziehen
- Stundenplan am PC: Montag bis Freitag nebeneinander in einer Tabelle
- Heute am PC: Abschnitte in zwei Spalten (erste Hälfte der Reihenfolge links)
- Notizen, Gerichte und Wochenplan am PC als mehrspaltiges Raster

### Geändert
- Mit der Maus: Zeiger und Hover-Hervorhebung auf Schaltflächen, Hinweistexte im Kalender für die Maus
- Filter-Chips (Aufgaben, Gerichte, Einkaufslisten) brechen am PC in mehrere Zeilen um, statt seitlich zu scrollen
- Kalender (Handy und PC): Nach dem Öffnen eines Eintrags führt „Zurück“ wieder zum zuletzt angezeigten Zeitraum statt auf heute. Das Datum steht dafür in der Adresse (`/kalender?datum=…`)

## [1.10.0] – 2026-11-25

### Neu
- Kalender mit zwei Reitern: „📅 Kalender“ (wie bisher) und „🕗 Stundenplan“
- Stundenplan Montag bis Freitag: 9 Stunden ab 8 Uhr, Spalten „Lena“ und „Christoph“. Jedes Feld lässt sich antippen und beschriften, wird synchronisiert. Uhrzeiten und Spaltenköpfe sind voreingestellt, aber änderbar (gelten für alle Tage, leeren stellt die Voreinstellung wieder her)

### Geändert
- Essensplaner: Zutaten beginnen beim Eintippen automatisch mit einem Großbuchstaben

## [1.9.3] – 2026-11-23

### Neu
- Essensplaner: Beim Zufallsvorschlag „🎲 Was essen wir?“ lässt sich das Rezept ansehen, ohne es gleich zu übernehmen („📖 Rezept ansehen“). Nach dem Zurückgehen steht der Vorschlag noch da
- Essensplaner: Im Wochenplan ein Gericht nach links wegwischen entfernt es vom Tag, mit „Rückgängig“

## [1.9.2] – 2026-11-23

### Geändert
- Untere Leiste: „Essen“ steht jetzt vor „Einkauf“

## [1.9.1] – 2026-11-23

### Geändert
- Essensplaner: Die Merkliste „🔖 Bald mal wieder“ steht im Wochenplan jetzt unter den Tagen statt darüber

## [1.9.0] – 2026-11-23

### Neu
- Essensplaner: neuer Punkt „Essen“ in der unteren Leiste
  - Wochenplan fürs Mittagessen (Montag bis Sonntag, Wochen blättern). Ein Gericht aus der Datenbank wählen oder Freitext wie „Reste“ oder „Essen gehen“, dazu eine Notiz. Verschieben auf einen anderen Tag (ist der belegt, werden die Tage getauscht)
  - Gerichte-Datenbank: Name, Zutaten mit Menge, Zubereitung/Notiz, Link zum Rezept, Bewertung für Zeit (schnell/mittel/dauert) und Aufwand (leicht/mittel/aufwendig), Art (Fleisch, Geflügel, Fisch, vegetarisch, vegan) und Sättigungsbeilage (Kartoffeln, Nudeln, Reis, Brot …), jeweils auch eigene Werte, Favoriten-Stern
  - Filter nach Art, Beilage, Zeit, Aufwand und Favoriten; Suche über Name und Zutaten. Pro Gericht steht, wann es zuletzt dran war
  - „🎲 Was essen wir?“ schlägt ein Gericht vor, das länger nicht dran war
  - Merkliste „🔖 Bald mal wieder“: Gerichte, die ihr bald wieder essen wollt, ohne schon einen Tag festzulegen. Sie stehen oben im Wochenplan und beim Planen eines Tages ganz oben; sobald ein gemerktes Gericht geplant ist, verschwindet es von der Liste
  - „Zutaten einkaufen“: Zutaten der geplanten Gerichte (ab heute bzw. für die Woche) auf den Einkaufszettel setzen. Was ihr schon habt, abwählen; was schon auf der Liste steht, wird nicht doppelt angelegt
- Heute: Abschnitt „Mittagessen“ mit heute und morgen
- Suche findet auch Gerichte

### Hinweis
- `scripts/notify.mjs` im Daten-Repo kann aktualisiert werden (nur interne Liste der Datenbereiche, keine neuen Benachrichtigungen)

## [1.8.1] – 2026-11-23

### Geändert
- Einstellungen: Das Zahnrad sitzt jetzt ganz rechts in der Kopfleiste neben „Aktualisieren“ statt in der unteren Leiste. Die untere Leiste hat damit Platz für einen weiteren Bereich

## [1.8.0] – 2026-11-23

### Neu
- Notizen: eigener Punkt „Notizen“ in der unteren Leiste. Gemeinsame Notizzettel mit Titel, freiem Text und optional Punkten zum Abhaken. Zettel lassen sich einfärben und oben anheften. Gespeichert wird automatisch beim Tippen, ein leer verlassener Zettel wird verworfen. Löschen mit „Rückgängig“
- Suche findet auch Notizen (Titel, Text, Punkte)
- Benachrichtigungen: „Neue Notiz“, wenn die andere Person einen Zettel anlegt (abschaltbar). Bearbeiten und Abhaken lösen nichts aus
- Kalender: gesetzliche Feiertage (Bremen, inkl. Reformationstag) sowie die vier Adventssonntage, Heiligabend und Silvester als eigener Feiertags-Hintergrund mit Namen, nicht als Termin. Nicht anklickbar oder verschiebbar
- Heute: Hinweis „🎉 Heute: …“ bzw. „Morgen: …“

### Geändert
- Kalender: Einträge, die sich zeitlich überschneiden, stehen in Tag- und Wochenansicht nebeneinander statt übereinander

### Hinweis
- Für die Benachrichtigung „Neue Notiz“ muss `scripts/notify.mjs` im Daten-Repo aktualisiert werden

## [1.7.0] – 2026-11-21

### Neu
- Einkaufszettel: Bereich „Nächster Einkauf“ in jeder Liste, für Artikel, die erst beim nächsten Mal gekauft werden sollen. Einen offenen Artikel nach rechts wischen legt ihn dort ab (mit „Rückgängig“). Der Bereich steht zwischen den offenen Artikeln und „Erledigt“ und ist einklappbar
- Zurückholen per ↑ am Artikel oder mit „↑ Alle in die Liste holen“
- Schalter „Für den nächsten Einkauf“ unter dem Eingabefeld: Solange er an ist, landen neue Artikel direkt unter „Nächster Einkauf“
- Vorschläge beim Tippen finden auch Artikel aus „Nächster Einkauf“ und holen sie auf die aktuelle Liste
- Benachrichtigungen: Zurückstellen und direkt für später Angelegtes lösen nichts aus. Das Zurückholen zählt als neuer Artikel („Lena hat … hinzugefügt“)
- Zeitraum-Aufgaben: Erinnerungen „Zum Start“ und „Kurz vor Ablauf“ (jeweils 9 Uhr), bei neuen Aufgaben beide angekreuzt. Start = erster Tag des Zeitraums (beim Jahr der 2. Januar). Kurz vor Ablauf = Woche am Freitag, Monat 7 Tage, Quartal 14 Tage, Halbjahr/Jahr 1 Monat vor Ende, nur wenn noch offen. Die Nachricht geht an die Person, die gerade zuständig ist (auch bei Rotation)

### Hinweis
- Bestehende Zeitraum-Aufgaben haben noch keine Erinnerung. Zum Einschalten die Aufgabe bearbeiten und die Haken setzen

## [1.6.0] – 2026-11-20

### Neu
- Heute: Reihenfolge der Abschnitte frei wählbar. Unten auf „⇅ Reihenfolge anpassen“ tippen und Termine, Überfällig, Aufgaben heute, Im Zeitraum, Inbox & Morgen und Erledigt heute mit ↑/↓ verschieben. „Standard“ stellt die ursprüngliche Reihenfolge wieder her. Gilt pro Gerät

## [1.5.0] – 2026-11-20

### Neu
- Heute: Alle Abschnitte (Termine, Überfällig, Aufgaben heute, Im Zeitraum, Erledigt heute) lassen sich per Tipp auf die Überschrift ein- und ausklappen. Das Gerät merkt sich die Auswahl
- Wiederkehrende Aufgaben: Auf der Seite eines Termins mit „‹ Vorheriger“ und „Nächster ›“ durch die Serie blättern. So lässt sich ein versehentlich abgehakter früherer Termin bzw. Zeitraum wieder öffnen

- Räume: neues Symbol 🧘 für Selfcare in der Icon-Auswahl

### Geändert
- Kalender: Die Inbox ist standardmäßig eingeklappt, damit der Kalender mehr Platz hat. Aufgeklappt bleibt sie, bis man sie wieder einklappt

## [1.4.0] – 2026-11-19

### Neu
- Aufgaben mit Zeitraum statt festem Tag: „irgendwann in dieser Woche“, „im Dezember“, „im 1. Quartal“, „im 2. Halbjahr“ oder „2027“. Im Formular unter „Fester Tag / Zeitraum“ Woche, Monat, Quartal, Halbjahr oder Jahr wählen. Quartale, Halbjahre und Jahre richten sich nach dem Kalender (z. B. 1. Quartal = Januar–März)
- Auch wiederkehrend: jede Woche, alle 2–4 Wochen, jeden Monat, alle 2 Monate, jedes (2.) Quartal, jedes Halbjahr, jedes (2.) Jahr. Der Zeitraum ist so lang wie der Abstand („alle 2 Wochen“ = 2 Wochen Zeit). Rotation zwischen Personen geht auch hier
- Eigener Bereich „Zeitraum“ unter Aufgaben, getrennt von „Geplant“, gruppiert nach „Diese Woche“, „November“, „4. Quartal“ usw.
- Heute-Ansicht: Abschnitt „Im Zeitraum“ mit allen laufenden Zeitraum-Aufgaben
- Nach dem Erledigen erscheint gleich der nächste Zeitraum. Bei Serien verfällt ein nicht erledigter Zeitraum, sobald der nächste beginnt; einmalige werden nach Ablauf als überfällig angezeigt
- „Diesmal auslassen“ und „Diesmal zuständig“ für einzelne Zeiträume

### Hinweise
- Zeitraum-Aufgaben stehen nicht im Kalender, haben keine Erinnerungen und zählen nicht in der täglichen Zusammenfassung
- Benachrichtigungen nennen den Zeitraum („Fenster putzen · Diese Woche“). Dafür im Daten-Repo `scripts/notify.mjs` aktualisieren

## [1.3.1] – 2026-11-19

### Geändert
- Neue Termine sind nicht mehr automatisch ganztägig: Ohne gewählte Uhrzeit (z. B. über „+“ oder die Monatsansicht) ist 10–11 Uhr vorbelegt, „Ganztägig“ lässt sich bei Bedarf anhaken

## [1.3.0] – 2026-11-19

### Geändert
- Erinnerungen nur noch zu den festen Uhrzeiten, die bei der Aufgabe bzw. dem Termin angekreuzt sind (1 Woche vorher 9 Uhr, Vortag 8/15 Uhr, am Tag 9/12/15/18/21 Uhr). Nichts angekreuzt = keine Erinnerung
- Entfernt: Auswahl „vor Beginn“ (Standard, zum Zeitpunkt, 5/15/30 Minuten, 1 Stunde, 1 Tag, am Morgen) im Formular und der Geräte-Standard unter Benachrichtigungen. Dort gibt es nur noch den Schalter „Erinnerungen“ an/aus. Dafür im Daten-Repo `scripts/notify.mjs` aktualisieren

## [1.2.0] – 2026-11-19

### Neu
- Erinnerungen zu festen Uhrzeiten, mehrere ankreuzbar: 1 Woche vorher (9 Uhr), Vortag 8 und 15 Uhr, am Tag selbst 9, 12, 15, 18 und 21 Uhr. Gilt für Aufgaben und Termine, zusätzlich zur Erinnerung vor Beginn
- Bei Aufgaben kommen feste Erinnerungen nur, solange die Aufgabe offen ist. Mehrere gleichzeitig fällige Erinnerungen zu einem Eintrag ergeben eine Nachricht. Dafür im Daten-Repo `scripts/notify.mjs` aktualisieren

## [1.1.0] – 2026-11-19

### Neu
- Erinnerung pro Aufgabe und Termin: Im Formular lässt sich „Erinnerung“ wählen (Standard, keine, zum Zeitpunkt, 5/15/30 Minuten, 1 Stunde oder 1 Tag vorher; ganztägig am Morgen oder am Vortag)
- Geräte-Standard unter Benachrichtigungen um „Zum Zeitpunkt“, „5 Minuten vorher“ und „1 Tag vorher“ erweitert

### Geändert
- Erinnerungen werden zwischen 6 und 23 Uhr alle 30 Minuten geprüft statt stündlich (etwa eine Viertelstunde genau). Nachts Fälliges kommt um 6 Uhr. Dafür im Daten-Repo `scripts/notify.mjs` und `.github/workflows/reminders.yml` aktualisieren

## [1.0.0] – 2026-11-19

### Neu
- Termine: Der Kalender enthält jetzt Termine und Aufgaben. Termine haben Titel, Ort, Notiz, Beginn und Ende (auch ganztägig und über mehrere Tage) und beteiligte Personen, mit Auswahl „Ganze Familie“
- Termine wiederholen sich wie Aufgaben (täglich, wöchentlich, monatlich …), beim Ändern „Nur diesen Termin“ oder „Ganze Serie“
- Unterscheidung im Kalender: Termine vollflächig in der Farbe der Person (mehrere Personen gestreift, alle = 👪 Familie), Aufgaben hell mit farbigem Rand und ☐/☑
- Tippen auf einen freien Platz oder auf „+“ fragt: Termin oder Aufgabe
- Heute-Ansicht: „Termine heute“ oben, „Meine“ zeigt nur Termine, bei denen ich dabei bin
- Suche findet auch Termine (Titel, Ort, Notiz)
- Push: Nachricht bei neuem oder geändertem Termin, bei dem ich dabei bin (neuer Schalter), Erinnerung vor Terminen, Termine in der täglichen Zusammenfassung

### Geändert
- Datenformat `schemaVersion` 2 (neuer Bereich `events`). Die Umstellung passiert automatisch beim ersten Öffnen; vorher legt die App eine Sicherung unter `backups/` im Daten-Repo an. Ältere App-Versionen zeigen die Daten danach nur noch zum Lesen.

## [0.6.0] – 2026-11-19

### Neu
- Push-Benachrichtigungen: Einstellungen → Benachrichtigungen → „Benachrichtigungen aktivieren“ (auf dem iPhone nur aus der Home-Bildschirm-App, mit Anleitung)
- Pro Gerät einstellbar: neue Aufgabe, mir zugewiesen (auch durch Rotation), erledigt, geändert/verschoben, neue Einkaufsartikel (gebündelt), nur meine Aufgaben, nur bestimmte Räume
- Erinnerung vor Fälligkeit (15 / 30 / 60 Minuten oder am Morgen), tägliche Zusammenfassung zur gewählten Uhrzeit, Ruhezeiten
- „Testbenachrichtigung senden“: kommt echt über GitHub, nach ca. 30–60 Sekunden
- Tipp auf eine Benachrichtigung öffnet die App direkt bei der Aufgabe
- Vorlage für das Daten-Repo (`data-repo-template/`): Workflows `notify-on-change` und `reminders` (stündlich) mit `scripts/notify.mjs`; abgelaufene Anmeldungen werden automatisch entfernt

### Geändert
- `scripts/notify.mjs` wird aus dem App-Code erzeugt (`npm run build:notify`) und nutzt dieselbe Wiederholungslogik; der Deploy prüft, dass die Datei aktuell ist

## [0.5.0] – 2026-11-19

### Neu
- Suche über alle Aufgaben (Lupe oben auf Heute, Kalender und Aufgaben): findet Titel, Beschreibung, Checklisten-Punkte und Raum; Groß-/Kleinschreibung und Umlaute sind egal
- Dark Mode: Einstellungen → Dieses Gerät → Darstellung „System / Hell / Dunkel“, auch für den Kalender
- Export der Daten als Datei (`organizer-backup-JJJJ-MM-TT.json`) unter Einstellungen → Daten
- Import einer Sicherung: „Zusammenführen“ (pro Eintrag gewinnt der neuere Stand) oder „Wiederherstellen“ (alles auf den Stand der Datei zurück)

### Geändert
- Offline: Die Statusanzeige zeigt „Offline · wartet“, solange Änderungen noch nicht übertragen sind; in den Einstellungen steht ein kurzer Hinweis
- Wiederholungen: Das Feld „Alle N …“ markiert beim Antippen die Zahl, sodass man sie direkt überschreiben kann

## [0.4.0] – 2026-11-19

### Neu
- Wiederkehrende Aufgaben: täglich, werktags, wöchentlich an bestimmten Tagen, alle N Tage/Wochen/Monate/Jahre, monatlich am selben Tag oder am n-ten bzw. letzten Wochentag, jährlich, optional mit Enddatum
- Modus „Nach Erledigung“: Der nächste Termin wird erst beim Abhaken berechnet (z. B. 14 Tage danach)
- Rotation: Die Zuständigkeit wechselt bei jedem Termin reihum
- Einzelne Termine abhaken, überspringen oder einer anderen Person zuweisen („Diesmal zuständig“)
- Beim Ändern von Datum/Uhrzeit oder Verschieben im Kalender: Frage „Nur diesen Termin“ oder „Ganze Serie“
- Kalender zeigt alle Termine einer Serie im sichtbaren Zeitraum; Serien sind mit ↻ markiert

### Geändert
- Heute und Aufgabenliste zeigen bei Serien nur den letzten verpassten Termin als überfällig, dazu heute, morgen und den nächsten offenen Termin

## [0.3.0] – 2026-11-19

### Neu
- Kalender mit Monats-, Wochen- und Tagesansicht (Woche beginnt am Montag)
- Einträge in der Farbe des Raums, mit Kürzel-Badges der zuständigen Personen (Woche und Tag)
- Umschalter „Farbe nach Raum / Person“
- Aufgaben per Drag and Drop verschieben (Datum und Uhrzeit, 15-Minuten-Raster); am unteren Rand ziehen ändert die Dauer
- Inbox-Leiste über dem Kalender: Aufgaben ohne Datum in den Kalender ziehen
- Auf dem Handy: Eintrag lange drücken, dann ziehen
- Freien Platz antippen legt eine Aufgabe mit diesem Datum und dieser Uhrzeit an; Eintrag antippen öffnet die Aufgabe
- Erledigte Aufgaben erscheinen blass und durchgestrichen
- Der Kalender wird erst beim Öffnen geladen, damit die App schnell startet

## [0.2.1] – 2026-11-19

### Neu
- Einkaufszettel mit großen Checkboxen, gemeinsam für beide und synchronisiert
- Artikel per Eingabefeld hinzufügen; das Feld bleibt fokussiert, Menge und Notiz optional
- Abgehakte Artikel rutschen animiert in den Bereich „Erledigt“ (zuletzt abgehakter oben), Haken entfernen holt sie ans Ende der offenen Artikel zurück
- Bereich „Erledigt“ einklappbar, „Erledigte entfernen“ mit Bestätigung
- Vorschläge beim Tippen aus früheren Artikeln; ein abgehakter Artikel wird wieder geöffnet statt doppelt angelegt
- Offene Artikel per Drag and Drop am Griff sortieren
- Wischen nach links löscht einen Artikel, mit „Rückgängig“
- Artikel antippen zum Bearbeiten (Name, Menge, Notiz)
- Mehrere Listen (z. B. „Supermarkt“, „Drogerie“): anlegen, umbenennen, löschen
- Solange der Einkaufszettel offen ist, wird alle 10 Sekunden synchronisiert

### Behoben
- Datum und Uhrzeit überlappen beim Anlegen einer Aufgabe auf dem Handy nicht mehr

## [0.2.0] – 2026-11-19

### Neu
- Aufgaben anlegen und bearbeiten: Titel, Beschreibung, Raum, Priorität, Datum, Uhrzeit, Dauer
- Aufgaben einer oder mehreren Personen zuordnen
- Checklisten (Unteraufgaben) mit Fortschrittsanzeige
- Inbox für Aufgaben ohne Datum
- Aufgabenliste mit den Ansichten Geplant, Inbox und Erledigt, gruppiert nach Tagen
- Filter nach Raum und Person sowie „Meine Aufgaben“
- Heute-Ansicht als Startseite: überfällige und heutige Aufgaben, heute erledigte, Inbox und Morgen auf einen Blick, Umschalter „Meine/Alle“
- Abhaken direkt in der Liste
- Räume verwalten (Name, Farbe, Icon, Reihenfolge)
- Personen verwalten (Name, Kürzel, Farbe)
- „+“-Button zum schnellen Anlegen

## [0.1.0] – 2026-11-19

### Neu
- Grundgerüst mit React, TypeScript, Vite und Tailwind CSS
- Als App installierbar (PWA) auf Android und iPhone, mit Offline-Cache für die App selbst
- Einrichtung pro Gerät: Daten-Repo, Token, „Das bin ich“ und Gerätename
- Legt `data.json` beim ersten Start mit Beispielräumen und der Einkaufsliste „Einkauf“ an
- Synchronisation mit dem privaten Daten-Repo: beim Öffnen, beim Zurückkehren in die App, alle 30 Sekunden und per Button
- Änderungen werden 2 Sekunden gebündelt gespeichert; bei gleichzeitigen Änderungen werden beide Stände zusammengeführt
- Offline-Warteschlange: Änderungen gehen nicht verloren und werden später gespeichert
- Sync-Status in der Kopfzeile („Synchronisiert“, „Wird gespeichert…“, „Offline“)
- Nur-Lesen-Modus, wenn die Daten von einer neueren App-Version stammen
- Einstellungen mit Sync-Status, Geräteangaben, Verbindung ändern, „Token entfernen“ und Versionsanzeige
- Workflows für Deploy, Release und Rollback
