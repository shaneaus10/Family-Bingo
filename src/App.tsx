import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Item, Trip } from './lib/types'
import * as db from './lib/db'
import { buildLibrary } from './lib/game'
import { refreshResult } from './lib/update'
import { AppContext, type AppState } from './lib/context'
import { Home } from './screens/Home'
import { Setup } from './screens/Setup'
import { Play } from './screens/Play'
import { Memories } from './screens/Memories'
import { Library } from './screens/Library'
import { Settings } from './screens/Settings'

export type View = { at: 'home' | 'setup' | 'memories' | 'library' | 'settings' } | { at: 'play'; id: string; fresh?: boolean }

export function App() {
  const [view, setView] = useState<View>({ at: 'home' })
  const [trips, setTrips] = useState<Trip[]>([])
  const [stored, setStored] = useState<Item[]>([])
  const [ready, setReady] = useState(false)
  const [problem, setProblem] = useState('')
  const [notice, setNotice] = useState(refreshResult)

  const reload = useCallback(async () => {
    const [t, i] = await Promise.all([db.loadTrips(), db.loadItems()])
    setTrips(t); setStored(i)
  }, [])

  useEffect(() => {
    reload().catch(() => setProblem("This browser isn't letting the app save. Private browsing blocks it. Open it in a regular window.")).finally(() => setReady(true))
    // Ask the phone not to clear boards and photos when space runs low.
    void navigator.storage?.persist?.().catch(() => {})
  }, [reload])

  const go = useCallback((v: View) => { setView(v); setNotice(''); window.scrollTo(0, 0) }, [])

  const putTrip = useCallback((t: Trip) => {
    setTrips((all) => (all.some((x) => x.id === t.id) ? all.map((x) => (x.id === t.id ? t : x)) : [t, ...all]))
    db.saveTrip(t).catch(() => setProblem("That change couldn't be saved. The phone may be out of space."))
  }, [])
  const dropTrip = useCallback((t: Trip) => { setTrips((all) => all.filter((x) => x.id !== t.id)); void db.deleteTrip(t) }, [])
  const putItem = useCallback((i: Item) => {
    setStored((all) => [...all.filter((x) => x.id !== i.id), i])
    db.saveItem(i).catch(() => setProblem("That square couldn't be saved. The phone may be out of space."))
  }, [])
  const dropItem = useCallback((id: string) => { setStored((all) => all.filter((x) => x.id !== id)); void db.deleteItem(id) }, [])

  const state = useMemo<AppState>(
    () => ({ trips, custom: stored.filter((i) => i.custom), library: buildLibrary(stored), go, putTrip, dropTrip, putItem, dropItem, reload }),
    [trips, stored, go, putTrip, dropTrip, putItem, dropItem, reload],
  )
  if (!ready) return null
  const trip = view.at === 'play' ? trips.find((t) => t.id === view.id) : undefined

  return (
    <AppContext.Provider value={state}>
      {problem && <p className="problem" role="alert">{problem} <button className="link" onClick={() => setProblem('')}>Dismiss</button></p>}
      {notice && <p className="notice" role="status">{notice}</p>}
      {view.at === 'setup' ? <Setup />
        : view.at === 'memories' ? <Memories />
        : view.at === 'library' ? <Library />
        : view.at === 'settings' ? <Settings />
        : trip ? <Play key={trip.id} trip={trip} fresh={view.at === 'play' && !!view.fresh} />
        : <Home />}
    </AppContext.Provider>
  )
}
