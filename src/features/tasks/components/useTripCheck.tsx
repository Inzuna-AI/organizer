import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { ChoiceDialog } from '@/components/ui/ChoiceDialog'
import { openShoppingList, useTripLists } from '@/features/shopping'

/**
 * Vor dem Abhaken eines Einkaufs: Steht auf einer für heute gewählten Liste noch etwas, erst nachfragen.
 * `confirm(finish)` hakt sonst sofort ab. `dialog` muss mit ausgegeben werden.
 */
export function useTripCheck(listIds: string[]): { confirm: (finish: () => void) => void; dialog: ReactNode } {
  const navigate = useNavigate()
  const rest = useTripLists(listIds).filter((l) => l.open > 0)
  const [finish, setFinish] = useState<(() => void) | null>(null)

  function choose(value: string | null) {
    setFinish(null)
    if (value === 'done') finish?.()
    else if (value) {
      openShoppingList(value)
      void navigate('/einkauf')
    }
  }

  return {
    confirm: (f) => (rest.length ? setFinish(() => f) : f()),
    dialog:
      finish &&
      createPortal(
        <ChoiceDialog<string>
          open
          title="Einkauf schon erledigt?"
          message={`Noch offen: ${rest.map((l) => `${l.name} (${l.open})`).join(', ')}. Die Artikel bleiben auf der Liste.`}
          choices={[
            ...rest.map((l, i) => ({
              value: l.id,
              label: `${l.name} öffnen`,
              variant: i === 0 ? ('primary' as const) : ('secondary' as const),
            })),
            { value: 'done', label: 'Trotzdem erledigt', variant: 'secondary' },
          ]}
          onChoose={choose}
        />,
        document.body,
      ),
  }
}
