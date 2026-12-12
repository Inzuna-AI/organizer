// Tiefkühlfach: Wiedervorlage (für App und Benachrichtigungen).
import type { FreezerItem } from '@/types/data'
import { addMonths } from './recurrence'

/** Nach so vielen Monaten im Tiefkühlfach gibt es eine Wiedervorlage */
export const FREEZER_REMIND_MONTHS = 2

/** Tag der Wiedervorlage: gesetzter Wert oder 2 Monate nach dem Einfrieren */
export function freezerRemindDate(item: Pick<FreezerItem, 'frozenAt' | 'remindAt'>): string {
  return item.remindAt || addMonths(item.frozenAt, FREEZER_REMIND_MONTHS)
}

/** Liegt schon eingefroren (nicht nur geplant) und hat noch mindestens ein Essen */
export function inFreezer(item: FreezerItem, today: string): boolean {
  return !item.deleted && item.count > 0 && item.frozenAt <= today
}

/** Wiedervorlage fällig? */
export function freezerDue(item: FreezerItem, today: string): boolean {
  return inFreezer(item, today) && freezerRemindDate(item) <= today
}
