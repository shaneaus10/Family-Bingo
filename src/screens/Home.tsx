import { useApp } from '../lib/context'
import { completedLines, foundCount, isMarked, tripLabel } from '../lib/game'
import type { Trip } from '../lib/types'
import { Ink, Masthead } from '../components/ui'

const MiniBoard = ({ trip }: { trip: Trip }) => (
  <span className="mini" aria-hidden="true">{trip.cells.map((c, i) => <i key={i} className={isMarked(c) ? 'on' : ''} />)}</span>
)
const progress = (t: Trip) => {
  const b = completedLines(t.cells).length
  return `${foundCount(t.cells)} of 24 found${b ? `, ${b} bingo${b > 1 ? 's' : ''}` : ''}`
}

export function Home() {
  const { trips, go } = useApp()
  const [latest, ...past] = trips
  return (
    <main className="page home">
      <Masthead title="Family" />
      {latest ? (
        <button className="card resume" onClick={() => go({ at: 'play', id: latest.id })}>
          <MiniBoard trip={latest} />
          <span><span className="script">{latest.place}</span><span>{tripLabel(latest)}</span><span className="quiet">{progress(latest)}</span><b>Keep playing</b></span>
        </button>
      ) : (
        <p className="lead">Pick where you're going and when. You'll get a board full of things to find there.</p>
      )}
      <button className="btn big" onClick={() => go({ at: 'setup' })}>{latest ? 'Start a new board' : 'Make your first board'}</button>

      <nav className="tiles">
        <button onClick={() => go({ at: 'memories' })}><Ink icon="binoculars" />Memories</button>
        <button onClick={() => go({ at: 'library' })}><Ink icon="feather" />Our squares</button>
        <button onClick={() => go({ at: 'settings' })}><Ink icon="compass" />Settings</button>
      </nav>
      {past.length > 0 && (
        <details className="past">
          <summary><h2>Past boards</h2><span className="quiet">{past.length}</span></summary>
          <ul className="list">
            {past.map((t) => (
              <li key={t.id}><button onClick={() => go({ at: 'play', id: t.id })}><MiniBoard trip={t} /><span><b>{t.place}</b><span className="quiet">{tripLabel(t)}. {progress(t)}</span></span></button></li>
            ))}
          </ul>
        </details>
      )}
    </main>
  )
}
