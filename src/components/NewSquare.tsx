import { useState } from 'react'
import type { Item, Odds } from '../lib/types'
import { useApp } from '../lib/context'
import { ICONS } from '../data/items'
import { newId, norm } from '../lib/game'
import { matchIcons } from '../lib/icons'
import { Ink, Sheet } from './ui'

export const ODDS: { id: Odds; label: string }[] = [{ id: 1, label: 'Likely' }, { id: 2, label: 'Keep looking' }, { id: 3, label: 'Rare' }]

export function NewSquare({ start = '', edit, onClose, onSave }: { start?: string; edit?: Item; onClose: () => void; onSave: (i: Item) => void }) {
  const { library, custom, putItem } = useApp()
  const [name, setName] = useState(edit?.name ?? start)
  const [icon, setIcon] = useState(edit?.icon ?? '')
  const [odds, setOdds] = useState<Odds>(edit?.odds ?? 1)
  const [all, setAll] = useState(false)

  const matches = matchIcons(name, custom)
  const chosen = icon || matches[0] || 'binoculars'
  const shown = [...new Set([chosen, ...matches.slice(0, 11), ...(all || !matches.length ? ICONS : [])])]
  const twin = library.find((i) => norm(i.name) === norm(name) && i.id !== edit?.id)

  const save = () => {
    if (twin) return onSave(twin)
    const item: Item = edit ? { ...edit, name: name.trim(), icon: chosen, odds }
      : { id: `own-${newId()}`, name: name.trim(), icon: chosen, odds, kind: 'thing', habitats: [], seasons: [], regions: [], custom: true }
    putItem(item); onSave(item)
  }

  return (
    <Sheet title={edit ? 'Edit square' : 'New square'} onClose={onClose} tall>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save() }}>
        <label>What are you looking for?
          <input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} placeholder="Grandpa's snowmobile" autoFocus={!edit && !start} />
        </label>
        {twin && <p className="note">You already have {twin.name}, so that one will be used.</p>}
        {!twin && <>
          <fieldset><legend>How easy is it to find?</legend>
            <div className="seg">{ODDS.map((o) => <button type="button" key={o.id} aria-pressed={odds === o.id} onClick={() => setOdds(o.id)}>{o.label}</button>)}</div>
          </fieldset>
          <fieldset><legend>Drawing</legend>
            <div className="iconpick">{shown.map((i) => <button type="button" key={i} aria-pressed={i === chosen} aria-label={i} onClick={() => setIcon(i)}><Ink icon={i} /></button>)}</div>
            {!all && matches.length > 0 && <button type="button" className="link" onClick={() => setAll(true)}>Show every drawing</button>}
          </fieldset>
        </>}
        <button className="btn big" disabled={!name.trim()}>{edit ? 'Save changes' : 'Add square'}</button>
      </form>
    </Sheet>
  )
}
