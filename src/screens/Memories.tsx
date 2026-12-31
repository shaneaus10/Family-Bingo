import { useEffect, useState } from 'react'
import { useApp } from '../lib/context'
import { getPhoto } from '../lib/db'
import { matchIcons } from '../lib/icons'
import { completedLines, foundCount, isBlackout, norm, tripLabel } from '../lib/game'
import { Ink, Sheet, TopBar } from '../components/ui'

interface Find { name: string; icon?: string; odds: number; at: number; where: string; photoId?: string }

function Photo({ find, onOpen }: { find: Find; onOpen: (src: string) => void }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => { let live = true; void getPhoto(find.photoId!).then((p) => { if (live) setSrc(p) }); return () => { live = false } }, [find.photoId])
  return src ? <button onClick={() => onOpen(src)}><img src={src} alt={find.name} /><span>{find.name}</span></button> : null
}

/** One line per thing, newest first. Seen more than once, it opens to show every time. */
function Rare({ finds, day }: { finds: Find[]; day: (n: number) => string }) {
  const [last] = finds
  const line = <><Ink icon={last.icon ?? 'binoculars'} /><span><b>{last.name}{finds.length > 1 && <span className="times" aria-label={`seen ${finds.length} times`}>x{finds.length}</span>}</b><span className="quiet">{last.where}, {day(last.at)}</span></span></>
  if (finds.length === 1) return <li>{line}</li>
  return (
    <li><details>
      <summary>{line}</summary>
      <ol>{finds.map((f, i) => <li key={i}>{day(f.at)}<span className="quiet">{f.where}</span></li>)}</ol>
    </details></li>
  )
}

export function Memories() {
  const { trips, go } = useApp()
  const [zoom, setZoom] = useState<{ f: Find; src: string } | null>(null)
  const finds: Find[] = trips.flatMap((t) => [
    ...t.cells.filter((c) => c.foundAt).map((c) => ({ name: c.name, icon: c.icon, odds: c.odds, at: c.foundAt!, where: t.place, photoId: c.photoId })),
    ...t.bonus.filter((b) => b.foundAt).map((b) => ({ name: b.name, icon: matchIcons(b.name)[0], odds: 3, at: b.foundAt!, where: t.place, photoId: b.photoId })),
  ]).sort((a, b) => b.at - a.at)
  const bingos = trips.reduce((n, t) => n + completedLines(t.cells).length, 0)
  const rare = finds.filter((f) => f.odds === 3), photos = finds.filter((f) => f.photoId)
  const sightings = [...rare.reduce((m, f) => m.set(norm(f.name), [...(m.get(norm(f.name)) ?? []), f]), new Map<string, Find[]>()).values()]
  const often = Object.values(finds.reduce<Record<string, { name: string; icon?: string; n: number }>>((m, f) => { (m[f.name] ??= { name: f.name, icon: f.icon, n: 0 }).n++; return m }, {})).filter((x) => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 5)
  const day = (n: number) => new Date(n).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })

  return (
    <main className="page">
      <TopBar onBack={() => go({ at: 'home' })} />
      <h1 className="title">Memories</h1>
      {!finds.length ? <p className="lead">Circle something on a board and it will show up here, with any photos you add.</p> : <>
        <dl className="stats"><div><dd>{finds.length}</dd><dt>things found</dt></div><div><dd>{bingos}</dd><dt>{bingos === 1 ? 'bingo' : 'bingos'}</dt></div><div><dd>{trips.filter((t) => isBlackout(t.cells)).length}</dd><dt>full boards</dt></div></dl>
        {photos.length > 0 && <section><h2>Photos</h2><div className="photos">{photos.map((f) => <Photo key={f.photoId} find={f} onOpen={(src) => setZoom({ f, src })} />)}</div></section>}
        {sightings.length > 0 && <section><h2>Rare sightings</h2><ul className="list plain rares">{sightings.map((f) => <Rare key={norm(f[0].name)} finds={f} day={day} />)}</ul></section>}
        {often.length > 0 && <section><h2>Found most often</h2><ul className="list plain">{often.map((f) => <li key={f.name}><Ink icon={f.icon ?? 'binoculars'} /><span><b>{f.name}</b><span className="quiet">{f.n} times</span></span></li>)}</ul></section>}
      </>}
      {trips.length > 0 && <section><h2>Every trip</h2><ul className="list">{trips.map((t) => <li key={t.id}><button onClick={() => go({ at: 'play', id: t.id })}><span><b>{t.place}</b><span className="quiet">{tripLabel(t)}. {foundCount(t.cells)} of 24 found</span></span></button></li>)}</ul></section>}
      {zoom && <Sheet title={zoom.f.name} onClose={() => setZoom(null)}><div className="stack found"><img className="photo" src={zoom.src} alt={zoom.f.name} /><p className="quiet">{zoom.f.where}, {day(zoom.f.at)}</p></div></Sheet>}
    </main>
  )
}
