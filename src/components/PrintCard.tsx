import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Trip } from '../lib/types'
import { renderCard, shareFile, toBlob } from '../lib/card'
import { foundCount } from '../lib/game'
import { Sheet } from './ui'

export function PrintCard({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const [marks, setMarks] = useState(false)
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null)
  const [error, setError] = useState('')
  const played = foundCount(trip.cells) > 0 || trip.bonus.some((b) => b.foundAt)
  useEffect(() => {
    let live = true, url = ''
    setCard(null)
    renderCard(trip, marks).then(toBlob).then((blob) => { if (live) { url = URL.createObjectURL(blob); setCard({ blob, url }) } }).catch(() => live && setError("The card couldn't be made. Close some apps and try again."))
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [trip, marks])
  return (
    <>
      <Sheet title="Print or share" onClose={onClose} tall>
        <div className="stack">
          {played && <div className="seg"><button aria-pressed={!marks} onClick={() => setMarks(false)}>Blank card</button><button aria-pressed={marks} onClick={() => setMarks(true)}>With our circles</button></div>}
          <div className="preview">{card ? <img src={card.url} alt={`${trip.place} bingo card`} /> : <p className="quiet">{error || 'Making your card…'}</p>}</div>
          <button className="btn big" disabled={!card} onClick={() => window.print()}>Print</button>
          <button className="btn quietbtn" disabled={!card} onClick={() => card && shareFile(card.blob, `${trip.place} Bingo.png`)}>Share or save as a picture</button>
        </div>
      </Sheet>
      {card && createPortal(<img className="printonly" src={card.url} alt="" />, document.body)}
    </>
  )
}
