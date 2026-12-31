import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Trip } from '../lib/types'
import { renderCard, shareFiles, toBlob } from '../lib/card'
import { foundCount, reshuffle } from '../lib/game'
import { Sheet } from './ui'

interface Card { blob: Blob; url: string }
const MOST = 4

export function PrintCard({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const [marks, setMarks] = useState(false)
  const [copies, setCopies] = useState(1)
  const [cards, setCards] = useState<Card[]>([])
  const [error, setError] = useState('')
  const played = foundCount(trip.cells) > 0 || trip.bonus.some((b) => b.foundAt)
  // The first card matches the board on the phone; the rest have the same squares in new spots.
  const layouts = useMemo(() => Array.from({ length: MOST }, (_, n) => (n ? { ...trip, cells: reshuffle(trip.cells) } : trip)), [trip])
  const made = useRef({ blank: [] as Card[], marked: [] as Card[] })
  const want = marks ? 1 : copies
  const ready = cards.length === want

  useEffect(() => {
    let live = true
    const done = marks ? made.current.marked : made.current.blank
    const show = () => setCards(done.slice(0, want))
    void (async () => {
      setError(''); show()
      try {
        while (done.length < want) {
          const blob = await toBlob(await renderCard(layouts[done.length], marks))
          if (!live) return
          done.push({ blob, url: URL.createObjectURL(blob) }); show()
        }
      } catch { if (live) setError("The card couldn't be made. Close some apps and try again.") }
    })()
    return () => { live = false }
  }, [layouts, marks, want])
  useEffect(() => { const m = made.current; return () => [...m.blank, ...m.marked].forEach((c) => URL.revokeObjectURL(c.url)) }, [])

  const share = () => shareFiles(cards.map((c, n) => new File([c.blob], `${trip.place} Bingo${want > 1 ? ` ${n + 1}` : ''}.png`, { type: c.blob.type })))
  return (
    <>
      <Sheet title="Print or share" onClose={onClose} tall>
        <div className="stack">
          {played && <div className="seg"><button aria-pressed={!marks} onClick={() => setMarks(false)}>Blank card</button><button aria-pressed={marks} onClick={() => setMarks(true)}>With our circles</button></div>}
          {!marks && <fieldset><legend>How many cards?</legend>
            <div className="seg">{Array.from({ length: MOST }, (_, n) => <button key={n} aria-pressed={copies === n + 1} onClick={() => setCopies(n + 1)}>{n + 1}</button>)}</div>
            {copies > 1 && <p className="quiet hintline">Same squares, each card in a different order, so everyone gets their own.</p>}
          </fieldset>}
          <div className={`preview ${cards.length > 1 ? 'many' : ''}`}>{cards.map((c, n) => <img key={c.url} src={c.url} alt={`${trip.place} bingo card${want > 1 ? ` ${n + 1}` : ''}`} />)}</div>
          {!ready && <p className={error ? 'error' : 'quiet'} role="status">{error || (want > 1 ? `Making card ${cards.length + 1} of ${want}…` : 'Making your card…')}</p>}
          <button className="btn big" disabled={!ready} onClick={() => window.print()}>Print</button>
          <button className="btn quietbtn" disabled={!ready} onClick={share}>Share or save as {want > 1 ? 'pictures' : 'a picture'}</button>
        </div>
      </Sheet>
      {ready && createPortal(<div className="printonly">{cards.map((c) => <img key={c.url} src={c.url} alt="" />)}</div>, document.body)}
    </>
  )
}
