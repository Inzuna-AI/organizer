# Umsetzungsnotizen

Funktionen und Details zur Umsetzung, nach Versionen. Ergänzung zur [CLAUDE.md](../CLAUDE.md), die Regeln, Datenmodell und Struktur enthält.
Vor Änderungen an einem Bereich den passenden Abschnitt lesen, danach aktualisieren.

Versionsnummern der Anfangszeit: Bis zum Abschluss von Phase 6 galt `0.x.y`, jede Phase war ein MINOR-Schritt; der Einkaufszettel (Phase 2b) erschien als `0.2.1`.

## Phase 1: Grundgerüst und Sync (`v0.1.0`, abgeschlossen am 19.11.2026)
- [x] Vite + React + TS + Tailwind aufsetzen, GitHub-Actions-Deploy auf Pages
- [x] PWA-Manifest + Icons, „Zum Homescreen hinzufügen“ funktioniert auf Android und iOS
- [x] Einrichtungsbildschirm (Token, Repo, „Das bin ich“)
- [x] `github.ts` + `sync.ts` + `merge.ts` inklusive Tests
- [x] Sync-Statusanzeige
- [x] `CHANGELOG.md`, `release.yml` und `rollback.yml`, Versionsanzeige in der App
- [x] Erstes Release `v0.1.0`

## Phase 2: Aufgaben, Räume, Personen (`v0.2.0`, abgeschlossen am 19.11.2026)
- [x] Räume verwalten (Name, Farbe, Icon, Reihenfolge)
- [x] Personen verwalten (Name, Kürzel, Farbe)
- [x] Aufgaben anlegen und bearbeiten (Titel, Beschreibung, Raum, Priorität, Datum, Dauer)
- [x] Aufgaben einer oder mehreren Personen zuordnen
- [x] Checklisten/Unteraufgaben
- [x] **Inbox**: Aufgaben ohne Datum
- [x] **Heute-Ansicht** als Startseite (inkl. überfälliger Aufgaben)
- [x] Filter nach Raum, Person und Status, plus „Meine Aufgaben“

Hinweise zur Umsetzung: Farbauswahl: `PALETTE` in `components/ui/ColorPicker.tsx` (24 Farben seit v1.12.0, nach Farbton sortiert, gemeinsam für Räume, Personen, Notizen; Standardfarben als Konstanten in den Editoren, nicht per Index). Räume: `ColorPicker` bekommt `used` (Farben der anderen Räume, Symbol im Farbfeld, weiter wählbar), neuer Raum startet mit der ersten freien Farbe (seit v1.13.0). Dauer-Auswahl `DURATION_OPTIONS` bis 6 Std. Räume und Personen werden unter Einstellungen → Verwalten gepflegt (`/einstellungen/raeume`, `/einstellungen/personen`). Aufgabenzeile (`TaskItem`, seit v1.13.1): Raum-Symbol direkt links neben den Personen-Badges; am PC (`lg:`) zusätzlich der Raumname links davon, auf dem Handy steht der Name in der Meta-Zeile. Status-Filter = Ansichten „Geplant / Inbox / Erledigt“ unter `/aufgaben?ansicht=…`. Kleine Bedien-Einstellungen pro Gerät (Filter, „Meine/Alle“) liegen über `loadPref`/`savePref` in `lib/storage.ts`.

## Phase 2b: Einkaufszettel (`v0.2.1`, abgeschlossen am 19.11.2026)
- [x] Liste mit Checkboxen, Hinzufügen per Eingabefeld
- [x] Abgehakte Artikel ans Listenende (mit Animation), Haken entfernen holt sie zurück
- [x] Bereich „Erledigt“ einklappbar, „Erledigte entfernen“
- [x] Vorschläge aus früheren Artikeln
- [x] Sortieren per Drag and Drop, Löschen per Wischen mit „Rückgängig“
- [x] Mehrere Listen

Hinweise zur Umsetzung: Vorschläge stammen auch aus bereits entfernten Artikeln (Tombstones, bis sie nach 30 Tagen bereinigt werden). Gibt es keine Liste, legt das erste Hinzufügen automatisch „Einkauf“ an. Während der Einkaufszettel offen ist, setzt die Seite das Polling über `setSyncInterval` auf 10 s.

Scrollen beim Sortieren (`v2.3.0`): `useEdgeScroll` in `components/layout` ersetzt das eingebaute Scrollen von motions `Reorder`. Das rechnet mit der Höhe von `<body>` (hier nur ein Fenster hoch) und sprang auf gescrollten Seiten unkontrolliert. Bei jeder weiteren `Reorder`-Liste ebenfalls einbauen.

## Phase 3: Kalender (`v0.3.0`, abgeschlossen am 19.11.2026)
- [x] Tag-, Wochen- und Monatsansicht (FullCalendar)
- [x] Einträge in der **Farbe des Raums**, Person als Kürzel-Badge am Eintrag
- [x] Umschalter: Farbe nach Raum oder nach Person
- [x] **Drag and Drop** zum Verschieben (Datum/Uhrzeit), auch aus der Inbox in den Kalender
- [x] Auf dem Handy: Long-Press zum Ziehen, große Touch-Ziele

Hinweise zur Umsetzung: Kürzel-Badges erscheinen in Woche und Tag; in der Monatsansicht ist dafür zu wenig Platz (dort „Farbe nach Person“ nutzen). Kalenderzeiten sind lokale Gerätezeit; `startAt` wird ohne Zeitzone als lokale Wandzeit gespeichert. Long-Press-Verzögerung 350 ms, Raster 15 Minuten. Woche/Tag öffnen bei 15 Uhr (`SCROLL_TIME`, seit v1.11.1). Ansicht und Farbmodus merkt sich das Gerät (`loadPref`). `tasksToEvents` löst Serien für den sichtbaren Zeitraum (`datesSet`) in einzelne Termine auf.

## Phase 4: Wiederholungen (`v0.4.0`, abgeschlossen am 19.11.2026)
- [x] Wiederholungs-Editor mit den Mustern oben
- [x] „Nur dieser Termin / ganze Serie“ beim Bearbeiten und Verschieben
- [x] `after_completion`-Modus
- [x] Rotation zwischen Personen

Hinweise zur Umsetzung:
- Die gesamte Logik liegt rein in `lib/recurrence.ts` (rrule.js, „schwebend“ in UTC gerechnet, damit Sommerzeit nichts verschiebt). `notify.mjs` (Phase 6) soll sie übernehmen. Achtung: In Node ist `rrule` CommonJS, dort `import pkg from 'rrule'; const { RRule } = pkg`.
- `recurrenceRule` ist die RRULE ohne DTSTART; der Serienstart ist `startAt`. Ende als `UNTIL=JJJJMMTTT235959Z`. „Monatlich am 15.“ hat kein BYDAY (Tag kommt aus `startAt`), „am 3./letzten Freitag“ hat `BYDAY=3FR` bzw. `-1FR`.
- `after_completion` speichert nur Rhythmus und Intervall (z. B. `FREQ=DAILY;INTERVAL=14`). `startAt` ist der aktuelle Termin; beim Abhaken entsteht eine erledigte Occurrence, und `startAt` wird Erledigungsdatum + Intervall.
- Occurrence-IDs sind deterministisch `<taskId>:<JJJJ-MM-TT>` (ursprüngliches Datum), damit beide Geräte denselben Datensatz anlegen. Kein `schemaVersion`-Wechsel nötig.
- „Nur diesen Termin“ ändert nur Datum/Uhrzeit (`movedTo`) und Person (`assigneeId`). Titel, Raum, Checkliste usw. gelten immer für die Serie. „Diesmal zuständig“ steht auf der Termin-Seite und gilt ohne Rückfrage nur für den Termin. „Ganze Serie“ verschiebt Serienstart und Wochentage um denselben Abstand.
- Ändern sich Serienstart oder Regel, werden offene Ausnahmen (verschoben, übersprungen, eigene Person) verworfen; erledigte Termine bleiben als Verlauf.
- Listen (Heute, Geplant, Erledigt) zeigen pro Serie: den letzten verpassten Termin als überfällig (ältere verfallen still), alle Termine von heute und morgen, den nächsten offenen und alle erledigten (`listInstances`). Termine haben Links `/aufgaben/<id>?datum=<ursprüngliches Datum>`.
- Rotation: fester Rhythmus nach Position des Termins in der Serie, `after_completion` nach Anzahl erledigter Termine.
- Im Kalender lassen sich Serien-Termine nicht in der Länge ändern (Dauer gilt für die Serie).

## Phase 5: Komfort (`v0.5.0`, abgeschlossen am 19.11.2026)
- [x] Suche über alle Aufgaben
- [x] Dark Mode
- [x] Offline-Nutzung mit Warteschlange (siehe Synchronisation)
- [x] Export/Import von `data.json` als zusätzliches Backup

Hinweise zur Umsetzung:
- Suche: Feature `search`, Route `/suche?q=…` (Begriff in der URL, damit er nach „Zurück“ bleibt). Lupe im Header auf Heute, Kalender, Aufgaben. Normalisierung: Kleinbuchstaben, ohne Diakritika, ß → ss; alle Wörter müssen vorkommen. Pro Aufgabe ein Treffer (nächster offener Termin, sonst zuletzt erledigter).
- Dark Mode: `lib/theme.ts` setzt `.dark` am `<html>` (Pref `theme`: system/light/dark); ein Inline-Skript in `index.html` setzt die Klasse schon vor dem Laden. Umsetzung per **Token-Umdeutung** in `styles/index.css`: Unter `.dark` stehen `--color-white` und die `slate`-Skala für dunkle Flächen/helle Schrift, dazu wenige Overrides (`text-white`, `text-brand-700`, `text-red-*`). Neue Komponenten brauchen also meist kein `dark:`. Ausnahmen (Toast, Banner) nutzen `dark:` direkt; Overlays `bg-black/…` statt `bg-slate-900/…`. Kalenderfarben in `calendar.css`.
- Offline: Die Warteschlange ist der `dirty`-Cache des SyncEngine. Anzeige „Offline · wartet“, wenn offline und dirty. Der Service Worker cacht alle JS-Dateien vor, auch den Kalender-Chunk.
- Export/Import: `lib/backup.ts`. „Zusammenführen“ = `mergeData`, „Wiederherstellen“ = Datensätze der Datei mit neuem `updatedAt` übernehmen, alles andere als Tombstone löschen. `devices` bleiben bei beidem unverändert. Zu neue `schemaVersion` wird abgelehnt, ältere migriert.

## Phase 6: Push-Benachrichtigungen (`v0.6.0`, abgeschlossen am 19.11.2026)
- [x] VAPID-Setup und eigener Service Worker (`src/sw.ts`)
- [x] „Benachrichtigungen aktivieren“ inklusive iOS-Homescreen-Hinweis
- [x] Einstellungsseite pro Gerät (siehe Push-Benachrichtigungen)
- [x] `data-repo-template/` mit `notify-on-change.yml`, `reminders.yml` und `notify.mjs`
- [x] Testbenachrichtigung
- [x] Abgelaufene Subscriptions aufräumen

Hinweise zur Umsetzung:
- Feature `notifications`, Route `/einstellungen/benachrichtigungen`. Die id des eigenen `devices`-Eintrags merkt sich das Gerät (Pref `pushDeviceId`). Beim Start gleicht `notificationActions.refresh()` Person, Gerätename und eine erneuerte Subscription ab, ohne nach Berechtigung zu fragen.
- `lib/push.ts`: `pushSupport()` liefert `dev` (kein Service Worker unter `npm run dev`), `no-key`, `ios-not-installed`, `unsupported` oder `ok`. Push geht nur über HTTPS oder localhost, nicht über `http://` im WLAN.
- Testbenachrichtigung: Die App setzt `devices[].testRequestedAt`; `notify-on-change` schickt dann einen echten Push an genau dieses Gerät (auch in Ruhezeiten).
- Die Logik liegt in `src/notify/` (läuft in Node, nur `@/lib` und `@/types`, per ESLint erzwungen) mit Tests; `notify/main.ts` ist der Node-Einstieg. `npm run build:notify` bündelt alles samt rrule nach `data-repo-template/scripts/notify.mjs`. Das Daten-Repo braucht nur `web-push`.
- Änderungen: Neue, zugewiesene (inkl. Rotation), erledigte, geänderte/verschobene Aufgaben und neue/wieder geöffnete Einkaufsartikel; Häkchen in Checklisten lösen nichts aus. Pro Gerät und Commit wird zu einer Nachricht gebündelt. Nie an Geräte der Person in `updatedBy`.
- Erinnerungen: siehe Abschnitt „Erinnerungen zu festen Uhrzeiten“. Die Zusammenfassung kommt im ersten Lauf ab der gewählten Uhrzeit (Fenster 3 h). Verschicktes steht in `notify-state.json` (3 Tage).
- In Ruhezeiten wird nichts verschickt und auch nichts als verschickt gemerkt.
- HTTP 404/410 beim Senden: Gerät wird als Tombstone mit `pushSubscription: null` gespeichert (Commit mit `[skip ci]`).
- Fehlen die VAPID-Secrets, überspringen die Workflows mit einem Hinweis, statt fehlzuschlagen.
- VAPID-Schlüssel liegen lokal in `.env.vapid` (beide) und `.env.local` (öffentlicher, für lokale Builds), beide von Git ausgeschlossen. Das Daten-Repo heißt auf GitHub inzwischen `Organizer-Data` (Groß-/Kleinschreibung ist der API egal).

## Termine im Kalender (`v1.0.0`, abgeschlossen am 19.11.2026)
- [x] Eigener Bereich `events` (schemaVersion 2, automatische Migration mit Sicherung)
- [x] Termine mit Ort, Notiz, ganztägig/mehrtägig, Personen („Ganze Familie“), Wiederholung
- [x] Sichtbarer Unterschied im Kalender: Termin vollflächig, Aufgabe hell mit ☐/☑
- [x] Heute-Ansicht („Termine heute“), Suche, Push (neu/geändert, Erinnerung, Zusammenfassung)

Hinweise zur Umsetzung:
- Feature `events`, Routen `/termine/neu?datum=&uhrzeit=` und `/termine/:id?datum=<ursprüngliches Datum>`; „Zurück“ führt zum Kalender. Reine Logik in `lib/events.ts` (nutzt `lib/recurrence` über einen Adapter, Ausnahmen als Pseudo-Occurrences).
- Darstellung: eine Person = ihre Farbe; mehrere (nicht alle) = Streifen (`eventBackground`, im `EventContent` als Fläche hinter dem Text); alle oder keine = Familie (`FAMILY_COLOR`, 👪). Aufgaben: Hintergrund Raum-/Personenfarbe mit Alpha `2e`, Klasse `cal-task` (linker Rand 4 px). Der Umschalter „Farbe nach Raum/Person“ gilt nur für Aufgaben.
- „Nur diesen Termin“ verschiebt nur den Beginn (`exceptions[].movedTo`), die Länge gilt für die Serie. „Ganze Serie“ (`shiftSeries`) verschiebt Start, Wochentage und übernimmt eine neue Länge. Geänderter Serienstart/Regel verwirft Ausnahmen. Wechsel ganztägig ↔ Uhrzeit setzt die Standardlänge. Neue Termine sind nie vorab ganztägig (seit v1.3.1): ohne Uhrzeit vorbelegt mit `DEFAULT_EVENT_TIME` 10:00.
- Freier Platz im Kalender und „+“ (Kalender, Heute) fragen per `FabChoice`/`ChoiceDialog` „Termin oder Aufgabe“. `RecurrenceEditor` liegt jetzt in `components/ui` (Props `canRotate?`, `allowAfterCompletion`).
- Push: `newEvent`/`changedEvent` nur an Personen, die beteiligt sind (leer = alle), Raumfilter gilt nicht. Erinnerungen nutzen die `dueReminder`-Einstellungen, Schlüssel `r|<gerät>|ev:<id>|<start>`. `notify` verträgt Daten ohne `events` (Schema 1).
- Alte Caches werden beim Start im Speicher migriert (`upgradeCache`, ETag verworfen), damit der nächste Sync das Repo sichert und migriert.

## Erinnerungen zu festen Uhrzeiten (`v1.1.0`–`v1.3.0`, abgeschlossen am 19.11.2026)
- [x] Pro Aufgabe und Termin mehrere feste Zeitpunkte ankreuzbar: 1 Woche vorher 9 Uhr, Vortag 8/15 Uhr, am Tag 9/12/15/18/21 Uhr. Nichts angekreuzt = keine Erinnerung
- [x] Unter Benachrichtigungen nur noch der Schalter „Erinnerungen“ an/aus pro Gerät
- [x] Erinnerungen alle 30 Minuten von 6 bis 23 Uhr

Hinweise zur Umsetzung:
- v1.1.0 hatte eine Auswahl „vor Beginn“ (`reminderMin`) und einen Geräte-Standard (`dueReminderMinutesBefore`); seit v1.3.0 entfernt bzw. ignoriert. Alte Werte dürfen in `data.json` stehen bleiben.
- Auswahl `FIXED_REMINDERS`, `parseFixedReminder`, `normalizeFixedReminders` (sortiert, leer = Feld entfällt) in `lib/reminders.ts` (App und notify); Ankreuz-Chips in `components/ui/ReminderField.tsx`. Gilt für alle Beteiligten mit eingeschalteten Erinnerungen.
- `reminderTimes` ist optional, kein Schema-Wechsel; Änderungen daran lösen keine „geändert“-Nachricht aus (nicht in `WATCHED`).
- `fixedReminderWindow`: von 15 Min. vor bis 30 Min. nach der Uhrzeit, auch nach Beginn (bei Aufgaben nur offene). Schlüssel `<Erinnerungs-Schlüssel>|<code>`. Kandidaten werden 7 Tage voraus betrachtet (`MAX_DAYS_BEFORE`). Mehrere gleichzeitig fällige Erinnerungen eines Eintrags = eine Zeile, alle Schlüssel werden gemerkt.
- Vor 6 Uhr Berliner Zeit verschickt `reminderRun` nichts (auch bei manuellem Start) und merkt nichts. Der Cron `7,37 4-22 * * *` (UTC) deckt Sommer- und Winterzeit ab.

## Aufgaben mit Zeitraum (`v1.4.0`, abgeschlossen am 19.11.2026)
- [x] Zeitraum statt festem Tag: Woche, Monat, Quartal, Halbjahr, Jahr (Quartal/Halbjahr/Jahr am Kalender ausgerichtet)
- [x] Wiederkehrend mit Rotation; Zeitraum so lang wie der Abstand („alle 2 Wochen“ = 2 Wochen Zeit)
- [x] Eigener Bereich „Zeitraum“ unter Aufgaben (`/aufgaben?ansicht=zeitraum`), Abschnitt „Im Zeitraum“ in Heute

Hinweise zur Umsetzung:
- Logik rein in `lib/periods.ts` (App und notify). Speicherung über die normale Serienlogik von `lib/recurrence.ts`: Occurrence-Schlüssel ist der erste Tag des Zeitraums. `periodInterval` rechnet die RRULE-Monate in Zeiträume um (Quartal = 3).
- Listen (`periodInstances`): der laufende Zeitraum; ist er erledigt/ausgelassen oder hat die Serie noch nicht begonnen, zusätzlich der nächste offene; dazu alle erledigten. Verpasste Serien-Zeiträume verfallen still, einmalige gelten nach Ablauf als überfällig.
- Nicht im Kalender, keine Erinnerungen (`ReminderField` ausgeblendet), nicht in der täglichen Zusammenfassung (`slotsBetween`/`overdueSlots` überspringen sie). Benachrichtigungen nennen den Zeitraum („· Diese Woche“); `period` ist in `WATCHED`. Rotation nach Position des Zeitraums in der Serie.
- Formular: Auswahl „Festes Datum / Zeitraum / Dauerhaft / Inbox“ (`KINDS` in `TaskForm`, Zeitraum über `PeriodField`). Bei „Festes Datum“ ist das Datum Pflicht (leer = heute vorgeschlagen), „Inbox“ speichert ohne Datum und ohne Wiederholung. „Neu“ mit `?zeitraum=1` startet im Zeitraum-Modus. Auswahl: 8 Wochen, 12 Monate, 6 Quartale, 4 Halbjahre, 3 Jahre ab heute. Kein „Nur diesen Termin“; pro Zeitraum gibt es „Diesmal auslassen“ und „Diesmal zuständig“.

## Komfort (`v1.5.0`, abgeschlossen am 20.11.2026)
- [x] Heute: alle Abschnitte einklappbar (Pref `todayCollapsed`, Baustein `components/ui/CollapsibleSection.tsx`)
- [x] Serien-Termin-Seite: „‹ Vorheriger / Nächster ›“ (`neighborDates` in `lib/recurrence.ts`, überspringt ausgelassene; after_completion: erledigte + aktueller), damit versehentlich Abgehaktes wieder geöffnet werden kann
- [x] Kalender: Inbox standardmäßig eingeklappt (Pref `calendarInboxOpen`)
- [x] Raum-Symbol 🧘 (Selfcare)
- [x] `v1.6.0`: Reihenfolge der Abschnitte in Heute einstellbar („⇅ Reihenfolge anpassen“, Bottom-Sheet mit ↑/↓, Pref `todayOrder`). Logik in `features/today/utils.ts` (`normalizeOrder` ergänzt neue Abschnitte an ihrer Standardposition)

## Nächster Einkauf und Zeitraum-Erinnerungen (`v1.7.0`, abgeschlossen am 21.11.2026)
- [x] Einkauf: Bereich „Nächster Einkauf“ pro Liste (zwischen offen und Erledigt, einklappbar, Pref `shoppingLaterOpen`)
- [x] Wischen nach rechts = zurückstellen (Toast mit „Rückgängig“), ↑ am Artikel bzw. „Alle in die Liste holen“ = zurückholen
- [x] Schalter „Für den nächsten Einkauf“ am Eingabefeld (Pref `shoppingAddLater`)
- [x] Zeitraum-Aufgaben: Erinnerung zum Start und kurz vor Ablauf (9 Uhr), neue Aufgaben mit beiden

Hinweise zur Umsetzung:
- Einkauf: `splitItems` liefert `{open, later, checked}`; `nextOpenSortOrder(items, listId, later)` zählt getrennt. `planAdd`: gleicher Name unter „Nächster Einkauf“ wird zurückgeholt (bzw. `exists`, wenn ebenfalls für später). `suggest` bevorzugt zurückgestellte (`later: true`, `reopenId`); Auswählen holt sie immer auf die aktuelle Liste. Store: `setLater`, `allNow`, `add(..., later)`. Abhaken/Haken entfernen setzt `later: false`.
- Push: Zurückgestellte und direkt für später angelegte Artikel lösen nichts aus; Zurückholen zählt als neuer Artikel.
- Zeitraum-Erinnerungen: Logik in `lib/periods.ts` (`PERIOD_REMINDERS`, `parsePeriodReminder`, `normalizePeriodReminders`, `periodReminderDate`, `activePeriod`, `daysLeft`). Start = erster Tag (Jahr: 2. Januar). Ende = Woche Freitag, Monat Ende − 6, Quartal Ende − 13, Halbjahr/Jahr erster Tag des letzten Monats; nur wenn offen. In `notify/reminders.ts` als `myPeriodTasks` (Fenster −15/+30 Min., Schlüssel `r|<gerät>|<task>|<von>|<code>`), an die aktuell zuständige Person (Rotation). Formular: `PeriodReminderField`. Bestehende Zeitraum-Aufgaben haben erst nach Bearbeiten Erinnerungen.

## Rückgängig nach dem Abhaken (`v2.4.0`)
- [x] Hinweis „… erledigt · Rückgängig“ (5 s) nach dem Abhaken jeder Aufgabe, bleibt beim Seitenwechsel stehen

Hinweise zur Umsetzung:
- `withUndo` in `features/tasks/store.ts` umschließt `setDone` und `setInstanceDone` und merkt den Stand davor (`useDoneUndo`, nur im Speicher). `revertDone` (`utils.ts`) stellt genau diesen Stand wieder her, auch `startAt` bei „ab Erledigung“ und „Diesmal zuständig“. Anzeige: `TaskUndo` in der `Shell`, Baustein `components/ui/UndoToast`.
- Das Abhaken wird nach 2 s gespeichert. Wer erst danach zurücknimmt, hat die Nachricht „erledigt“ an die andere Person evtl. schon ausgelöst.

## Zeitraum ab Erledigung (`v2.2.0`)
- [x] Wiederkehrende Zeitraum-Aufgaben zählen ab dem Tag der Erledigung (erledigt 15.01. → wieder offen 15.02. bis 14.03.), danach überfällig
- [x] Wahl je Aufgabe: „Ab Erledigung“ (Standard) oder „Fester Kalender“ (bisheriges Verhalten); alle bestehenden Serien wurden umgestellt
- [x] Aufgaben → Zeitraum in Bereichen: Dauerhaft, Überfällig, Jetzt aktiv, Kommt später. Heute zeigt nur aktive und überfällige

Hinweise zur Umsetzung:
- Gleiche Logik wie `after_completion` bei festen Tagen: `startAt` ist der offene Zeitraum, Abhaken setzt ihn auf Erledigungstag + Abstand (`nextAfterCompletion`). `freeStart` weicht auf den nächsten freien Tag aus, wenn für den Tag schon eine Erledigung gespeichert ist (vorzeitig abgehakt), sonst gäbe es zwei gleiche Occurrence-Schlüssel.
- Bereiche in `groupByPeriod`, einklappbar über `CollapsibleSection` (seit `v2.3.0`, Pref `taskPeriodCollapsed` pro Gerät).
- `recurrenceMode` bei Zeitraum-Serien: `after_completion` oder `calendar`. Ein `fixed` stammt von v2.1.0 oder älter und wird in `normalizeData` umgestellt (`convertPeriodSeries`): letzte Erledigung + Abstand, nie erledigt = laufender Zeitraum, Rotation bleibt bei der Person, die gerade dran ist. Ohne neuen `updatedAt`, gespeichert wird es mit der nächsten Änderung. Deshalb für Zeitraum-Serien nie `fixed` speichern.
- „Diesmal auslassen“: `skippedStart`, ein Abstand ab heute bzw. ab dem Beginn, wenn der noch kommt. Die Rotation wechselt nur beim Erledigen.
- notify: Verschiebt sich nur `startAt`, weil abgehakt wurde, zählt das nicht als „geändert“ (`advanced` in `changes.ts`). „Kurz vor Ablauf“ bei Halbjahr/Jahr = ein Monat vor Ende.

## Zeitraum-Aufgaben für heute vornehmen (`v1.15.0`)
- [x] Wischen nach rechts an einer laufenden Zeitraum-Aufgabe (Aufgaben → Zeitraum, Heute) = für heute vornehmen bzw. zurücknehmen; am PC (Maus) stattdessen 📌-Knopf in der Zeile
- [x] Vorgenommene stehen in Heute unter „Aufgaben heute“ (nicht mehr unter „Im Zeitraum“/„Überfällig“), in der Zeitraum-Liste mit „📌 Heute vorgenommen“ bzw. „📌 Lena: heute“
- [x] Turnus an Zeitraum-Aufgaben in der Zeile („↻ Jede Woche“, `describePeriodRepeat`)

Hinweise zur Umsetzung:
- Logik in `features/tasks/utils.ts`: `canPlanToday` (offen, Zeitraum hat begonnen), `plannedToday` (Datum = heute und gleicher Serien-Zeitraum), `todayBuckets` (bei „Meine“ nur selbst Vorgenommenes, das der anderen Person bleibt im Zeitraum). Aktion `taskActions.setPlannedToday`. Wischen und Knopf in `TaskItem` (motion-Drag, nicht bei Maus = `useMouse`).
- Erledigt bleibt das Feld stehen; beim Wieder-Öffnen am selben Tag ist die Aufgabe wieder vorgenommen. Alte Werte werden nicht aufgeräumt (sie gelten nur am Tag `date`).

## Daueraufgaben (`v1.19.0`)
- [x] Dritte Auswahl „Dauerhaft“ im Aufgabenformular: ohne Termin und Frist, ohne Wiederholung und Erinnerung
- [x] Eigene Gruppe „Dauerhaft“ ganz oben unter Aufgaben → Zeitraum; für heute vornehmen per Wischen bzw. 📌 wie bei Zeitraum-Aufgaben
- [x] Abhaken gilt nur für den Tag, die Aufgabe bleibt stehen und ist am nächsten Tag wieder offen

Hinweise zur Umsetzung:
- Feld `ongoing` mit `startAt: null`. Ältere App-Versionen zeigen sie deshalb in der Inbox; haken sie dort ganz ab (`status: done`), wird das ignoriert.
- `listInstances` erzeugt einen Eintrag für heute (`current`, offen oder heute erledigt) und die früheren Male als erledigt (aus `occurrences`). `inView('period')` zeigt nur `current`.
- In Heute nur, wenn vorgenommen oder heute erledigt, nie unter „Im Zeitraum“. Nicht im Kalender, App-Badge oder in der Zusammenfassung. Neu/erledigt/geändert werden gemeldet („· Dauerhaft“).

## Einkauf für heute (`v2.1.0`)
- [x] Schalter „🛒 Das ist ein Einkauf“ im Aufgabenformular (nur „Dauerhaft“ und „Zeitraum“)
- [x] Beim Vornehmen für heute: Fenster „Wohin geht es heute?“, Einkaufslisten mit Zahl der offenen Artikel ankreuzen (mindestens eine, nichts vorausgewählt, Listen mit offenen Artikeln oben)
- [x] Gewählte Listen stehen an der Aufgabe (Heute und Aufgaben → Zeitraum): Tipp öffnet die Liste, ✓ = nichts mehr offen, „Ändern“ öffnet die Auswahl
- [x] Einkaufszettel: Ist eine gewählte Liste fertig, erscheint „Lidl ist fertig. Heute noch: Rewe (2)“ mit Sprung zur Liste
- [x] Abhaken der Aufgabe fragt nach, solange auf gewählten Listen etwas offen ist

Hinweise zur Umsetzung:
- Felder `tasks[].shopping` und `plannedFor.listIds`. Die Auswahl verfällt mit `plannedFor` am Tagesende. Ändern (`taskActions.setTripLists`) lässt `plannedFor.personId` stehen. „Nächster Einkauf“ zählt nicht als offen.
- `tasks` importiert aus `shopping`, nicht umgekehrt: Der Einkaufszettel ermittelt die heutigen Listen über `lib/trips.ts` (`todaysTripLists`) direkt aus den Daten.
- Nachfrage beim Abhaken: `useTripCheck` (Aufgabenzeile und Bearbeiten-Seite). Fenster in der Aufgabenzeile laufen über `createPortal`, weil die Zeile verschiebbar ist (`transform`).
- Gibt es keine Einkaufslisten, wird ohne Auswahl vorgenommen.

## Sortierung, Kinder, Samsung-Push (`v1.16.0`)
- [x] Aufgaben und Heute: Sortierung Standard / Raum / Person / Dauer (kurz bzw. lang zuerst) innerhalb der Gruppen bzw. Abschnitte (Prefs `taskSort`, `todaySort`)
- [x] Person als „Kind ohne eigenes Gerät“ (`persons[].child`): erscheint bei allen unter „Meine“ und in deren Benachrichtigungen
- [x] Push-Berechtigung in Samsung Internet

Hinweise zur Umsetzung:
- Sortierung: `applySort` in `features/tasks/utils.ts` (stabil, nach `filterTasks`; Raum-/Personenreihenfolge aus `useRooms`/`usePersons`, ohne Raum/Person/Dauer hinten). Baustein `useTaskSort(prefKey)` + `TaskSortChips` in `features/tasks/components/TaskSort.tsx` (über `index.ts` exportiert); Heute sortiert damit Überfällig, Aufgaben heute, Im Zeitraum und Erledigt heute. Platz (seit v1.16.1): in Heute ganz unten über „Reihenfolge anpassen“, in Aufgaben stehen Filter (Personen, dann Räume) und Sortierung unter der Liste.
- Kinder: `lib/persons.ts` (`sharedPersonIds`, `concernsMe`), Hook `useSharedPersonIds` im Feature `persons`. `TaskFilter.shared`, `involves(e, meId, shared)`. „Dir zugewiesen“ gilt weiter nur für die eigene Person; Aufgaben des Kindes kommen als neu/geändert/erledigt.
- Push: `requestPermission` in `lib/push.ts` nutzt Callback- und Promise-Form und fragt `Notification.permission` alle 500 ms ab; Hinweistext je nach Browser (`isSamsungInternet`, `permissionHelp`).

## App-Badge und Statusleisten-Symbol (`v1.17.0`)
- [x] Zahl am App-Symbol (iPhone): meine offenen Aufgaben heute + überfällige (auch Kind und ohne Zuständige), ohne Zeitraum-Aufgaben, ohne Termine
- [x] Schalter pro Gerät (`notify.appBadge`, fehlt = an)
- [x] Android: einfarbiges Statusleisten-Symbol `icons/badge-96.png` (weißes Haus mit ausgespartem Haken auf transparent, `npm run icons`)

Hinweise zur Umsetzung:
- Zählung `badgeCount` in `lib/slots.ts` (dorthin sind `slotsBetween`/`overdueSlots` aus `notify/common` umgezogen, dort weiter re-exportiert). Kein Raumfilter, kein „Nur meine“.
- App: `useAppBadge()` (Feature `notifications`, in `Shell` in `App.tsx`) setzt die Zahl bei jeder Datenänderung und beim Zurückkommen in die App (`setAppBadge` in `lib/push.ts`, nur mit erteilter Berechtigung).
- Push: `withBadges` in `notify/common.ts` (in `notify/main.ts` auf alle Nachrichten angewandt) hängt `badge` an die Payload, abgeschaltet = 0; der Service Worker setzt bzw. löscht damit das Badge. iOS kennt keine stillen Pushes: Ohne Nachricht oder Öffnen der App bleibt die Zahl stehen (z. B. über Mitternacht bis zur Zusammenfassung).
- Samsung/Android zählen am Symbol selbst die ungelesenen Benachrichtigungen; `setAppBadge` wird dort meist ignoriert.

## Einkaufslisten sortieren, Artikel verschieben, Tabellen in Notizen (`v1.18.0`)
- [x] Reihenfolge der Einkaufslisten ändern („⇅ Listen sortieren“, synchronisiert)
- [x] Artikel auf eine andere Liste verschieben (beim Bearbeiten „Verschieben nach“, mit „Rückgängig“)
- [x] Tabellen in Notizen (mehrere pro Notiz möglich)

Hinweise zur Umsetzung:
- Sortierfenster: gemeinsamer Baustein `components/ui/OrderSheet.tsx` (auch Heute), Logik `moveEntry` in `lib/order.ts`. Listen: `shoppingActions.reorderLists` schreibt `sortOrder` 1..n, nur geänderte.
- Verschieben: `planMove` in `features/shopping/utils.ts` (nur offene und zurückgestellte Artikel). Gleicher offener Artikel auf der Zielliste = Mengen mit „ + “, verschobener wird Tombstone. `shoppingActions.move` gibt den alten Stand zurück, `revert` stellt ihn wieder her. Verschieben löst keinen Push aus.
- Tabellen: Logik in `features/notes/table.ts`, Eingabe in `components/TableEditor.tsx`. Enter = nächste Zelle (keine Zeilenumbrüche in Zellen), am Ende neue Zeile; „⋯“/„⋮“ öffnet das Menü für Spalte/Zeile. Leere Tabellen entfallen beim Verlassen. Die Kachel zeigt die erste Tabelle (5 Zeilen, 3 Spalten).

## Notizen und Feiertage (`v1.8.0`)
- [x] Notizen: eigener Punkt in der unteren Leiste, Zettel mit Titel, Text, optionalen Punkten zum Abhaken, Farbe, Anheften
- [x] Notizen in der Suche und als Push („Neue Notiz“, abschaltbar)
- [x] Gesetzliche Feiertage (Bremen) plus Adventssonntage, Heiligabend, Silvester im Kalender als eigener Feiertags-Hintergrund, Hinweis in Heute
- [x] Kalender: überlappende Einträge nebeneinander (`slotEventOverlap={false}`)

Hinweise zur Umsetzung:
- Notizen: Feature `notes`. `/notizen/neu` und `/notizen/:id` laufen über **eine** Route, damit der Editor beim ersten Speichern nicht neu startet. Entwurf lokal, nach 400 ms in den Store (`noteActions.save` ändert nur bei echten Unterschieden `updatedAt`). Die Notiz entsteht erst mit dem ersten Inhalt, leer verlassen = Tombstone. Sortierung: angeheftete oben, sonst zuletzt geändert. Farbe als Tönung (`<hex>24`) mit farbigem Rand. Löschen → Übersicht mit „Rückgängig“ (über `location.state`).
- `ChecklistEditor` liegt jetzt in `components/ui` (Aufgaben und Notizen).
- Push: `newNote` in `notify/changes.ts`, nur neu angelegte Notizen mit Inhalt (Titel, sonst erste Zeile, sonst erster Punkt). Link `#/notizen/<id>`, mehrere = `#/notizen`.
- Feiertage: `lib/holidays.ts` (Ostern nach Gauß, Region `HB`: bundesweite + Reformationstag ab 2017; dazu auf Wunsch 1.–4. Advent (`fourthAdvent` = Sonntag am/vor 24.12.), Heiligabend, Silvester). Gleicher Tag = ein Eintrag, Namen mit „ · “ verbunden (z. B. „4. Advent · Heiligabend“). Im Kalender als ganztägige Hintergrund-Einträge (`display: 'background'`, Klasse `cal-holiday`, `extendedProps.kind = 'holiday'`): Name im Ganztags-Bereich bzw. Monatsfeld, in den Stunden nur leicht getönt, Tageszahl im Kopf in Bernstein. In der Wochenansicht auf dem Handy wird der Name auf zwei Zeilen gekürzt.
- Heute: Hinweis über den Abschnitten, wenn heute oder morgen Feiertag ist (kein eigener, sortierbarer Abschnitt).

## Essensplaner (`v1.9.0`)
- [x] Eigener Punkt „Essen“ in der unteren Leiste: Wochenplan (nur Mittagessen) und Gerichte-Datenbank
- [x] Gerichte mit Zutaten (Menge als Text), Zubereitung/Notiz, Link, Bewertung Zeit und Aufwand (3 Stufen), Art und Sättigungsbeilage (Vorgaben + eigene), Favorit
- [x] Filter nach Art, Beilage, Zeit, Aufwand und Favoriten, Suche über Name und Zutaten
- [x] „🎲 Was essen wir?“: Zufallsvorschlag aus den gefilterten Gerichten
- [x] Merkliste „🔖 Bald mal wieder“ für Gerichte ohne festen Tag
- [x] „Zutaten einkaufen“: Zutaten der Woche (bzw. ab heute) auf den Einkaufszettel
- [x] Abschnitt „Mittagessen“ in Heute (heute + morgen), Gerichte in der Suche
- [x] `v1.14.0`: Reiter „🥣 Grundrezepte“ (Saucen, Dressings …), mit Gerichten verknüpfbar; ihre Zutaten zählen bei „Zutaten einkaufen“ mit

Hinweise zur Umsetzung:
- Feature `meals`. Routen: `/essen` (`?ansicht=gerichte`, `?woche=<Montag>`), `/essen/tag/:date` (Tag planen), `/essen/gerichte/:id` (auch `neu`, mit `?fuer=<Datum>` wird das neue Gericht gleich für den Tag geplant), `/essen/einkaufen?von=&bis=`. Zurück führt über `parentOf` nach `/essen`.
- Grundrezepte: gleiche Sammlung `recipes` mit `basic: true`, Reiter `?ansicht=grundrezepte`, neu über `/essen/gerichte/neu?grundrezept=1`. `useRecipes` liefert nur Gerichte (Planen, Zufall, Filter, Heute), `useBasics` nur Grundrezepte; die Suche findet beide. Im Gericht-Formular `BasicLinker` (Auswahl + Liste mit Link), im Grundrezept „Verwendet in“ (`dishesUsing`). `collectIngredients` nimmt die Zutaten von `linkedBasics` dazu (Herkunft = geplantes Gericht); gelöschte Grundrezepte fallen still weg. `RecipeEditPage` setzt das Formular per `key` je id neu auf, weil die Links zwischen Gericht und Grundrezept auf derselben Route bleiben.
- Gericht-Formular: Name, darunter die Zutaten (je ein Feld für Zutat und Menge, unten steht immer eine leere Zeile bereit; Enter springt Zutat → Menge → nächste Zeile), dann Art, Beilage, Zeit, Aufwand, Notiz, Link.
- Ein Gericht antippen plant es sofort und geht zurück; Ohne Gericht: kompaktes Dropdown direkt unter dem Datum (`NoDishRow`, seit v1.14.2) mit Schnellwahl `QUICK_TEXTS` („Auswärts“ = niemand isst zu Hause, „Kindergarten-Essen“, „Bestellen“, „Reste“), plant sofort; „✏️ Anderes …“ zeigt ein Eingabefeld. „Verschieben“ auf einen Tag, an dem schon etwas steht, tauscht beide Tage.
- Art/Beilage: `DEFAULT_KINDS`/`DEFAULT_SIDES` plus alle in Gerichten verwendeten eigenen Werte (`categoryOptions`), Vergleich ohne Groß-/Kleinschreibung und Umlaute. Symbole über `kindIcon`.
- Merkliste: 🔖 an jedem Gericht (`recipeActions.toggleSoon`), Checkbox im Formular, Filter 🔖. Im Wochenplan unter den Tagen als Chips (seit v1.9.1), beim Tag-Planen ganz oben (solange kein Filter gesetzt ist). `mealActions.set` mit einem gemerkten Gericht setzt `soon: null`. Reihenfolge: zuerst Gemerktes zuerst (`soonList`).
- Zufall (`pickRandom`): bevorzugt Gerichte, die mindestens 14 Tage nicht gegessen und nicht schon geplant sind; sonst alle, ohne den gerade gezeigten Vorschlag. Der Vorschlag steht in der URL (`?vorschlag=<id>`), damit er nach „📖 Rezept ansehen“ und Zurück erhalten bleibt (seit v1.9.3).
- Wochenplan: Wischen nach links entfernt das Gericht vom Tag (`components/SwipeToClear.tsx`, Toast mit „Rückgängig“ stellt Gericht, Freitext und Notiz wieder her; seit v1.9.3).
- Zutaten einkaufen: `collectIngredients` fasst gleiche Namen zusammen, Mengen mit „ + “. Was schon offen auf der Liste steht, ist abgewählt. Hinzufügen über `shoppingActions.add` (holt Abgehaktes zurück, keine Dubletten), optional „Für den nächsten Einkauf“. Gewählte Liste: Pref `mealsShoppingList`; Filter der Gerichte-Ansicht: Pref `mealsFilter`.
- Heute: neuer sortierbarer Abschnitt `meal`, nur sichtbar, wenn es Gerichte oder Planungen für heute/morgen gibt.
- Keine Push-Benachrichtigungen; `notify.mjs` kennt die neuen Sammlungen nur in `COLLECTIONS`.

## Tiefkühlfach (`v2.0.0`)
- [x] Reiter „🧊 TK-Fach“ im Essensplaner (`/essen?ansicht=tk`): Inhalt nach Alter, −/+ in ganzen Essen, „Wird eingefroren“ für geplante Tage, Eintrag anlegen/bearbeiten unter `/essen/tk/:id` (auch `neu`)
- [x] Einfrieren aus dem Essensplan: „🧊 Davon einfrieren“ im geplanten Mittagessen (`/essen/tag/:date`)
- [x] Auftauen beim Tag-Planen: einklappbarer Abschnitt „🧊 Aus dem Tiefkühlfach“ unter „Was essen wir?“ (über den Gerichten, Pref `mealsThawOpen`). Wird ein Gericht gewählt, das noch im Fach liegt (verknüpft oder gleicher Name, `freezerMatches`), fragt ein Dialog: auftauen oder frisch kochen
- [x] Wiedervorlage nach 2 Monaten: in der App (Reiter, Hinweis im Wochenplan, ⏰ am Reiter) und per Push um 9 Uhr
- [x] Treffer in der Suche; nicht in „Heute“

Hinweise zur Umsetzung:
- Sammlung `freezer` (`FreezerItem`), reine Logik in `features/meals/freezer.ts` (+ Test), Wiedervorlage in `lib/freezer.ts` (`freezerRemindDate`: `remindAt` oder `frozenAt` + 2 Monate, auch für notify).
- Einfrieren: `Meal.freeze` (Anzahl) erzeugt den Eintrag `einfrieren:<Datum>` mit `frozenAt` = Tag. `syncFreezeEntry(prev, next)` übernimmt die Anzahl nur, wenn sich `freeze` geändert hat. Wird danach nur die Notiz o. Ä. geändert, bleibt ein herunter gezählter oder aufgebrauchter Eintrag, wie er ist. `freeze` 0 bzw. Tag geleert = Tombstone. Verschieben zieht den Eintrag aufs neue Datum.
- Auftauen: `Meal.thawId` = Eintrag, von dem eins abgezogen wurde (`adjustCount`). Alle Änderungen am Tag laufen über `changeDay` in `store.ts`: Ändert sich `thawId` (anderes Gericht, Tag geleert), kommt das alte Essen zurück. Verschieben nimmt `thawId` mit, ohne zu zählen. Bei aufgetautem Essen kein „Davon einfrieren“. `MealInput.thawId`: fehlt = bleibt bei gleichem Gericht/Text.
- Bei 0 Essen ist der Eintrag ein Tombstone mit `count` 0; +1 bzw. „Rückgängig“ belebt ihn wieder.
- „In einem Monat wieder erinnern“ setzt `remindAt`. Ein neues Einfrierdatum im Formular löscht `remindAt`.
- notify: `freezerReminder` in `reminders.ts`, an alle Geräte (ohne Personenbezug), ab 9 Uhr am Tag der Wiedervorlage oder am Tag danach, Schlüssel `tk|<Gerät>|<Eintrag>|<Datum>`. Gerät: `notify.freezerReminder` (fehlt = an).
- Version 2.0.0 auf Wunsch des Nutzers. `schemaVersion` bleibt 2, weil nur optionale Felder und eine neue Sammlung dazukommen.

## Stundenplan (`v1.10.0`)
- [x] Kalender mit Reitern „Kalender“ und „Stundenplan“ (gemeinsamer Baustein `components/ui/Tabs.tsx`, auch im Essensplaner)
- [x] Stundenplan Mo–Fr, 9 Zeilen ab 8 Uhr, Spalten Uhrzeit, Lena, Christoph; Uhrzeiten und Spaltenköpfe voreingestellt, aber änderbar
- [x] Essensplaner: Zutaten beginnen beim Tippen mit Großbuchstaben (seit v1.14.3 nur per `autoCapitalize` der Handy-Tastatur, kein erzwungenes Umschreiben: das ließ den Cursor ans Ende springen und verhinderte Kleinschreibung)

Hinweise zur Umsetzung:
- Feature `timetable` (Logik `utils.ts`, `setCell` in `store.ts`, Ansicht `TimetableView`). Die Reiter stecken in `CalendarSection` in `App.tsx`, damit FullCalendar nur beim Reiter „Kalender“ geladen wird. `?ansicht=stundenplan` wählt den Stundenplan.
- Felder speichern beim Verlassen bzw. Enter; Änderungen vom anderen Gerät werden übernommen, solange das Feld nicht fokussiert ist. Startet beim heutigen Wochentag (Wochenende: Montag).
- Uhrzeiten und Spaltenköpfe sind für alle Tage gleich (`day: null`). Keine Push-Benachrichtigungen; `notify.mjs` kennt `timetable` nur in `COLLECTIONS`.

## Farbschemas und Muster (`v2.5.0`)
- [x] Einstellungen → „Dieses Gerät“: Farbschema (Standard, Algengrün, Bordeaux, Blau) und Muster (Verlauf, Wellen, Seidenlinien, Facetten; nur sichtbar, wenn nicht „Standard“), unabhängig von Hell/Dunkel/System

Hinweise zur Umsetzung:
- `lib/design.ts` speichert die Prefs `farbe` und `muster` und setzt `data-farbe`/`data-muster` am `<html>` (Standard = keine Attribute). `index.html` setzt sie schon vor dem Laden der App, damit nichts aufblitzt.
- `styles/design.css` greift nur mit `data-farbe` und hängt an Tailwind-Klassen wie `rounded-2xl bg-white`. Neue Komponenten mit denselben Klassen bekommen den Glas-Look automatisch, andere dort ergänzen. Hintergründe: `styles/muster/<muster>-<farbe>-<hell|dunkel>.svg` (`design.test.ts` prüft die Vollständigkeit).
- Karten haben `backdrop-filter`: `fixed` gilt darin nur innerhalb der Karte. Dialoge deshalb per `createPortal` an `document.body` (`ChoiceDialog`, `TripListsDialog`).
- Hover und Antippen nutzen `--glas-hover` (durchscheinend) statt der deckenden Farben; beim Abhaken wird nur der Kreis bzw. das Kästchen getönt.
- Offen: `theme-color` (Statusleiste) richtet sich noch nach dem Standard-Design. Feiertagsnamen überdecken im Monat am Handy das Datum.

## App-Logo (`v2.6.0`)
- „Haus mit Haken“ im Glas-Look, immer Türkis (unabhängig vom Farbschema). Einzige Quelle ist `scripts/generate-icons.mjs`: `npm run icons` zeichnet das SVG und erzeugt daraus alle PNGs und `public/favicon.svg` (nur auf dem Mac, nutzt `qlmanage` und `sips`).
- Die PNGs sind randlos und deckend, die Ecken rundet das Handy selbst ab. `maskable` hat ein kleineres Haus (sichere Zone für runde Symbole).
- Bei einem neuen Logo die Dateinamen ändern (`logo-glas-…` in `vite.config.ts`, `index.html`, `sw.ts`, `BottomNav.tsx`), sonst übernimmt Android es nicht. Auf dem iPhone muss die App neu zum Homescreen hinzugefügt werden.

## Klick im Kalender (`v2.5.0`)
- [x] Klick auf einen Tag: Monat → Woche → Tag, erst im Tag „Termin oder Aufgabe?“ mit Datum und Uhrzeit

Hinweise zur Umsetzung:
- `drillDown` in `features/calendar/utils.ts` bestimmt die nächste Ansicht. Aus der Woche startet der Tag eine Stunde vor der angeklickten Zeit (`scrollTimeBefore`). Tageszahl und Spaltenkopf laufen über `navLinks`/`navLinkDayClick`.

## Rezept einkaufen, Wischen im Kalender, Vorschläge löschen (`v2.7.0`)
- [x] Rezept: „🛒 Zutaten einkaufen“ bringt nur dessen Zutaten auf den Einkaufszettel
- [x] Kalender: Wischen nach links/rechts blättert in Monat, Woche und Tag
- [x] Einkauf: Vorschläge mit ✕ löschen, mit „Rückgängig“

Hinweise zur Umsetzung:
- Rezept: gleiche Seite wie für die Woche, `/essen/einkaufen?gericht=<id>`. `ingredientsOf` (Gerichte inkl. Grundrezepte) ist die gemeinsame Grundlage, `collectIngredients` wählt nur die geplanten Gerichte aus. Ungespeicherte Änderungen im Formular speichert der Knopf vorher („Speichern & Zutaten einkaufen“). Bei neuen, noch nicht gespeicherten Rezepten fehlt er.
- Wischen: `features/calendar/useSwipe.ts`, nur Touch. Sobald eine Bewegung klar waagerecht ist, wird ein `scroll`-Ereignis ausgelöst: FullCalendar bricht dann das Verschieben per langem Drücken und den Klick auf den Tag ab (`wasTouchScroll`). Beginnt das Verschieben zuerst (350 ms halten), bricht `eventDragStart` das Wischen ab. 24 px am Bildschirmrand bleiben der Zurück-Geste des Handys. `touch-action` in `calendar.css`, sonst übernimmt der Browser die Geste.
- Vorschläge: `planForget` setzt bei allen früheren Artikeln des Namens (alle Listen) `noSuggest` und löscht abgehakte. Ein Merker ist nötig, weil Vorschläge auch aus Tombstones kommen. Vorschläge aus „Nächster Einkauf“ haben kein ✕, sie werden noch gebraucht.

## PC-Ansicht (`v1.11.0`)
- [x] Ab 1024 px (Tailwind `lg:`) Seitenleiste statt unterer Leiste, Inhalt breiter; Handy unverändert, gleiche Daten und gleicher Sync
- [x] Kalender volle Breite mit Inbox-Spalte, Stundenplan Mo–Fr nebeneinander, Heute als Kacheln (seit `v1.20.0`, vorher zweispaltig), Notizen/Gerichte/Wochenplan als Raster
- [x] Maus: Zeiger und Hover wie `active:`

Hinweise zur Umsetzung:
- Breite pro Seite: `pageWidth` in `App.tsx` (Handy immer `max-w-xl`; PC: Kalender/Heute `none`, Notizen/Essen `6xl`, Listen `3xl`, Formulare/Einstellungen `2xl`). `SideNav` liegt neben `BottomNav` in `components/layout/BottomNav.tsx` (gleiche Einträge).
- Wo sich nicht nur Klassen, sondern Aufbau ändert (Kalender-Inbox, Stundenplan), entscheidet `useWide()` aus `components/layout/useWide.ts` (gleiche Grenze 1024 px); `useMouse()` für Hinweistexte.
- Schwebende Elemente (+, Rückgängig-Hinweise) nutzen die Klasse `bottom-above-nav` (`styles/index.css`), am PC sitzen sie unten am Rand. Neue Hinweise/Buttons dieser Art ebenfalls damit, Hinweise zusätzlich `lg:left-60`.
- Heute (`v1.20.0`): Kachel-Aussehen per `lg:` in `CollapsibleSection`. Spaltenzahl aus `features/today/useColumns.ts` (2 ab 1024, 3 ab 1360, 4 ab 1680 px), `toColumns` füllt in der eingestellten Reihenfolge immer die kürzeste Spalte. Die geschätzten Höhen werden beim ersten Anzeigen festgehalten, damit beim Abhaken keine Kachel die Spalte wechselt.
- Eigene Anordnung der Kacheln: `TileBoard` (Pointer-Events statt HTML-Drag; Maus an der Kopfzeile `data-tile-head`, Finger nur am Griff, Pfeiltasten auf dem Griff, Esc bricht ab). Beim Ziehen wird nicht umsortiert, eine Linie zeigt das Ziel. Gespeichert pro Gerät in der Pref `todayTiles` je Spaltenzahl, inklusive gerade ausgeblendeter Kacheln. Fehlt die Anordnung für eine Spaltenzahl, wird aus der einer anderen (`readingOrder`) automatisch verteilt.
- Kacheln nur am PC (`pcOnly` in `TODAY_SECTIONS`, „Reihenfolge anpassen“ gibt es nur noch am Handy): `ShoppingTodaySection` (`previewLists`: bis 8 offene Artikel je Liste; hier Abgehaktes bleibt stehen, bis man die Seite verlässt) und `NotesTodaySection` (4 Zettel). `MealsWeekSection` ersetzt am PC `MealsTodaySection`.
- `TaskItem` zeigt den Raumnamen oben rechts nach Breite der Zeile (`@container`, `@xl:`), nicht nach Fensterbreite: in schmalen Kacheln steht er wie am Handy in der Zeile darunter.
- Kalender merkt das angezeigte Datum in der URL (`/kalender?datum=JJJJ-MM-TT`, `replace`; fehlt, solange der Zeitraum heute enthält). „Zurück“ aus Terminen/Aufgaben (Historie) landet so wieder dort; die Leiste öffnet `/kalender` = heute.
- Hover: In `styles/index.css` bekommen die gängigen `active:bg-…`-Klassen bei Maus-Bedienung dieselbe Farbe als Hover; neue Komponenten brauchen meist kein eigenes `hover:`.

## Wohnungsübersicht (`v2.8.0`)
- [x] Einstellungen → „🗺️ Wohnungsübersicht“: Mindmap mit der Wohnung in der Mitte, die Räume als „Sonnen“ darum herum und ihre Aufgaben als Strahlen
- [x] Umschalter „Aktive Aufgaben“ / „Alle Aufgaben“, Checkbox „Fälligkeiten und Intervalle anzeigen“
- [x] Schieben, Zoomen (zwei Finger, Mausrad mit Strg/⌘, Knöpfe), „Alles zeigen“, Räume einklappen, Tipp auf eine Aufgabe öffnet sie

Hinweise zur Umsetzung:
- Nur Ansicht, keine neuen Datenfelder. Reine Logik in `features/roommap/utils.ts`.
- Jede Aufgabe steht genau einmal da (`currentTasks`), Serien mit dem frühesten offenen Termin. Aktiv (`isActive`) = Tag heute oder früher, Zeitraum schon begonnen oder Daueraufgabe, die heute noch offen ist. „Alle“ zeigt auch Späteres und die Inbox. Überfälliges wird bewusst nicht gekennzeichnet.
- Aufgaben ohne oder mit gelöschtem Raum hängen an „Ohne Raum“. Leere Räume bleiben sichtbar.
- Anordnung in `layout.ts`: `placeTasks` verteilt die Aufgaben rund um ihren Raum (abwechselnd kurze und lange Strahlen, zur Wohnung hin frei). `placeSuns` setzt jeden Raum dorthin, wo er die Karte im Seitenverhältnis des Fensters am wenigsten vergrößert (Mac breit, Handy hoch). `arrange` probiert mehrere Reihenfolgen mit allen Aufgaben; die gefundenen Richtungen gelten für beide Ansichten, damit die Räume beim Umschalten ungefähr an ihrem Platz bleiben.
- Die Äste zu den Räumen sind gerade und blass und laufen bewusst hinter den Glasfeldern durch (`.mindmap-trunk`). Um die Felder herumgeführte, geschwungene Äste wurden verworfen, sie wirkten wie freihand gezeichnet. Beim Platzieren kostet jedes Feld im Weg etwas (`BEHIND`), damit möglichst wenige davor liegen. Suchschleifen immer begrenzen (feste Winkel können ganz verbaut sein).
- Die Größen der Felder werden im DOM gemessen (Titel brechen um). Tests mit vielen Räumen (14 Räume, 60 Aufgaben) in `layout.test.ts`.
- Glas-Look in `components/mindmap.css`: nutzt die `--glas-…`-Werte des Farbschemas; im Standard-Design bringt die Seite eigene Werte und einen farbigen Hintergrund mit. Die Felder haben kein `backdrop-filter`, sonst ruckelt das Schieben am Handy.
- Prefs pro Gerät: `wohnungAnsicht`, `wohnungFaelligkeit`, `wohnungEingeklappt`.
