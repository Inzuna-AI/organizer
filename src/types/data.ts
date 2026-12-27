// Gesamttyp von data.json.
// Hinweis: Solange die Features noch klein sind, liegen die Datentypen hier zentral.
// src/lib darf nicht aus src/features importieren, deshalb bleiben gemeinsam genutzte
// Typen an dieser Stelle.

/** Felder, die jeder Datensatz hat (Grundlage für den Merge). */
export interface BaseRecord {
  id: string
  /** ISO-Zeitstempel der letzten Änderung */
  updatedAt: string
  /** Tombstone: gelöschte Datensätze bleiben erhalten */
  deleted: boolean
  createdBy: string | null
  updatedBy: string | null
}

export interface Person extends BaseRecord {
  name: string
  kuerzel: string
  color: string
  /**
   * Kind ohne eigenes Gerät (seit v1.16.0, optional): Seine Aufgaben und Termine zählen bei allen
   * anderen als „meine“ (Heute, Filter, Benachrichtigungen). Fehlt/false = normale Person.
   */
  child?: boolean
}

export interface Room extends BaseRecord {
  name: string
  color: string
  icon: string
  sortOrder: number
}

export type Priority = 'low' | 'medium' | 'high'
/**
 * Rhythmus einer Serie. Zeitraum-Aufgaben (`period`): 'after_completion' = neuer Zeitraum ab Erledigung (Standard),
 * 'calendar' = feste Kalenderzeiträume (seit v2.2.0). Ein altes 'fixed' wird dort beim Laden umgestellt
 * (`convertPeriodSeries` in lib/periods.ts). Aufgaben mit festem Tag: 'fixed' oder 'after_completion'.
 */
export type RecurrenceMode = 'fixed' | 'after_completion' | 'calendar'

export interface ChecklistItem {
  id: string
  title: string
  done: boolean
}

export interface Task extends BaseRecord {
  title: string
  description: string
  roomId: string | null
  priority: Priority
  /** z. B. "2026-11-20T10:00" oder "2026-11-20"; null = Inbox */
  startAt: string | null
  allDay: boolean
  durationMin: number | null
  status: 'open' | 'done'
  completedAt: string | null
  assigneeIds: string[]
  recurrenceRule: string | null
  recurrenceMode: RecurrenceMode
  rotation: boolean
  checklist: ChecklistItem[]
  /**
   * Erinnerungen zu festen Uhrzeiten (seit v1.2.0, optional), z. B. "-1@15:00" = Vortag 15 Uhr.
   * Fehlt oder leer = keine Erinnerung. (Ein altes Feld reminderMin aus v1.1.0 wird ignoriert.)
   */
  reminderTimes?: string[]
  /**
   * Zeitraum statt festem Tag (seit v1.4.0, optional): „irgendwann in dieser Woche/diesem Monat/Quartal/Halbjahr/Jahr“.
   * startAt ist dann der erste Tag des Zeitraums (ganztägig): Montag bzw. Monats-/Quartals-/Halbjahres-/Jahresanfang,
   * bei Serien „ab Erledigung“ ein beliebiger Tag. Siehe lib/periods.ts.
   */
  period?: 'week' | 'month' | 'quarter' | 'half' | 'year' | null
  /**
   * Daueraufgabe (seit v1.19.0, optional): ohne Termin und Frist (startAt = null), steht immer oben unter „Zeitraum“.
   * Abhaken gilt nur für den Tag und steht als Occurrence mit diesem Datum; status bleibt ungenutzt. Fehlt = nein.
   */
  ongoing?: boolean
  /**
   * Zeitraum- oder Daueraufgabe „für heute vorgenommen“ (seit v1.15.0, optional): gilt nur am Tag `date`,
   * danach verfällt es still. Bei Serien nur für den Zeitraum `occurrenceDate`. Fehlt/null = nicht vorgenommen.
   */
  plannedFor?: PlannedFor | null
  /**
   * Zeitraum- oder Daueraufgabe ist ein Einkauf (optional): Beim Vornehmen für heute werden die
   * Einkaufslisten gewählt (`plannedFor.listIds`). Fehlt = nein.
   */
  shopping?: boolean
}

export interface PlannedFor {
  /** Tag, für den die Aufgabe vorgenommen ist (JJJJ-MM-TT) */
  date: string
  /** wer sie sich vorgenommen hat */
  personId: string | null
  /** bei Serien: erster Tag des Zeitraums, bei Daueraufgaben der Tag selbst; sonst null */
  occurrenceDate: string | null
  /** nur bei Einkäufen (`shopping`): ids der Einkaufslisten, die heute dran sind */
  listIds?: string[]
}

export interface Occurrence extends BaseRecord {
  taskId: string
  originalDate: string
  movedTo: string | null
  status: 'open' | 'done' | 'skipped'
  completedAt: string | null
  completedBy: string | null
  assigneeId: string | null
}

/** Abweichung eines einzelnen Termins einer Termin-Serie („Nur diesen Termin“) */
export interface EventException {
  /** ursprüngliches Datum laut Regel (JJJJ-MM-TT) */
  date: string
  /** neuer Beginn im startAt-Format; null = nicht verschoben */
  movedTo: string | null
  /** Termin fällt aus */
  skipped: boolean
}

/** Termin im Kalender (kein Abhaken, keine Räume) */
export interface CalEvent extends BaseRecord {
  title: string
  location: string
  note: string
  /** "2026-11-20T10:00" oder ganztägig "2026-11-20" (lokale Wandzeit) */
  startAt: string
  /**
   * Ende: mit Uhrzeit "2026-11-20T11:30" (auch an einem späteren Tag),
   * ganztägig der letzte Tag inklusive "2026-11-22"; null = Standarddauer bzw. ein Tag
   */
  endAt: string | null
  allDay: boolean
  /** Beteiligte Personen; alle = ganze Familie, leer = niemand Bestimmtes */
  personIds: string[]
  /** RRULE ohne DTSTART wie bei Aufgaben (Serienstart = startAt), null = einmalig */
  recurrenceRule: string | null
  exceptions: EventException[]
  /** Feste Erinnerungszeiten wie bei Aufgaben */
  reminderTimes?: string[]
}

export interface ShoppingList extends BaseRecord {
  name: string
  sortOrder: number
}

export interface ShoppingItem extends BaseRecord {
  listId: string
  name: string
  quantity: string
  note: string
  checked: boolean
  checkedAt: string | null
  sortOrder: number
  /** Zurückgestellt für den nächsten Einkauf (optional, seit v1.7.0); fehlt = aktuelle Liste */
  later?: boolean
  /** Name nicht mehr vorschlagen (optional, seit v2.7.0); fehlt = wird vorgeschlagen */
  noSuggest?: boolean
}

/** Tabelle in einer Notiz: `rows[0]` ist die Kopfzeile, alle Zeilen sind gleich lang */
export interface NoteTable {
  id: string
  rows: string[][]
}

/** Notizzettel (seit v1.8.0, optionale Sammlung, kein Schema-Wechsel) */
export interface Note extends BaseRecord {
  title: string
  text: string
  /** Abhakbare Punkte (optional leer) */
  checklist: ChecklistItem[]
  /** Farbe des Zettels; null = neutral */
  color: string | null
  /** Angeheftet = steht oben */
  pinned: boolean
  /** Tabellen (optional, seit v1.18.0); fehlt = keine */
  tables?: NoteTable[]
}

/** Zutat eines Gerichts; Menge als freier Text („500 g“, „1 Bund“) */
export interface Ingredient {
  id: string
  name: string
  quantity: string
}

/** Bewertung in 3 Stufen: 1 = schnell/leicht, 2 = mittel, 3 = dauert/aufwendig; null = keine Angabe */
export type Rating = 1 | 2 | 3 | null

/** Gericht in der Gerichte-Datenbank des Essensplaners (seit v1.9.0, optionale Sammlung) */
export interface Recipe extends BaseRecord {
  title: string
  ingredients: Ingredient[]
  /** Zubereitung oder sonstige Notiz */
  note: string
  /** Link zum Rezept (optional leer) */
  link: string
  /** Geschwindigkeit der Zubereitung */
  speed: Rating
  /** Aufwand */
  effort: Rating
  /** Sättigungsbeilage, z. B. „Kartoffeln“; null = keine Angabe */
  side: string | null
  /** Art, z. B. „Fleisch“, „Fisch“, „vegetarisch“; null = keine Angabe */
  kind: string | null
  favorite: boolean
  /** Merkliste „Bald mal wieder“: Zeitpunkt des Merkens; fehlt/null = nicht gemerkt. Wird beim Planen gelöscht. */
  soon?: string | null
  /** Grundrezept (Sauce, Dressing …), seit v1.14.0: eigener Reiter, wird nicht als Mittagessen geplant. Fehlt = Gericht */
  basic?: boolean
  /** Verknüpfte Grundrezepte eines Gerichts (ids), deren Zutaten beim Einkaufen mitzählen. Fehlt = keine */
  basicIds?: string[]
}

/**
 * Mittagessen an einem Tag (seit v1.9.0, optionale Sammlung).
 * id ist deterministisch `mittag:<JJJJ-MM-TT>`, damit beide Geräte denselben Datensatz verwenden.
 */
export interface Meal extends BaseRecord {
  /** JJJJ-MM-TT */
  date: string
  /** Gericht aus der Datenbank; null = Freitext */
  recipeId: string | null
  /** Freitext („Reste“, „Essen gehen“), wenn kein Gericht gewählt ist */
  text: string
  note: string
  /** Davon einfrieren: Anzahl Essen (seit v2.0.0, optional). Fehlt = nichts einfrieren. Legt `freezer`-Eintrag `einfrieren:<Datum>` an */
  freeze?: number
  /** Aus dem Tiefkühlfach aufgetaut (seit v2.0.0, optional): id des `freezer`-Eintrags, von dem ein Essen abgezogen wurde */
  thawId?: string
}

/**
 * Eintrag im Tiefkühlfach (seit v2.0.0, optionale Sammlung).
 * Von Hand angelegt (UUID) oder beim Einfrieren aus dem Essensplan (id `einfrieren:<JJJJ-MM-TT>`).
 * Gezählt wird in ganzen Essen; bei 0 wird der Eintrag gelöscht (Tombstone).
 */
export interface FreezerItem extends BaseRecord {
  title: string
  /** Anzahl Essen */
  count: number
  /** Eingefroren am (JJJJ-MM-TT); liegt es in der Zukunft, ist das Einfrieren erst geplant */
  frozenAt: string
  /** z. B. „ohne Beilage“ */
  note: string
  /** Gericht aus der Datenbank (optional) */
  recipeId?: string | null
  /** Wiedervorlage (JJJJ-MM-TT); fehlt = 2 Monate nach frozenAt (`freezerRemindDate` in lib/freezer.ts) */
  remindAt?: string
}

/**
 * Ein Feld im Stundenplan (seit v1.10.0, optionale Sammlung, ohne Personenbezug).
 * id deterministisch `stundenplan:<tag>:<zeile>:<spalte>`, damit beide Geräte dasselbe Feld beschreiben.
 * Uhrzeiten und Spaltenköpfe gelten für alle Tage (`day` = null); leer bzw. gelöscht = Voreinstellung.
 */
export interface TimetableCell extends BaseRecord {
  /** 1 = Montag … 5 = Freitag; null = gilt für alle Tage (Uhrzeit, Spaltenkopf) */
  day: number | null
  /** 0 … 8 (8 bis 16 Uhr); -1 = Spaltenkopf */
  row: number
  /** 'time' = Uhrzeit, 'a'/'b' = linke/rechte Spalte */
  column: 'time' | 'a' | 'b'
  text: string
}

export interface NotifySettings {
  newTask: boolean
  assignedToMe: boolean
  completedByOther: boolean
  changedOrMoved: boolean
  newShoppingItem: boolean
  /** Neuer oder geänderter Termin, an dem ich beteiligt bin (seit schemaVersion 2) */
  newEvent: boolean
  /** Neue Notiz der anderen Person (seit v1.8.0, optional; fehlt = an) */
  newNote?: boolean
  /** Wiedervorlage aus dem Tiefkühlfach (seit v2.0.0, optional; fehlt = an) */
  freezerReminder?: boolean
  /** Zahl am App-Symbol (seit v1.17.0, optional; fehlt = an) */
  appBadge?: boolean
  onlyMyTasks: boolean
  /** Erinnerungen (feste Uhrzeiten der Einträge) auf diesem Gerät an/aus */
  dueReminder: boolean
  /** Nicht mehr verwendet (seit v1.3.0 nur noch feste Uhrzeiten pro Eintrag); bleibt für ältere App-Versionen */
  dueReminderMinutesBefore: number
  dailySummary: boolean
  dailySummaryTime: string
  quietHours: { from: string; to: string } | null
  rooms: string[]
}

export interface Device extends BaseRecord {
  personId: string
  name: string
  pushSubscription: {
    endpoint: string
    keys: { p256dh: string; auth: string }
  } | null
  notify: NotifySettings
  /** „Testbenachrichtigung senden“: Der Workflow schickt einen Test, wenn sich der Wert ändert. */
  testRequestedAt?: string | null
}

export interface DataFile {
  schemaVersion: number
  persons: Person[]
  rooms: Room[]
  tasks: Task[]
  occurrences: Occurrence[]
  events: CalEvent[]
  shoppingLists: ShoppingList[]
  shoppingItems: ShoppingItem[]
  /** Notizen (seit v1.8.0); fehlt in älteren Dateien, normalizeData ergänzt [] */
  notes: Note[]
  /** Essensplaner: Gerichte und Mittagessen (seit v1.9.0); fehlen in älteren Dateien */
  recipes: Recipe[]
  meals: Meal[]
  /** Stundenplan (seit v1.10.0); fehlt in älteren Dateien */
  timetable: TimetableCell[]
  /** Tiefkühlfach (seit v2.0.0); fehlt in älteren Dateien */
  freezer: FreezerItem[]
  devices: Device[]
}

/** Alle Sammlungen in data.json, die aus Datensätzen mit BaseRecord bestehen. */
export const COLLECTIONS = [
  'persons',
  'rooms',
  'tasks',
  'occurrences',
  'events',
  'shoppingLists',
  'shoppingItems',
  'notes',
  'recipes',
  'meals',
  'timetable',
  'freezer',
  'devices',
] as const
