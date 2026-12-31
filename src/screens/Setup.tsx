import { useMemo, useState } from 'react'
import type { Bonus, Conditions, Habitat, Item, Region, Season, Trip } from '../lib/types'
import { useApp } from '../lib/context'
import { HABITATS, PLACES, REGIONS } from '../data/places'
import {
  balancedPick, bonusPick, findPlace, fits, itemsFromTrip, layout, likelySnow, newId, norm, rank, seasonOf, SEASON_LABEL, SQUARES, toCell, today, tripLabel,
} from '../lib/game'
import { matchIcons } from '../lib/icons'
import { askIdeas, CodeNeeded } from '../lib/ai'
import { Ink, TopBar } from '../components/ui'
import { drawAndKeep, NewSquare } from '../components/NewSquare'
import { FamilyCode } from '../components/FamilyCode'

type Step = 'where' | 'reuse' | 'squares'

export function Setup() {
  const app = useApp()
  const { trips, library, custom, ai, go, putTrip, putItem } = app
  const [step, setStep] = useState<Step>('where')

  // Where and when
  const [place, setPlace] = useState('')
  const [date, setDate] = useState(today())
  // null means "use the best guess"; anything else is the family's own answer.
  const [habitatsSet, setHabitats] = useState<Habitat[] | null>(null)
  const [regionSet, setRegion] = useState<Region | '' | null>(null)
  const [seasonSet, setSeason] = useState<Season | null>(null)
  const [snowSet, setSnow] = useState<boolean | null>(null)

  const before = trips.find((t) => norm(t.place) === norm(place))
  const known = findPlace(place)
  const habitats = habitatsSet ?? before?.habitats ?? known?.habitats ?? []
  const region = regionSet !== null ? regionSet || null : before?.region ?? known?.region ?? null
  const season = seasonSet ?? seasonOf(date)
  const snow = snowSet ?? likelySnow(date, known, habitats)
  const c: Conditions = { place: place.trim(), habitats, region, season, snow }

  // Squares
  const [picked, setPicked] = useState<Item[]>([])
  const [bench, setBench] = useState<Item[]>([])
  const [bonus, setBonus] = useState<Bonus[]>([])
  const [query, setQuery] = useState('')
  const [making, setMaking] = useState(false)
  const [aiNote, setAiNote] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const [askCode, setAskCode] = useState(false)

  const suggestions = useMemo(() => {
    const seen = new Set<string>()
    return [...PLACES.map((p) => p.name), ...trips.map((t) => t.place)].reverse().filter((n) => !seen.has(norm(n)) && seen.add(norm(n)))
  }, [trips])
  const quick = [...new Set([...trips.map((t) => t.place), 'Lake City', 'Moab', 'Pagosa Springs'])].slice(0, 5)

  const choosePlace = (p: string) => { setPlace(p); setHabitats(null); setRegion(null); setSnow(null) }

  const openSquares = (keep: Item[]) => {
    const chosen = balancedPick(library, c, keep)
    const ids = new Set(chosen.map((i) => i.id))
    setPicked(chosen)
    setBench(rank(library.filter((i) => fits(i, c) && !ids.has(i.id)), c))
    setBonus(bonusPick(c, chosen.map((i) => i.name)))
    setStep('squares'); window.scrollTo(0, 0)
  }
  const next = () => { if (trips.length) { setStep('reuse'); window.scrollTo(0, 0) } else openSquares([]) }

  const remove = (i: Item) => { setPicked((p) => p.filter((x) => x.id !== i.id)); setBench((b) => [i, ...b.filter((x) => x.id !== i.id)]) }
  const add = (i: Item) => {
    if (picked.length >= SQUARES || picked.some((x) => x.id === i.id)) return
    setPicked((p) => [...p, i]); setBench((b) => b.filter((x) => x.id !== i.id))
  }

  const getIdeas = async () => {
    setAiBusy(true); setAiError(''); setAiNote(`Thinking about ${c.place}…`)
    try {
      const ideas = await askIdeas(c, [...picked, ...bench].map((i) => i.name).slice(0, 80))
      const fresh = ideas.filter((x) => !library.some((i) => norm(i.name) === norm(x.name)))
      let made = 0
      for (const [n, idea] of fresh.entries()) {
        let icon = matchIcons(idea.name, custom)[0]
        if (ai.drawings) {
          setAiNote(`Drawing ${idea.name} (${n + 1} of ${fresh.length})…`)
          // A failed drawing shouldn't lose the idea; the closest library drawing stands in.
          try { icon = await drawAndKeep(idea.name) } catch (e) { if (e instanceof CodeNeeded) throw e; if (!icon) setAiError((e as Error).message) }
        }
        const item: Item = {
          id: `ai-${newId()}`, name: idea.name, icon: icon ?? 'binoculars', kind: idea.kind, odds: idea.odds,
          habitats: [], seasons: [c.season], regions: [], snow: c.snow ? undefined : 'avoids', custom: true, madeFor: c.place,
        }
        putItem(item); setBench((b) => [item, ...b]); made++
      }
      setAiNote(made ? `${made} new ideas are first in the list below, and saved to your squares.` : 'No new ideas this time. You already have the good ones.')
    } catch (e) {
      setAiNote('')
      if (e instanceof CodeNeeded) setAskCode(true); else setAiError((e as Error).message)
    }
    setAiBusy(false)
  }

  const create = () => {
    const trip: Trip = { ...c, id: newId(), date, createdAt: Date.now(), cells: layout(picked.map(toCell)), bonus: bonus.map((b) => ({ name: b.name.trim() })) }
    putTrip(trip); go({ at: 'play', id: trip.id, fresh: true })
  }

  if (step === 'where') {
    const ready = c.place && habitats.length > 0
    return (
      <main className="page">
        <TopBar onBack={() => go({ at: 'home' })} />
        <h1 className="title">Where are you headed?</h1>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (ready) next() }}>
          <label>Place
            <input list="places" value={place} maxLength={40} onChange={(e) => choosePlace(e.target.value)} placeholder="Lake City" enterKeyHint="done" />
          </label>
          <datalist id="places">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
          <div className="chips">{quick.map((p) => <button type="button" key={p} aria-pressed={norm(p) === norm(place)} onClick={() => choosePlace(p)}>{p}</button>)}</div>

          {c.place && <>
            <fieldset><legend>What's it like there?</legend>
              <div className="habitats">{HABITATS.map((h) => {
                const on = habitats.includes(h.id)
                return <button type="button" key={h.id} aria-pressed={on} onClick={() => setHabitats(on ? habitats.filter((x) => x !== h.id) : [...habitats, h.id])}><Ink icon={h.icon} />{h.label}</button>
              })}</div>
            </fieldset>
            <label>Part of the country
              <select value={region ?? ''} onChange={(e) => setRegion(e.target.value as Region | '')}>
                <option value="">Somewhere else</option>
                {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </label>
          </>}
          <label>When<input type="date" value={date} required onChange={(e) => { if (e.target.value) { setDate(e.target.value); setSeason(null); setSnow(null) } }} /></label>
          <fieldset><legend>Season</legend>
            <div className="seg">{(Object.keys(SEASON_LABEL) as Season[]).map((s) => <button type="button" key={s} aria-pressed={season === s} onClick={() => setSeason(s)}>{SEASON_LABEL[s]}</button>)}</div>
          </fieldset>
          <fieldset><legend>Snow on the ground?</legend>
            <div className="seg"><button type="button" aria-pressed={snow} onClick={() => setSnow(true)}>Yes</button><button type="button" aria-pressed={!snow} onClick={() => setSnow(false)}>No</button></div>
          </fieldset>
          <button className="btn big" disabled={!ready}>Next</button>
          {c.place && !habitats.length && <p className="note">Choose at least one kind of place to get suggestions.</p>}
        </form>
      </main>
    )
  }

  if (step === 'reuse') {
    const sorted = [...trips].sort((a, b) => Number(norm(b.place) === norm(c.place)) - Number(norm(a.place) === norm(c.place)))
    return (
      <main className="page">
        <TopBar back="Place" onBack={() => setStep('where')} />
        <h1 className="title">Start from</h1>
        <button className="card pickrow" onClick={() => openSquares([])}>
          <Ink icon="compass" /><span><b>A new board</b><span className="quiet">Fresh squares for {c.place} in {SEASON_LABEL[season].toLowerCase()}</span></span>
        </button>
        <h2>Or a board you've played</h2>
        <ul className="list">
          {sorted.map((t) => {
            const items = itemsFromTrip(t, library)
            const good = items.filter((i) => fits(i, c))
            const off = items.length - good.length
            return (
              <li key={t.id} className="reuse">
                <b>{t.place}</b><span className="quiet">{tripLabel(t)}</span>
                <span className="row">
                  <button className="btn quietbtn" onClick={() => openSquares(items)}>Same squares, shuffled</button>
                  {off > 0 && <button className="btn quietbtn" onClick={() => openSquares(good)}>Swap {off} that don't fit</button>}
                </span>
              </li>
            )
          })}
        </ul>
      </main>
    )
  }

  const pickedIds = new Set(picked.map((i) => i.id))
  const shown = query ? library.filter((i) => !pickedIds.has(i.id) && norm(i.name).includes(norm(query))) : bench
  const left = SQUARES - picked.length
  return (
    <main className="page squares">
      <TopBar back={trips.length ? 'Start from' : 'Place'} onBack={() => setStep(trips.length ? 'reuse' : 'where')}>
        <button className="link" onClick={() => openSquares([])}>Pick different ones</button>
      </TopBar>
      <h1 className="title">Your 24 squares</h1>
      <p className="quiet">{c.place}, {SEASON_LABEL[season].toLowerCase()}{snow ? ' with snow' : ''}. Tap one to take it off.</p>
      <div className="picks chosen">{picked.map((i) => (
        <button key={i.id} onClick={() => remove(i)} aria-label={`Take off ${i.name}`}><Ink icon={i.icon} /><span>{i.name}</span>{i.odds === 3 && <em>Rare</em>}<u aria-hidden="true">×</u></button>
      ))}{Array.from({ length: left }, (_, n) => <span key={n} className="empty" />)}</div>

      <h2>{left ? `Add ${left} more` : 'More ideas'}</h2>
      {ai.ideas && <button className="btn quietbtn" disabled={aiBusy} onClick={getIdeas}>{aiBusy ? aiNote : `Ask AI for ${c.place} ideas`}</button>}
      {!aiBusy && aiNote && <p className="note" role="status">{aiNote}</p>}
      {aiError && <p className="error" role="alert">{aiError}</p>}
      <input type="search" aria-label="Search all squares" placeholder="Search all squares" value={query} onChange={(e) => setQuery(e.target.value)} />
      {!left && <p className="note">The board is full. Take one off to make room.</p>}
      <div className="picks">{shown.map((i) => <button key={i.id} disabled={!left} onClick={() => add(i)} aria-label={`Add ${i.name}`}><Ink icon={i.icon} /><span>{i.name}</span>{i.odds === 3 && <em>Rare</em>}</button>)}</div>
      {!shown.length && <p className="quiet">Nothing matches yet.</p>}
      <button className="btn quietbtn" onClick={() => setMaking(true)}>{query ? `Make "${query}" a new square` : 'Make a new square'}</button>

      <h2>Bonus finds</h2>
      <p className="quiet">Extra rare things to watch for. Change any of them.</p>
      <div className="bonusedit">{bonus.map((b, n) => <input key={n} value={b.name} maxLength={18} aria-label={`Bonus find ${n + 1}`} placeholder="Write in later" onChange={(e) => setBonus((all) => all.map((x, k) => (k === n ? { name: e.target.value } : x)))} />)}</div>

      <div className="dock"><button className="btn big" disabled={left > 0 || aiBusy} onClick={create}>{left ? `Choose ${left} more` : 'Shuffle and play'}</button></div>
      {making && <NewSquare start={query} onClose={() => setMaking(false)} onSave={(i) => {
        setMaking(false); setQuery('')
        if (picked.length < SQUARES) add(i); else setBench((b) => [i, ...b.filter((x) => x.id !== i.id)])
      }} />}
      {askCode && <FamilyCode onClose={() => setAskCode(false)} onSaved={() => { setAskCode(false); void getIdeas() }} />}
    </main>
  )
}
