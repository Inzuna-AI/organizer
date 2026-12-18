import { AnimatePresence, motion } from 'motion/react'

interface Props {
  /** Text des Hinweises; null = nicht sichtbar */
  text: string | null
  onUndo: () => void
}

/** Schwebender Hinweis mit „Rückgängig“ über der Navigation; rechts bleibt Platz für den „+“-Knopf. */
export function UndoToast({ text, onUndo }: Props) {
  return (
    <AnimatePresence>
      {text !== null && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="bottom-above-nav fixed right-20 left-4 z-30 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-slate-800 py-2 pr-2 pl-4 text-sm text-white shadow-lg lg:left-60 dark:bg-slate-200"
        >
          <span className="min-w-0 flex-1 truncate">{text}</span>
          <button
            type="button"
            onClick={onUndo}
            className="min-h-10 rounded-lg px-3 font-semibold text-brand-100 active:bg-slate-700 dark:text-teal-300 dark:active:bg-slate-300"
          >
            Rückgängig
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
