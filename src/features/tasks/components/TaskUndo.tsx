import { useEffect } from 'react'
import { UndoToast } from '@/components/ui/UndoToast'
import { taskActions, useDoneUndo } from '../store'

const UNDO_MS = 5000

/** „… erledigt – Rückgängig“ nach dem Abhaken. Liegt im Grundgerüst der App und bleibt beim Seitenwechsel stehen. */
export function TaskUndo() {
  const undo = useDoneUndo((s) => s.undo)

  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => useDoneUndo.setState({ undo: null }), UNDO_MS)
    return () => clearTimeout(timer)
  }, [undo])

  return <UndoToast text={undo ? `„${undo.task.title}“ erledigt` : null} onUndo={taskActions.undoDone} />
}
