import { useState } from 'react'
import type { Item, Odds } from '../lib/types'
import { useApp } from '../lib/context'
import { ICONS } from '../data/items'
import { newId, norm } from '../lib/game'
import { customIconIds, matchIcons, rememberIcon, toInk } from '../lib/icons'
import { askDrawing, CodeNeeded } from '../lib/ai'
import { saveIcon } from '../lib/db'
import { Ink, Sheet } from './ui'
import { FamilyCode } from './FamilyCode'

export const ODDS: { id: Odds; label: string }[] = [{ id: 1, label: 'Likely' }, { id: 2, label: 'Keep looking' }, { id: 3, label: 'Rare' }]

/** Ask AI for a drawing and keep it on this device for good. Returns its icon name. */
export async function drawAndKeep(name: string): Promise<string> {
  const data = await toInk(await askDrawing(name))
  const id = newId()
  await saveIcon({ id, data })
  rememberIcon(id, data)
  return `custom:${id}`
}

export function NewSquare({ start = '', edit, onClose, onSave }: { start?: string; edit?: Item; onClose: () => void; onSave: (i: Item) => void }) {
  const { library, custom, ai, putItem } = useApp()
  const [name, setName] = useState(edit?.name ?? start)
  const [icon, setIcon] = useState(edit?.icon ?? '')
  const [odds, setOdds] = useState<Odds>(edit?.odds ?? 1)
  const [all, setAll] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [askCode, setAskCode] = useState(false)

  const matches = matchIcons(name, custom)
  const chosen = icon || matches[0] || 'binoculars'
  const shown = [...new Set([chosen, ...matches.slice(0, 11), ...(all || !matches.length ? [...customIconIds(), ...ICONS] : [])])]
  const twin = library.find((i) => norm(i.name) === norm(name) && i.id !== edit?.id)

  const draw = async () => {
    setBusy(true); setError('')
    try { setIcon(await drawAndKeep(name.trim())) } catch (e) {
      if (e instanceof CodeNeeded) setAskCode(true); else setError((e as Error).message)
    }
    setBusy(false)
  }
  const save = () => {
    if (twin) return onSave(twin)
    const item: Item = edit ? { ...edit, name: name.trim(), icon: chosen, odds }
      : { id: `own-${newId()}`, name: name.trim(), icon: chosen, odds, kind: 'thing', habitats: [], seasons: [], regions: [], custom: true }
    putItem(item); onSave(item)
  }
  if (askCode) return <FamilyCode onClose={() => setAskCode(false)} onSaved={() => { setAskCode(false); void draw() }} />

  return (
    <Sheet title={edit ? 'Edit square' : 'New square'} onClose={onClose} tall>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (name.trim() && !busy) save() }}>
        <label>What are you looking for?
          <input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} placeholder="Grandpa's snowmobile" autoFocus={!edit && !start} />
        </label>
        {twin && <p className="note">You already have {twin.name}, so that one will be used.</p>}
        {!twin && <>
          <fieldset><legend>How easy is it to find?</legend>
            <div className="seg">{ODDS.map((o) => <button type="button" key={o.id} aria-pressed={odds === o.id} onClick={() => setOdds(o.id)}>{o.label}</button>)}</div>
          </fieldset>
          <fieldset><legend>Drawing</legend>
            {ai.drawings && (
              <button type="button" className="btn quietbtn" disabled={!name.trim() || busy} onClick={draw}>{busy ? 'Drawing it. This can take a minute…' : icon.startsWith('custom:') ? 'Draw it again' : 'Draw a new one with AI'}</button>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <div className="iconpick">{shown.map((i) => <button type="button" key={i} aria-pressed={i === chosen} aria-label={i.startsWith('custom:') ? 'Your drawing' : i} onClick={() => setIcon(i)}><Ink icon={i} /></button>)}</div>
            {!all && matches.length > 0 && <button type="button" className="link" onClick={() => setAll(true)}>Show every drawing</button>}
          </fieldset>
        </>}
        <button className="btn big" disabled={!name.trim() || busy}>{edit ? 'Save changes' : 'Add square'}</button>
      </form>
    </Sheet>
  )
}
