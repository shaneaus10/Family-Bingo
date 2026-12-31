import { useEffect, useMemo, useRef, useState } from 'react'
import type { Item, Trip } from '../lib/types'
import { useApp } from '../lib/context'
import { celebrationsFor, completedLines, foundCount, isMarked, reshuffle, toCell, tripLabel, type Celebration } from '../lib/game'
import { isMuted, setMuted, sfx } from '../lib/sound'
import { matchIcons, shrinkPhoto } from '../lib/icons'
import { deletePhoto, getPhoto, savePhoto } from '../lib/db'
import { newId } from '../lib/game'
import { Badge, Ink, Label, Masthead, Ring, Sheet, TopBar } from '../components/ui'
import { Celebrate } from '../components/Celebrate'
import { PickSquare } from '../components/PickSquare'
import { PrintCard } from '../components/PrintCard'

type Spot = { kind: 'cell' | 'bonus'; n: number }
type Open = { is: 'found'; at: Spot } | { is: 'menu' | 'print' | 'delete' } | { is: 'swap'; n: number } | { is: 'write'; n: number } | null

export function Play({ trip, fresh }: { trip: Trip; fresh: boolean }) {
  const { go, putTrip, dropTrip } = useApp()
  const [open, setOpen] = useState<Open>(null)
  const [queue, setQueue] = useState<Celebration[]>([])
  const [toast, setToast] = useState<Spot | null>(null)
  const [mute, setMute] = useState(isMuted())
  const [swapping, setSwapping] = useState(false)
  const [error, setError] = useState('')
  const [justDrawn, setJustDrawn] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const photoFor = useRef<Spot | null>(null)

  const at = (s: Spot) => (s.kind === 'cell' ? trip.cells[s.n] : trip.bonus[s.n])
  const change = (s: Spot, patch: { foundAt?: number; photoId?: string }): Trip =>
    s.kind === 'cell'
      ? { ...trip, cells: trip.cells.map((c, i) => (i === s.n ? { ...c, ...patch } : c)) }
      : { ...trip, bonus: trip.bonus.map((b, i) => (i === s.n ? { ...b, ...patch } : b)) }
  const winning = useMemo(() => new Set(completedLines(trip.cells).flat()), [trip.cells])

  useEffect(() => {
    if (!toast || queue.length) return
    const t = setTimeout(() => setToast(null), 7000)
    return () => clearTimeout(t)
  }, [toast, queue.length])

  const mark = (s: Spot) => {
    const after = change(s, { foundAt: Date.now() })
    putTrip(after); setToast(s); setJustDrawn(`${s.kind}${s.n}`); sfx.circle()
    const won: Celebration[] = s.kind === 'cell' ? celebrationsFor(trip.cells, after.cells, s.n) : [{ type: 'rare', name: at(s).name, icon: matchIcons(at(s).name)[0] ?? 'binoculars' }]
    // Let the circle finish drawing before the party starts.
    if (won.length) setTimeout(() => setQueue((q) => [...q, ...won]), 650)
  }
  const erase = (s: Spot) => {
    const p = at(s).photoId
    if (p) void deletePhoto(p)
    putTrip(change(s, { foundAt: undefined, photoId: undefined })); sfx.erase()
    setToast(null); setOpen(null)
  }
  const tap = (s: Spot) => {
    if (swapping && s.kind === 'cell') return setOpen({ is: 'swap', n: s.n })
    if (at(s).foundAt) setOpen({ is: 'found', at: s })
    else if (!at(s).name) setOpen({ is: 'write', n: s.n })
    else mark(s)
  }
  const askPhoto = (s: Spot) => { photoFor.current = s; file.current?.click() }
  const gotPhoto = async (f: File | undefined) => {
    const s = photoFor.current
    if (!f || !s) return
    setError('')
    try {
      const id = newId(), old = at(s).photoId
      await savePhoto({ id, data: await shrinkPhoto(f) })
      if (old) void deletePhoto(old)
      putTrip(change(s, { photoId: id })); setToast(null); setOpen({ is: 'found', at: s })
    } catch { setError("That photo couldn't be saved. Try another one, or free up some space on the phone.") }
  }
  const swap = (n: number, i: Item) => {
    const p = trip.cells[n].photoId
    if (p) void deletePhoto(p)
    putTrip({ ...trip, cells: trip.cells.map((c, k) => (k === n ? toCell(i) : c)) }); setOpen(null)
  }
  const bingos = completedLines(trip.cells).length

  return (
    <main className="page play">
      <TopBar onBack={() => go({ at: 'home' })}>
        {swapping ? <button className="link strong" onClick={() => setSwapping(false)}>Done swapping</button> : <>
          <button className="link" aria-pressed={mute} onClick={() => { setMuted(!mute); setMute(!mute) }}>{mute ? 'Sound off' : 'Sound on'}</button>
          <button className="link" onClick={() => setOpen({ is: 'menu' })}>Menu</button>
        </>}
      </TopBar>
      <Masthead trip={trip} />
      {swapping && <p className="note" role="status">Tap a square to trade it for something else.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className={`board ${fresh ? 'deal' : ''}`}>
        {trip.cells.map((c, n) => c.free ? (
          <div key="free" className={`cell free ${winning.has(n) ? 'won' : ''}`} style={{ animationDelay: `${n * 28}ms` }}><Badge trip={trip} /><span className="sr">Free space</span></div>
        ) : (
          <button key={c.itemId} className={`cell ${winning.has(n) ? 'won' : ''}`} style={{ animationDelay: `${n * 28}ms` }} aria-pressed={isMarked(c)} onClick={() => tap({ kind: 'cell', n })}>
            <Ink icon={c.icon} /><Label name={c.name} />
            {c.foundAt && <Ring n={n} animate={justDrawn === `cell${n}`} />}
            {c.photoId && <span className="hasphoto"><span className="sr">Has a photo</span></span>}
          </button>
        ))}
      </div>
      <section className="bonus" aria-label="Bonus finds">
        <h2>Bonus:</h2>
        <div>{trip.bonus.map((b, n) => (
          <button key={n} aria-pressed={!!b.foundAt} onClick={() => tap({ kind: 'bonus', n })}>
            <span className="box">{b.foundAt && <svg viewBox="0 0 24 24" className={justDrawn === `bonus${n}` ? 'draw' : ''} aria-hidden="true"><path pathLength={1} d="M3 12L10 20L23 1" /></svg>}</span>
            {b.name || <span className="line"><span className="sr">Write in your own</span></span>}
          </button>
        ))}</div>
      </section>
      <p className="tally">{foundCount(trip.cells)} of 24 found{bingos ? `, ${bingos} bingo${bingos > 1 ? 's' : ''}` : ''}</p>

      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void gotPhoto(e.target.files?.[0]); e.target.value = '' }} />

      {toast && at(toast).foundAt && !open && !queue.length && (
        <div className="toast" role="status"><span>Found {at(toast).name}!</span><button onClick={() => askPhoto(toast)}>Add photo</button><button onClick={() => erase(toast)}>Undo</button></div>
      )}
      {open?.is === 'found' && at(open.at).foundAt && <Found spot={at(open.at)} onClose={() => setOpen(null)} onPhoto={() => askPhoto(open.at)} onErase={() => erase(open.at)} />}
      {open?.is === 'write' && <WriteIn onClose={() => setOpen(null)} onSave={(name) => { putTrip({ ...trip, bonus: trip.bonus.map((b, i) => (i === open.n ? { ...b, name } : b)) }); setOpen(null) }} />}
      {open?.is === 'swap' && <PickSquare trip={trip} title={`Trade ${trip.cells[open.n].name}`} used={new Set(trip.cells.map((c) => c.itemId))} onClose={() => setOpen(null)} onPick={(i) => { if (!trip.cells.some((c) => c.itemId === i.id)) swap(open.n, i); else setOpen(null) }} />}
      {open?.is === 'print' && <PrintCard trip={trip} onClose={() => setOpen(null)} />}
      {open?.is === 'menu' && (
        <Sheet title={trip.place} onClose={() => setOpen(null)}>
          <p className="quiet">{tripLabel(trip)}</p>
          <div className="menu">
            <button onClick={() => setOpen({ is: 'print' })}>Print or share the card</button>
            <button onClick={() => { setSwapping(true); setOpen(null) }}>Swap squares</button>
            <button onClick={() => { putTrip({ ...trip, cells: reshuffle(trip.cells) }); setJustDrawn(''); setOpen(null) }}>Shuffle the board<small>Anything you've found stays circled.</small></button>
            <button className="danger" onClick={() => setOpen({ is: 'delete' })}>Delete this board</button>
          </div>
        </Sheet>
      )}
      {open?.is === 'delete' && (
        <Sheet title="Delete this board?" onClose={() => setOpen(null)}>
          <div className="stack"><p>The {trip.place} board and its photos will be gone for good. Squares you made stay in your library.</p>
            <button className="btn danger" onClick={() => { go({ at: 'home' }); dropTrip(trip) }}>Delete board and photos</button>
            <button className="btn quietbtn" onClick={() => setOpen(null)}>Keep it</button></div>
        </Sheet>
      )}
      {queue[0] && <Celebrate key={`${queue[0].type}${queue.length}`} what={queue[0]} icons={trip.cells.map((c) => c.icon)} onDone={() => setQueue((q) => q.slice(1))} />}
    </main>
  )
}

function Found({ spot, onClose, onPhoto, onErase }: { spot: { name: string; foundAt?: number; photoId?: string; icon?: string }; onClose: () => void; onPhoto: () => void; onErase: () => void }) {
  const [photo, setPhoto] = useState<string>()
  useEffect(() => { let live = true; setPhoto(undefined); if (spot.photoId) void getPhoto(spot.photoId).then((p) => { if (live) setPhoto(p) }); return () => { live = false } }, [spot.photoId])
  return (
    <Sheet title={spot.name} onClose={onClose}>
      <div className="stack found">
        {photo ? <img className="photo" src={photo} alt={`Your photo of ${spot.name}`} /> : spot.icon && <Ink icon={spot.icon} />}
        <p className="quiet">Found {new Date(spot.foundAt!).toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
        <button className="btn" onClick={onPhoto}>{spot.photoId ? 'Change photo' : 'Add photo'}</button>
        <button className="btn quietbtn" onClick={onErase}>{spot.photoId ? 'Erase circle and photo' : 'Erase circle'}</button>
      </div>
    </Sheet>
  )
}

function WriteIn({ onClose, onSave }: { onClose: () => void; onSave: (n: string) => void }) {
  const [v, setV] = useState('')
  return (
    <Sheet title="Your own bonus find" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSave(v.trim()) }}>
        <label>What should everyone watch for?<input value={v} maxLength={18} onChange={(e) => setV(e.target.value)} autoFocus /></label>
        <button className="btn big" disabled={!v.trim()}>Add it</button>
      </form>
    </Sheet>
  )
}
