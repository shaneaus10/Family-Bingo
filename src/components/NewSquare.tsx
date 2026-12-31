import { useState } from 'react'
import type { Item, Odds, Season } from '../lib/types'
import { useApp } from '../lib/context'
import { ICONS } from '../data/items'
import { CATALOG, newId, norm, SEASON_LABEL } from '../lib/game'
import { matchIcons } from '../lib/icons'
import { Ink, Sheet } from './ui'

export const ODDS: { id: Odds; label: string }[] = [{ id: 1, label: 'Likely' }, { id: 2, label: 'Keep looking' }, { id: 3, label: 'Rare' }]

const ALL = Object.keys(SEASON_LABEL) as Season[]

/** Make a square, or change one. Built-in squares keep their name and drawing. */
export function NewSquare({ start = '', edit, onClose, onSave }: { start?: string; edit?: Item; onClose: () => void; onSave: (i: Item) => void }) {
  const { library, custom, putItem, dropItem } = useApp()
  const [name, setName] = useState(edit?.name ?? start)
  const [icon, setIcon] = useState(edit?.icon ?? '')
  const [odds, setOdds] = useState<Odds>(edit?.odds ?? 1)
  const [seasons, setSeasons] = useState<Season[]>(edit?.seasons.length ? edit.seasons : ALL)
  const [off, setOff] = useState(!!edit?.off)
  const [all, setAll] = useState(false)
  const builtIn = edit && !edit.custom
  const original = builtIn ? CATALOG.find((i) => i.id === edit.id) : undefined
  const changed = !!original && (original.odds !== edit!.odds || !!edit!.off || String(original.seasons) !== String(edit!.seasons))

  const matches = matchIcons(name, custom)
  const chosen = icon || matches[0] || 'binoculars'
  const shown = [...new Set([chosen, ...matches.slice(0, 11), ...(all || !matches.length ? ICONS : [])])]
  const twin = library.find((i) => norm(i.name) === norm(name) && i.id !== edit?.id)

  const ready = !!name.trim() && (!!twin || seasons.length > 0)
  const when = seasons.length === ALL.length ? [] : ALL.filter((s) => seasons.includes(s))
  const save = () => {
    if (twin) return onSave(twin)
    const item: Item = edit ? { ...edit, name: name.trim(), icon: chosen, odds, seasons: when, off }
      : { id: `own-${newId()}`, name: name.trim(), icon: chosen, odds, kind: 'thing', habitats: [], seasons: when, regions: [], custom: true }
    putItem(item); onSave(item)
  }

  return (
    <Sheet title={builtIn ? edit.name : edit ? 'Edit square' : 'New square'} onClose={onClose} tall>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (ready) save() }}>
        {!builtIn && <label>What are you looking for?
          <input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} placeholder="Grandpa's snowmobile" autoFocus={!edit && !start} />
        </label>}
        {twin && <p className="note">You already have {twin.name}, so that one will be used.</p>}
        {!twin && <>
          <fieldset><legend>How easy is it to find?</legend>
            <div className="seg">{ODDS.map((o) => <button type="button" key={o.id} aria-pressed={odds === o.id} onClick={() => setOdds(o.id)}>{o.label}</button>)}</div>
          </fieldset>
          <fieldset><legend>When can you find it?</legend>
            <div className="seg">{ALL.map((s) => <button type="button" key={s} aria-pressed={seasons.includes(s)} onClick={() => setSeasons((v) => (v.includes(s) ? v.filter((x) => x !== s) : [...v, s]))}>{SEASON_LABEL[s]}</button>)}</div>
            {builtIn && edit.snow && <p className="quiet hintline">{edit.snow === 'needs' ? "Only suggested when there's snow on the ground." : "Not suggested when there's snow on the ground."}</p>}
            {!seasons.length && <p className="note">Choose at least one season.</p>}
          </fieldset>
          {edit && <fieldset><legend>Suggest it for new boards?</legend>
            <div className="seg"><button type="button" aria-pressed={!off} onClick={() => setOff(false)}>Yes</button><button type="button" aria-pressed={off} onClick={() => setOff(true)}>No, leave it off</button></div>
          </fieldset>}
          {!builtIn && <fieldset><legend>Drawing</legend>
            <div className="iconpick">{shown.map((i) => <button type="button" key={i} aria-pressed={i === chosen} aria-label={i} onClick={() => setIcon(i)}><Ink icon={i} /></button>)}</div>
            {!all && matches.length > 0 && <button type="button" className="link" onClick={() => setAll(true)}>Show every drawing</button>}
          </fieldset>}
          {changed && <button type="button" className="link" onClick={() => { dropItem(edit!.id); onClose() }}>Put it back how it came</button>}
        </>}
        <button className="btn big" disabled={!ready}>{edit ? 'Save changes' : 'Add square'}</button>
      </form>
    </Sheet>
  )
}
