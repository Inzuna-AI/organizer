import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { ColorPicker } from '@/components/ui/ColorPicker'
import { TextField } from '@/components/ui/TextField'
import type { PersonInput } from '../store'
import { makeKuerzel } from '../utils'


const DEFAULT_PERSON_COLOR = '#d9467a'
interface Props {
  initial?: PersonInput
  submitLabel: string
  onSubmit: (input: PersonInput) => void
  onCancel: () => void
}

export function PersonEditor({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [kuerzel, setKuerzel] = useState(initial?.kuerzel ?? '')
  // Solange das Kürzel nicht von Hand geändert wurde, folgt es dem Namen
  const [kuerzelTouched, setKuerzelTouched] = useState(!!initial)
  const [color, setColor] = useState(initial?.color ?? DEFAULT_PERSON_COLOR)
  const [child, setChild] = useState(!!initial?.child)

  const shownKuerzel = kuerzelTouched ? kuerzel : makeKuerzel(name)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    onSubmit({ name: name.trim(), kuerzel: (shownKuerzel || makeKuerzel(name)).toUpperCase(), color, child })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
      <TextField
        label="Kürzel"
        value={shownKuerzel}
        maxLength={3}
        onChange={(e) => {
          setKuerzelTouched(true)
          setKuerzel(e.target.value.toUpperCase())
        }}
        hint="Erscheint als Badge an Aufgaben und im Kalender."
      />
      <ColorPicker value={color} onChange={setColor} />
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700"
          checked={child}
          onChange={(e) => setChild(e.target.checked)}
        />
        <span>
          Kind ohne eigenes Gerät
          <span className="block text-xs text-slate-500">
            Aufgaben und Termine erscheinen bei allen unter „Meine“ (Heute, Aufgaben) und in deren Benachrichtigungen.
          </span>
        </span>
      </label>
      <div className="flex gap-2">
        <Button type="submit" className="flex-1" disabled={!name.trim()}>
          {submitLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Abbrechen
        </Button>
      </div>
    </form>
  )
}
