import { useEffect, useRef, type ReactNode } from 'react'
import type { Conditions } from '../lib/types'
import { drawBadge, CIRCLES } from '../lib/card'
import { headerArt } from '../lib/game'
import { iconUrl } from '../lib/icons'
import bingoUrl from '../bingo.webp'

export const Ink = ({ icon, className = '' }: { icon: string; className?: string }) => (
  <img className={`ink ${className}`} src={iconUrl(icon)} alt="" draggable={false} />
)

/** A square's name, sized down just enough that a long word never breaks. */
export function Label({ name }: { name: string }) {
  const longest = Math.max(...name.split(/[\s-]+/).map((w) => w.length))
  return <span className="label" style={longest > 9 ? { fontSize: `calc(var(--label) * ${(9.4 / longest).toFixed(3)})` } : undefined}>{name}</span>
}

/** The printed card's masthead. */
export function Masthead({ trip, title }: { trip?: Conditions; title?: string }) {
  const [l, r] = trip ? headerArt(trip) : ['bronco', 'mountains']
  const name = title ?? trip?.place ?? ''
  return (
    <header className="masthead">
      <Ink icon={l} />
      <h1 aria-label={`${name} Bingo Scavenger Hunt`}>
        <span className="script" style={{ fontSize: `${Math.min(1, 11 / Math.max(name.length, 1) + 0.12) * 100}%` }}>{name}</span>
        <img src={bingoUrl} alt="" />
        <span className="sub">Scavenger Hunt</span>
      </h1>
      <Ink icon={r} />
    </header>
  )
}

/** A hand-drawn marker circle that draws itself. */
export const Ring = ({ n, animate }: { n: number; animate: boolean }) => (
  <svg className={`ring ${animate ? 'draw' : ''}`} viewBox="0 0 100 102" preserveAspectRatio="none" aria-hidden="true">
    <path d={CIRCLES[n % CIRCLES.length]} pathLength={1} />
  </svg>
)

export function Badge({ trip }: { trip: Conditions }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let live = true
    void document.fonts.load('800 20px "Alegreya Sans"').finally(() => {
      const c = ref.current
      if (!live || !c) return
      c.width = c.height = 330
      void drawBadge(c.getContext('2d')!, 165, 165, 162, trip)
    })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip.place, trip.snow])
  return <canvas ref={ref} className="badge" aria-hidden="true" />
}

export function Sheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    document.body.classList.add('locked')
    return () => { document.body.classList.remove('locked') }
  }, [])
  return (
    <dialog ref={ref} className={tall ? 'sheet tall' : 'sheet'} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="sheet-in">
        <div className="sheet-head"><h2>{title}</h2><button className="link" onClick={onClose}>Close</button></div>
        {children}
      </div>
    </dialog>
  )
}

export const TopBar = ({ onBack, back = 'Home', children }: { onBack: () => void; back?: string; children?: ReactNode }) => (
  <nav className="topbar"><button className="link" onClick={onBack}><span aria-hidden="true">‹ </span>{back}</button><span className="grow" />{children}</nav>
)
