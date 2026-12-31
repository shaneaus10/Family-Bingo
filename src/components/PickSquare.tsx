import { useState } from 'react'
import type { Conditions, Item } from '../lib/types'
import { useApp } from '../lib/context'
import { fits, norm } from '../lib/game'
import { Ink, Sheet } from './ui'
import { NewSquare } from './NewSquare'

/** Choose one replacement square for a board already in play. */
export function PickSquare({ trip, used, title, onClose, onPick }: { trip: Conditions; used: Set<string>; title: string; onClose: () => void; onPick: (i: Item) => void }) {
  const { library } = useApp()
  const [q, setQ] = useState('')
  const [making, setMaking] = useState(false)
  const pool = library.filter((i) => !used.has(i.id) && (q ? norm(i.name).includes(norm(q)) : fits(i, trip)))
  if (making) return <NewSquare start={q} onClose={() => setMaking(false)} onSave={onPick} />
  return (
    <Sheet title={title} onClose={onClose} tall>
      <div className="stack">
        <input type="search" aria-label="Search all squares" placeholder="Search all squares" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="picks">{pool.map((i) => <button key={i.id} onClick={() => onPick(i)}><Ink icon={i.icon} /><span>{i.name}</span></button>)}</div>
        {!pool.length && <p className="quiet">Nothing matches yet.</p>}
        <button className="btn quietbtn" onClick={() => setMaking(true)}>{q ? `Make "${q}" a new square` : 'Make a new square'}</button>
      </div>
    </Sheet>
  )
}
